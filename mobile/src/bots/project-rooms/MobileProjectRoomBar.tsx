import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Archive, GitBranch, RefreshCw, RotateCcw } from 'lucide-react-native'
import type {
  ProjectRoomStatus,
  ProjectRoomSummary
} from '../../../../src/shared/bots/project-rooms/project-room-types'
import { pressedStyle, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import {
  listMobileProjects,
  reopenMobileProject,
  subscribeMobileProjectRooms,
  syncMobileProjectFromMain,
  updateMobileProjectStatus
} from './mobile-project-room-operations'
import { MobileProjectDissolveSheet } from './MobileProjectDissolveSheet'

const STATUS_LABELS: Record<ProjectRoomStatus, string> = {
  active: '施工中',
  review: '待验收',
  shipped: '已上线',
  archived: '已归档'
}

const NEXT_STATUS: Record<Exclude<ProjectRoomStatus, 'archived'>, ProjectRoomStatus> = {
  active: 'review',
  review: 'shipped',
  shipped: 'active'
}

/** Compact in-room strip showing Project Room phase, worktree clones, Sync main, and Dissolve/Archive. */
export function MobileProjectRoomBar({
  client,
  groupId,
  connected
}: {
  client: RpcClient
  groupId: string
  connected: boolean
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const [project, setProject] = useState<ProjectRoomSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [dissolveOpen, setDissolveOpen] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => subscribeMobileProjectRooms(() => setTick((n) => n + 1)), [])

  useEffect(() => {
    if (!connected) {
      return
    }
    let cancelled = false
    void listMobileProjects(client, true)
      .then((projects) => {
        if (!cancelled) {
          setProject(projects.find((p) => p.groupId === groupId) ?? null)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProject(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [client, groupId, connected, tick])

  if (!project) {
    return null
  }

  const liveCount = project.memberClones.filter((c) => c.state === 'live').length

  const handleCycleStatus = async () => {
    if (busy || project.status === 'archived') {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await updateMobileProjectStatus(client, groupId, NEXT_STATUS[project.status])
    } finally {
      setBusy(false)
    }
  }

  const handleSync = async () => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const results = await syncMobileProjectFromMain(client, groupId)
      const failed = results.filter((r) => !r.synced)
      const updated = results.filter((r) => r.synced && !r.upToDate)
      setNotice(
        failed.length > 0
          ? `同步受阻：${failed.map((f) => f.botName).join('、')}`
          : updated.length > 0
            ? `已同步主脑至 ${updated.length} 个分身`
            : '分身已是最新主脑'
      )
    } catch (err) {
      setNotice(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const handleReopen = async () => {
    if (busy) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await reopenMobileProject(client, groupId)
      setNotice('已重新激活并切出新分身')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <View style={styles.bar}>
        {project.status === 'archived' ? (
          <Pressable
            disabled={busy || !connected}
            onPress={() => void handleReopen()}
            style={({ pressed }) => [styles.pill, pressed && pressedStyle]}
          >
            <RotateCcw size={12} color={colors.textPrimary} />
            <Text style={styles.pillText}>{busy ? '激活中…' : '重新激活项目群'}</Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              disabled={busy || !connected}
              onPress={() => void handleCycleStatus()}
              style={({ pressed }) => [styles.pill, pressed && pressedStyle]}
            >
              <View
                style={[
                  styles.dot,
                  project.status === 'active'
                    ? styles.dotGreen
                    : project.status === 'review'
                      ? styles.dotAmber
                      : styles.dotBlue
                ]}
              />
              <Text style={styles.pillText}>{STATUS_LABELS[project.status]}</Text>
            </Pressable>

            <View style={styles.metaChip}>
              <GitBranch size={11} color={colors.textSecondary} />
              <Text style={styles.metaText}>
                {liveCount} 分身
                {project.pendingLearningCount > 0 ? ` · +${project.pendingLearningCount}` : ''}
              </Text>
            </View>

            <View style={styles.spacer} />

            <Pressable
              disabled={busy || !connected}
              onPress={() => void handleSync()}
              style={({ pressed }) => [styles.pill, pressed && pressedStyle]}
            >
              <RefreshCw size={12} color={colors.textPrimary} />
              <Text style={styles.pillText}>同步主脑</Text>
            </Pressable>

            <Pressable
              disabled={busy || !connected}
              onPress={() => setDissolveOpen(true)}
              style={({ pressed }) => [styles.pill, pressed && pressedStyle]}
            >
              <Archive size={12} color={colors.textPrimary} />
              <Text style={styles.pillText}>归档</Text>
            </Pressable>
          </>
        )}
      </View>
      {notice ? (
        <View style={styles.noticeBar}>
          <Text style={styles.noticeText} numberOfLines={1}>
            {notice}
          </Text>
        </View>
      ) : null}

      <MobileProjectDissolveSheet
        visible={dissolveOpen}
        onClose={() => setDissolveOpen(false)}
        client={client}
        groupId={groupId}
      />
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.bgPanel
  },
  spacer: { flex: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radii.tile,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgRaised,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  pillText: { color: colors.textPrimary, fontSize: 11, fontWeight: '500' },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  metaText: { color: colors.textSecondary, fontSize: 11 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotGreen: { backgroundColor: colors.agentDone },
  dotAmber: { backgroundColor: colors.statusAmberText },
  dotBlue: { backgroundColor: colors.accentBlue },
  noticeBar: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: colors.bgRaised,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle
  },
  noticeText: { color: colors.textSecondary, fontSize: 12 }
}))
