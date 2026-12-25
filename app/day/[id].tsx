import { groupTitle } from '@/data/trainingDay';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DraggableFlatList, {
  NestableScrollContainer,
  RenderItemParams,
} from 'react-native-draggable-flatlist';

import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAppData } from '@/context/AppDataContext';
import { BODY_PARTS, getBodyPart, getBodyPartColor, getExerciseBodyPartIds, matchesExerciseSearch } from '@/data/bodyParts';
import { EXERCISE_LIBRARY } from '@/data/exerciseLibrary';
import { getDayExercises, getSupersetPartner } from '@/data/supersets';
import { useColors } from '@/hooks/useColors';
import { WorkoutDayExercise } from '@/types';

export default function DayDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const dayId = Array.isArray(params.id) ? params.id[0] : params.id;

  const {
    store,
    addDayExercises,
    renameGroup,
    moveToGroup,
    removeExerciseFromBlock,
    reorderExercisesInBlock,
    reorderBodyPartBlocks,
    createSuperset,
    removeSuperset,
  } = useAppData();

  const [picker, setPicker] = useState<{ blockId?: string } | null>(null);
  const [filterBpId, setFilterBpId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);
  const [exSearch, setExSearch] = useState('');
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<string[]>([]);

  const day = useMemo(
    () => (dayId ? store.days.find(d => d.id === dayId) : undefined),
    [store.days, dayId]
  );

  const blocks = useMemo(
    () =>
      dayId
        ? store.bodyPartBlocks
          .filter(b => b.workoutDayId === dayId)
          .sort((a, b) => a.sequence - b.sequence)
        : [],
    [store.bodyPartBlocks, dayId]
  );

  const allExercises = useMemo(
    () => [...EXERCISE_LIBRARY, ...store.customExercises],
    [store.customExercises]
  );

  const dayExercises = getDayExercises(blocks, store.workoutDayExercises);
  const actionRow = dayExercises.find(row => row.id === actionId);
  const partners = actionRow && !actionRow.supersetId
    ? dayExercises.filter(e => !e.supersetId && e.exerciseId !== actionRow.exerciseId)
    : [];
  const pickerGroup = blocks.find(b => b.id === picker?.blockId);

  const filteredExercises = useMemo(() => {
    return allExercises.filter(ex => {
      const matchBp = !filterBpId || getExerciseBodyPartIds(ex).includes(filterBpId);
      const matchSearch = matchesExerciseSearch(ex, exSearch);
      return matchBp && matchSearch;
    });
  }, [allExercises, filterBpId, exSearch]);

  if (!dayId || !day) return null;

  function moveBlock(index: number, offset: number) {
    const nextIndex = index + offset;
    if (!dayId || nextIndex < 0 || nextIndex >= blocks.length) return;
    const ids = blocks.map(block => block.id);
    [ids[index], ids[nextIndex]] = [ids[nextIndex], ids[index]];
    reorderBodyPartBlocks(dayId, ids);
    void Haptics.selectionAsync();
  }

  function openExerciseModal(blockId?: string) {
    setFilterBpId(null);
    setSelectedExerciseIds([]);
    setExSearch('');
    setPicker({ blockId });
  }

  function saveName() {
    if (!editing || !groupName.trim()) return;
    renameGroup(editing, groupName);
    setEditing(null);
  }

  function toggleExerciseSelection(exerciseId: string) {
    setSelectedExerciseIds(prev => {
      if (prev.includes(exerciseId)) {
        Haptics.selectionAsync();
        return prev.filter(id => id !== exerciseId);
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return [...prev, exerciseId];
    });
  }

  function handleConfirmAdd() {
    if (!picker || !selectedExerciseIds.length) return;
    addDayExercises(dayId, selectedExerciseIds, picker.blockId);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setPicker(null);
    setSelectedExerciseIds([]);
  }

  function renderExerciseItem(bpColor: string) {
    return ({ item: wde, drag, isActive }: RenderItemParams<WorkoutDayExercise>) => {
      const ex = allExercises.find(e => e.id === wde.exerciseId);
      const partner = getSupersetPartner(wde, dayExercises);
      const muscle = getBodyPart(ex ? getExerciseBodyPartIds(ex)[0] : 'fullbody');

      return (
        <View
          style={[
            styles.exerciseRow,
            { borderBottomColor: colors.border },
            isActive && { backgroundColor: bpColor + '18', opacity: 0.95 },
          ]}
        >
          <View style={styles.exRowLeft}>
            <View style={[styles.bpDot, { backgroundColor: muscle?.color ?? bpColor }]} />
            <View style={styles.exInfo}>
              <Text style={[styles.exName, { color: colors.foreground }]}>
                {ex?.name ?? 'Exercise'}
              </Text>
              <Text style={[styles.exTarget, { color: colors.mutedForeground }]}>
                {muscle?.name} · {wde.targetSets} sets × {wde.targetReps} reps
              </Text>
              {partner && (
                <Pressable onPress={() => removeSuperset(wde.supersetId!)} accessibilityLabel="Unlink superset">
                  <Text style={[styles.exTarget, { color: colors.primary, marginTop: 4 }]}>
                    Superset · {allExercises.find(e => e.id === partner.exerciseId)?.name}  ×
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          <Pressable accessibilityRole="button" accessibilityLabel={'Options for ' + ex?.name}
            onPress={() => setActionId(wde.id)} hitSlop={8}>
            <Feather name="more-horizontal" size={21} color={colors.mutedForeground} />
          </Pressable>

          <Pressable
            onLongPress={drag}
            delayLongPress={150}
            hitSlop={8}
            style={styles.dragHandle}
          >
            <Feather name="menu" size={18} color={isActive ? bpColor : colors.mutedForeground} />
          </Pressable>
        </View>
      );
    };
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          {day.dayName}
        </Text>

        <Pressable onPress={() => router.push(`/session/${dayId}`)} hitSlop={8}>
          <Feather name="play-circle" size={22} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.tools}>
        <AnimatedPressable style={[styles.action, { backgroundColor: colors.primary }]} onPress={() => openExerciseModal()}>
          <Feather name="plus" size={17} color="#fff" />
          <Text style={[styles.actionText, { color: '#fff' }]}>Add Exercise</Text>
        </AnimatedPressable>
      </View>
      <NestableScrollContainer
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 80 }]}
        showsVerticalScrollIndicator={false}
      >
        {blocks.length === 0 ? (
          <EmptyState
            icon="layers"
            title="Build your workout"
            subtitle="Select exercises together to create your first group."
          />
        ) : (
          blocks.map((block, index) => {
            const title = groupTitle(block);
            const bpColor = block.bodyPartId ? getBodyPartColor(block.bodyPartId) : colors.primary;
            const exercises = store.workoutDayExercises
              .filter(e => e.bodyPartBlockId === block.id)
              .sort((a, b) => a.orderIndex - b.orderIndex);

            return (
              <View
                key={block.id}
                style={[styles.blockCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={[styles.blockHeader, { borderBottomColor: colors.border }]}>
                  <View style={[styles.bpDot, { backgroundColor: bpColor }]} />
                  {editing === block.id ? (
                    <>
                      <TextInput autoFocus selectTextOnFocus accessibilityLabel="Group name"
                        value={groupName} onChangeText={setGroupName} maxLength={48}
                        returnKeyType="done" onSubmitEditing={saveName}
                        placeholder="Group name" placeholderTextColor={colors.mutedForeground}
                        style={[styles.blockTitle, { color: colors.foreground, borderBottomWidth: 1, borderColor: colors.primary, paddingVertical: 4 }]} />
                      <Pressable accessibilityLabel="Cancel rename" onPress={() => setEditing(null)} hitSlop={6}>
                        <Feather name="x" size={20} color={colors.mutedForeground} />
                      </Pressable>
                      <Pressable accessibilityLabel="Save group name" disabled={!groupName.trim()} onPress={saveName} hitSlop={6}>
                        <Feather name="check" size={22} color={groupName.trim() ? colors.primary : colors.border} />
                      </Pressable>
                    </>
                  ) : (
                    <Pressable accessibilityRole="button" accessibilityLabel={'Rename ' + title}
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                      onPress={() => { setGroupName(title); setEditing(block.id); }}>
                      <Text style={[styles.blockTitle, { flex: undefined, flexShrink: 1, color: colors.foreground }]}>{title}</Text>
                      <Feather name="edit-2" size={13} color={colors.mutedForeground} />
                    </Pressable>
                  )}

                  {editing !== block.id && blocks.length > 1 && ([-1, 1] as const).map(offset => {
                    const disabled = index + offset < 0 || index + offset >= blocks.length;
                    return (
                      <Pressable key={offset} accessibilityRole="button"
                        accessibilityLabel={`Move ${title} ${offset === -1 ? 'up' : 'down'}`}
                        disabled={disabled} hitSlop={6}
                        onPress={() => moveBlock(index, offset)}>
                        <Feather name={offset === -1 ? 'chevron-up' : 'chevron-down'} size={21}
                          color={disabled ? colors.border : colors.primary} />
                      </Pressable>
                    );
                  })}

                  {editing !== block.id && <Pressable accessibilityRole="button" accessibilityLabel={'Add exercise to ' + title} onPress={() => openExerciseModal(block.id)} hitSlop={8}>
                    <Feather name="plus" size={20} color={colors.primary} />
                  </Pressable>}
                </View>

                {exercises.length === 0 ? (
                  <View style={styles.emptyExerciseWrap}>
                    <Text style={[styles.emptyExerciseText, { color: colors.mutedForeground }]}>
                      Tap + to add exercises
                    </Text>
                  </View>
                ) : (
                  <DraggableFlatList
                    data={exercises}
                    keyExtractor={item => item.id}
                    renderItem={renderExerciseItem(bpColor)}
                    onDragEnd={({ data }) => {
                      reorderExercisesInBlock(block.id, data.map(e => e.id));
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                    activationDistance={5}
                    scrollEnabled={false}
                  />
                )}

              </View>
            );
          })
        )}
      </NestableScrollContainer>

      <Modal visible={!!actionRow} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setActionId(null)}>
        <View style={[styles.modal, { backgroundColor: colors.background, paddingTop: Platform.OS === 'android' ? insets.top : 0 }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { flex: 1, color: colors.foreground }]}>
              {allExercises.find(ex => ex.id === actionRow?.exerciseId)?.name}
            </Text>
            <Pressable accessibilityLabel="Close" onPress={() => setActionId(null)} hitSlop={10}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>
          {actionRow && (
            <ScrollView contentContainerStyle={[styles.modalList, { paddingBottom: insets.bottom + 24 }]}>
              {blocks.length > 1 && <Text style={[styles.selectHint, { color: colors.mutedForeground }]}>Move to</Text>}
              {blocks.filter(b => b.id !== actionRow.bodyPartBlockId).map(b => (
                <Pressable key={b.id} style={[styles.exOption, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => { moveToGroup(actionRow.id, b.id); setActionId(null); }}>
                  <Feather name="arrow-right" size={17} color={colors.primary} />
                  <Text style={[styles.blockTitle, { color: colors.foreground }]}>{groupTitle(b)}</Text>
                </Pressable>
              ))}
              {!!partners.length && <Text style={[styles.selectHint, { color: colors.mutedForeground }]}>Create superset with</Text>}
              {partners.map(row => (
                <Pressable key={row.id} style={[styles.exOption, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => { createSuperset(dayId, [actionRow.id, row.id]); setActionId(null); }}>
                  <Feather name="link" size={17} color={colors.primary} />
                  <Text style={[styles.blockTitle, { color: colors.foreground }]}>{allExercises.find(ex => ex.id === row.exerciseId)?.name}</Text>
                </Pressable>
              ))}
              <Pressable style={[styles.exOption, { borderColor: colors.border }]}
                onPress={() => { removeExerciseFromBlock(actionRow.id); setActionId(null); }}>
                <Feather name="trash-2" size={17} color={colors.destructive} />
                <Text style={[styles.blockTitle, { color: colors.destructive }]}>Remove exercise</Text>
              </Pressable>
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* Exercise Picker Modal */}
      <Modal visible={!!picker} onRequestClose={() => setPicker(null)} animationType="slide" presentationStyle="formSheet">
        <View
          style={[
            styles.modal,
            {
              backgroundColor: colors.background,
              paddingTop: Platform.OS === 'android' ? insets.top + 12 : 0,
            },
          ]}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => setPicker(null)} hitSlop={12}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]} numberOfLines={1}>Add Exercises</Text>
            <View style={{ width: 34 }} />
          </View>

          <View style={[styles.searchWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="search" size={15} color={colors.mutedForeground} />
            <TextInput
              style={[styles.searchInput, { color: colors.foreground }]}
              placeholder="Search..."
              placeholderTextColor={colors.mutedForeground}
              value={exSearch}
              onChangeText={setExSearch}
            />
            {exSearch ? (
              <Pressable onPress={() => setExSearch('')} hitSlop={8}>
                <Feather name="x" size={15} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
          </View>

          <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} keyboardShouldPersistTaps="handled">
              {[{ id: '', name: 'All' }, ...BODY_PARTS].map(part => {
                const active = (filterBpId ?? '') === part.id;
                return (
                  <Pressable key={part.id} onPress={() => setFilterBpId(part.id || null)}
                    style={[styles.chip, { backgroundColor: active ? colors.primary : colors.secondary }]}>
                    <Text style={[styles.actionText, { color: active ? '#fff' : colors.foreground }]}>{part.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          <Text style={[styles.selectHint, { color: colors.mutedForeground }]}>
            {pickerGroup ? groupTitle(pickerGroup) + ' · ' : ''}{filteredExercises.length} exercises
            {selectedExerciseIds.length > 0 ? ` · ${selectedExerciseIds.length} selected` : ''}
          </Text>

          <View style={{ flex: 1 }}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[styles.modalList, { paddingBottom: 16 }]}
            >
              {filteredExercises.map((ex, idx) => {
                const alreadyAdded = dayExercises.some(e => e.exerciseId === ex.id);
                const selIdx = selectedExerciseIds.indexOf(ex.id);
                const isSelected = selIdx !== -1;

                return (
                  <TouchableOpacity
                    key={ex.id}
                    style={[
                      styles.exOption,
                      {
                        backgroundColor: isSelected ? colors.primary + '15' : colors.card,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                      alreadyAdded && { opacity: 0.45 },
                    ]}
                    onPress={() => !alreadyAdded && toggleExerciseSelection(ex.id)}
                    disabled={alreadyAdded}
                    activeOpacity={0.7}
                  >
                    <View style={styles.exOptionInfo}>
                      <Text
                        style={[
                          styles.exOptionName,
                          { color: alreadyAdded ? colors.mutedForeground : colors.foreground },
                        ]}
                      >
                        {ex.name}
                      </Text>
                      <Text style={[styles.exOptionMeta, { color: colors.mutedForeground }]}>
                        {getBodyPart(getExerciseBodyPartIds(ex)[0])?.name} · {ex.equipmentType}
                        {ex.isCustom ? ' · Custom' : ''}
                      </Text>
                    </View>

                    {alreadyAdded ? (
                      <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
                        <Feather name="check" size={13} color={colors.primary} />
                      </View>
                    ) : isSelected ? (
                      <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                        <Text style={styles.badgeNum}>{selIdx + 1}</Text>
                      </View>
                    ) : (
                      <View style={[styles.badge, styles.badgeEmpty, { borderColor: colors.border }]} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View
            style={[
              styles.footer,
              { backgroundColor: colors.background, borderTopColor: colors.border, paddingBottom: insets.bottom + 16 },
            ]}
          >
            {selectedExerciseIds.length > 0 && (
              <Text numberOfLines={2} style={[styles.footerHint, { color: colors.mutedForeground }]}>
                Will be added in this order:{' '}
                {selectedExerciseIds
                  .map((eid, i) => {
                    const name = allExercises.find(e => e.id === eid)?.name ?? '';
                    return `${i + 1}. ${name}`;
                  })
                  .join('   ')}
              </Text>
            )}

            <Pressable
              style={[
                styles.addBtn,
                { backgroundColor: selectedExerciseIds.length > 0 ? colors.primary : colors.secondary },
              ]}
              onPress={handleConfirmAdd}
              disabled={selectedExerciseIds.length === 0}
            >
              <Feather
                name="plus"
                size={18}
                color={selectedExerciseIds.length > 0 ? '#fff' : colors.mutedForeground}
              />
              <Text
                style={[
                  styles.addBtnText,
                  { color: selectedExerciseIds.length > 0 ? '#fff' : colors.mutedForeground },
                ]}
              >
                {selectedExerciseIds.length === 0
                  ? 'Select exercises'
                  : `Add ${selectedExerciseIds.length} Exercise${selectedExerciseIds.length > 1 ? 's' : ''}`}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700' },
  content: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  blockCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  blockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
    borderBottomWidth: 1,
  },
  bpDot: { width: 8, height: 8, borderRadius: 4 },
  blockTitle: { flex: 1, fontSize: 15, fontWeight: '700' },

  emptyExerciseWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
  },
  emptyExerciseText: {
    fontSize: 12,
    fontStyle: 'italic',
  },

  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  exRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  exInfo: { flex: 1 },
  exName: { fontSize: 14, fontWeight: '600' },
  exTarget: { fontSize: 12 },
  dragHandle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tools: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 14, borderRadius: 12 },
  actionText: { fontSize: 14, fontWeight: '600' },
  filters: { gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },

  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15 },

  selectHint: { fontSize: 12, fontWeight: '500', paddingHorizontal: 20, paddingVertical: 8 },

  modalList: { paddingHorizontal: 16, gap: 8, paddingTop: 4 },

  bpOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  bpOptionDot: { width: 12, height: 12, borderRadius: 6 },
  bpOptionText: { flex: 1, fontSize: 15, fontWeight: '600' },

  exOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 12,
  },
  exOptionInfo: { flex: 1 },
  exOptionName: { fontSize: 15, fontWeight: '600' },
  exOptionMeta: { fontSize: 12 },

  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEmpty: { borderWidth: 1.5 },
  badgeNum: { color: '#fff', fontSize: 13, fontWeight: '800' },

  footer: {
    padding: 16,
    borderTopWidth: 1,
    gap: 10,
  },
  footerHint: { fontSize: 11, lineHeight: 16 },

  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 14,
  },
  addBtnText: { fontSize: 16, fontWeight: '700' },

});
