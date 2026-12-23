import { spawnProcess } from '@orca/process-host'
import { signalProcessTree } from '@orca/process-host/process-tree-termination'
import {
  abortSignalReason,
  throwIfSignalAborted
} from '../../../shared/concurrency/abort-signal-reason'
import {
  createLspFrameReader,
  encodeLspFrame,
  type LspOutgoingMessage,
  type LspParams
} from './lsp-stdio-frames'

const REQUEST_TIMEOUT_MS = 15_000
const MAX_PENDING_REQUESTS = 12

type PendingRequest = (error: Error | null, result?: unknown) => void
type Configuration = Readonly<Record<string, unknown>>

export class BasedpyrightStdio {
  private readonly child
  private readonly pending = new Map<number, PendingRequest>()
  private sequence = 0
  private closed = false

  constructor(
    program: string,
    cwd: string,
    private readonly settings: Configuration,
    onClose: () => void
  ) {
    this.child = spawnProcess({
      program,
      args: ['--stdio'],
      cwd,
      detached: process.platform !== 'win32'
    })
    const read = createLspFrameReader((message) => this.receive(message))
    this.child.stdout.on('data', (chunk: Buffer) => {
      try {
        read(chunk)
      } catch {
        this.dispose()
      }
    })
    for (const stream of [this.child.stdin, this.child.stdout, this.child.stderr]) {
      stream.on('error', () => this.dispose())
    }
    this.child.stderr.resume()
    this.child.once('error', () => this.dispose())
    this.child.once('close', () => {
      this.rejectPending()
      onClose()
    })
  }

  request(method: string, params: LspParams, signal?: AbortSignal): Promise<unknown> {
    throwIfSignalAborted(signal)
    if (this.closed || this.pending.size >= MAX_PENDING_REQUESTS) {
      return Promise.reject(new Error('python_language_server_unavailable'))
    }
    const id = ++this.sequence
    return new Promise((resolve, reject) => {
      const settle: PendingRequest = (error, result) => {
        this.pending.delete(id)
        clearTimeout(timeout)
        signal?.removeEventListener('abort', abort)
        if (error) {
          reject(error)
        } else {
          resolve(result)
        }
      }
      const abort = (): void => {
        settle(abortSignalReason(signal!))
        this.notify('$/cancelRequest', { id })
      }
      const timeout = setTimeout(() => {
        settle(new Error('python_language_server_timeout'))
        this.dispose()
      }, REQUEST_TIMEOUT_MS)
      signal?.addEventListener('abort', abort, { once: true })
      this.pending.set(id, settle)
      this.send({ method, params, id })
    })
  }

  notify(method: string, params: LspParams): void {
    this.send({ method, params })
  }

  dispose(): void {
    if (!this.closed) {
      this.rejectPending()
      this.child.stdin.end()
      void signalProcessTree(this.child, 'SIGKILL').catch(() => {})
    }
  }

  private rejectPending(): void {
    this.closed = true
    for (const settle of this.pending.values()) {
      settle(new Error('python_language_server_stopped'))
    }
  }

  private send(message: LspOutgoingMessage): void {
    if (!this.closed) {
      this.child.stdin.write(encodeLspFrame(message))
    }
  }

  private receive(message: unknown): void {
    if (typeof message !== 'object' || message === null || !('id' in message)) {
      return
    }
    const id = message.id
    if (id !== null && typeof id !== 'number' && typeof id !== 'string') {
      return
    }
    if ('method' in message) {
      const params = 'params' in message ? message.params : undefined
      if (
        message.method === 'workspace/configuration' &&
        params &&
        typeof params === 'object' &&
        'items' in params &&
        Array.isArray(params.items)
      ) {
        const result = params.items.map((item: { section?: string } | null) =>
          item?.section && Object.hasOwn(this.settings, item.section)
            ? this.settings[item.section]
            : null
        )
        this.send({ id, result })
      } else if (message.method === 'client/registerCapability') {
        this.send({ id, result: null })
      } else {
        this.send({ id, error: { code: -32601, message: 'Method unavailable' } })
      }
      return
    }
    if (typeof id === 'number') {
      const error = 'error' in message ? new Error('python_language_server_request_failed') : null
      this.pending.get(id)?.(error, 'result' in message ? message.result : undefined)
    }
  }
}
