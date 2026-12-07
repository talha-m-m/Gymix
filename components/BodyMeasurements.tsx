import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppData } from '@/context/AppDataContext';
import { useColors } from '@/hooks/useColors';
import { MEASUREMENT_SITES, MeasurementSite } from '@/types';

function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function formatValue(value: number) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

export function BodyMeasurements() {
  const colors = useColors();
  const { store, addBodyPartMeasurement, deleteBodyPartMeasurement } = useAppData();
  const [site, setSite] = useState<MeasurementSite>('Waist');
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [date, setDate] = useState('');
  const unit = store.settings.measurementUnit ?? (store.settings.unit === 'lbs' ? 'in' : 'cm');
  const conversion = unit === 'in' ? 2.54 : 1;
  const logs = (store.settings.bodyPartMeasurements ?? [])
    .filter(log => log.site === site)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const weightByDay = new Map<string, number>();
  for (const log of [...store.measurements].sort((a, b) => a.date.localeCompare(b.date))) {
    const dateKey = log.date.endsWith('T00:00:00.000Z') ? log.date.slice(0, 10) : localDate(new Date(log.date));
    weightByDay.set(dateKey, log.weight);
  }
  const change = logs.length > 1 ? (logs[0].centimeters - logs.at(-1)!.centimeters) / conversion : undefined;
  const amount = Number(value.trim().replace(',', '.'));
  const parsedDate = new Date(date + 'T12:00:00');
  const canSave = Number.isFinite(amount) && amount > 0
    && /^\d{4}-\d{2}-\d{2}$/.test(date) && localDate(parsedDate) === date && date <= localDate(new Date());
  const inputStyle = [styles.input, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }];

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <Text style={[styles.title, { color: colors.foreground }]}>Body Measurements</Text>
        <Pressable accessibilityRole="button" onPress={() => {
          setValue('');
          setDate(localDate(new Date()));
          setEditing(current => !current);
        }} hitSlop={8}>
          <Text style={[styles.action, { color: colors.primary }]}>{editing ? 'Cancel' : '+ Log'}</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sites} keyboardShouldPersistTaps="handled">
        {MEASUREMENT_SITES.map(option => (
          <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: site === option }}
            onPress={() => { setSite(option); setValue(''); }}
            style={[styles.site, { borderColor: colors.border, backgroundColor: site === option ? colors.primary : colors.secondary }]}>
            <Text style={{ color: site === option ? '#fff' : colors.foreground }}>{option}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {editing && (
        <View style={styles.form}>
          <Text style={{ color: colors.foreground, fontWeight: '600' }}>{site} ({unit})</Text>
          <TextInput accessibilityLabel={`${site} measurement in ${unit}`} keyboardType="decimal-pad"
            style={inputStyle} placeholder={unit === 'in' ? 'e.g. 32' : 'e.g. 82'}
            placeholderTextColor={colors.mutedForeground} value={value} onChangeText={setValue} />
          <Text style={{ color: colors.foreground, fontWeight: '600' }}>Date</Text>
          <TextInput accessibilityLabel="Measurement date" style={inputStyle} placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.mutedForeground} value={date} maxLength={10} onChangeText={setDate} />
          <Pressable accessibilityRole="button" disabled={!canSave}
            style={[styles.site, { alignItems: 'center', backgroundColor: canSave ? colors.primary : colors.secondary }]}
            onPress={() => { addBodyPartMeasurement(site, amount * conversion, date); setEditing(false); }}>
            <Text style={[styles.action, { color: canSave ? '#fff' : colors.mutedForeground }]}>Save measurement</Text>
          </Pressable>
        </View>
      )}
      {change !== undefined && (
        <Text style={{ color: colors.mutedForeground }}>
          {change > 0 ? '+' : ''}{formatValue(change)} {unit} since first {site.toLowerCase()} log
        </Text>
      )}
      {logs.length ? logs.map(log => {
        const weight = weightByDay.get(log.date);
        const displayDate = new Date(log.date + 'T12:00:00').toLocaleDateString();
        return (
          <View key={log.id} style={[styles.row, styles.logRow, { borderColor: colors.border }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: colors.foreground, fontWeight: '700' }}>{formatValue(log.centimeters / conversion)} {unit}</Text>
              <Text style={{ color: colors.mutedForeground }}>
                {displayDate}{weight !== undefined ? ` · Body weight ${formatValue(weight)} ${store.settings.unit}` : ''}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${site} measurement from ${displayDate}`}
              onPress={() => deleteBodyPartMeasurement(log.id)} hitSlop={10}>
              <Feather name="trash-2" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>
        );
      }) : (
        <Text style={{ color: colors.mutedForeground }}>No {site.toLowerCase()} measurements yet.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 17, fontWeight: '700' },
  action: { fontWeight: '700' },
  sites: { gap: 8 },
  site: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  form: { gap: 8 },
  input: { borderWidth: 1, borderRadius: 10, padding: 10 },
  logRow: { paddingTop: 10, borderTopWidth: 1 },
});
