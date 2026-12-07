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
import { BODY_PARTS, getBodyPartColor, getExerciseBodyPartIds, matchesExerciseSearch } from '@/data/bodyParts';
import { EXERCISE_LIBRARY } from '@/data/exerciseLibrary';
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
    createBodyPartBlock,
    deleteBodyPartBlock,
    addExerciseToBlock,
    removeExerciseFromBlock,
    reorderExercisesInBlock,
    reorderBodyPartBlocks,
  } = useAppData();

  const [showBodyPartModal, setShowBodyPartModal] = useState(false);
  const [showExerciseModal, setShowExerciseModal] = useState<string | null>(null);
  const [filterBpId, setFilterBpId] = useState<string | null>(null);
  const [exSearch, setExSearch] = useState('');
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<string[]>([]);
  const [deleteBlockConfirm, setDeleteBlockConfirm] = useState<string | null>(null);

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

  const currentBlockBpIds = useMemo(
    () => new Set(blocks.map(b => b.bodyPartId)),
    [blocks]
  );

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

  function handleAddBodyPart(bodyPartId: string) {
    if (blocks.some(b => b.bodyPartId === bodyPartId)) {
      setShowBodyPartModal(false);
      return;
    }

    createBodyPartBlock(dayId, bodyPartId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowBodyPartModal(false);
  }

  function openExerciseModal(blockId: string, bpId: string) {
    setFilterBpId(bpId);
    setSelectedExerciseIds([]);
    setExSearch('');
    setShowExerciseModal(blockId);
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
    if (!showExerciseModal || selectedExerciseIds.length === 0) return;

    selectedExerciseIds.forEach(exId => {
      addExerciseToBlock(showExerciseModal, exId);
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowExerciseModal(null);
    setSelectedExerciseIds([]);
  }

  function confirmDeleteBlock() {
    if (deleteBlockConfirm) {
      deleteBodyPartBlock(deleteBlockConfirm);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setDeleteBlockConfirm(null);
  }

  function renderExerciseItem(blockId: string, bpColor: string) {
    return ({ item: wde, drag, isActive }: RenderItemParams<WorkoutDayExercise>) => {
      const ex = allExercises.find(e => e.id === wde.exerciseId);

      return (
        <View
          style={[
            styles.exerciseRow,
            { borderBottomColor: colors.border },
            isActive && { backgroundColor: bpColor + '18', opacity: 0.95 },
          ]}
        >
          <View style={styles.exRowLeft}>
            <View
              style={[
                styles.exBodyIcon,
                {
                  backgroundColor: getBodyPartColor(ex?.bodyPartId ?? 'core') + '18',
                  borderColor: getBodyPartColor(ex?.bodyPartId ?? 'core') + '35',
                },
              ]}
            >
              <View
                style={[
                  styles.exBodyDot,
                  { backgroundColor: getBodyPartColor(ex?.bodyPartId ?? 'core') },
                ]}
              />
            </View>

            <View style={styles.exInfo}>
              <Text style={[styles.exName, { color: colors.foreground }]}>
                {ex?.name ?? 'Exercise'}
              </Text>
              <Text style={[styles.exTarget, { color: colors.mutedForeground }]}>
                {wde.targetSets} sets × {wde.targetReps} reps
              </Text>
            </View>
          </View>

          <Pressable onPress={() => removeExerciseFromBlock(wde.id)} hitSlop={10}>
            <Feather name="trash-2" size={14} color={colors.mutedForeground} />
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

      <NestableScrollContainer
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 80 }]}
        showsVerticalScrollIndicator={false}
      >
        {blocks.length === 0 ? (
          <EmptyState
            icon="layers"
            title="No body parts yet"
            subtitle="Add body part sections to organize your exercises"
          />
        ) : (
          blocks.map((block, index) => {
            const bp = BODY_PARTS.find(b => b.id === block.bodyPartId);
            const bpColor = getBodyPartColor(block.bodyPartId);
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
                  <Text style={[styles.blockTitle, { color: colors.foreground }]}>
                    {bp?.name ?? block.bodyPartId}
                  </Text>

                  {([-1, 1] as const).map(offset => {
                    const disabled = index + offset < 0 || index + offset >= blocks.length;
                    return (
                      <Pressable key={offset} accessibilityRole="button"
                        accessibilityLabel={`Move ${bp?.name ?? block.bodyPartId} ${offset === -1 ? 'up' : 'down'}`}
                        disabled={disabled} hitSlop={6}
                        onPress={() => moveBlock(index, offset)}>
                        <Feather name={offset === -1 ? 'chevron-up' : 'chevron-down'} size={21}
                          color={disabled ? colors.border : colors.primary} />
                      </Pressable>
                    );
                  })}

                  <Pressable onPress={() => setDeleteBlockConfirm(block.id)} hitSlop={10}>
                    <Feather name="x" size={16} color={colors.mutedForeground} />
                  </Pressable>
                </View>

                {exercises.length === 0 ? (
                  <View style={styles.emptyExerciseWrap}>
                    <Text style={[styles.emptyExerciseText, { color: colors.mutedForeground }]}>
                      No exercises in this section yet
                    </Text>
                  </View>
                ) : (
                  <DraggableFlatList
                    data={exercises}
                    keyExtractor={item => item.id}
                    renderItem={renderExerciseItem(block.id, bpColor)}
                    onDragEnd={({ data }) => {
                      reorderExercisesInBlock(block.id, data.map(e => e.id));
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                    activationDistance={5}
                    scrollEnabled={false}
                  />
                )}

                <Pressable
                  style={[styles.addExBtn, { borderColor: bpColor + '40' }]}
                  onPress={() => openExerciseModal(block.id, block.bodyPartId)}
                >
                  <Feather name="plus" size={14} color={bpColor} />
                  <Text style={[styles.addExText, { color: bpColor }]}>Add Exercise</Text>
                </Pressable>
              </View>
            );
          })
        )}

        <AnimatedPressable
          style={[
            styles.addBlockBtn,
            { backgroundColor: colors.primary + '15', borderColor: colors.primary + '40' },
          ]}
          onPress={() => setShowBodyPartModal(true)}
        >
          <Feather name="plus" size={18} color={colors.primary} />
          <Text style={[styles.addBlockText, { color: colors.primary }]}>Add Body Part</Text>
        </AnimatedPressable>
      </NestableScrollContainer>

      {/* Body Part Picker Modal */}
      <Modal visible={showBodyPartModal} animationType="slide" presentationStyle="formSheet">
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
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Choose Body Part</Text>
            <Pressable onPress={() => setShowBodyPartModal(false)} hitSlop={12}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.modalList, { paddingBottom: 80 }]}
          >
            {BODY_PARTS.map(bp => {
              const alreadyAdded = currentBlockBpIds.has(bp.id);

              return (
                <TouchableOpacity
                  key={bp.id}
                  style={[
                    styles.bpOption,
                    {
                      backgroundColor: colors.card,
                      borderColor: alreadyAdded ? colors.primary : colors.border,
                      opacity: alreadyAdded ? 0.55 : 1,
                    },
                  ]}
                  onPress={() => handleAddBodyPart(bp.id)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.bpOptionDot, { backgroundColor: bp.color }]} />
                  <Text style={[styles.bpOptionText, { color: colors.foreground }]}>{bp.name}</Text>
                  {alreadyAdded && <Feather name="check" size={16} color={colors.primary} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </Modal>

      {/* Exercise Picker Modal */}
      <Modal visible={!!showExerciseModal} animationType="slide" presentationStyle="formSheet">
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
            <Pressable onPress={() => setShowExerciseModal(null)} hitSlop={12}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Add Exercises</Text>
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

          <Text style={[styles.selectHint, { color: colors.mutedForeground }]}>
            {filteredExercises.length} exercises
            {selectedExerciseIds.length > 0 ? ` · ${selectedExerciseIds.length} selected` : ''}
          </Text>

          <View style={{ flex: 1 }}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.modalList, { paddingBottom: 16 }]}
            >
              {filteredExercises.map((ex, idx) => {
                const alreadyInBlock = showExerciseModal
                  ? store.workoutDayExercises.some(
                    e => e.bodyPartBlockId === showExerciseModal && e.exerciseId === ex.id
                  )
                  : false;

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
                      alreadyInBlock && { opacity: 0.45 },
                    ]}
                    onPress={() => !alreadyInBlock && toggleExerciseSelection(ex.id)}
                    disabled={alreadyInBlock}
                    activeOpacity={0.7}
                  >
                    <View style={styles.exOptionInfo}>
                      <Text
                        style={[
                          styles.exOptionName,
                          { color: alreadyInBlock ? colors.mutedForeground : colors.foreground },
                        ]}
                      >
                        {ex.name}
                      </Text>
                      <Text style={[styles.exOptionMeta, { color: colors.mutedForeground }]}>
                        {ex.equipmentType}
                        {ex.isCustom ? ' · Custom' : ''}
                      </Text>
                    </View>

                    {alreadyInBlock ? (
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
              <Text style={[styles.footerHint, { color: colors.mutedForeground }]}>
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

      {/* Delete block confirm modal */}
      <Modal visible={!!deleteBlockConfirm} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.confirmIcon, { backgroundColor: colors.destructive + '20' }]}>
              <Feather name="alert-triangle" size={26} color={colors.destructive} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.foreground }]}>Remove Section?</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground }]}>
              This will also remove all exercises in this section.
            </Text>
            <View style={styles.confirmBtns}>
              <Pressable
                style={[styles.confirmCancel, { borderColor: colors.border }]}
                onPress={() => setDeleteBlockConfirm(null)}
              >
                <Text style={[styles.confirmCancelText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmRemove, { backgroundColor: colors.destructive }]}
                onPress={confirmDeleteBlock}
              >
                <Text style={styles.confirmRemoveText}>Remove</Text>
              </Pressable>
            </View>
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
  exBodyIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  exBodyDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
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

  addExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    margin: 10,
    borderRadius: 10,
  },
  addExText: { fontSize: 13, fontWeight: '600' },

  addBlockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  addBlockText: { fontSize: 15, fontWeight: '600' },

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

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  confirmCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  confirmTitle: { fontSize: 20, fontWeight: '700' },
  confirmSub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  confirmBtns: { flexDirection: 'row', gap: 12, marginTop: 8, width: '100%' },
  confirmCancel: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  confirmCancelText: { fontSize: 15, fontWeight: '600' },
  confirmRemove: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  confirmRemoveText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
