import { Feather } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { localDate, measurementBatch, measurementFormat, measurementSummary, validLogDate } from '@/data/measurements';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppData } from '@/context/AppDataContext';
import { useColors } from '@/hooks/useColors';
import { MEASUREMENT_SITES, MeasurementSite } from '@/types';

export function BodyMeasurements() {
  const colors = useColors();
  const router = useRouter();
  const { store } = useAppData();
  const [editing, setEditing] = useState(false);
  const { unit, format } = measurementFormat(store.settings);
  const summary = measurementSummary(store.settings.bodyPartMeasurements ?? []);

  return (
    <>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="View measurement logs"
          onPress={() => router.push('/logs/measurements')} style={StyleSheet.absoluteFill} />
        <View style={styles.row} pointerEvents="box-none">
          <View pointerEvents="none" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.title, { flexShrink: 1, color: colors.foreground }]}>Body Measurements</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Log measurement" hitSlop={6}
            style={[styles.plus, { backgroundColor: colors.primary }]}
            onPress={() => setEditing(true)}>
            <Feather name="plus" size={20} color="#fff" />
          </Pressable>
        </View>
        {summary.length ? (
          <View pointerEvents="none" style={styles.grid}>
            {summary.map(({ site, latest }) => (
              <View key={site} style={[styles.cell, { backgroundColor: colors.secondary }]}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: colors.mutedForeground }}>{site}</Text>
                <Text style={{ fontSize: 20, fontWeight: '700', color: colors.foreground }}>
                  {format(latest.centimeters)} <Text style={{ fontSize: 13, color: colors.mutedForeground }}>{unit}</Text>
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text pointerEvents="none" style={{ color: colors.mutedForeground }}>Tap + to record your first measurement.</Text>
        )}
      </View>
      {editing && <MeasurementForm close={() => setEditing(false)} />}
    </>
  );
}

function MeasurementForm({ close }: { close: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { store, addBodyPartMeasurements } = useAppData();
  const { unit, scale } = measurementFormat(store.settings);
  const [date, setDate] = useState(() => localDate(new Date()));
  const [values, setValues] = useState<Partial<Record<MeasurementSite, string>>>({});
  const [active, setActive] = useState<number | null>(null);
  const fields = useRef<Array<React.ElementRef<typeof TextInput> | null>>([]);
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const offsets = useRef<number[]>([]);
  const saved = useRef(false);
  const { entries, invalid, canSave } = measurementBatch(values, date, scale);
  const last = MEASUREMENT_SITES.length - 1;

  function reveal(index: number) {
    const y = offsets.current[index];
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
  }

  function advance(index: number) {
    if (index === last) {
      Keyboard.dismiss();
      return;
    }
    fields.current[index + 1]?.focus();
    if (index % 2 === 1) reveal(index + 1);
  }

  function save() {
    if (!canSave || saved.current) return;
    saved.current = true;
    addBodyPartMeasurements(entries);
    close();
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 8 }}>
        <View style={[styles.row, styles.header, { borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.foreground, flex: 1 }]}>Log measurements</Text>
          <Pressable accessibilityLabel="Close" onPress={close} hitSlop={12}>
            <Feather name="x" size={22} color={colors.foreground} />
          </Pressable>
        </View>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          onLayout={() => { if (active !== null) reveal(active); }}
          contentContainerStyle={styles.form}>
          <View style={{ width: '100%', gap: 10 }}>
            <View style={styles.row}>
              <Text style={[styles.action, { color: colors.foreground }]}>Date</Text>
              <TextInput accessibilityLabel="Measurement date" value={date} onChangeText={setDate}
                onFocus={() => { setActive(null); scroll.current?.scrollTo({ y: 0 }); }}
                maxLength={10} placeholder="YYYY-MM-DD" placeholderTextColor={colors.mutedForeground}
                style={[styles.date, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]} />
            </View>
            <Text style={{ fontSize: 13, color: validLogDate(date) ? colors.mutedForeground : colors.destructive }}>
              {validLogDate(date) ? 'Fill in any measurements you took. Leave the rest blank.' : 'Enter today or an earlier date as YYYY-MM-DD.'}
            </Text>
          </View>
          {MEASUREMENT_SITES.map((site, index) => (
            <View key={site} style={styles.field} onLayout={event => { offsets.current[index] = event.nativeEvent.layout.y; }}>
              <Text style={{ color: colors.foreground, fontWeight: '600', fontSize: 13 }}>{site}</Text>
              <View style={[styles.input, { backgroundColor: colors.card,
                borderColor: invalid.has(site) ? colors.destructive : active === index ? colors.primary : colors.border }]}>
                <TextInput ref={field => { fields.current[index] = field; }}
                  accessibilityLabel={site + ' measurement in ' + unit}
                  keyboardType="decimal-pad" placeholder="—" placeholderTextColor={colors.mutedForeground}
                  value={values[site] ?? ''} onChangeText={text => setValues(old => ({ ...old, [site]: text }))}
                  style={{ flex: 1, fontSize: 18, fontWeight: '600', color: colors.foreground, paddingVertical: 10 }}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(current => current === index ? null : current)}
                  returnKeyType={index === last ? 'done' : 'next'} submitBehavior="submit"
                  onSubmitEditing={() => advance(index)} />
                <Text style={{ color: colors.mutedForeground }}>{unit}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
        <View style={[styles.footer, { borderColor: colors.border, paddingBottom: insets.bottom + 12 }]}>
          {!!invalid.size && <Text style={{ color: colors.destructive }}>Enter a positive number for {Array.from(invalid).join(', ')}.</Text>}
          <View style={styles.row}>
            {active !== null && (
              <Pressable onPress={() => advance(active)} hitSlop={8} style={styles.next}>
                <Text style={[styles.action, { color: colors.primary }]}>{active === last ? 'Done' : 'Next'}</Text>
                <Feather name={active === last ? 'check' : 'arrow-right'} color={colors.primary} size={16} />
              </Pressable>
            )}
            <Pressable accessibilityRole="button" disabled={!canSave} onPress={save}
              style={[styles.save, { backgroundColor: canSave ? colors.primary : colors.secondary }]}>
              <Text style={[styles.action, { color: canSave ? '#fff' : colors.mutedForeground }]}>
                {entries.length ? 'Save ' + entries.length + (entries.length === 1 ? ' measurement' : ' measurements') : 'Save measurements'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 17, fontWeight: '700' },
  action: { fontWeight: '700' },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  form: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 20, rowGap: 16 },
  field: { width: '48%', gap: 6 },
  date: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, fontSize: 15 },
  input: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, minHeight: 48 },
  footer: { padding: 16, gap: 8, borderTopWidth: 1 },
  next: { flexDirection: 'row', gap: 6, alignItems: 'center', padding: 8 },
  save: { flex: 1, alignItems: 'center', borderRadius: 14, paddingVertical: 15 },
  plus: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  cell: { width: '48.5%', borderRadius: 12, padding: 12, gap: 5 },
});
