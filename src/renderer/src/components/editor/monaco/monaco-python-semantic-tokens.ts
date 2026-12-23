import type * as Monaco from 'monaco-editor'
import { useAppStore } from '@/store/index'
import {
  fetchPythonSemanticTokens,
  onPythonInterpreterChanged,
  pythonFileContext
} from '@/lib/editor/python/python-language-client'
import type { PythonSemanticTokens } from '../../../../../shared/rpc-contract/filesystem/python-language-params'
import { pythonFileForModel } from './monaco-python-definition-provider'

const monacoTypeByLspType = new Map([
  ['namespace', 'type.namespace'],
  ['class', 'type.class'],
  ['enum', 'type'],
  ['interface', 'type'],
  ['struct', 'type'],
  ['type', 'type'],
  ['typeParameter', 'type.parameter'],
  ['parameter', 'variable.parameter'],
  ['function', 'function'],
  ['method', 'function'],
  ['enumMember', 'constant'],
  ['decorator', 'annotation']
])
const tokenTypes = [...new Set([...monacoTypeByLspType.values(), 'constant'])]

export function toMonacoPythonTokens({ data, legend }: PythonSemanticTokens): Uint32Array {
  const mapped: number[] = []
  let previousLine = 0
  let previousColumn = 0
  let line = 0
  let column = 0
  const readonlyIndex = legend.tokenModifiers.indexOf('readonly')
  for (let index = 0; index < data.length; index += 5) {
    const [deltaLine, deltaColumn, length, typeIndex, modifiers] = data.slice(index, index + 5)
    line += deltaLine
    column = deltaLine ? deltaColumn : column + deltaColumn
    const type = legend.tokenTypes[typeIndex]
    const readOnly = readonlyIndex !== -1 && (modifiers & (1 << readonlyIndex)) !== 0
    const mappedType = type === 'variable' && readOnly ? 'constant' : monacoTypeByLspType.get(type)
    if (mappedType && length > 0) {
      mapped.push(
        line - previousLine,
        line === previousLine ? column - previousColumn : column,
        length,
        tokenTypes.indexOf(mappedType),
        0
      )
      previousLine = line
      previousColumn = column
    }
  }
  return Uint32Array.from(mapped)
}

export function installPythonSemanticTokens(monaco: Pick<typeof Monaco, 'languages'>) {
  return monaco.languages.registerDocumentSemanticTokensProvider('python', {
    onDidChange: onPythonInterpreterChanged,
    getLegend: () => ({ tokenTypes, tokenModifiers: [] }),
    async provideDocumentSemanticTokens(model, _lastResultId, token) {
      const controller = new AbortController()
      const cancellation = token.onCancellationRequested(() => controller.abort())
      try {
        const file = pythonFileForModel(useAppStore.getState(), model)
        const context = file && pythonFileContext(file)
        if (!context || token.isCancellationRequested) {
          return null
        }
        const version = model.getVersionId()
        const tokens = await fetchPythonSemanticTokens(context, model.getValue(), controller.signal)
        return tokens && !token.isCancellationRequested && model.getVersionId() === version
          ? { data: toMonacoPythonTokens(tokens) }
          : null
      } catch {
        return null
      } finally {
        cancellation.dispose()
      }
    },
    releaseDocumentSemanticTokens: () => {}
  })
}
