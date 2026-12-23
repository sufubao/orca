import { useEffect, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate } from '@/i18n/use-translate'
import { basename } from '@/lib/path'
import {
  listPythonInterpreters,
  selectPythonInterpreter
} from '@/lib/editor/python/python-language-client'
import type { OpenFile } from '@/store/slices/editor/types/open-file'
import type { PythonEnvironmentChoices } from '../../../../../../shared/rpc-contract/filesystem/python-language-params'

export function PythonInterpreterPicker({ file }: { file: OpenFile }) {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const [choices, setChoices] = useState<PythonEnvironmentChoices | null>(null)
  const [path, setPath] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<'list' | 'select' | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    void listPythonInterpreters(file, controller.signal)
      .then((updated) => {
        if (!controller.signal.aborted) {
          setChoices(updated)
          setError(updated ? null : 'list')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('list')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [file, open])

  async function choose(interpreter: string | null): Promise<void> {
    setSaving(true)
    setError(null)
    try {
      const result = await selectPythonInterpreter(file, interpreter)
      if (!result) {
        setError('select')
        return
      }
      setChoices((current) => current && { ...current, ...result })
      setPath('')
      setOpen(false)
    } catch {
      setError('select')
    } finally {
      setSaving(false)
    }
  }

  const pickerLabel = t('components.editor.python.interpreter', 'Python interpreter')
  const selected = choices?.interpreter
  const selectedName =
    choices?.interpreters.find((item) => item.path === selected)?.name ??
    (selected ? basename(selected) : undefined)
  const ready = choices?.available && !loading && !saving && error !== 'list'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          className="max-w-36 shrink-0"
          aria-label={pickerLabel}
          title={selected ?? pickerLabel}
        >
          <span className="truncate">
            {selectedName ?? t('components.editor.python.language', 'Python')}
          </span>
          <ChevronDown className="size-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <div className="flex min-h-6 items-center justify-between px-1 text-xs font-medium">
          {pickerLabel}
          {(loading || saving) && <LoadingSpinner className="size-4" />}
        </div>
        {error === 'list' ? (
          <p className="p-1 text-xs text-muted-foreground">
            {t(
              'components.editor.python.hostUnavailable',
              'Python environments are unavailable on this Orca host.'
            )}
          </p>
        ) : choices && !choices.available ? (
          <p className="p-1 text-xs text-muted-foreground">
            {t(
              'components.editor.python.serverUnavailable',
              'Install basedpyright on this workspace’s host.'
            )}
          </p>
        ) : choices ? (
          <>
            <div className="scrollbar-sleek max-h-48 overflow-y-auto">
              {choices.interpreters.map((entry) => (
                <Button
                  key={entry.path}
                  variant="ghost"
                  size="sm"
                  className="h-auto w-full justify-start text-left"
                  title={entry.path}
                  aria-pressed={selected === entry.path}
                  disabled={!ready}
                  onClick={() => void choose(entry.path)}
                >
                  <Check className={selected === entry.path ? 'size-4' : 'size-4 opacity-0'} />
                  <span className="min-w-0">
                    <span className="block truncate">{entry.name}</span>
                    <span className="block truncate font-mono text-xs text-muted-foreground">
                      {entry.path}
                    </span>
                  </span>
                </Button>
              ))}
            </div>
            <form
              className="mt-2 flex items-center gap-1"
              onSubmit={(event) => {
                event.preventDefault()
                if (ready && path.trim()) {
                  void choose(path.trim())
                }
              }}
            >
              <Input
                className="min-w-0"
                variant="code"
                aria-label={t(
                  'components.editor.python.interpreterPath',
                  'Python executable path on host'
                )}
                placeholder={t(
                  'components.editor.python.interpreterPath',
                  'Python executable path on host'
                )}
                value={path}
                disabled={!ready}
                onChange={(event) => setPath(event.target.value)}
              />
              <Button size="sm" type="submit" disabled={!ready || !path.trim()}>
                {t('components.editor.python.useInterpreter', 'Use path')}
              </Button>
            </form>
            {selected && (
              <Button
                variant="ghost"
                size="xs"
                className="mt-1"
                disabled={!ready}
                onClick={() => void choose(null)}
              >
                {t(
                  'components.editor.python.disableLanguageService',
                  'Disable Python language service'
                )}
              </Button>
            )}
            {error === 'select' && (
              <p role="alert" className="p-1 text-xs text-destructive">
                {t(
                  'components.editor.python.selectionFailed',
                  'Could not select that interpreter. Check the executable path on the host.'
                )}
              </p>
            )}
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
