import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { TopBar } from '@/components/TopBar';
import { useAppData } from '@/context/AppDataContext';
import { BODY_PARTS, getBodyPartColor } from '@/data/bodyParts';
import { useColors } from '@/hooks/useColors';

export default function WorkoutScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store } = useAppData();

  const activePlan = useMemo(() => store.plans.find(p => p.active), [store.plans]);
  const activeDays = useMemo(() =>
    activePlan ? store.days.filter(d => d.planId === activePlan.id).sort((a, b) => a.dayIndex - b.dayIndex) : [],
    [activePlan, store.days]
  );

  function getDayBodyParts(dayId: string): string[] {
    const blocks = store.bodyPartBlocks.filter(b => b.workoutDayId === dayId).sort((a, b) => a.sequence - b.sequence);
    return blocks.map(b => b.bodyPartId);
  }

  function getExerciseCount(dayId: string): number {
    const blockIds = store.bodyPartBlocks.filter(b => b.workoutDayId === dayId).map(b => b.id);
    return store.workoutDayExercises.filter(e => blockIds.includes(e.bodyPartBlockId)).length;
  }

  function getLastSession(dayId: string) {
    const sessions = store.sessions
      .filter(s => s.workoutDayId === dayId && s.status === 'completed')
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    return sessions[0];
  }

  function isInProgress(dayId: string): boolean {
    return store.sessions.some(s => s.workoutDayId === dayId && s.status === 'in_progress');
  }

  const handleStartDay = (dayId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/session/${dayId}`);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TopBar />
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Workout</Text>
      </View>

      {!activePlan ? (
        <EmptyState
          icon="activity"
          title="No active plan"
          subtitle="Go to Plans and set a plan as active to start working out"
        />
      ) : activeDays.length === 0 ? (
        <EmptyState
          icon="calendar"
          title="No days in plan"
          subtitle="Add training days to your plan"
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.planLabel, { color: colors.mutedForeground }]}>
            {activePlan.name}
          </Text>
          {activeDays.map(day => {
            const bodyPartIds = getDayBodyParts(day.id);
            const exerciseCount = getExerciseCount(day.id);
            const lastSession = getLastSession(day.id);
            const inProgress = isInProgress(day.id);
            return (
              <AnimatedPressable
                key={day.id}
                style={[styles.dayCard, { backgroundColor: colors.card, borderColor: inProgress ? colors.primary : colors.border }]}
                onPress={() => handleStartDay(day.id)}
              >
                <View style={styles.dayTop}>
                  <View style={styles.dayInfo}>
                    <Text style={[styles.dayName, { color: colors.foreground }]}>{day.dayName}</Text>
                    <Text style={[styles.dayMeta, { color: colors.mutedForeground }]}>
                      {exerciseCount} {exerciseCount === 1 ? 'exercise' : 'exercises'}
                    </Text>
                    {lastSession && (
                      <Text style={[styles.dayLast, { color: colors.mutedForeground }]}>
                        Last: {new Date(lastSession.completedAt!).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </Text>
                    )}
                  </View>
                  <View style={[
                    styles.startBtn,
                    { backgroundColor: inProgress ? colors.primary : colors.primary + '15' },
                  ]}>
                    <Feather name={inProgress ? 'play-circle' : 'play'} size={20} color={inProgress ? '#fff' : colors.primary} />
                  </View>
                </View>
                {bodyPartIds.length > 0 && (
                  <View style={styles.bodyPartRow}>
                    {bodyPartIds.map(bpId => {
                      const bp = BODY_PARTS.find(b => b.id === bpId);
                      if (!bp) return null;
                      return (
                        <View
                          key={bpId}
                          style={[styles.bpChip, { backgroundColor: getBodyPartColor(bpId) + '22' }]}
                        >
                          <View style={[styles.bpDot, { backgroundColor: getBodyPartColor(bpId) }]} />
                          <Text style={[styles.bpText, { color: getBodyPartColor(bpId) }]}>{bp.name}</Text>
                        </View>
                      );
                    })}
                    {inProgress && (
                      <View style={[styles.bpChip, { backgroundColor: colors.primary + '22' }]}>
                        <Text style={[styles.bpText, { color: colors.primary, fontWeight: '700' }]}>In Progress</Text>
                      </View>
                    )}
                  </View>
                )}
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, paddingTop: 4 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  planLabel: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: -2 },
  list: { paddingHorizontal: 20, gap: 14, paddingTop: 4 },
  dayCard: { borderRadius: 16, borderWidth: 1.5, padding: 18, gap: 14 },
  dayTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayInfo: { flex: 1, gap: 3 },
  dayName: { fontSize: 19, fontWeight: '700' },
  dayMeta: { fontSize: 13 },
  dayLast: { fontSize: 12 },
  startBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  bodyPartRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bpChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  bpDot: { width: 6, height: 6, borderRadius: 3 },
  bpText: { fontSize: 12, fontWeight: '600' },
});
