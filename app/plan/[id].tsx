import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAppData } from '@/context/AppDataContext';
import { BODY_PARTS, getBodyPartColor } from '@/data/bodyParts';
import { useColors } from '@/hooks/useColors';

export default function PlanDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { store, createDay, deleteDay, updatePlan, setActivePlan } = useAppData();
  const [addingDay, setAddingDay] = useState(false);
  const [newDayName, setNewDayName] = useState('');

  const plan = useMemo(() => store.plans.find(p => p.id === id), [store.plans, id]);
  const days = useMemo(() =>
    store.days.filter(d => d.planId === id).sort((a, b) => a.dayIndex - b.dayIndex),
    [store.days, id]
  );

  if (!plan) return null;

  function handleAddDay() {
    const name = newDayName.trim() || `Day ${days.length + 1}`;
    createDay(id, name);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setNewDayName('');
    setAddingDay(false);
  }

  function handleDeleteDay(dayId: string) {
    Alert.alert('Delete Day', 'Remove this training day?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => { deleteDay(dayId); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); },
      },
    ]);
  }

  function getDayBodyParts(dayId: string): string[] {
    return store.bodyPartBlocks.filter(b => b.workoutDayId === dayId).map(b => b.bodyPartId);
  }

  function getExerciseCount(dayId: string): number {
    const blockIds = store.bodyPartBlocks.filter(b => b.workoutDayId === dayId).map(b => b.id);
    return store.workoutDayExercises.filter(e => blockIds.includes(e.bodyPartBlockId)).length;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>{plan.name}</Text>
          {plan.active && (
            <View style={[styles.activePill, { backgroundColor: colors.primary }]}>
              <Text style={styles.activePillText}>Active</Text>
            </View>
          )}
        </View>
        {!plan.active && (
          <Pressable onPress={() => { setActivePlan(plan.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} hitSlop={8}>
            <Text style={[styles.setActiveText, { color: colors.primary }]}>Set Active</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {days.length === 0 && !addingDay ? (
          <EmptyState icon="calendar" title="No days yet" subtitle="Add training days to build your routine" />
        ) : (
          <View style={styles.dayList}>
            {days.map((day, idx) => {
              const bpIds = getDayBodyParts(day.id);
              const exCount = getExerciseCount(day.id);
              return (
                <AnimatedPressable
                  key={day.id}
                  style={[styles.dayCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => router.push(`/day/${day.id}`)}
                >
                  <View style={styles.dayLeft}>
                    <View style={[styles.dayNum, { backgroundColor: colors.secondary }]}>
                      <Text style={[styles.dayNumText, { color: colors.primary }]}>{idx + 1}</Text>
                    </View>
                    <View style={styles.dayInfo}>
                      <Text style={[styles.dayName, { color: colors.foreground }]}>{day.dayName}</Text>
                      <Text style={[styles.dayMeta, { color: colors.mutedForeground }]}>
                        {exCount} {exCount === 1 ? 'exercise' : 'exercises'}
                      </Text>
                      {bpIds.length > 0 && (
                        <View style={styles.bpRow}>
                          {bpIds.map(bpId => {
                            const bp = BODY_PARTS.find(b => b.id === bpId);
                            return bp ? (
                              <View key={bpId} style={[styles.bpChip, { backgroundColor: getBodyPartColor(bpId) + '22' }]}>
                                <Text style={[styles.bpText, { color: getBodyPartColor(bpId) }]}>{bp.name}</Text>
                              </View>
                            ) : null;
                          })}
                        </View>
                      )}
                    </View>
                  </View>
                  <View style={styles.dayRight}>
                    <Pressable onPress={() => handleDeleteDay(day.id)} hitSlop={12}>
                      <Feather name="trash-2" size={16} color={colors.mutedForeground} />
                    </Pressable>
                    <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                  </View>
                </AnimatedPressable>
              );
            })}
          </View>
        )}

        {addingDay && (
          <View style={[styles.addDayCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
            <TextInput
              style={[styles.addDayInput, { color: colors.foreground, borderColor: colors.border }]}
              placeholder={`Day ${days.length + 1} name (e.g. Push Day)`}
              placeholderTextColor={colors.mutedForeground}
              value={newDayName}
              onChangeText={setNewDayName}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleAddDay}
            />
            <View style={styles.addDayBtns}>
              <Pressable style={[styles.addDayBtn, { backgroundColor: colors.secondary }]} onPress={() => setAddingDay(false)}>
                <Feather name="x" size={16} color={colors.foreground} />
              </Pressable>
              <Pressable style={[styles.addDayBtn, { backgroundColor: colors.primary }]} onPress={handleAddDay}>
                <Feather name="check" size={16} color="#fff" />
              </Pressable>
            </View>
          </View>
        )}

        <AnimatedPressable
          style={[styles.addBtn, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '40' }]}
          onPress={() => setAddingDay(true)}
        >
          <Feather name="plus" size={18} color={colors.primary} />
          <Text style={[styles.addBtnText, { color: colors.primary }]}>Add Training Day</Text>
        </AnimatedPressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 20, paddingBottom: 16,
  },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 18, fontWeight: '700', flexShrink: 1 },
  activePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  activePillText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  setActiveText: { fontSize: 14, fontWeight: '600' },
  content: { paddingHorizontal: 20, gap: 14, paddingTop: 4 },
  dayList: { gap: 12 },
  dayCard: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    borderRadius: 16, borderWidth: 1, gap: 14,
  },
  dayLeft: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  dayNum: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayNumText: { fontSize: 14, fontWeight: '800' },
  dayInfo: { flex: 1, gap: 3 },
  dayName: { fontSize: 16, fontWeight: '700' },
  dayMeta: { fontSize: 12 },
  bpRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  bpChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  bpText: { fontSize: 11, fontWeight: '600' },
  dayRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addDayCard: { borderRadius: 14, borderWidth: 1.5, padding: 16, gap: 12 },
  addDayInput: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 15 },
  addDayBtns: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end' },
  addDayBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, padding: 16, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed',
  },
  addBtnText: { fontSize: 15, fontWeight: '600' },
});
