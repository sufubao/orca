import { defineMethod } from '../../core'
import { WorktreeSelector } from '../../../../../shared/rpc-contract/filesystem/files-target-params'
import {
  PythonDefinitionQuery,
  PythonDocumentQuery,
  PythonInterpreterSelect
} from '../../../../../shared/rpc-contract/filesystem/python-language-params'

export const PYTHON_LANGUAGE_METHODS = [
  defineMethod({
    name: 'python.environments',
    permission: 'workspace',
    share: 'not-shared',
    params: WorktreeSelector,
    handler: async ({ worktree }, { runtime }) => runtime.pythonLanguage.environments(worktree)
  }),
  defineMethod({
    name: 'python.selectInterpreter',
    permission: 'workspace',
    share: 'not-shared',
    params: PythonInterpreterSelect,
    handler: async ({ worktree, interpreter }, { runtime }) =>
      runtime.pythonLanguage.selectInterpreter(worktree, interpreter)
  }),
  defineMethod({
    name: 'python.semanticTokens',
    permission: 'workspace',
    share: 'not-shared',
    params: PythonDocumentQuery,
    handler: async (params, { runtime, clientId, signal }) =>
      runtime.pythonLanguage.semanticTokens(params, { clientId, signal })
  }),
  defineMethod({
    name: 'python.definitions',
    permission: 'workspace',
    share: 'not-shared',
    params: PythonDefinitionQuery,
    handler: async (params, { runtime, clientId, signal }) =>
      runtime.pythonLanguage.definitions(params, { clientId, signal })
  })
]
