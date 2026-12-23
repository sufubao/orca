import { GrowingByteBuffer } from '@orca/process-host/growing-byte-buffer'

const MAX_HEADER_BYTES = 1024
const MAX_MESSAGE_BYTES = 2 * 1024 * 1024

export type LspParams = Record<string, unknown>
type LspId = string | number | null
export type LspOutgoingMessage =
  | { method: string; params: LspParams; id?: number }
  | { id: LspId; result: unknown }
  | { id: LspId; error: { code: number; message: string } }

export function createLspFrameReader(onMessage: (message: unknown) => void) {
  const bytes = new GrowingByteBuffer()
  let bodyLength: number | undefined
  return (chunk: Buffer): void => {
    bytes.append(chunk)
    for (;;) {
      if (bodyLength === undefined) {
        let end = bytes.indexOfByte(10)
        while (end !== -1 && end < MAX_HEADER_BYTES) {
          const next = bytes.indexOfByte(10, end + 1)
          if (next === end + 2) {
            end = next
            break
          }
          end = next
        }
        if (end === -1) {
          if (bytes.byteLength > MAX_HEADER_BYTES) {
            throw new Error('Invalid language server header')
          }
          return
        }
        const header = bytes.takePrefixString(end + 1, 'ascii')
        const lengths = Array.from(header.matchAll(/^Content-Length: *(\d+)\r$/gim))
        bodyLength = Number(lengths[0]?.[1])
        if (
          end >= MAX_HEADER_BYTES ||
          !header.endsWith('\r\n\r\n') ||
          lengths.length !== 1 ||
          !Number.isSafeInteger(bodyLength) ||
          bodyLength < 1 ||
          bodyLength > MAX_MESSAGE_BYTES
        ) {
          throw new Error('Invalid language server frame')
        }
      }
      if (bytes.byteLength < bodyLength) {
        return
      }
      const message: unknown = JSON.parse(bytes.takePrefixString(bodyLength))
      bodyLength = undefined
      onMessage(message)
    }
  }
}

export function encodeLspFrame(message: LspOutgoingMessage): Buffer {
  const body = Buffer.from(JSON.stringify({ jsonrpc: '2.0', ...message }))
  return Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body])
}
