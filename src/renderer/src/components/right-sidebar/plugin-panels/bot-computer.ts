import { pluginPanelTabKey } from '../../../../../shared/plugins/frames/plugin-tab-key'

export const COMPUTER_TAB = pluginPanelTabKey('local.bot-computer', 'computer')
export const COMPUTER_OWNER = 'dd85634a-520b-4fce-9de3-ed387566e787'
export const COMPUTER_OPERATORS = new Set<string>([
  COMPUTER_OWNER,
  '39a7e55d-5b67-47da-b54c-1e4477cafb79'
])

export function isComputerOwnerBot(botId: string | null | undefined): boolean {
  return typeof botId === 'string' && COMPUTER_OPERATORS.has(botId)
}
