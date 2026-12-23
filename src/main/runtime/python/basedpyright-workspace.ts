import { basename } from 'node:path'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { waitForPromiseWithSignal } from '../../../shared/concurrency/abort-signal-reason'
import type { PythonSemanticTokens } from '../../../shared/rpc-contract/filesystem/python-language-params'
import { BasedpyrightStdio } from './basedpyright-stdio'
import { pythonDefinitionLibraryRoots } from './python-host-environments'

const MAX_OPEN_DOCUMENTS = 16
const MAX_SEMANTIC_TOKEN_VALUES = 125_000
const legendSchema = z.object({
  tokenTypes: z.array(z.string()).max(128),
  tokenModifiers: z.array(z.string()).max(32)
})
const initializeSchema = z.object({
  capabilities: z.object({
    semanticTokensProvider: z.object({ legend: legendSchema }).optional()
  })
})
const semanticSchema = z.object({
  data: z.array(z.number().int().min(0).max(0x7fffffff)).max(MAX_SEMANTIC_TOKEN_VALUES)
})

const positionSchema = z.object({
  line: z.number().int().min(0).max(10_000_000),
  character: z.number().int().min(0).max(10_000_000)
})
const rangeSchema = z.object({ start: positionSchema })
const locationSchema = z.union([
  z.object({ uri: z.string(), range: rangeSchema }),
  z.object({ targetUri: z.string(), targetSelectionRange: rangeSchema })
])

type Document = { text: string; version: number }

export class BasedpyrightWorkspace {
  private readonly rpc: BasedpyrightStdio
  private readonly ready: Promise<PythonSemanticTokens['legend'] | undefined>
  private readonly documents = new Map<string, Document>()
  private readonly program: string
  private libraries?: Promise<string[]>

  constructor(
    root: string,
    readonly interpreter: string,
    program: string,
    onClose: () => void
  ) {
    this.program = program
    const analysis = {
      diagnosticMode: 'openFilesOnly',
      autoImportCompletions: false,
      typeCheckingMode: 'off'
    }
    const settings = {
      python: { pythonPath: interpreter },
      basedpyright: { analysis },
      'basedpyright.analysis': analysis
    }
    this.rpc = new BasedpyrightStdio(program, homedir(), settings, onClose)
    const rootUri = pathToFileURL(root).href
    this.ready = this.rpc
      .request('initialize', {
        processId: process.pid,
        rootUri,
        workspaceFolders: [{ uri: rootUri, name: basename(root) }],
        capabilities: {
          general: { positionEncodings: ['utf-16'] },
          workspace: { configuration: true },
          textDocument: {
            semanticTokens: {
              requests: { full: true },
              tokenTypes: [],
              tokenModifiers: [],
              formats: ['relative']
            }
          }
        }
      })
      .then((reply) => {
        const { capabilities } = initializeSchema.parse(reply)
        this.rpc.notify('initialized', {})
        this.rpc.notify('workspace/didChangeConfiguration', { settings })
        return capabilities.semanticTokensProvider?.legend
      })
      .catch((error: unknown) => {
        this.rpc.dispose()
        throw error
      })
  }

  async semantics(
    path: string,
    text: string,
    signal?: AbortSignal
  ): Promise<PythonSemanticTokens | null> {
    const legend = await waitForPromiseWithSignal(this.ready, signal)
    if (!legend) {
      return null
    }
    const textDocument = this.syncDocument(path, text)
    const reply = await this.rpc.request(
      'textDocument/semanticTokens/full',
      { textDocument },
      signal
    )
    const parsed = semanticSchema.safeParse(reply)
    return parsed.success && parsed.data.data.length % 5 === 0
      ? { legend, data: parsed.data.data }
      : null
  }

  async definitions(
    path: string,
    text: string,
    position: z.infer<typeof positionSchema>,
    signal?: AbortSignal
  ): Promise<{ uri: string; line: number; character: number }[]> {
    await waitForPromiseWithSignal(this.ready, signal)
    const textDocument = this.syncDocument(path, text)
    const reply = await this.rpc.request(
      'textDocument/definition',
      { textDocument, position },
      signal
    )
    return (Array.isArray(reply) ? reply.slice(0, 8) : [reply]).flatMap((item) => {
      const parsed = locationSchema.safeParse(item)
      if (!parsed.success) {
        return []
      }
      const location = parsed.data
      return 'uri' in location
        ? [{ uri: location.uri, ...location.range.start }]
        : [{ uri: location.targetUri, ...location.targetSelectionRange.start }]
    })
  }

  libraryRoots(): Promise<string[]> {
    this.libraries ??= pythonDefinitionLibraryRoots(this.interpreter, this.program)
    return this.libraries
  }

  dispose(): void {
    this.rpc.dispose()
  }

  private syncDocument(path: string, text: string): { uri: string } {
    const uri = pathToFileURL(path).href
    const textDocument = { uri }
    const previous = this.documents.get(uri)
    if (previous) {
      this.documents.delete(uri)
    } else if (this.documents.size >= MAX_OPEN_DOCUMENTS) {
      const oldest = this.documents.keys().next().value!
      this.documents.delete(oldest)
      this.rpc.notify('textDocument/didClose', { textDocument: { uri: oldest } })
    }
    const version =
      previous && previous.text !== text ? previous.version + 1 : (previous?.version ?? 1)
    this.documents.set(uri, { text, version })
    if (!previous) {
      this.rpc.notify('textDocument/didOpen', {
        textDocument: { uri, text, languageId: 'python', version }
      })
    } else if (previous.text !== text) {
      this.rpc.notify('textDocument/didChange', {
        textDocument: { uri, version },
        contentChanges: [{ text }]
      })
    }
    return textDocument
  }
}
