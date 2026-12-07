import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { TopBar } from '@/components/TopBar';
import { useAppData } from '@/context/AppDataContext';
import { BODY_PARTS, getBodyPartColor } from '@/data/bodyParts';
import { EXERCISE_LIBRARY } from '@/data/exerciseLibrary';
import { useColors } from '@/hooks/useColors';

type Period = 'week' | 'month' | 'year' | 'all';

function getStart(period: Period, weekStart: number): Date {
  const now = new Date();

  if (period === 'all') {
    return new Date(1970, 0, 1);
  }

  if (period === 'week') {
    const day = now.getDay();
    const diff = (day - weekStart + 7) % 7;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
  }

  if (period === 'month') {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }

  return new Date(now.getFullYear(), 0, 1);
}

function formatRelativeDate(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';

  const diffDays = Math.floor((today.getTime() - d.getTime()) / 86400000);
  if (diffDays < 7) return `${diffDays}d ago`;

  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatWeight(n: number, unit: string) {
  return `${n.toFixed(1).replace(/\.0$/, '')} ${unit}`;
}



export default function ProgressScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store } = useAppData();

  const [period, setPeriod] = useState<Period>('week');
  const start = useMemo(() => getStart(period, store.settings.weekStartDay), [period, store.settings.weekStartDay]);

  const periodSessions = useMemo(
    () => store.sessions.filter(s => s.status === 'completed' && new Date(s.startedAt) >= start),
    [store.sessions, start],
  );

  const periodSetLogs = useMemo(() => {
    const sessionIds = new Set(periodSessions.map(s => s.id));
    return store.setLogs.filter(l => sessionIds.has(l.sessionId));
  }, [periodSessions, store.setLogs]);

  const bodyPartHits = useMemo(() => {
    const hits: Record<string, number> = {};
    periodSessions.forEach(session => {
      const completedWdeIds = new Set(
        store.completions
          .filter(c => c.sessionId === session.id && c.completed)
          .map(c => c.workoutDayExerciseId),
      );

      const completedWdes = store.workoutDayExercises.filter(e => completedWdeIds.has(e.id));
      const hitBlocks = new Set(completedWdes.map(e => e.bodyPartBlockId));

      hitBlocks.forEach(blockId => {
        const block = store.bodyPartBlocks.find(b => b.id === blockId);
        if (block) hits[block.bodyPartId] = (hits[block.bodyPartId] ?? 0) + 1;
      });
    });
    return hits;
  }, [periodSessions, store.completions, store.workoutDayExercises, store.bodyPartBlocks]);

  const relevantBodyParts = useMemo(() => {
    const bpIdsInPlans = new Set(store.bodyPartBlocks.map(b => b.bodyPartId));
    const bpIdsWithHits = new Set(Object.keys(bodyPartHits));
    const allIds = new Set([...bpIdsInPlans, ...bpIdsWithHits]);

    return BODY_PARTS.filter(bp => allIds.has(bp.id)).sort((a, b) => {
      const hitsA = bodyPartHits[a.id] ?? 0;
      const hitsB = bodyPartHits[b.id] ?? 0;
      if (hitsB !== hitsA) return hitsB - hitsA;
      return a.name.localeCompare(b.name);
    });
  }, [store.bodyPartBlocks, bodyPartHits]);

  const maxHits = Math.max(...Object.values(bodyPartHits), 1);

  const trainingDays = useMemo(() => {
    const activeSessions = store.sessions.filter(
      s => (s.status === 'completed' || s.status === 'in_progress') && new Date(s.startedAt) >= start,
    );

    const grouped: Record<string, typeof activeSessions> = {};
    activeSessions.forEach(s => {
      grouped[s.workoutDayId] ??= [];
      grouped[s.workoutDayId].push(s);
    });

    return Object.entries(grouped)
      .map(([dayId, sessions]) => {
        const sorted = [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
        const lastSession = sorted[0];
        const day = store.days.find(d => d.id === dayId);
        const plan = day ? store.plans.find(p => p.id === day.planId) : undefined;

        const blockIds = store.bodyPartBlocks.filter(b => b.workoutDayId === dayId).map(b => b.id);
        const totalExercises = store.workoutDayExercises.filter(e => blockIds.includes(e.bodyPartBlockId)).length;
        const lastCompleted = lastSession
          ? store.completions.filter(c => c.sessionId === lastSession.id && c.completed).length
          : 0;
        const completedCount = sessions.filter(s => s.status === 'completed').length;

        return {
          dayId,
          day,
          plan,
          lastSession,
          totalExercises,
          lastCompleted,
          lastPct: totalExercises > 0 ? lastCompleted / totalExercises : 0,
          completedCount,
          totalSessions: sessions.length,
        };
      })
      .sort((a, b) => b.lastSession.startedAt.localeCompare(a.lastSession.startedAt));
  }, [store.sessions, store.days, store.plans, store.bodyPartBlocks, store.workoutDayExercises, store.completions, start]);

  const prs = useMemo(() => {
    return [...store.prRecords]
      .filter(p => new Date(p.date) >= start)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [store.prRecords, start]);

  const totalWeight = useMemo(
    () => periodSetLogs.reduce((sum, l) => sum + (l.weight ?? 0), 0),
    [periodSetLogs],
  );

  const bodyWeightPoints = useMemo(
    () => [...(store.measurements ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    [store.measurements],
  );

  const chartPoints = useMemo(() => {
    const values = bodyWeightPoints.map(p => p.weight);
    if (values.length === 0) return [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(max - min, 1);
    const width = 240;
    const height = 110;
    const paddingX = 12;
    const paddingY = 12;
    const plotWidth = width - 2 * paddingX;
    const plotHeight = height - 2 * paddingY;

    return values.map((v, i) => {
      const x = values.length === 1 ? width / 2 : paddingX + (i / (values.length - 1)) * plotWidth;
      const y = paddingY + plotHeight - ((v - min) / range) * plotHeight;
      return { x, y };
    });
  }, [bodyWeightPoints]);

  const chartPath = useMemo(() => {
    if (chartPoints.length < 2) return '';
    return chartPoints.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
  }, [chartPoints]);

  const latestBodyWeight = bodyWeightPoints.at(-1)?.weight;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar />
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Statistics</Text>
        <View style={[styles.periodToggle, { backgroundColor: colors.secondary }]}>
          {(['week', 'month', 'year', 'all'] as Period[]).map(p => (
            <Pressable
              key={p}
              style={[styles.periodBtn, period === p && { backgroundColor: colors.primary }]}
              onPress={() => setPeriod(p)}
            >
              <Text style={[styles.periodText, { color: period === p ? '#fff' : colors.mutedForeground }]}>
                {p === 'week' ? 'Week' : p === 'month' ? 'Month' : p === 'year' ? 'Year' : 'All'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.statsRow}>
          {[
            { label: 'Training Days', value: new Set(periodSessions.map(s => new Date(s.startedAt).toDateString())).size },
            { label: 'Total Sets', value: periodSetLogs.length },
            { label: 'Total Weight', value: formatWeight(totalWeight, store.settings.unit) },
          ].map(stat => (
            <View key={stat.label} style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.statNum, { color: colors.primary }]}>{stat.value}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Body Weight</Text>
            <Pressable onPress={() => router.push('/profile')}>
              <Text style={[styles.seeAll, { color: colors.primary }]}>Show all</Text>
            </Pressable>
          </View>

          {bodyWeightPoints.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No bodyweight logs yet</Text>
          ) : (
            <>
              <Text style={[styles.bigValue, { color: colors.foreground }]}>
                {latestBodyWeight ? formatWeight(latestBodyWeight, store.settings.unit) : ''}
              </Text>
              <Svg width={240} height={110} viewBox="0 0 240 110">
                {chartPath ? (
                  <Path
                    d={chartPath}
                    stroke={colors.primary}
                    strokeWidth={3}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
                {bodyWeightPoints.map((p, i) => {
                  const pt = chartPoints[i];
                  if (!pt) return null;
                  return <Circle key={p.id} cx={pt.x} cy={pt.y} r={3.5} fill={colors.primary} />;
                })}
              </Svg>
            </>
          )}
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Body Part Frequency</Text>
          {relevantBodyParts.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No body parts found in your plans or history</Text>
          ) : (
            relevantBodyParts.map(bp => {
              const hits = bodyPartHits[bp.id] ?? 0;
              const pct = hits / maxHits;
              return (
                <View key={bp.id} style={styles.barRow}>
                  <Text style={[styles.barLabel, { color: colors.foreground }]}>{bp.name}</Text>
                  <View style={[styles.barBg, { backgroundColor: colors.secondary }]}>
                    <View style={[styles.barFill, { width: `${pct * 100}%`, backgroundColor: getBodyPartColor(bp.id), opacity: hits > 0 ? 1 : 0.3 }]} />
                  </View>
                  <Text style={[styles.barCount, { color: hits > 0 ? colors.foreground : colors.mutedForeground }]}>{hits}x</Text>
                </View>
              );
            })
          )}
        </View>

        {trainingDays.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Training Days</Text>
              <Pressable onPress={() => router.push({ pathname: '/history', params: { period } })}>
                <Text style={[styles.seeAll, { color: colors.primary }]}>Show all</Text>
              </Pressable>
            </View>

            {trainingDays.map((row, idx) => {
              const isLast = idx === trainingDays.length - 1;
              return (
                <Pressable
                  key={row.dayId}
                  style={[
                    styles.dayRow,
                    !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
                  ]}
                  onPress={() => router.push(`/session/${row.dayId}`)}
                >
                  <View style={styles.dayInfo}>
                    <Text style={[styles.dayName, { color: colors.foreground }]}>{row.day?.dayName ?? 'Workout Day'}</Text>
                    {row.plan && <Text style={[styles.dayPlan, { color: colors.mutedForeground }]}>{row.plan.name}</Text>}
                    <View style={styles.dayBarWrap}>
                      <View style={[styles.dayBarBg, { backgroundColor: colors.secondary }]}>
                        <View style={[styles.dayBarFill, { width: `${row.lastPct * 100}%`, backgroundColor: row.lastPct >= 1 ? '#22c55e' : colors.primary }]} />
                      </View>
                      <Text style={[styles.dayBarLabel, { color: colors.mutedForeground }]}>{row.lastCompleted}/{row.totalExercises}</Text>
                    </View>
                    <View style={styles.dayMeta}>
                      <View style={styles.metaChip}>
                        <Feather name="repeat" size={11} color={colors.mutedForeground} />
                        <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>{row.totalSessions}×</Text>
                      </View>
                      <View style={styles.metaChip}>
                        <Feather name="clock" size={11} color={colors.mutedForeground} />
                        <Text style={[styles.metaChipText, { color: colors.mutedForeground }]}>{formatRelativeDate(row.lastSession.startedAt)}</Text>
                      </View>
                    </View>
                  </View>
                  <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Personal Records</Text>
          {prs.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No PRs recorded yet</Text>
          ) : (
            prs.slice(0, 10).map(pr => {
              const exName = [...EXERCISE_LIBRARY, ...store.customExercises].find(e => e.id === pr.exerciseId)?.name ?? 'Exercise';
              return (
                <View key={pr.id} style={styles.prRow}>
                  <View style={[styles.prIconWrap, { backgroundColor: colors.primary + '20' }]}>
                    <Feather name="award" size={14} color={colors.primary} />
                  </View>
                  <View style={styles.prInfo}>
                    <Text style={[styles.prEx, { color: colors.foreground }]}>{exName}</Text>
                    <Text style={[styles.prVal, { color: colors.mutedForeground }]}>
                      {pr.type === 'max_weight' ? `${pr.value} ${pr.unit}` : pr.type === 'max_reps' ? `${pr.value} reps` : `vol: ${pr.value}`}
                    </Text>
                  </View>
                  <Text style={[styles.prDate, { color: colors.mutedForeground }]}>
                    {new Date(pr.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 4,
    gap: 12,
  },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  periodToggle: { flexDirection: 'row', borderRadius: 20, padding: 3, gap: 2, flexWrap: 'wrap' },
  periodBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18 },
  periodText: { fontSize: 13, fontWeight: '600' },
  content: { paddingHorizontal: 20, gap: 16 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  statNum: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  statLabel: { fontSize: 11, fontWeight: '500', textAlign: 'center' },
  section: { borderRadius: 16, padding: 18, borderWidth: 1, gap: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  seeAll: { fontSize: 13, fontWeight: '700' },
  emptyText: { fontSize: 14, textAlign: 'center', paddingVertical: 8 },
  bigValue: { fontSize: 24, fontWeight: '800' },

  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 90, fontSize: 13, fontWeight: '500' },
  barBg: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  barCount: { width: 24, fontSize: 12, textAlign: 'right' },

  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  dayInfo: { flex: 1, gap: 6 },
  dayName: { fontSize: 15, fontWeight: '700' },
  dayPlan: { fontSize: 12 },
  dayBarWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayBarBg: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
  dayBarFill: { height: '100%', borderRadius: 3 },
  dayBarLabel: { fontSize: 11, minWidth: 32, textAlign: 'right' },
  dayMeta: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaChipText: { fontSize: 11 },

  prRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prIconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  prInfo: { flex: 1 },
  prEx: { fontSize: 14, fontWeight: '600' },
  prVal: { fontSize: 12 },
  prDate: { fontSize: 12 },
});
