import { Loader2, Trash2, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

export function ChatTranslationFormActions({
  busy,
  disabled,
  canSubmit,
  hasProvider,
  notice,
  onClearCache,
  onTest,
  onRemove
}: {
  busy: null | 'saving' | 'models' | 'testing' | 'clearing'
  disabled: boolean
  canSubmit: boolean
  hasProvider: boolean
  notice: string | null
  onClearCache: () => void
  onTest: () => void
  onRemove: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0 text-xs text-muted-foreground">
        {notice ? <span role="status">{notice}</span> : null}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onClearCache}>
          <Trash2 className="size-3.5" />
          {t('settings.chat.translation.clearCache', 'Clear cache')}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !canSubmit}
          onClick={onTest}
        >
          {busy === 'testing' ? (
            <Loader2 className="size-3.5 motion-safe:animate-spin" />
          ) : (
            <Zap className="size-3.5" />
          )}
          {t('settings.chat.translation.test', 'Test')}
        </Button>
        {hasProvider ? (
          <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onRemove}>
            {t('settings.chat.translation.remove', 'Remove')}
          </Button>
        ) : null}
        <Button type="submit" size="sm" disabled={disabled || !canSubmit}>
          {t('settings.chat.translation.save', 'Save')}
        </Button>
      </div>
    </div>
  )
}
