import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { z } from 'zod'
import {
  PYTHON_DOCUMENT_MAX_BYTES,
  PYTHON_FILE_PATH,
  type PythonDefinition,
  type PythonDefinitionQuery,
  type PythonDocumentQuery,
  type PythonEnvironmentChoices,
  type PythonEnvironmentSelection
} from '../../../shared/rpc-contract/filesystem/python-language-params'
import { throwIfSignalAborted } from '../../../shared/concurrency/abort-signal-reason'
import { writeFileAtomically } from '../../filesystem/atomic-file-publication'
import { requireLocalRuntimeFileRoute, resolveFileExplorerPath } from '../files/file-target'
import type { RuntimeFileCommandHost } from '../files/file-command-host'
import type { RuntimeTerminalArtifacts } from '../terminal/artifacts/terminal-artifacts'
import { BasedpyrightWorkspace } from './basedpyright-workspace'
import {
  basedpyrightProgram,
  discoverPythonInterpreters,
  validatePythonInterpreter
} from './python-host-environments'

const SERVER_IDLE_MS = 120_000
const MAX_SESSIONS = 4

type PythonCaller = { clientId?: string; signal?: AbortSignal }
type Session = {
  worktreeId: string
  root: string
  workspace: BasedpyrightWorkspace
  timer?: ReturnType<typeof setTimeout>
  active: number
}

function pathInside(root: string, path: string): string | null {
  const fromRoot = relative(root, path)
  return fromRoot && fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot)
    ? fromRoot.split(sep).join('/')
    : null
}

export class RuntimePythonLanguage {
  private readonly sessions = new Map<string, Session>()

  constructor(
    private readonly host: Pick<RuntimeFileCommandHost, 'resolveRuntimeFileTarget'>,
    private readonly artifacts: Pick<RuntimeTerminalArtifacts, 'resolveAbsoluteFileGrant'>,
    private readonly userDataPath: () => string
  ) {}

  async environments(selector: string): Promise<PythonEnvironmentChoices> {
    const target = await this.host.resolveRuntimeFileTarget(selector)
    requireLocalRuntimeFileRoute(target)
    const interpreter = this.selectedInterpreter(target.worktree.id)
    const [program, interpreters] = await Promise.all([
      basedpyrightProgram(),
      discoverPythonInterpreters(target.worktree.path, interpreter)
    ])
    return { available: program !== null, interpreter, interpreters }
  }

  async selectInterpreter(
    selector: string,
    path: string | null
  ): Promise<PythonEnvironmentSelection> {
    const target = await this.host.resolveRuntimeFileTarget(selector)
    requireLocalRuntimeFileRoute(target)
    const [interpreter, program] = await Promise.all([
      path ? validatePythonInterpreter(path) : null,
      basedpyrightProgram()
    ])
    mkdirSync(this.preferencesDirectory(), { recursive: true, mode: 0o700 })
    writeFileAtomically(this.preferenceFile(target.worktree.id), JSON.stringify(interpreter), {
      mode: 0o600
    })
    for (const [key, session] of this.sessions) {
      if (session.worktreeId === target.worktree.id) {
        this.disposeSession(key, session)
      }
    }
    return { available: program !== null, interpreter }
  }

  semanticTokens(params: z.infer<typeof PythonDocumentQuery>, caller: PythonCaller) {
    return this.withDocument(params, caller, (workspace, path) =>
      workspace.semantics(path, params.text, caller.signal)
    )
  }

  definitions(params: z.infer<typeof PythonDefinitionQuery>, caller: PythonCaller) {
    return this.withDocument(params, caller, async (workspace, path, worktree, root) => {
      const locations = await workspace.definitions(
        path,
        params.text,
        { line: params.line, character: params.character },
        caller.signal
      )
      const definitions = await Promise.all(
        locations.map(async (location) => {
          try {
            const canonical = await realpath(fileURLToPath(location.uri))
            if (!PYTHON_FILE_PATH.test(canonical) || !(await stat(canonical)).isFile()) {
              return null
            }
            const point = { line: location.line + 1, column: location.character + 1 }
            const relativePath = pathInside(root, canonical)
            if (relativePath) {
              return {
                filePath: join(worktree.path, relativePath),
                relativePath,
                ...point
              }
            }
            if (
              !(await workspace.libraryRoots()).some((library) => pathInside(library, canonical))
            ) {
              return null
            }
            throwIfSignalAborted(caller.signal)
            const { openTarget } = await this.artifacts.resolveAbsoluteFileGrant({
              worktreeId: worktree.id,
              absolutePath: canonical,
              clientId: caller.clientId,
              readOnly: true,
              requiredCanonicalPath: canonical
            })
            return openTarget?.kind === 'absolute-file' && !openTarget.binary
              ? {
                  filePath: canonical,
                  relativePath: canonical,
                  grantId: openTarget.grantId,
                  ...point
                }
              : null
          } catch {
            return null
          }
        })
      )
      return definitions.filter((definition): definition is PythonDefinition => definition !== null)
    })
  }

