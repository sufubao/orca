import { describe, expect, it } from 'vitest'
import { createLspFrameReader, encodeLspFrame } from './lsp-stdio-frames'

describe('language server stdio', () => {
  it('reassembles byte-split UTF-8 frames and refuses an oversized body', () => {
    const messages: unknown[] = []
    const read = createLspFrameReader((message) => messages.push(message))
    const frames = Buffer.concat([
      encodeLspFrame({ id: 1, result: '路径🐍' }),
      encodeLspFrame({ id: 2, result: null })
    ])
    for (const byte of frames) {
      read(Buffer.from([byte]))
    }
    expect(messages).toEqual([
      { jsonrpc: '2.0', id: 1, result: '路径🐍' },
      { jsonrpc: '2.0', id: 2, result: null }
    ])
    expect(() => read(Buffer.from('Content-Length: 99999999\r\n\r\n'))).toThrow(
      'Invalid language server frame'
    )
  })
})
