import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { TopBar } from '@/components/TopBar';
import { BodyMeasurements } from '@/components/BodyMeasurements';
import { AnimatedPopup } from '@/components/ui/AnimatedPopup';
import { useAppData } from '@/context/AppDataContext';
import { useColors } from '@/hooks/useColors';

// ─── Height helpers ────────────────────────────────────────────────────────────
function cmToFtIn(cm: number): { ft: number; inches: number } {
  const totalInches = cm / 2.54;
  const ft = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { ft, inches };
}

function ftInToCm(ft: number, inches: number): number {
  return Math.round((ft * 12 + inches) * 2.54);
}

function formatHeight(cm: number | undefined, unit: 'ft' | 'cm'): string {
  if (!cm) return '—';
  if (unit === 'cm') return `${cm} cm`;
  const { ft, inches } = cmToFtIn(cm);
  return `${ft}' ${inches}"`;
}



// ─── Info row used in view mode ────────────────────────────────────────────────
function InfoRow({ label, value, colors }: { label: string; value: string; colors: any }) {
  return (
    <View style={[infoStyles.row, { borderBottomColor: colors.border }]}>
      <Text style={[infoStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[infoStyles.value, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}
const infoStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1 },
  label: { fontSize: 13, fontWeight: '600' },
  value: { fontSize: 14, fontWeight: '500' },
});

// ─── Main screen ───────────────────────────────────────────────────────────────
export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { store, updateProfile, addBodyWeightLog, deleteBodyWeightLog } = useAppData();

  const profile = store.settings.profile ?? {};
  const heightUnit: 'ft' | 'cm' = profile.heightUnit ?? 'ft';

  // Edit mode state
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftHeightUnit, setDraftHeightUnit] = useState<'ft' | 'cm'>(heightUnit);
  const [draftFt, setDraftFt] = useState('');
  const [draftIn, setDraftIn] = useState('');
  const [draftHeightCm, setDraftHeightCm] = useState('');
  const [draftWeight, setDraftWeight] = useState('');
  const [draftTarget, setDraftTarget] = useState('');
  const [draftNotes, setDraftNotes] = useState('');

  // Body-weight log modal
  const [logOpen, setLogOpen] = useState(false);
  const weightField = useRef<TextInputInstance>(null);
  const focusWeightField = useCallback(() => weightField.current?.focus(), []);
  const closeWeightLog = useCallback(() => setLogOpen(false), []);
  const [logWeight, setLogWeight] = useState('');
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [logNote, setLogNote] = useState('');

  const measurements = useMemo(
    () => [...(store.measurements ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    [store.measurements],
  );

  const chartPoints = useMemo(() => {
    const values = measurements.map(m => m.weight);
    if (values.length === 0) return [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(max - min, 1);
    const width = 240;
    const height = 120;
    const paddingX = 12;
    const paddingY = 12;
    const plotWidth = width - 2 * paddingX;
    const plotHeight = height - 2 * paddingY;

    return values.map((v, i) => {
      const x = values.length === 1 ? width / 2 : paddingX + (i / (values.length - 1)) * plotWidth;
      const y = paddingY + plotHeight - ((v - min) / range) * plotHeight;
      return { x, y };
    });
  }, [measurements]);

  const path = useMemo(() => {
    if (chartPoints.length < 2) return '';
    return chartPoints.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
  }, [chartPoints]);

  const latest = measurements.at(-1)?.weight;

  // ── Open edit mode ──────────────────────────────────────────────────────────
  function openEdit() {
    setDraftName(profile.name ?? '');
    const unit = profile.heightUnit ?? 'ft';
    setDraftHeightUnit(unit);
    if (unit === 'ft' && profile.heightCm) {
      const { ft, inches } = cmToFtIn(profile.heightCm);
      setDraftFt(String(ft));
      setDraftIn(String(inches));
    } else {
      setDraftFt('');
      setDraftIn('');
    }
    setDraftHeightCm(profile.heightCm?.toString() ?? '');
    setDraftWeight(profile.weightKg?.toString() ?? '');
    setDraftTarget(profile.targetWeightKg?.toString() ?? '');
    setDraftNotes(profile.notes ?? '');
    setEditing(true);
  }

  // ── Save edits ──────────────────────────────────────────────────────────────
  function saveEdit() {
    let heightCm: number | undefined;
    if (draftHeightUnit === 'ft') {
      const ft = parseFloat(draftFt);
      const inches = parseFloat(draftIn || '0');
      if (!isNaN(ft)) heightCm = ftInToCm(ft, isNaN(inches) ? 0 : inches);
    } else {
      const val = parseFloat(draftHeightCm);
      if (!isNaN(val)) heightCm = val;
    }

    updateProfile({
      name: draftName.trim(),
      heightCm,
      heightUnit: draftHeightUnit,
      weightKg: draftWeight ? parseFloat(draftWeight) : undefined,
      targetWeightKg: draftTarget ? parseFloat(draftTarget) : undefined,
      notes: draftNotes.trim(),
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditing(false);
  }

  // ── Log body weight ─────────────────────────────────────────────────────────
  function handleAddLog() {
    const parsed = parseFloat(logWeight);
    if (isNaN(parsed)) return;
    addBodyWeightLog(parsed, new Date(logDate).toISOString(), logNote.trim() || undefined);
    setLogWeight('');
    setLogNote('');
    setLogOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  const weightUnit = store.settings.unit;

  // ── Avatar initials ─────────────────────────────────────────────────────────
  const initials = profile.name
    ? profile.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  const inputStyle = [styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar showBack />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header: avatar + name ───────────────────────────────── */}
        <View style={styles.heroRow}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.heroName, { color: colors.foreground }]} numberOfLines={1}>
              {profile.name || 'Your Name'}
            </Text>
            <Text style={[styles.heroSub, { color: colors.mutedForeground }]}>
              {profile.notes ? profile.notes.slice(0, 60) + (profile.notes.length > 60 ? '…' : '') : 'Tap Edit to set up your profile'}
            </Text>
          </View>
          <Pressable
            style={[styles.editBtn, { backgroundColor: editing ? colors.primary : colors.secondary }]}
            onPress={editing ? saveEdit : openEdit}
          >
            <Feather name={editing ? 'check' : 'edit-2'} size={16} color={editing ? '#fff' : colors.foreground} />
            <Text style={[styles.editBtnText, { color: editing ? '#fff' : colors.foreground }]}>
              {editing ? 'Save' : 'Edit'}
            </Text>
          </Pressable>
        </View>

        {/* ── VIEW MODE ───────────────────────────────────────────── */}
        {!editing && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Personal Details</Text>
            <InfoRow label="Height" value={formatHeight(profile.heightCm, heightUnit)} colors={colors} />
            <InfoRow label="Current Weight" value={(latest ?? profile.weightKg) ? `${latest ?? profile.weightKg} ${weightUnit}` : '—'} colors={colors} />
            <InfoRow label="Target Weight" value={profile.targetWeightKg ? `${profile.targetWeightKg} ${weightUnit}` : '—'} colors={colors} />
            {profile.notes ? (
              <View style={{ paddingTop: 12 }}>
                <Text style={[infoStyles.label, { color: colors.mutedForeground, marginBottom: 4 }]}>Notes</Text>
                <Text style={[{ color: colors.foreground, fontSize: 14, lineHeight: 20 }]}>{profile.notes}</Text>
              </View>
            ) : null}
          </View>
        )}

        {/* ── EDIT MODE ───────────────────────────────────────────── */}
        {editing && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Personal Details</Text>

            {/* Name */}
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Name</Text>
              <TextInput
                style={inputStyle}
                value={draftName}
                onChangeText={setDraftName}
                placeholder="Your name"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>

            {/* Height with unit toggle */}
            <View style={styles.field}>
              <View style={styles.fieldHeaderRow}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Height</Text>
                <View style={[styles.unitToggle, { backgroundColor: colors.secondary }]}>
                  {(['ft', 'cm'] as const).map(u => (
                    <Pressable
                      key={u}
                      style={[styles.unitBtn, draftHeightUnit === u && { backgroundColor: colors.primary }]}
                      onPress={() => {
                        // Convert current value when switching units
                        if (u === 'cm' && draftHeightUnit === 'ft') {
                          const ft = parseFloat(draftFt);
                          const inches = parseFloat(draftIn || '0');
                          if (!isNaN(ft)) {
                            setDraftHeightCm(String(ftInToCm(ft, isNaN(inches) ? 0 : inches)));
                          }
                        } else if (u === 'ft' && draftHeightUnit === 'cm') {
                          const cm = parseFloat(draftHeightCm);
                          if (!isNaN(cm)) {
                            const { ft, inches } = cmToFtIn(cm);
                            setDraftFt(String(ft));
                            setDraftIn(String(inches));
                          }
                        }
                        setDraftHeightUnit(u);
                        Haptics.selectionAsync();
                      }}
                    >
                      <Text style={[styles.unitBtnText, { color: draftHeightUnit === u ? '#fff' : colors.mutedForeground }]}>
                        {u}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {draftHeightUnit === 'ft' ? (
                <View style={styles.ftRow}>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[inputStyle, { textAlign: 'center' }]}
                      value={draftFt}
                      onChangeText={setDraftFt}
                      keyboardType="numeric"
                      placeholder="5"
                      placeholderTextColor={colors.mutedForeground}
                    />
                    <Text style={[styles.ftUnit, { color: colors.mutedForeground }]}>ft</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[inputStyle, { textAlign: 'center' }]}
                      value={draftIn}
                      onChangeText={setDraftIn}
                      keyboardType="numeric"
                      placeholder="9"
                      placeholderTextColor={colors.mutedForeground}
                    />
                    <Text style={[styles.ftUnit, { color: colors.mutedForeground }]}>in</Text>
                  </View>
                </View>
              ) : (
                <TextInput
                  style={inputStyle}
                  value={draftHeightCm}
                  onChangeText={setDraftHeightCm}
                  keyboardType="numeric"
                  placeholder="175"
                  placeholderTextColor={colors.mutedForeground}
                />
              )}
            </View>

            {/* Weight row */}
            <View style={styles.twoColRow}>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                  Current Weight ({weightUnit})
                </Text>
                <TextInput
                  style={inputStyle}
                  value={draftWeight}
                  onChangeText={setDraftWeight}
                  keyboardType="numeric"
                  placeholder="75"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                  Target ({weightUnit})
                </Text>
                <TextInput
                  style={inputStyle}
                  value={draftTarget}
                  onChangeText={setDraftTarget}
                  keyboardType="numeric"
                  placeholder="70"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
            </View>

            {/* Notes */}
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Notes</Text>
              <TextInput
                style={[inputStyle, styles.textArea]}
                value={draftNotes}
                onChangeText={setDraftNotes}
                multiline
                numberOfLines={4}
                placeholder="Goals, injuries, reminders…"
                placeholderTextColor={colors.mutedForeground}
                textAlignVertical="top"
              />
            </View>

            {/* Cancel + Save */}
            <View style={styles.editActions}>
              <Pressable
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setEditing(false)}
              >
                <Text style={[styles.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={saveEdit}>
                <Text style={styles.saveBtnText}>Save</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* ── Body-weight history ──────────────────────────────────── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Body Weight</Text>
              <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                {latest ? `Latest: ${latest.toFixed(1).replace(/\.0$/, '')} ${weightUnit}` : 'No logs yet'}
              </Text>
            </View>
            <Pressable
              style={[styles.logBtn, { backgroundColor: colors.primary }]}
              onPress={() => setLogOpen(true)}
            >
              <Feather name="plus" size={16} color="#fff" />
              <Text style={styles.logBtnText}>Log</Text>
            </Pressable>
          </View>

          {measurements.length > 0 ? (
            <>
              <Svg width="100%" height={120} viewBox="0 0 240 120">
                {path ? (
                  <Path
                    d={path}
                    stroke={colors.primary}
                    strokeWidth={3}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
                {measurements.map((m, i) => {
                  const pt = chartPoints[i];
                  if (!pt) return null;
                  return <Circle key={m.id} cx={pt.x} cy={pt.y} r={4} fill={colors.primary} />;
                })}
              </Svg>

              <View style={styles.logList}>
                {measurements.slice().reverse().map(log => (
                  <View key={log.id} style={[styles.logRow, { borderBottomColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.logWeight, { color: colors.foreground }]}>
                        {log.weight.toFixed(1).replace(/\.0$/, '')} {weightUnit}
                      </Text>
                      <Text style={[styles.logMeta, { color: colors.mutedForeground }]}>
                        {new Date(log.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        {log.note ? ` · ${log.note}` : ''}
                      </Text>
                    </View>
                    <Pressable onPress={() => deleteBodyWeightLog(log.id)} hitSlop={10}>
                      <Feather name="trash-2" size={15} color={colors.mutedForeground} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No weight logs yet. Tap Log to add your first entry.
            </Text>
          )}
        </View>
        <BodyMeasurements />
      </ScrollView>

      {/* ── Log body-weight modal ───────────────────────────────────── */}
      <AnimatedPopup visible={logOpen} placement="center" onClose={closeWeightLog} onOpened={focusWeightField}>
        <View style={[styles.modal, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Log Body Weight</Text>

          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
            Weight ({weightUnit})
          </Text>
          <TextInput
            ref={weightField}
            style={[inputStyle, { marginBottom: 8 }]}
            value={logWeight}
            onChangeText={setLogWeight}
            keyboardType="numeric"
            placeholder="75.2"
            placeholderTextColor={colors.mutedForeground}
          />

          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Date</Text>
          <TextInput
            style={[inputStyle, { marginBottom: 8 }]}
            value={logDate}
            onChangeText={setLogDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.mutedForeground}
          />

          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Note (optional)</Text>
          <TextInput
            style={[inputStyle, { marginBottom: 16 }]}
            value={logNote}
            onChangeText={setLogNote}
            placeholder="Morning fasted, etc."
            placeholderTextColor={colors.mutedForeground}
          />

          <View style={styles.editActions}>
            <Pressable style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={closeWeightLog}>
              <Text style={[styles.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleAddLog}>
              <Text style={styles.saveBtnText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </AnimatedPopup>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 16 },

  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 8,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  heroName: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  heroSub: { fontSize: 12, marginTop: 2 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  editBtnText: { fontSize: 13, fontWeight: '700' },

  card: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardSub: { fontSize: 12, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },

  field: { gap: 6 },
  fieldLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  fieldHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { borderRadius: 12, borderWidth: 1, padding: 13, fontSize: 15 },
  textArea: { minHeight: 90 },

  unitToggle: { flexDirection: 'row', borderRadius: 10, padding: 2, gap: 2 },
  unitBtn: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
  unitBtnText: { fontSize: 12, fontWeight: '700' },

  ftRow: { flexDirection: 'row', gap: 10 },
  ftUnit: { fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 4 },

  twoColRow: { flexDirection: 'row', gap: 10 },

  editActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 13, borderWidth: 1, alignItems: 'center' },
  cancelBtnText: { fontSize: 14, fontWeight: '700' },
  saveBtn: { flex: 1, padding: 14, borderRadius: 13, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  logBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  logList: { gap: 2 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  logWeight: { fontSize: 15, fontWeight: '700' },
  logMeta: { fontSize: 12, marginTop: 2 },
  emptyText: { fontSize: 13, textAlign: 'center', paddingVertical: 12 },

  modal: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 8,
  },
});
