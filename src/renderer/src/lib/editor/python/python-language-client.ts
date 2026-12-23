import {
  getEditorModelOwnerKey,
  resolveEditorModelOwner
} from '@/components/editor/model-lifetime/identity/editor-model-owner'
import { getEditorFileReadContext } from '@/lib/editor/file-operations/editor-file-operation-owner'
import { getRelativePathInsideRoot } from '@/lib/path'
import { resolveWorkspaceDirectory } from '@/lib/workspace/paths/workspace-directory'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { toRuntimeWorktreeSelector } from '@/runtime/rpc/targets/runtime-worktree-selector'
import { useAppStore } from '@/store/index'
import type { OpenFile } from '@/store/slices/editor/types/open-file'
import {
  parseExecutionHostId,
  toRuntimeExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import {
  PYTHON_DOCUMENT_MAX_BYTES,
  type PythonDefinition,
  type PythonEnvironmentChoices,
  type PythonEnvironmentSelection,
  type PythonSemanticTokens
} from '../../../../../shared/rpc-contract/filesystem/python-language-params'

const documentSession = createNonSecureContextUuid()
const configurationChanged = new EventTarget()

export function onPythonInterpreterChanged(listener: () => void) {
  configurationChanged.addEventListener('change', listener)
  return { dispose: () => configurationChanged.removeEventListener('change', listener) }
}

export function pythonFileContext(file: OpenFile) {
  const state = useAppStore.getState()
  const owner = resolveEditorModelOwner(file, state)
  const host = parseExecutionHostId(owner.hostId)
  if (!host) {
    return null
  }
  const catalogHost =
    host.kind === 'local' && owner.environmentId
      ? toRuntimeExecutionHostId(owner.environmentId)
      : host.id
  const rootPath = resolveWorkspaceDirectory(state, file.worktreeId, catalogHost)
  const relativePath = getRelativePathInsideRoot(file.filePath, rootPath)
  if (!rootPath || !relativePath) {
    return null
  }
  return {
    ...getEditorFileReadContext(state, file, rootPath),
    rootPath,
    relativePath,
    ownerKey: getEditorModelOwnerKey(file, state),
    owner
  }
}

type PythonFileContext = NonNullable<ReturnType<typeof pythonFileContext>>

function pythonWorktree(context: PythonFileContext): string | null {
  return context.worktreeId && !context.expectedSshTargetId
    ? toRuntimeWorktreeSelector(context.worktreeId)
    : null
}

export function listPythonInterpreters(file: OpenFile, signal?: AbortSignal) {
  const context = pythonFileContext(file)
  const worktree = context && pythonWorktree(context)
  return context && worktree
    ? callRuntimeRpc<PythonEnvironmentChoices>(
        context.target,
        'python.environments',
        { worktree },
        { signal, timeoutMs: 8000 }
      )
    : Promise.resolve(null)
}

export async function selectPythonInterpreter(
  file: OpenFile,
  interpreter: string | null
): Promise<PythonEnvironmentSelection | null> {
  const context = pythonFileContext(file)
  const worktree = context && pythonWorktree(context)
  if (!context || !worktree) {
    return null
  }
  const selected = await callRuntimeRpc<PythonEnvironmentSelection>(
    context.target,
    'python.selectInterpreter',
    { worktree, interpreter },
    { timeoutMs: 8000 }
  )
  configurationChanged.dispatchEvent(new Event('change'))
  return selected
}

function pythonDocument(context: PythonFileContext, text: string) {
  const worktree = pythonWorktree(context)
  if (
    !worktree ||
    text.length > PYTHON_DOCUMENT_MAX_BYTES ||
    new TextEncoder().encode(text).byteLength > PYTHON_DOCUMENT_MAX_BYTES ||
    new TextEncoder().encode(JSON.stringify(text)).byteLength > 700 * 1024
  ) {
    return null
  }
  return { worktree, relativePath: context.relativePath, documentSession, text }
}

export function fetchPythonSemanticTokens(
  context: PythonFileContext,
  text: string,
  signal: AbortSignal
) {
  const params = pythonDocument(context, text)
  return params
    ? callRuntimeRpc<PythonSemanticTokens | null>(context.target, 'python.semanticTokens', params, {
        signal,
        timeoutMs: 18_000,
        background: true
      })
    : Promise.resolve(null)
}

export function fetchPythonDefinitions(
  context: PythonFileContext,
  text: string,
  line: number,
  character: number,
  signal: AbortSignal
) {
  const params = pythonDocument(context, text)
  return params
    ? callRuntimeRpc<PythonDefinition[] | null>(
        context.target,
        'python.definitions',
        { ...params, line, character },
        { signal, timeoutMs: 22_000 }
      )
    : Promise.resolve(null)
}
