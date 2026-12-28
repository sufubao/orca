import { createTheme, type Theme } from '@openuidev/react-ui'
import { openuiChatLibrary, openuiLibrary } from '@openuidev/react-ui/genui-lib'

// Combine general and chat libraries so both Stack/Modal and FollowUpBlock/SectionBlock render cleanly.
export const orcaOpenUiLibrary = openuiLibrary.extend({
  components: {
    add: [
      openuiChatLibrary.components.FollowUpBlock,
      openuiChatLibrary.components.FollowUpItem,
      openuiChatLibrary.components.SectionBlock,
      openuiChatLibrary.components.SectionItem
    ]
  }
})

const ORCA_OPENUI_FONT_SANS =
  '"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
const ORCA_OPENUI_FONT_MONO =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'

const SHARED_FONT_OVERRIDES: Partial<Theme> = {
  fontBody: ORCA_OPENUI_FONT_SANS,
  fontHeading: ORCA_OPENUI_FONT_SANS,
  fontLabel: ORCA_OPENUI_FONT_SANS,
  fontNumbers: ORCA_OPENUI_FONT_SANS,
  fontCode: ORCA_OPENUI_FONT_MONO
}

export const ORCA_OPENUI_LIGHT_THEME = createTheme(SHARED_FONT_OVERRIDES)

export const ORCA_OPENUI_DARK_THEME = createTheme(SHARED_FONT_OVERRIDES)
