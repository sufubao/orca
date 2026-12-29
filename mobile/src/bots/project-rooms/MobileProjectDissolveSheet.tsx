import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native'
import { AlertTriangle, Check, ChevronDown, ChevronRight } from 'lucide-react-native'
import type {
  ProjectCloneDissolveDecision,
  ProjectCloneDissolvePreviewItem,
  ProjectDissolvePreview
} from '../../../../src/shared/bots/project-rooms/project-room-types'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { pressedStyle, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import {
  dissolveMobileProject,
  previewMobileProjectDissolve
} from './mobile-project-room-operations'

type RowChoice = {
  merge: boolean
  autoCommitDirty: boolean
  allowProtected: boolean
  expanded: boolean
}

export function MobileProjectDissolveSheet({
  visible,
  onClose,
  client,
  groupId,
  onDissolved
}: {
  visible: boolean
  onClose: () => void
  client: RpcClient
  groupId: string
  onDissolved?: (mode: 'archive' | 'delete') => void
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const [preview, setPreview] = useState<ProjectDissolvePreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState<'archive' | 'delete'>('archive')
  const [error, setError] = useState<string | null>(null)
  const [choices, setChoices] = useState<Record<string, RowChoice>>({})

  useEffect(() => {
    if (!visible) {
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    void previewMobileProjectDissolve(client, groupId)
      .then((data) => {
        if (cancelled) {
          return
        }
        setPreview(data)
        const next: Record<string, RowChoice> = {}
        for (const clone of data.clones) {
          const hasChanges = clone.aheadCommits > 0 || clone.dirty
          next[clone.botId] = {
            merge: hasChanges && !clone.hasProtectedChanges,
            autoCommitDirty: clone.dirty,
            allowProtected: false,
            expanded: hasChanges
          }
        }
        setChoices(next)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err))
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [visible, client, groupId])

  const patchChoice = (botId: string, patch: Partial<RowChoice>) => {
    setChoices((prev) => ({
      ...prev,
      [botId]: {
        ...(prev[botId] ?? {
          merge: false,
          autoCommitDirty: false,
          allowProtected: false,
          expanded: false
        }),
        ...patch
      }
    }))
  }

  const handleConfirm = async () => {
    if (!preview || submitting) {
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const decisions: ProjectCloneDissolveDecision[] = preview.clones.map((clone) => {
        const c = choices[clone.botId]
        const hasChanges = clone.aheadCommits > 0 || clone.dirty
        const shouldMerge = Boolean(c?.merge && hasChanges)
        return {
          botId: clone.botId,
          action: shouldMerge ? 'merge' : 'discard',
          autoCommitDirty: shouldMerge ? Boolean(c?.autoCommitDirty) : false,
          allowProtected: shouldMerge ? Boolean(c?.allowProtected) : false
        }
      })
      const res = await dissolveMobileProject(client, { groupId, mode, decisions })
      const blocked = res.outcomes.filter((o) => o.blockedByProtected)
      const failed = res.outcomes.filter((o) => o.error)
      if (blocked.length > 0) {
        setError(`${blocked.map((b) => b.botName).join('、')} 含受保护文件改动，请勾选确认后再合并`)
        return
      }
      if (failed.length > 0) {
        setError(failed.map((f) => `${f.botName}: ${f.error}`).join('；'))
        return
      }
      onClose()
      onDissolved?.(mode)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  const renderClone = (clone: ProjectCloneDissolvePreviewItem) => {
    const c = choices[clone.botId] ?? {
      merge: false,
      autoCommitDirty: false,
      allowProtected: false,
      expanded: false
    }
    const hasChanges = clone.aheadCommits > 0 || clone.dirty
    return (
      <View key={clone.botId} style={[styles.card, !hasChanges && styles.cardMuted]}>
        <View style={styles.rowBetween}>
          <Pressable
            disabled={!hasChanges}
            onPress={() => patchChoice(clone.botId, { merge: !c.merge })}
            style={styles.checkRow}
          >
            <View style={[styles.checkbox, hasChanges && c.merge && styles.checkboxOn]}>
              {hasChanges && c.merge ? <Check size={12} color={colors.onAccent} /> : null}
            </View>
            <View style={styles.flex1}>
              <Text style={styles.botName}>{clone.botName}</Text>
              <Text style={styles.branchText} numberOfLines={1}>
                {clone.branch}
              </Text>
            </View>
          </Pressable>
          {hasChanges ? (
            <Pressable
              onPress={() => patchChoice(clone.botId, { expanded: !c.expanded })}
              style={styles.expandBtn}
            >
              {c.expanded ? (
                <ChevronDown size={16} color={colors.textSecondary} />
              ) : (
                <ChevronRight size={16} color={colors.textSecondary} />
              )}
            </Pressable>
          ) : (
            <Text style={styles.badgeMuted}>无新经验</Text>
          )}
        </View>

        {hasChanges && c.merge && clone.dirty ? (
          <Pressable
            onPress={() => patchChoice(clone.botId, { autoCommitDirty: !c.autoCommitDirty })}
            style={styles.subToggle}
          >
            <View style={[styles.checkboxSm, c.autoCommitDirty && styles.checkboxOn]}>
              {c.autoCommitDirty ? <Check size={10} color={colors.onAccent} /> : null}
            </View>
            <Text style={styles.subText}>
              自动提交 {clone.dirtyFiles.length} 个未保存文件为经验
            </Text>
          </Pressable>
        ) : null}

        {hasChanges && c.merge && clone.hasProtectedChanges ? (
          <Pressable
            onPress={() => patchChoice(clone.botId, { allowProtected: !c.allowProtected })}
            style={styles.subToggle}
          >
            <View style={[styles.checkboxSm, c.allowProtected && styles.checkboxWarn]}>
              {c.allowProtected ? <Check size={10} color={colors.onAccent} /> : null}
            </View>
            <AlertTriangle size={12} color={colors.statusAmberText} />
            <Text style={styles.warnText}>允许合并 SOUL.md / skills 受保护改动</Text>
          </Pressable>
        ) : null}

        {hasChanges && c.expanded && clone.diff ? (
          <ScrollView horizontal style={styles.diffBox}>
            <View>
              {clone.diff
                .split('\n')
                .slice(0, 60)
                .map((line, i) => (
                  <Text
                    key={i}
                    style={[
                      styles.diffLine,
                      line.startsWith('+') && !line.startsWith('+++') && styles.diffAdd,
                      line.startsWith('-') && !line.startsWith('---') && styles.diffDel,
                      line.startsWith('@@') && styles.diffHdr
                    ]}
                  >
                    {line || ' '}
                  </Text>
                ))}
            </View>
          </ScrollView>
        ) : null}
      </View>
    )
  }

  return (
    <BottomDrawer visible={visible} onClose={onClose} fillAvailable contentScrollable>
      <SheetHeader
        title={preview ? `解散/归档 · ${preview.groupName}` : '解散 / 归档项目群'}
        onClose={onClose}
      />
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.textMuted} />
            <Text style={styles.subText}>正在扫描分身 worktree 经验差异…</Text>
          </View>
        ) : preview ? (
          preview.clones.map(renderClone)
        ) : null}

        <View style={styles.modeRow}>
          <Pressable
            onPress={() => setMode('archive')}
            style={[styles.modeBtn, mode === 'archive' && styles.modeBtnActive]}
          >
            <Text style={[styles.modeText, mode === 'archive' && styles.modeTextActive]}>
              归档入库存台（可重开）
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('delete')}
            style={[styles.modeBtn, mode === 'delete' && styles.modeBtnDanger]}
          >
            <Text style={[styles.modeText, mode === 'delete' && styles.modeTextDanger]}>
              彻底删除
            </Text>
          </Pressable>
        </View>

        <Pressable
          disabled={loading || submitting || !preview}
          onPress={() => void handleConfirm()}
          style={({ pressed }) => [
            styles.confirmBtn,
            mode === 'delete' && styles.confirmDanger,
            pressed && pressedStyle,
            (loading || submitting || !preview) && styles.disabled
          ]}
        >
          <Text style={styles.confirmText}>
            {submitting
              ? '处理中…'
              : mode === 'delete'
                ? '回流勾选经验并彻底删除'
                : '回流勾选经验并归档项目群'}
          </Text>
        </Pressable>
      </ScrollView>
    </BottomDrawer>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  body: { flex: 1 },
  bodyContent: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xl },
  center: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  errorText: { color: colors.statusRed, fontSize: 12 },
  card: {
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.sheetGroup,
    padding: spacing.sm,
    gap: spacing.xs
  },
  cardMuted: { opacity: 0.65 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs
  },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  flex1: { flex: 1 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: radii.mark,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkboxSm: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkboxOn: { backgroundColor: colors.accentBlue, borderColor: colors.accentBlue },
  checkboxWarn: { backgroundColor: colors.statusAmberText, borderColor: colors.statusAmberText },
  botName: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  branchText: { color: colors.textMuted, fontSize: 11 },
  badgeMuted: { color: colors.textMuted, fontSize: 11 },
  expandBtn: { padding: 4 },
  subToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 26 },
  subText: { color: colors.textSecondary, fontSize: 12 },
  warnText: { color: colors.statusAmberText, fontSize: 12, flex: 1 },
  diffBox: {
    maxHeight: 160,
    borderRadius: radii.tile,
    backgroundColor: colors.bgBase,
    padding: spacing.xs
  },
  diffLine: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  diffAdd: { color: colors.agentDone },
  diffDel: { color: colors.statusRed },
  diffHdr: { color: colors.accentBlue },
  modeRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radii.tile,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center'
  },
  modeBtnActive: { borderColor: colors.accentBlue, backgroundColor: colors.skillTokenSurface },
  modeBtnDanger: { borderColor: colors.statusRed, backgroundColor: colors.failedLabelFill },
  modeText: { color: colors.textSecondary, fontSize: 12, fontWeight: '500' },
  modeTextActive: { color: colors.textPrimary },
  modeTextDanger: { color: colors.failedLabelText },
  confirmBtn: {
    marginTop: spacing.xs,
    borderRadius: radii.control,
    backgroundColor: colors.accentBlue,
    paddingVertical: 11,
    alignItems: 'center'
  },
  confirmDanger: { backgroundColor: colors.statusRed },
  confirmText: { color: colors.onAccent, fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.5 }
}))
