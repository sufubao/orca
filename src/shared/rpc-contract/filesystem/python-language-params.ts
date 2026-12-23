import { z } from 'zod'
import { WorktreeSelector } from './files-target-params'

export const PYTHON_FILE_PATH = /\.py[wi]?$/i
export const PYTHON_DOCUMENT_MAX_BYTES = 256 * 1024

export const PythonInterpreterSelect = WorktreeSelector.extend({
  interpreter: z.string().min(1).max(4096).nullable()
})

export const PythonDocumentQuery = WorktreeSelector.extend({
  relativePath: z.string().min(1).max(4096).regex(PYTHON_FILE_PATH),
  text: z.string().max(PYTHON_DOCUMENT_MAX_BYTES),
  documentSession: z.uuid()
})

export const PythonDefinitionQuery = PythonDocumentQuery.extend({
  line: z.number().int().nonnegative(),
  character: z.number().int().nonnegative()
})

export type PythonEnvironmentSelection = {
  available: boolean
  interpreter: string | null
}

export type PythonEnvironmentChoices = PythonEnvironmentSelection & {
  interpreters: { path: string; name: string; version?: string }[]
}

export type PythonSemanticTokens = {
  legend: { tokenTypes: string[]; tokenModifiers: string[] }
  data: number[]
}

export type PythonDefinition = {
  filePath: string
  relativePath: string
  grantId?: string
  line: number
  column: number
}
