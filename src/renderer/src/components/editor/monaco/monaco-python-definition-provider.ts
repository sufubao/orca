import type * as Monaco from 'monaco-editor'
import type { IDisposable } from 'monaco-editor'
import { URI } from 'monaco-editor/esm/vs/base/common/uri.js'
import { useAppStore } from '@/store/index'
import { scheduleEditorLineReveal } from '@/store/slices/editor/focus/editor-focus-reveal'
import { getEditorModelOwnerKey } from '../model-lifetime/identity/editor-model-owner'
import { toEditorModelUri } from '../model-lifetime/identity/editor-model-uri'
import { detectLanguage } from '../../../../../shared/editor-language/editor-language-detect'
import {
  PYTHON_FILE_PATH,
  type PythonDefinition
} from '../../../../../shared/rpc-contract/filesystem/python-language-params'
import { statUserOpenedPath } from '@/lib/files/access/user-opened-local-path'
import {
  fetchPythonDefinitions,
  pythonFileContext
} from '@/lib/editor/python/python-language-client'
import { RuntimeRpcCallError } from '@/runtime/rpc/calls/runtime-rpc-result'
import type { OpenFile } from '@/store/slices/editor/types/open-file'

type MonacoApi = Pick<typeof Monaco, 'editor' | 'languages'>

const PYTHON_SELECTOR: Monaco.languages.LanguageSelector = [
  'python',
  { pattern: '**/*.{py,pyi,pyw}' }
]

const pendingLspTargets = new Map<string, { origin: OpenFile; hit: PythonDefinition }>()
const MAX_PENDING_LSP_TARGETS = 64

export function pythonFileForModel(
  state: ReturnType<typeof useAppStore.getState>,
  model: Monaco.editor.ITextModel
) {
  const target = model.uri.toString()
  return state.openFiles.find(
    (file) =>
      file.mode === 'edit' &&
      PYTHON_FILE_PATH.test(file.filePath) &&
      toEditorModelUri(file.filePath, getEditorModelOwnerKey(file, state)) === target
  )
}

function rememberLspTarget(uriKey: string, origin: OpenFile, hit: PythonDefinition): void {
  pendingLspTargets.delete(uriKey)
  pendingLspTargets.set(uriKey, { origin, hit })
  if (pendingLspTargets.size > MAX_PENDING_LSP_TARGETS) {
    const oldest = pendingLspTargets.keys().next().value
    if (oldest !== undefined) {
      pendingLspTargets.delete(oldest)
    }
  }
}

function locationFor(
  origin: OpenFile,
  hit: PythonDefinition,
  symbolLength: number
): Monaco.languages.Location {
  const state = useAppStore.getState()
  const uriString = toEditorModelUri(hit.filePath, getEditorModelOwnerKey(origin, state))
  rememberLspTarget(uriString, origin, hit)
  return {
    uri: URI.parse(uriString),
    range: {
      startLineNumber: hit.line,
      startColumn: hit.column,
      endLineNumber: hit.line,
      endColumn: hit.column + Math.max(symbolLength, 1)
    }
  }
}

async function openLspTarget(
  origin: OpenFile,
  hit: PythonDefinition
): Promise<boolean> {
  const context = pythonFileContext(origin)
  if (!context) {
    return false
  }
  if (hit.grantId && context.target.kind === 'local') {
    await statUserOpenedPath(context, hit.filePath)
  }
  const opened = useAppStore.getState().openFile({
    filePath: hit.filePath,
    relativePath: hit.relativePath,
    worktreeId: origin.worktreeId,
    runtimeEnvironmentId: context.owner.environmentId,
    language: detectLanguage(hit.filePath),
    ...(hit.grantId ? { terminalArtifactGrantId: hit.grantId, readOnly: true } : {}),
    mode: 'edit'
  })
  const reveal = (fileId: string | undefined): void => {
    if (fileId) {
      scheduleEditorLineReveal(useAppStore.getState, hit.filePath, hit.line, hit.column, fileId)
    }
  }
  if (typeof opened === 'string') {
    reveal(opened)
  } else {
    void opened.then(reveal)
  }
  return true
}

export function installPythonDefinitionProvider(monaco: MonacoApi): IDisposable {
  const opener = monaco.editor.registerEditorOpener({
    openCodeEditor(source, resource) {
      const key = resource.toString()
      if (source.getModel()?.uri.toString() === key) {
        return false
      }
      const entry = pendingLspTargets.get(key)
      if (!entry) {
        return false
      }
      void openLspTarget(entry.origin, entry.hit).catch(() => {})
      return true
    }
  })

  const provider = monaco.languages.registerDefinitionProvider(PYTHON_SELECTOR, {
    async provideDefinition(model, position, token) {
      const controller = new AbortController()
      const cancellation = token.onCancellationRequested(() => controller.abort())
      try {
        const origin = pythonFileForModel(useAppStore.getState(), model)
        const context = origin ? pythonFileContext(origin) : null
        if (!origin || !context || token.isCancellationRequested) {
          return []
        }
        const symbol = model.getWordAtPosition(position)?.word ?? ''
        const hits = await fetchPythonDefinitions(
          context,
          model.getValue(),
          position.lineNumber - 1,
          position.column - 1,
          controller.signal
        ).catch((error: unknown) => {
          if (error instanceof RuntimeRpcCallError && error.code === 'method_not_found') {
            return null
          }
          throw error
        })
        if (!hits || hits.length === 0 || token.isCancellationRequested) {
          return []
        }
        return hits.map((hit) => locationFor(origin, hit, symbol.length))
      } catch {
        return []
      } finally {
        cancellation.dispose()
      }
    }
  })

  return {
    dispose: () => {
      opener.dispose()
      provider.dispose()
    }
  }
}
