import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, Image, FlatList } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { BodyMap } from '@/components/BodyMap';
import { useAppData } from '@/context/AppDataContext';
import { BODY_PARTS, getBodyPart, getBodyPartColor, getExerciseBodyPartIds, matchesExerciseSearch, MUSCLE_SLUG_NAMES, SLUG_TO_BODY_PART_ID } from '@/data/bodyParts';
import { EXERCISE_LIBRARY } from '@/data/exerciseLibrary';
import { useColors } from '@/hooks/useColors';
import { EquipmentType, Exercise } from '@/types';

const EQUIPMENT_TYPES: EquipmentType[] = ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell', 'band', 'other'];
const equipmentLabel = (equipment: EquipmentType) => equipment[0].toUpperCase() + equipment.slice(1);

function getMuscleThumb(partId: string) {
  switch (partId) {
    case 'chest': return require('@/assets/images/chest_thumb.png');
    case 'back': return require('@/assets/images/back_thumb.png');
    case 'shoulders': return require('@/assets/images/shoulders_thumb.png');
    case 'traps': return require('@/assets/images/traps_thumb.png');
    case 'biceps': return require('@/assets/images/biceps_thumb.png');
    case 'triceps': return require('@/assets/images/triceps_thumb.png');
    case 'forearms': return require('@/assets/images/forearms_thumb.png');
    case 'quads': return require('@/assets/images/quads_thumb.png');
    case 'hamstrings': return require('@/assets/images/hamstrings_thumb.png');
    case 'glutes': return require('@/assets/images/glutes_thumb.png');
    case 'calves': return require('@/assets/images/calves_thumb.png');
    case 'core': return require('@/assets/images/core_thumb.png');
    case 'fullbody': return require('@/assets/images/full_body_thumb.png');
    default: return require('@/assets/images/core_thumb.png');
  }
}

