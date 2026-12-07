import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { BodyMap } from '@/components/BodyMap';
import { useAppData } from '@/context/AppDataContext';
import { MUSCLE_SLUG_NAMES, SLUG_TO_BODY_PART_ID, getBodyPartColor } from '@/data/bodyParts';
import { useColors } from '@/hooks/useColors';
import { EquipmentType } from '@/types';

const EQUIPMENT_TYPES: EquipmentType[] = ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell', 'band', 'other'];

export default function AddExerciseScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addCustomExercise } = useAppData();

  const [newName, setNewName] = useState('');
  const [selectedMuscles, setSelectedMuscles] = useState<string[]>([]);
  const [newEquip, setNewEquip] = useState<EquipmentType>('barbell');

  const derivedBodyPartId = useMemo(() => {
    return selectedMuscles.map(slug => SLUG_TO_BODY_PART_ID[slug]).find(Boolean) ?? '';
  }, [selectedMuscles]);

  const handleMuscleToggle = useCallback((slug: string) => {
    if (!SLUG_TO_BODY_PART_ID[slug]) return;
    setSelectedMuscles(prev =>
      prev.includes(slug) ? prev.filter(s => s !== slug) : [...prev, slug]
    );
  }, []);

  const canCreate = newName.trim().length > 0 && !!derivedBodyPartId;

  function handleCreate() {
    if (!canCreate) return;
    addCustomExercise(newName.trim(), derivedBodyPartId, newEquip, selectedMuscles);
    router.back();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar showBack />

      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>New Custom Exercise</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.form, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Exercise Name */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>Exercise Name</Text>
          <TextInput
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
            placeholder="e.g. Bulgarian Split Squat"
            placeholderTextColor={colors.mutedForeground}
            value={newName}
            onChangeText={setNewName}
            autoFocus
          />
        </View>

        {/* Target Muscles — Visual Body Map */}
        <View style={styles.field}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>Target Muscles</Text>
            {selectedMuscles.length > 0 && (
              <Text style={[styles.muscleCount, { color: colors.primary }]}>
                {selectedMuscles.length} selected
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
                  selectedMuscles={selectedMuscles}
                  onMusclePress={handleMuscleToggle}
                  side="front"
                  size={118}
                />
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.bodyMapCol}>
                <Text style={[styles.sideLabel, { color: colors.mutedForeground }]}>BACK</Text>
                <BodyMap
                  selectedMuscles={selectedMuscles}
                  onMusclePress={handleMuscleToggle}
                  side="back"
                  size={118}
                />
              </View>
            </View>
          </View>

          {/* Selected muscle chips */}
          {selectedMuscles.length > 0 ? (
            <View style={styles.chipRow}>
              {selectedMuscles.map(slug => {
                const partId = SLUG_TO_BODY_PART_ID[slug];
                const color = partId ? getBodyPartColor(partId) : colors.primary;
                return (
                  <Pressable
                    key={slug}
                    style={[styles.muscleChip, { backgroundColor: color + '22', borderColor: color }]}
                    onPress={() => handleMuscleToggle(slug)}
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
                  newEquip === eq && { backgroundColor: colors.primary, borderColor: colors.primary }
                ]}
                onPress={() => setNewEquip(eq)}
              >
                <Text style={[styles.optChipText, { color: newEquip === eq ? '#fff' : colors.mutedForeground }]}>
                  {eq}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <Pressable
          style={[styles.createBtn, { backgroundColor: canCreate ? colors.primary : colors.secondary }]}
          onPress={handleCreate}
          disabled={!canCreate}
        >
          <Text style={[styles.createBtnText, { color: canCreate ? '#fff' : colors.mutedForeground }]}>
            Create Exercise
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  form: { padding: 20, gap: 24 },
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
});
