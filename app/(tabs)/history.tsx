import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { TopBar } from '@/components/TopBar';
import { useAppData } from '@/context/AppDataContext';
import { EXERCISE_LIBRARY } from '@/data/exerciseLibrary';
import { useColors } from '@/hooks/useColors';
import { WorkoutSession } from '@/types';

type Period = 'week' | 'month' | 'year' | 'all';
const PERIODS: Period[] = ['week', 'month', 'year', 'all'];
const PAGE_SIZE = 15;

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

function formatDuration(startedAt: string, completedAt?: string): string {
  const end = completedAt ? new Date(completedAt) : new Date();
  const ms = end.getTime() - new Date(startedAt).getTime();
  const totalMins = Math.floor(ms / 60000);
  if (totalMins < 60) return `${totalMins}m`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatDateHeader(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

function isSameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export default function HistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store } = useAppData();

  const { period: requestedPeriod } = useLocalSearchParams<{ period?: Period }>();
  const initialPeriod = requestedPeriod && PERIODS.includes(requestedPeriod) ? requestedPeriod : 'all';
  const [selection, setSelection] = useState<{ requested: Period; period: Period; limit: number }>();
  const currentSelection = selection?.requested === initialPeriod ? selection : undefined;
  const period = currentSelection?.period ?? initialPeriod;
  const limit = currentSelection?.limit ?? PAGE_SIZE;
  const start = useMemo(() => getStart(period, store.settings.weekStartDay), [period, store.settings.weekStartDay]);

  const allExercises = useMemo(() => [...EXERCISE_LIBRARY, ...store.customExercises], [store.customExercises]);

  const inProgressSessions = useMemo(() =>
    store.sessions
      .filter(s => s.status === 'in_progress' && new Date(s.startedAt) >= start)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    [store.sessions, start]
  );

  const completedSessions = useMemo(() =>
    store.sessions
      .filter(s => s.status === 'completed' && new Date(s.startedAt) >= start)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    [store.sessions, start]
  );

  function getSessionInfo(session: WorkoutSession) {
    const day = store.days.find(d => d.id === session.workoutDayId);
    const plan = day ? store.plans.find(p => p.id === day.planId) : undefined;
    const completedCount = store.completions.filter(c => c.sessionId === session.id && c.completed).length;
    const totalCount = (() => {
      if (!day) return 0;
      const blockIds = store.bodyPartBlocks.filter(b => b.workoutDayId === day.id).map(b => b.id);
      return store.workoutDayExercises.filter(e => blockIds.includes(e.bodyPartBlockId)).length;
    })();
    const setCount = store.setLogs.filter(l => l.sessionId === session.id).length;

    const completedWdeIds = new Set(
      store.completions.filter(c => c.sessionId === session.id && c.completed).map(c => c.workoutDayExerciseId)
    );
    const doneExercises = store.workoutDayExercises
      .filter(e => completedWdeIds.has(e.id))
      .slice(0, 3)
      .map(e => allExercises.find(ex => ex.id === e.exerciseId)?.name ?? 'Exercise');

    return { day, plan, completedCount, totalCount, setCount, doneExercises };
  }

  // Group completed sessions by day
  const groupedCompleted = useMemo(() => {
    const groups: { dateKey: string; sessions: WorkoutSession[] }[] = [];
    completedSessions.slice(0, limit).forEach(session => {
      const last = groups[groups.length - 1];
      if (last && isSameDay(last.dateKey, session.startedAt)) {
        last.sessions.push(session);
      } else {
        groups.push({ dateKey: session.startedAt, sessions: [session] });
      }
    });
    return groups;
  }, [completedSessions, limit]);

  const isEmpty = inProgressSessions.length === 0 && completedSessions.length === 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TopBar />
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={[styles.title, { color: colors.foreground }]}>History</Text>
          {!isEmpty && (
            <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>
                {completedSessions.length} sessions
              </Text>
            </View>
          )}
        </View>
        <View style={[styles.periodToggle, { backgroundColor: colors.secondary }]}>
          {PERIODS.map(p => (
            <Pressable
              key={p}
              style={[styles.periodBtn, period === p && { backgroundColor: colors.primary }]}
              onPress={() => setSelection({ requested: initialPeriod, period: p, limit: PAGE_SIZE })}
            >
              <Text style={[styles.periodText, { color: period === p ? '#fff' : colors.mutedForeground }]}>
                {p === 'week' ? 'Week' : p === 'month' ? 'Month' : p === 'year' ? 'Year' : 'All'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {isEmpty ? (
        <EmptyState
          icon="clock"
          title="No workouts yet"
          subtitle={period === 'all' ? 'Completed workouts will appear here' : 'Choose another time period to see more workouts'}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* In Progress */}
          {inProgressSessions.length > 0 && (
            <View style={styles.group}>
              <View style={styles.groupHeader}>
                <View style={[styles.liveIndicator, { backgroundColor: colors.primary }]} />
                <Text style={[styles.groupLabel, { color: colors.primary }]}>In Progress</Text>
              </View>
              {inProgressSessions.map(session => {
                const { day, plan, completedCount, totalCount, setCount, doneExercises } = getSessionInfo(session);
                return (
                  <AnimatedPressable
                    key={session.id}
                    style={[styles.card, { backgroundColor: colors.card, borderColor: colors.primary + '50' }]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      router.push(`/session/${session.workoutDayId}`);
                    }}
                  >
                    <View style={styles.cardTop}>
                      <View style={styles.cardInfo}>
                        <Text style={[styles.cardDayName, { color: colors.foreground }]}>
                          {day?.dayName ?? 'Workout'}
                        </Text>
                        {plan && (
                          <Text style={[styles.cardPlanName, { color: colors.mutedForeground }]}>
                            {plan.name}
                          </Text>
                        )}
                      </View>
                      <Pressable
                        style={[styles.resumeBtn, { backgroundColor: colors.primary }]}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          router.push(`/session/${session.workoutDayId}`);
                        }}
                      >
                        <Feather name="play" size={14} color="#fff" />
                        <Text style={styles.resumeBtnText}>Resume</Text>
                      </Pressable>
                    </View>

                    <View style={styles.cardMeta}>
                      <View style={styles.metaItem}>
                        <Feather name="check-square" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {completedCount}/{totalCount} exercises
                        </Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Feather name="layers" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {setCount} sets
                        </Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Feather name="clock" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {formatDuration(session.startedAt)}
                        </Text>
                      </View>
                    </View>

                    {doneExercises.length > 0 && (
                      <Text style={[styles.exercisePreview, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {doneExercises.join(' · ')}
                        {completedCount > 3 ? ` +${completedCount - 3} more` : ''}
                      </Text>
                    )}

                    {/* Progress bar */}
                    <View style={[styles.progressBg, { backgroundColor: colors.secondary }]}>
                      <View style={[
                        styles.progressFill,
                        {
                          width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` as any,
                          backgroundColor: colors.primary,
                        },
                      ]} />
                    </View>
                  </AnimatedPressable>
                );
              })}
            </View>
          )}

          {/* Completed sessions grouped by date */}
          {groupedCompleted.map(group => (
            <View key={group.dateKey} style={styles.group}>
              <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>
                {formatDateHeader(group.dateKey)}
              </Text>
              {group.sessions.map(session => {
                const { day, plan, completedCount, totalCount, setCount, doneExercises } = getSessionInfo(session);
                return (
                  <View
                    key={session.id}
                    style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                  >
                    <View style={styles.cardTop}>
                      <View style={styles.cardInfo}>
                        <Text style={[styles.cardDayName, { color: colors.foreground }]}>
                          {day?.dayName ?? 'Workout'}
                        </Text>
                        {plan && (
                          <Text style={[styles.cardPlanName, { color: colors.mutedForeground }]}>
                            {plan.name}
                          </Text>
                        )}
                      </View>
                      <View style={[styles.doneBadge, { backgroundColor: colors.secondary }]}>
                        <Feather name="check" size={12} color={colors.primary} />
                        <Text style={[styles.doneBadgeText, { color: colors.primary }]}>Done</Text>
                      </View>
                    </View>

                    <View style={styles.cardMeta}>
                      <View style={styles.metaItem}>
                        <Feather name="check-square" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {completedCount}/{totalCount} exercises
                        </Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Feather name="layers" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {setCount} sets
                        </Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Feather name="clock" size={13} color={colors.mutedForeground} />
                        <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                          {formatDuration(session.startedAt, session.completedAt)}
                        </Text>
                      </View>
                    </View>

                    {doneExercises.length > 0 && (
                      <Text style={[styles.exercisePreview, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {doneExercises.join(' · ')}
                        {completedCount > 3 ? ` +${completedCount - 3} more` : ''}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
          {limit < completedSessions.length && (
            <Pressable accessibilityRole="button"
              onPress={() => setSelection({ requested: initialPeriod, period, limit: limit + PAGE_SIZE })}
              style={{ alignItems: 'center', padding: 14 }}>
              <Text style={[styles.periodText, { color: colors.primary }]}>
                Show more · {limit} of {completedSessions.length}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20, paddingBottom: 16, paddingTop: 4, gap: 12,
  },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  periodToggle: { flexDirection: 'row', borderRadius: 20, padding: 3, gap: 2, flexWrap: 'wrap' },
  periodBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18 },
  periodText: { fontSize: 13, fontWeight: '600' },
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  content: { paddingHorizontal: 20, gap: 4, paddingTop: 4 },
  group: { gap: 10, marginBottom: 16 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveIndicator: { width: 8, height: 8, borderRadius: 4 },
  groupLabel: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  card: {
    borderRadius: 16, borderWidth: 1, padding: 16, gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  cardInfo: { flex: 1, gap: 2 },
  cardDayName: { fontSize: 17, fontWeight: '700' },
  cardPlanName: { fontSize: 13 },
  resumeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  resumeBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  doneBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20,
  },
  doneBadgeText: { fontSize: 12, fontWeight: '700' },
  cardMeta: { flexDirection: 'row', gap: 14 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12 },
  exercisePreview: { fontSize: 13, fontStyle: 'italic' },
  progressBg: { height: 3, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
});