export default function LibraryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store, deleteCustomExercise, updateCustomExercise } = useAppData();

  const [search, setSearch] = useState('');
  const [selectedBp, setSelectedBp] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<EquipmentType | null>(null);
  const [customOnly, setCustomOnly] = useState(false);

  // Edit states
  const [editExercise, setEditExercise] = useState<Exercise | null>(null);
  const [editName, setEditName] = useState('');
  const [editEquip, setEditEquip] = useState<EquipmentType>('barbell');
  const [editMuscles, setEditMuscles] = useState<string[]>([]);

  const derivedEditBp = useMemo(() => {
    return editMuscles.map(slug => SLUG_TO_BODY_PART_ID[slug]).find(Boolean) ?? '';
  }, [editMuscles]);

  const handleEditMuscleToggle = useCallback((slug: string) => {
    if (!SLUG_TO_BODY_PART_ID[slug]) return;
    setEditMuscles(prev =>
      prev.includes(slug) ? prev.filter(s => s !== slug) : [...prev, slug]
    );
  }, []);

  const canSave = editName.trim().length > 0 && !!derivedEditBp;

  function handleSaveEdit() {
    if (!editExercise || !canSave) return;
    updateCustomExercise(editExercise.id, {
      name: editName.trim(),
      equipmentType: editEquip,
      bodyPartId: derivedEditBp,
      targetMuscles: editMuscles,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditExercise(null);
  }

  function handleDeleteClick(id: string, name: string) {
    Alert.alert(
      'Delete Exercise',
      `Are you sure you want to delete "${name}"? This will also remove it from any days, set logs, and PRs.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteCustomExercise(id);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          },
        },
      ]
    );
  }

  const allExercises = useMemo(() => [...EXERCISE_LIBRARY, ...store.customExercises], [store.customExercises]);

  const filtered = useMemo(() =>
    allExercises.filter(ex =>
      matchesExerciseSearch(ex, search)
      && (!selectedBp || getExerciseBodyPartIds(ex).includes(selectedBp))
      && (!equipment || ex.equipmentType === equipment)
      && (!customOnly || ex.isCustom)
    ).sort((a, b) => a.name.localeCompare(b.name)),
    [allExercises, search, selectedBp, equipment, customOnly]
  );


  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar showBack />
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Exercise Library</Text>
        <Pressable onPress={() => router.push('/library/add')} hitSlop={8}>
          <Feather name="plus-circle" size={24} color={colors.primary} />
        </Pressable>
      </View>

      <View style={[styles.searchWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="search" size={16} color={colors.mutedForeground} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          placeholder="Search name, muscle, or equipment"
          placeholderTextColor={colors.mutedForeground}
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Feather name="x" size={16} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bpFilterScroll}
        contentContainerStyle={styles.bpFilter}
      >
        <Pressable
          style={[
            styles.bpChip,
            {
              backgroundColor: !selectedBp ? colors.primary : 'transparent',
              borderColor: !selectedBp ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setSelectedBp(null)}
        >
          <Text style={[styles.bpChipText, { color: !selectedBp ? '#fff' : colors.mutedForeground }]}>All</Text>
        </Pressable>
        {BODY_PARTS.map(bp => (
          <Pressable
            key={bp.id}
            style={[
              styles.bpChip,
              {
                backgroundColor: selectedBp === bp.id ? bp.color : 'transparent',
                borderColor: selectedBp === bp.id ? bp.color : colors.border,
              },
            ]}
            onPress={() => setSelectedBp(selectedBp === bp.id ? null : bp.id)}
          >
            <Text style={[styles.bpChipText, { color: selectedBp === bp.id ? '#fff' : colors.mutedForeground }]}>
              {bp.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bpFilterScroll}
        contentContainerStyle={styles.bpFilter}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: customOnly }}
          onPress={() => setCustomOnly(value => !value)}
          style={[styles.bpChip, { borderColor: colors.border, backgroundColor: customOnly ? colors.primary : colors.card }]}>
          <Text style={[styles.bpChipText, { color: customOnly ? '#fff' : colors.foreground }]}>My exercises</Text>
        </Pressable>
        {([null, ...EQUIPMENT_TYPES]).map(option => (
          <Pressable key={option ?? 'any'} accessibilityRole="button" accessibilityState={{ selected: option === equipment }}
            onPress={() => setEquipment(option)}
            style={[styles.bpChip, { borderColor: colors.border, backgroundColor: option === equipment ? colors.primary : colors.card }]}>
            <Text style={[styles.bpChipText, { color: option === equipment ? '#fff' : colors.foreground }]}>
              {option ? equipmentLabel(option) : 'Any equipment'}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={ex => ex.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={15}
        maxToRenderPerBatch={20}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={{ paddingVertical: 24, alignItems: 'center', gap: 12 }}>
            <Text style={{ color: colors.mutedForeground }}>No exercises match your filters.</Text>
            <Pressable onPress={() => { setSearch(''); setSelectedBp(null); setEquipment(null); setCustomOnly(false); }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Clear filters</Text>
            </Pressable>
          </View>
        }
        ListHeaderComponent={
          <Text style={[styles.count, { color: colors.mutedForeground }]}>
            {filtered.length} exercises
          </Text>
        }
        renderItem={({ item: ex }) => {
          const parts = getExerciseBodyPartIds(ex);
          const bpColor = getBodyPartColor(parts[0]);
          return (
            <View style={[styles.exRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.exBodyIcon, { backgroundColor: bpColor + '20', borderColor: bpColor + '40' }]}>
                <Image
                  source={getMuscleThumb(parts[0])}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              </View>
              <View style={styles.exInfo}>
                <Text style={[styles.exName, { color: colors.foreground }]}>{ex.name}</Text>
                <Text style={[styles.exMeta, { color: colors.mutedForeground }]}>
                  {equipmentLabel(ex.equipmentType)}{ex.isCustom ? ' · Custom' : ''}
                </Text>
                <Text style={[styles.exMeta, { color: colors.mutedForeground }]}>
                  {parts.map(id => getBodyPart(id)?.name ?? id).join(' · ')}
                </Text>
              </View>
              {ex.isCustom && (
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => {
                      setEditExercise(ex);
                      setEditName(ex.name);
                      setEditEquip(ex.equipmentType);
                      setEditMuscles(ex.targetMuscles?.some(slug => SLUG_TO_BODY_PART_ID[slug]) ? ex.targetMuscles : parts.slice(0, 1));
                    }}
                    hitSlop={8}
                    style={styles.actionBtn}
                  >
                    <Feather name="edit-2" size={16} color={colors.foreground} />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDeleteClick(ex.id, ex.name)}
                    hitSlop={8}
                    style={styles.actionBtn}
                  >
                    <Feather name="trash-2" size={16} color={colors.destructive} />
                  </Pressable>
                </View>
              )}
            </View>
          );
        }}
      />

      {/* Edit Exercise Modal */}
      <Modal visible={!!editExercise} animationType="slide" presentationStyle="formSheet">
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
            <Pressable onPress={() => setEditExercise(null)} hitSlop={12}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Edit Exercise</Text>
            <Pressable
              onPress={handleSaveEdit}
              disabled={!canSave}
              hitSlop={12}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: '700',
                  color: canSave ? colors.primary : colors.mutedForeground,
                }}
              >
                Save
              </Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[styles.modalForm, { paddingBottom: insets.bottom + 40 }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Exercise Name */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Exercise Name</Text>
              <TextInput
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                value={editName}
                onChangeText={setEditName}
                placeholder="Exercise Name"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>

            {/* Target Muscles — Visual Body Map */}
            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Target Muscles</Text>
                {editMuscles.length > 0 && (
                  <Text style={[styles.muscleCount, { color: colors.primary }]}>
                    {editMuscles.length} selected
                  </Text>
                )}
              </View>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Tap muscles on the figure to select
              </Text>

              <View style={[styles.bodyMapCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.bodyMapRow}>
                  <View style={styles.bodyMapCol}>
                    <Text style={[styles.sideLabel, { color: colors.mutedForeground }]}>FRONT</Text>
                    <BodyMap
                      selectedMuscles={editMuscles}
                      onMusclePress={handleEditMuscleToggle}
                      side="front"
                      size={118}
                    />
                  </View>
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.bodyMapCol}>
                    <Text style={[styles.sideLabel, { color: colors.mutedForeground }]}>BACK</Text>
                    <BodyMap
                      selectedMuscles={editMuscles}
                      onMusclePress={handleEditMuscleToggle}
                      side="back"
                      size={118}
                    />
                  </View>
                </View>
              </View>

              {/* Selected muscle chips */}
              {editMuscles.length > 0 ? (
                <View style={styles.chipRow}>
                  {editMuscles.map(slug => {
                    const partId = SLUG_TO_BODY_PART_ID[slug];
                    const color = partId ? getBodyPartColor(partId) : colors.primary;
                    return (
                      <Pressable
                        key={slug}
                        style={[styles.muscleChip, { backgroundColor: color + '22', borderColor: color }]}
                        onPress={() => handleEditMuscleToggle(slug)}
                      >
                        <Text style={[styles.muscleChipText, { color }]}>
                          {MUSCLE_SLUG_NAMES[slug] ?? slug}
                        </Text>
                        <Feather name="x" size={11} color={color} />
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Text style={[styles.noMuscle, { color: colors.mutedForeground }]}>
                  No muscles selected — tap the figure above
                </Text>
              )}
            </View>

            {/* Equipment */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Equipment</Text>
              <View style={styles.chipGrid}>
                {EQUIPMENT_TYPES.map(eq => (
                  <TouchableOpacity
                    key={eq}
                    style={[
                      styles.optChip,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      editEquip === eq && { backgroundColor: colors.primary, borderColor: colors.primary }
                    ]}
                    onPress={() => setEditEquip(eq)}
                  >
                    <Text style={[styles.optChipText, { color: editEquip === eq ? '#fff' : colors.mutedForeground }]}>
                      {eq}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <Pressable
              style={[styles.createBtn, { backgroundColor: canSave ? colors.primary : colors.secondary }]}
              onPress={handleSaveEdit}
              disabled={!canSave}
            >
              <Text style={[styles.createBtnText, { color: canSave ? '#fff' : colors.mutedForeground }]}>
                Save Changes
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1,
  },
  title: { flex: 1, fontSize: 24, fontWeight: '700' },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 20, marginVertical: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15 },
  bpFilterScroll: { flexGrow: 0, flexShrink: 0, height: 46 },
  bpFilter: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 6, gap: 8,
  },
  bpChip: {
    paddingHorizontal: 14, borderRadius: 20, borderWidth: 1,
    height: 34, alignItems: 'center', justifyContent: 'center',
  },
  bpChipText: { fontSize: 13, fontWeight: '600' },
  list: { paddingHorizontal: 16, gap: 8 },
  count: { fontSize: 12, fontWeight: '500', marginBottom: 4 },
  exRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 14, borderRadius: 12, borderWidth: 1,
  },
  exBodyIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  exInfo: { flex: 1 },
  exName: { fontSize: 15, fontWeight: '600' },
  exMeta: { fontSize: 12 },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalForm: { padding: 20, gap: 20 },
  field: { gap: 10 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  muscleCount: { fontSize: 13, fontWeight: '700' },
  hint: { fontSize: 13, marginTop: -4 },
  input: { borderRadius: 14, padding: 16, fontSize: 16, borderWidth: 1 },
  bodyMapCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    paddingVertical: 16,
  },
  bodyMapRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-around',
  },
  bodyMapCol: { alignItems: 'center', gap: 8 },
  divider: { width: 1, alignSelf: 'stretch', marginVertical: 8 },
  sideLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  muscleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  muscleChipText: { fontSize: 13, fontWeight: '700' },
  noMuscle: { fontSize: 13, fontStyle: 'italic' },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  optChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1 },
  optChipText: { fontSize: 14, fontWeight: '600' },
  createBtn: {
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  createBtnText: { fontSize: 17, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    padding: 6,
  },
});
