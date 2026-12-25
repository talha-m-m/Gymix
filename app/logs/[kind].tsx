import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppData } from '@/context/AppDataContext';
import { measurementFormat, sortedWeights, weightDay } from '@/data/measurements';
import { useColors } from '@/hooks/useColors';
import { MeasurementSite, MEASUREMENT_SITES } from '@/types';

export default function LogHistory() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const weights = kind === 'weight';
  const { store, deleteBodyWeightLog, deleteBodyPartMeasurement } = useAppData();
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<MeasurementSite | 'All'>('All');
  const logs = store.settings.bodyPartMeasurements ?? [];
  const rows = useMemo(() => {
    const ordered = sortedWeights(store.measurements);
    const weightUnit = store.settings.unit;
    if (weights) {
      return ordered.reverse().map(log => ({
        id: log.id, day: weightDay(log.date), label: log.weight + ' ' + weightUnit, detail: log.note,
      }));
    }
    const byDay = new Map(ordered.map(log => [weightDay(log.date), log.weight]));
    const { format, unit } = measurementFormat(store.settings);
    return logs.filter(log => filter === 'All' || filter === log.site)
      .sort((a, b) => a.date.localeCompare(b.date)).reverse()
      .map(log => ({
        id: log.id, day: log.date,
        label: log.site + ' · ' + format(log.centimeters) + ' ' + unit,
        detail: byDay.has(log.date) ? 'Body weight ' + byDay.get(log.date) + ' ' + weightUnit : undefined,
      }));
  }, [store.measurements, store.settings, logs, weights, filter]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 12 }}>
      <View style={styles.header}>
        <Pressable accessibilityLabel="Back" hitSlop={12} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>{weights ? 'Weight Logs' : 'Measurement Logs'}</Text>
      </View>
      {!weights && !!logs.length && (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {(['All', ...MEASUREMENT_SITES] as const).map(site => (
              <Pressable key={site} accessibilityRole="button" accessibilityState={{ selected: site === filter }}
                style={[styles.chip, { backgroundColor: site === filter ? colors.primary : colors.secondary }]}
                onPress={() => setFilter(site)}>
                <Text style={{ fontWeight: '600', color: site === filter ? '#fff' : colors.foreground }}>{site}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      <FlatList data={rows} keyExtractor={item => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 80 }]}
        ListEmptyComponent={<Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 32 }}>
          {filter !== 'All' && !weights ? 'No readings for this body part.' : 'Use the + button on Profile to add your first log.'}
        </Text>}
        renderItem={({ item }) => {
          const date = new Date(item.day + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          return (
            <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={{ color: colors.foreground, fontWeight: '700', fontSize: 16 }}>{item.label}</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{date}</Text>
                {!!item.detail && <Text style={{ color: colors.mutedForeground }}>{item.detail}</Text>}
              </View>
              <Pressable hitSlop={10} accessibilityLabel={'Delete ' + item.label + ' from ' + date}
                onPress={() => weights ? deleteBodyWeightLog(item.id) : deleteBodyPartMeasurement(item.id)}>
                <Feather name="trash-2" size={17} color={colors.mutedForeground} />
              </Pressable>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 18 },
  title: { fontSize: 20, fontWeight: '700' },
  filters: { paddingHorizontal: 20, gap: 8, paddingBottom: 16 },
  chip: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 },
  list: { paddingHorizontal: 20, gap: 10 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center', borderRadius: 16, borderWidth: 1, padding: 17 },
});
