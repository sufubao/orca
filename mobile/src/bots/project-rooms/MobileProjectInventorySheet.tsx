import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { Archive, GitBranch, Package, RotateCcw } from 'lucide-react-native'
import {
  filterProjectRoomSummaries,
  type ProjectRoomStatus
} from '../../../../src/shared/bots/project-rooms/project-room-types'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import { pressedStyle, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { botGroupRouteHref } from '../bot-group-room-host'
import {
  reopenMobileProject,
  updateMobileProjectStatus,
  type MobileProjectRoomEntry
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

export function MobileProjectInventoryBanner({
  count,
  reviewCount,
  onPress
}: {
  count: number
  reviewCount: number
  onPress: () => void
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  if (count === 0) {
    return null
  }
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.banner, pressed && pressedStyle]}>
      <View style={styles.bannerLeft}>
        <Package size={15} color={colors.accentBlue} />
        <Text style={styles.bannerTitle}>项目库存台</Text>
      </View>
      <View style={styles.bannerRight}>
        {reviewCount > 0 ? <Text style={styles.bannerReview}>{reviewCount} 待验</Text> : null}
        <Text style={styles.bannerCount}>{count}</Text>
      </View>
    </Pressable>
  )
}

export function MobileProjectInventorySheet({
  visible,
  onClose,
  entries,
  onNavigateRoom
}: {
  visible: boolean
  onClose: () => void
  entries: readonly MobileProjectRoomEntry[]
  onNavigateRoom: (href: string) => void
}) {
  const colors = useMobileColors()
  const styles = useThemedStyles(stylesSheet)
  const [statusFilter, setStatusFilter] = useState<ProjectRoomStatus | 'all'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [dissolving, setDissolving] = useState<MobileProjectRoomEntry | null>(null)

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const e of entries) {
      if (e.summary.category) {
        set.add(e.summary.category)
      }
    }
    return [...set].sort()
  }, [entries])

  const counts = useMemo(() => {
    const acc: Record<ProjectRoomStatus | 'all', number> = {
      all: entries.length,
      active: 0,
      review: 0,
      shipped: 0,
      archived: 0
    }
    for (const e of entries) {
      acc[e.summary.status]++
    }
    return acc
  }, [entries])

  const filtered = useMemo(() => {
    const matched = new Set(
      filterProjectRoomSummaries(
        entries.map((e) => e.summary),
        { status: statusFilter, category: categoryFilter, query }
      ).map((s) => `${s.hostId}:${s.groupId}`)
    )
    return entries.filter((e) => matched.has(`${e.summary.hostId}:${e.summary.groupId}`))
  }, [entries, statusFilter, categoryFilter, query])

  const openEntry = (entry: MobileProjectRoomEntry) => {
    onClose()
    onNavigateRoom(
      botGroupRouteHref(entry.pairedHostId, entry.summary.groupId, entry.executionHost)
    )
  }

  const cycleStatus = async (entry: MobileProjectRoomEntry) => {
    if (entry.summary.status === 'archived') {
      return
    }
    setBusyKey(entry.key)
    try {
      await updateMobileProjectStatus(
        entry.client,
        entry.summary.groupId,
        NEXT_STATUS[entry.summary.status]
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleReopen = async (entry: MobileProjectRoomEntry) => {
    setBusyKey(entry.key)
    try {
      await reopenMobileProject(entry.client, entry.summary.groupId)
      openEntry(entry)
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <>
      <BottomDrawer visible={visible} onClose={onClose} fillAvailable contentScrollable>
        <SheetHeader title={`项目库存台 (${entries.length})`} onClose={onClose} />
        <View style={styles.controls}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="搜项目名 / 分身 / 标签…"
            placeholderTextColor={colors.textMuted}
            style={styles.search}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {(['all', 'active', 'review', 'shipped', 'archived'] as const).map((st) => (
              <Pressable
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.chip, statusFilter === st && styles.chipActive]}
              >
                <Text style={[styles.chipText, statusFilter === st && styles.chipTextActive]}>
                  {st === 'all' ? '全部' : STATUS_LABELS[st]} ({counts[st]})
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {categories.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              <Pressable
                onPress={() => setCategoryFilter('all')}
                style={[styles.chip, categoryFilter === 'all' && styles.chipActive]}
              >
                <Text style={[styles.chipText, categoryFilter === 'all' && styles.chipTextActive]}>
                  全部业务
                </Text>
              </Pressable>
              {categories.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategoryFilter(cat)}
                  style={[styles.chip, categoryFilter === cat && styles.chipActive]}
                >
                  <Text style={[styles.chipText, categoryFilter === cat && styles.chipTextActive]}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
        </View>

        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {filtered.length === 0 ? (
            <View style={styles.empty}>
              <Package size={24} color={colors.textMuted} />
              <Text style={styles.emptyText}>当前筛选下暂无项目群</Text>
            </View>
          ) : (
            filtered.map((entry) => {
              const p = entry.summary
              const busy = busyKey === entry.key
              return (
                <View key={entry.key} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.flex1}>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {p.groupName}
                      </Text>
                      <Text style={styles.cardSub} numberOfLines={1}>
                        {entry.hostLabel} · {p.category ? `${p.category} · ` : ''}proj-{p.slug}
                      </Text>
                    </View>
                    <Pressable
                      disabled={busy || p.status === 'archived'}
                      onPress={() => void cycleStatus(entry)}
                      style={[
                        styles.statusPill,
                        p.status === 'active' && styles.pillActive,
                        p.status === 'review' && styles.pillReview,
                        p.status === 'shipped' && styles.pillShipped
                      ]}
                    >
                      <Text style={styles.statusText}>{STATUS_LABELS[p.status]}</Text>
                    </Pressable>
                  </View>

                  {p.summary ? (
                    <Text style={styles.summary} numberOfLines={2}>
                      {p.summary}
                    </Text>
                  ) : null}

                  <View style={styles.cloneRow}>
                    {p.memberClones.map((clone) => (
                      <View key={clone.botId} style={styles.cloneTag}>
                        <GitBranch size={10} color={colors.textSecondary} />
                        <Text style={styles.cloneText}>
                          {clone.botName}
                          {clone.state === 'live' && (clone.aheadCommits > 0 || clone.dirty)
                            ? ` +${clone.aheadCommits || 1}`
                            : ''}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.actions}>
                    {p.status === 'archived' ? (
                      <Pressable
                        disabled={busy}
                        onPress={() => void handleReopen(entry)}
                        style={({ pressed }) => [styles.actionBtn, pressed && pressedStyle]}
                      >
                        <RotateCcw size={13} color={colors.textPrimary} />
                        <Text style={styles.actionText}>{busy ? '激活中…' : '重新激活'}</Text>
                      </Pressable>
                    ) : (
                      <>
                        <Pressable
                          onPress={() => openEntry(entry)}
                          style={({ pressed }) => [
                            styles.actionBtnPrimary,
                            pressed && pressedStyle
                          ]}
                        >
                          <Text style={styles.actionPrimaryText}>进入项目群</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setDissolving(entry)}
                          style={({ pressed }) => [styles.actionBtn, pressed && pressedStyle]}
                        >
                          <Archive size={13} color={colors.textPrimary} />
                          <Text style={styles.actionText}>归档回流</Text>
                        </Pressable>
                      </>
                    )}
                  </View>
                </View>
              )
            })
          )}
        </ScrollView>
      </BottomDrawer>

      {dissolving ? (
        <MobileProjectDissolveSheet
          visible={true}
          onClose={() => setDissolving(null)}
          client={dissolving.client}
          groupId={dissolving.summary.groupId}
        />
      ) : null}
    </>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgPanel,
    paddingHorizontal: spacing.sm,
    paddingVertical: 9,
    marginBottom: spacing.xs
  },
  bannerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  bannerTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  bannerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bannerReview: { color: colors.statusAmberText, fontSize: 12, fontWeight: '600' },
  bannerCount: { color: colors.textSecondary, fontSize: 12 },
  controls: { paddingHorizontal: spacing.md, paddingBottom: spacing.xs, gap: spacing.xs },
  search: {
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgRaised,
    color: colors.textPrimary,
    borderRadius: radii.control,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    fontSize: 13
  },
  chips: { gap: 6 },
  chip: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  chipActive: { borderColor: colors.accentBlue, backgroundColor: colors.skillTokenSurface },
  chipText: { color: colors.textSecondary, fontSize: 12 },
  chipTextActive: { color: colors.textPrimary, fontWeight: '600' },
  list: { flex: 1 },
  listContent: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xl },
  empty: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  emptyText: { color: colors.textMuted, fontSize: 13 },
  card: {
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.sheetGroup,
    padding: spacing.sm,
    gap: spacing.xs
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.xs
  },
  flex1: { flex: 1 },
  cardTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  cardSub: { color: colors.textMuted, fontSize: 11 },
  statusPill: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  pillActive: { borderColor: colors.agentDone },
  pillReview: { borderColor: colors.statusAmberText },
  pillShipped: { borderColor: colors.accentBlue },
  statusText: { color: colors.textPrimary, fontSize: 11, fontWeight: '500' },
  summary: { color: colors.textSecondary, fontSize: 12 },
  cloneRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  cloneTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 5,
    backgroundColor: colors.bgPanel,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  cloneText: { color: colors.textSecondary, fontSize: 11 },
  actions: { flexDirection: 'row', gap: spacing.xs, paddingTop: 4 },
  actionBtnPrimary: {
    borderRadius: radii.tile,
    backgroundColor: colors.accentBlue,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  actionPrimaryText: { color: colors.onAccent, fontSize: 12, fontWeight: '600' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radii.tile,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  actionText: { color: colors.textPrimary, fontSize: 12, fontWeight: '500' }
}))
