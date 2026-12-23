import { constants, existsSync } from 'node:fs'
import { access, opendir, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { runProcess } from '@orca/process-host'
import { venvInterpreterSegments } from '../../../shared/editor/notebooks/notebook-venv-location'
import type { PythonEnvironmentChoices } from '../../../shared/rpc-contract/filesystem/python-language-params'

const windows = process.platform === 'win32'
const pythonPrograms = windows ? ['python.exe'] : ['python3', 'python']
const WORKSPACE_ENV_DIRS = ['.venv', '.conda']

function findWorkspaceInterpreters(notebookPath: string, rootPath: string | null): string[] {
  const interpreters: string[] = []
  for (let dir = dirname(notebookPath); ; dir = dirname(dir)) {
    for (const envDir of WORKSPACE_ENV_DIRS.map((name) => join(dir, name))) {
      const venvInterpreter = join(envDir, ...venvInterpreterSegments(windows))
      const candidates = windows ? [venvInterpreter, join(envDir, 'python.exe')] : [venvInterpreter]
      const interpreter = candidates.find((candidate) => existsSync(candidate))
      if (interpreter) {
        interpreters.push(interpreter)
      }
    }
    const fromRoot = rootPath === null ? '' : relative(rootPath, dir)
    if (
      !fromRoot ||
      fromRoot === '..' ||
      fromRoot.startsWith(`..${sep}`) ||
      isAbsolute(fromRoot) ||
      dirname(dir) === dir
    ) {
      return interpreters
    }
  }
}

async function isExecutable(path: string): Promise<boolean> {
  try {
    await access(path, windows ? constants.F_OK : constants.X_OK)
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

function programsOnPath(programs: string[]): string[] {
  return (process.env.PATH ?? '')
    .split(delimiter)
    .filter(isAbsolute)
    .flatMap((directory) => programs.map((name) => join(directory, name)))
}

export async function basedpyrightProgram(): Promise<string | null> {
  const override = process.env.ORCA_BASEDPYRIGHT_SERVER
  const name = windows ? 'basedpyright-langserver.cmd' : 'basedpyright-langserver'
  const candidates = override
    ? [override]
    : [join(homedir(), '.local', 'bin', name), ...programsOnPath([name])]
  for (const candidate of candidates) {
    if (isAbsolute(candidate) && (await isExecutable(candidate))) {
      return candidate
    }
  }
  return null
}

async function condaEnvironments(): Promise<string[]> {
  const home = homedir()
  const roots = new Set([
    join(home, '.conda', 'envs'),
    join(home, 'miniconda3', 'envs'),
    join(home, 'miniforge3', 'envs'),
    join(home, 'anaconda3', 'envs'),
    ...(process.env.CONDA_ENVS_PATH ?? '').split(delimiter).filter(isAbsolute)
  ])
  const paths: string[] = []
  for (const root of roots) {
    try {
      const directory = await opendir(root)
      for await (const entry of directory) {
        if (entry.isDirectory() || entry.isSymbolicLink()) {
          const prefix = join(root, entry.name)
          paths.push(windows ? join(prefix, 'python.exe') : join(prefix, 'bin', 'python'))
        }
        if (paths.length >= 48) {
          return paths
        }
      }
    } catch {
      // Conda is optional and its environment directories can be offline.
    }
  }
  return paths
}

export async function discoverPythonInterpreters(
  root: string,
  selected: string | null
): Promise<PythonEnvironmentChoices['interpreters']> {
  const workspace = findWorkspaceInterpreters(join(root, 'workspace.py'), root)
  const current = process.env.CONDA_PREFIX ?? process.env.VIRTUAL_ENV
  const activated = current
    ? [
        windows ? join(current, 'python.exe') : join(current, 'bin', 'python'),
        join(current, 'Scripts', 'python.exe')
      ]
    : []
  const candidates = new Set([
    ...(selected ? [selected] : []),
    ...workspace,
    ...activated,
    ...(await condaEnvironments()),
    ...programsOnPath(pythonPrograms)
  ])
  const checked = await Promise.all(
    [...candidates]
      .filter(isAbsolute)
      .slice(0, 100)
      .map(async (path) => {
        if (!(await isExecutable(path))) {
          return null
        }
        const parent = dirname(path)
        const prefix = /^(bin|scripts)$/i.test(basename(parent)) ? dirname(parent) : parent
        const name =
          existsSync(join(prefix, 'pyvenv.cfg')) || existsSync(join(prefix, 'conda-meta'))
            ? basename(prefix)
            : basename(path)
        return { path, name }
      })
  )
  return checked.filter((entry) => entry !== null)
}

export async function validatePythonInterpreter(path: string): Promise<string> {
  if (!isAbsolute(path) || !(await isExecutable(path))) {
    throw new Error('python_interpreter_not_found')
  }
  // Keep the virtual environment's entry point even when it links to a system binary.
  return resolve(path)
}

export async function pythonDefinitionLibraryRoots(
  interpreter: string,
  program: string
): Promise<string[]> {
  const result = await runProcess({
    program: interpreter,
    args: [
      '-I',
      '-c',
      'import json, sysconfig; p = sysconfig.get_paths(); print(json.dumps([p.get(k) for k in ("stdlib", "platstdlib", "purelib", "platlib")]))'
    ],
    cwd: homedir(),
    timeoutMs: 5000,
    maxOutputBytes: 16 * 1024
  }).catch(() => null)
  let libraries: unknown = null
  if (result?.code === 0) {
    try {
      libraries = JSON.parse(result.stdout)
    } catch {}
  }
  const canonicalProgram = await realpath(program).catch(() => program)
  const roots = [
    ...(Array.isArray(libraries) ? libraries.slice(0, 4) : []),
    join(dirname(canonicalProgram), 'dist', 'typeshed-fallback')
  ]
  const canonical = await Promise.all(
    roots.map(async (root: unknown) =>
      typeof root === 'string' && isAbsolute(root) ? realpath(root).catch(() => null) : null
    )
  )
  return [
    ...new Set(
      canonical.filter((root): root is string => root !== null && parse(root).root !== root)
    )
  ]
}