  private async withDocument<T>(
    params: z.infer<typeof PythonDocumentQuery>,
    caller: PythonCaller,
    run: (
      workspace: BasedpyrightWorkspace,
      path: string,
      worktree: { id: string; path: string },
      root: string
    ) => Promise<T>
  ): Promise<T | null> {
    throwIfSignalAborted(caller.signal)
    const target = await resolveFileExplorerPath(this.host, params.worktree, params.relativePath)
    requireLocalRuntimeFileRoute(target)
    const { worktree, path } = target
    if (Buffer.byteLength(params.text, 'utf8') > PYTHON_DOCUMENT_MAX_BYTES) {
      throw new Error('python_document_too_large')
    }
    if (!this.selectedInterpreter(worktree.id)) {
      return null
    }
    const [root, canonical, program] = await Promise.all([
      realpath(worktree.path),
      realpath(path).catch(() => null),
      basedpyrightProgram()
    ])
    if (!program || !canonical || !pathInside(root, canonical)) {
      return null
    }
    if (!(await stat(canonical)).isFile()) {
      return null
    }
    // The interpreter may have changed while the filesystem was resolving this document.
    const interpreter = this.selectedInterpreter(worktree.id)
    if (!interpreter) {
      return null
    }
    throwIfSignalAborted(caller.signal)
    const key = JSON.stringify([worktree.id, caller.clientId ?? '', params.documentSession])
    const session = this.acquireSession(key, worktree.id, worktree.path, interpreter, program)
    clearTimeout(session.timer)
    session.active += 1
    try {
      return await run(session.workspace, path, worktree, root)
    } finally {
      session.active -= 1
      if (session.active === 0 && this.sessions.get(key) === session) {
        session.timer = setTimeout(() => this.disposeSession(key, session), SERVER_IDLE_MS)
        session.timer.unref()
      }
    }
  }

  private preferencesDirectory(): string {
    return join(this.userDataPath(), 'python-interpreters')
  }

  private preferenceFile(worktreeId: string): string {
    const name = createHash('sha256').update(worktreeId).digest('hex')
    return join(this.preferencesDirectory(), `${name}.json`)
  }

  private selectedInterpreter(worktreeId: string): string | null {
    try {
      const value: unknown = JSON.parse(readFileSync(this.preferenceFile(worktreeId), 'utf8'))
      return typeof value === 'string' && isAbsolute(value) ? value : null
    } catch {
      return null
    }
  }

  private acquireSession(
    key: string,
    worktreeId: string,
    root: string,
    interpreter: string,
    program: string
  ): Session {
    const existing = this.sessions.get(key)
    if (existing && existing.root === root && existing.workspace.interpreter === interpreter) {
      this.sessions.delete(key)
      this.sessions.set(key, existing)
      return existing
    }
    if (existing) {
      this.disposeSession(key, existing)
    }
    if (this.sessions.size >= MAX_SESSIONS) {
      const idle = [...this.sessions].find(([, session]) => session.active === 0)
      if (!idle) {
        throw new Error('python_language_server_busy')
      }
      this.disposeSession(...idle)
    }
    const workspace = new BasedpyrightWorkspace(root, interpreter, program, () => {
      const current = this.sessions.get(key)
      if (current?.workspace === workspace) {
        this.disposeSession(key, current)
      }
    })
    const session = { worktreeId, root, workspace, active: 0 }
    this.sessions.set(key, session)
    return session
  }

  private disposeSession(key: string, session: Session): void {
    this.sessions.delete(key)
    clearTimeout(session.timer)
    session.workspace.dispose()
  }
}
