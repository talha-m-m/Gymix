import { localDate, measurementFormat, measurementSummary, sortedWeights, weightDay } from '@/data/measurements';
import { muscleHits, plannedMuscles } from '@/data/trainingDay';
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

  const bodyPartHits = useMemo(() => muscleHits(store, periodSessions), [store, periodSessions]);

  const relevantBodyParts = useMemo(() => {
    const bpIdsInPlans = new Set(plannedMuscles(store));
    const bpIdsWithHits = new Set(Object.keys(bodyPartHits));
    const allIds = new Set([...bpIdsInPlans, ...bpIdsWithHits]);

    return BODY_PARTS.filter(bp => allIds.has(bp.id)).sort((a, b) => {
      const hitsA = bodyPartHits[a.id] ?? 0;
      const hitsB = bodyPartHits[b.id] ?? 0;
      if (hitsB !== hitsA) return hitsB - hitsA;
      return a.name.localeCompare(b.name);
    });
  }, [store, bodyPartHits]);

  const maxHits = Math.max(...Object.values(bodyPartHits), 1);

  const { unit, format } = measurementFormat(store.settings);
  const report = useMemo(() => measurementSummary(store.settings.bodyPartMeasurements ?? [], localDate(start)),
    [store.settings.bodyPartMeasurements, start]);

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
    () => sortedWeights(store.measurements).filter(log => weightDay(log.date) >= localDate(start)),
    [store.measurements, start],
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
        <View style={styles.sectionHeader}>
          <Text style={[styles.title, { color: colors.foreground }]}>Statistics</Text>
          <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/history', params: { period } })}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>Workout history</Text>
          </Pressable>
        </View>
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
            <Pressable onPress={() => router.push('/logs/weight')}>
              <Text style={[styles.seeAll, { color: colors.primary }]}>Show all</Text>
            </Pressable>
          </View>

          {bodyWeightPoints.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No weight logs in this period</Text>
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
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { flex: 1, color: colors.foreground }]}>Body Measurements</Text>
            <Pressable onPress={() => router.push('/logs/measurements')} hitSlop={8}>
              <Text style={[styles.seeAll, { color: colors.primary }]}>Show all</Text>
            </Pressable>
          </View>
          {report.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No measurements in this period</Text>
          ) : (
            <>
              <View style={styles.reportRow}>
                <Text style={[styles.reportLabel, { flex: 1, color: colors.mutedForeground }]}>Body part ({unit})</Text>
                <Text style={[styles.reportValue, styles.reportLabel, { color: colors.mutedForeground }]}>Latest</Text>
                <Text style={[styles.reportValue, styles.reportLabel, { color: colors.mutedForeground }]}>Change</Text>
              </View>
              {report.map(({ site, latest, change }) => (
                <View key={site} style={styles.reportRow}>
                  <Text style={{ flex: 1, color: colors.foreground }}>{site}</Text>
                  <Text style={[styles.reportValue, { color: colors.foreground }]}>{format(latest.centimeters)}</Text>
                  <Text style={[styles.reportValue, { color: change === null ? colors.mutedForeground : colors.primary }]}>
                    {change === null ? '—' : (change > 0 && format(change) !== '0' ? '+' : '') + format(change)}
                  </Text>
                </View>
              ))}
              <Text style={{ fontSize: 12, color: colors.mutedForeground }}>Change from the first reading in this period. A dash means only one reading.</Text>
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
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 4,
    gap: 12,
  },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  periodToggle: { flexDirection: 'row', borderRadius: 20, padding: 3, gap: 2, flexWrap: 'wrap' },
  periodBtn: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 18 },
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

  reportRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reportValue: { width: '22%', textAlign: 'right', fontWeight: '600', fontVariant: ['tabular-nums'] },
  reportLabel: { fontSize: 12, fontWeight: '600' },

  prRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prIconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  prInfo: { flex: 1 },
  prEx: { fontSize: 14, fontWeight: '600' },
  prVal: { fontSize: 12 },
  prDate: { fontSize: 12 },
});
