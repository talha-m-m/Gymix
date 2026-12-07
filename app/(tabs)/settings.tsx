import { Feather } from '@expo/vector-icons';
import { DEFAULT_REST_SECONDS } from '@/types';
import { Link, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { useAppData } from '@/context/AppDataContext';
import { useColors } from '@/hooks/useColors';
import { AppSettings } from '@/types';

const DEVELOPER_LINKS = [
  { label: 'GitHub', icon: 'github', href: 'https://github.com/talha-m-m' },
  { label: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/in/talhamm/' },
] as const;

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store, updateSettings, exportData, importData, exportSQL, importSQL } = useAppData();
  const [resetConfirm, setResetConfirm] = useState(false);
  const [weekDayModal, setWeekDayModal] = useState(false);
  const [accentModal, setAccentModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }
  async function handleExport() {
    try {
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, '-')
        .slice(0, 19);

      // Save as .bak instead of .json
      const fileName = `gymix_backup_${timestamp}.bak`;

      // Your backup content is still JSON data, only the file extension changes
      const content = exportData();

      if (Platform.OS === 'web') {
        const blob = new Blob([content], {
          type: 'application/octet-stream',
        });

        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();

        URL.revokeObjectURL(url);

        showToast('Backup downloaded');
        return;
      }

      const fileUri = (FileSystem.cacheDirectory ?? '') + fileName;
      await FileSystem.writeAsStringAsync(fileUri, content);

      if (!(await Sharing.isAvailableAsync())) {
        showToast('Sharing not available');
        return;
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/octet-stream',
        dialogTitle: 'Export Gymix Backup',
        UTI: 'public.data',
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast('Backup exported');
    } catch (err) {
      console.error(err);
      showToast('Export failed');
    }
  }

  async function handleImport() {
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.bak,.json';
        input.onchange = async (e: Event) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (!file) return;

          const text = await file.text();

          const ok = importData(text);

          if (ok) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            showToast('Backup restored successfully');
          } else {
            showToast('Invalid backup file');
          }
        };
        input.click();
        return;
      }

      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/octet-stream', 'application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const uri = result.assets[0].uri;
      const content = await FileSystem.readAsStringAsync(uri);

      // 🔥 FIX: detect by actual content, NOT platform or URI
      let ok = false;

      try {
        JSON.parse(content); // test if it's JSON backup
        ok = importData(content);
      } catch {
        // fallback for non-JSON (like SQL or corrupted)
        ok = await importSQL(content);
      }

      if (ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showToast('Backup restored successfully');
      } else {
        showToast('Invalid backup file — could not restore');
      }
    } catch (err) {
      console.error('Import error:', err);
      showToast('Could not read the file');
    }
  }
  function handleConfirmReset() {
    importData(JSON.stringify({
      plans: [], days: [], bodyPartBlocks: [], workoutDayExercises: [],
      sessions: [], completions: [], setLogs: [], prRecords: [], customExercises: [],
      // settings: { unit: store.settings.unit, theme: store.settings.theme },
      settings: {
        unit: store.settings.unit,
        theme: store.settings.theme,
        weekStartDay: store.settings.weekStartDay ?? 6,
        accentColor: store.settings.accentColor ?? '#FF6B35',
      },
    }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setResetConfirm(false);
    showToast('All data has been reset');
  }

  const themeOptions: { value: AppSettings['theme']; label: string; icon: string }[] = [
    { value: 'system', label: 'System', icon: 'smartphone' },
    { value: 'light', label: 'Light', icon: 'sun' },
    { value: 'dark', label: 'Moon', icon: 'moon' },
  ];

  const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
  const weekStartDay: AppSettings['weekStartDay'] = store.settings.weekStartDay ?? 6;

  const PRESET_COLORS = [
    { name: 'Orange', value: '#FF6B35' },
    { name: 'Blue', value: '#007AFF' },
    { name: 'Green', value: '#34C759' },
    { name: 'Purple', value: '#AF52DE' },
    { name: 'Pink', value: '#FF2D55' },
  ];

  const RowItem = ({ icon, label, value, onPress, destructive, subtitle }: {
    icon: string; label: string; value?: string; onPress?: () => void;
    destructive?: boolean; subtitle?: string;
  }) => (
    <Pressable
      style={[styles.row, { borderBottomColor: colors.border }]}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={[styles.rowIcon, { backgroundColor: destructive ? colors.destructive + '20' : colors.secondary }]}>
        <Feather name={icon as any} size={16} color={destructive ? colors.destructive : colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color: destructive ? colors.destructive : colors.foreground }]}>{label}</Text>
        {subtitle ? <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
      </View>
      {value !== undefined && <Text style={[styles.rowValue, { color: colors.mutedForeground }]}>{value}</Text>}
      {onPress && !destructive && <Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
    </Pressable>
  );

  const exportSubtitle = Platform.OS === 'web'
    ? 'Downloads as .bak file'
    : 'Export as .bak file to share or save';

  const importSubtitle = Platform.OS === 'web'
    ? 'Pick a .bak file from your computer'
    : 'Pick a .bak backup file from your device';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TopBar />
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Settings</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>PROFILE</Text>
          <Pressable
            style={[styles.profileRow, { borderBottomColor: 'transparent' }]}
            onPress={() => router.push('/profile')}
          >
            <View style={[styles.profileAvatar, { backgroundColor: colors.primary }]}>
              <Text style={styles.profileAvatarText}>
                {store.settings.profile?.name
                  ? store.settings.profile.name.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2)
                  : '?'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: colors.foreground }]}>
                {store.settings.profile?.name || 'Set up your profile'}
              </Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                {store.settings.profile?.weightKg
                  ? `${store.settings.profile.weightKg} ${store.settings.unit} · tap to edit`
                  : 'Name, height, weight & more'}
              </Text>
            </View>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </Pressable>
        </View>

        {/* Preferences */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>PREFERENCES</Text>

          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={[styles.rowIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="clock" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1 }]}>Rest Timer</Text>
            <View style={[styles.segmented, { backgroundColor: colors.secondary, alignItems: 'center' }]}>
              <Pressable accessibilityLabel="Decrease rest time by 15 seconds" hitSlop={4} style={styles.segmentBtn}
                disabled={(store.settings.restSeconds ?? DEFAULT_REST_SECONDS) === 0}
                onPress={() => updateSettings({ restSeconds: Math.max(0, (store.settings.restSeconds ?? DEFAULT_REST_SECONDS) - 15) })}>
                <Feather name="minus" size={16} color={colors.primary} />
              </Pressable>
              <Text style={[styles.segmentText, { color: colors.foreground }]}>
                {(store.settings.restSeconds ?? DEFAULT_REST_SECONDS) === 0 ? 'Off' : `${store.settings.restSeconds ?? DEFAULT_REST_SECONDS}s`}
              </Text>
              <Pressable accessibilityLabel="Increase rest time by 15 seconds" hitSlop={4} style={styles.segmentBtn}
                disabled={(store.settings.restSeconds ?? DEFAULT_REST_SECONDS) >= 600}
                onPress={() => updateSettings({ restSeconds: Math.min(600, (store.settings.restSeconds ?? DEFAULT_REST_SECONDS) + 15) })}>
                <Feather name="plus" size={16} color={colors.primary} />
              </Pressable>
            </View>
          </View>

          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={[styles.rowIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="sliders" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1 }]}>Weight Unit</Text>
            <View style={[styles.segmented, { backgroundColor: colors.secondary }]}>
              {(['kg', 'lbs'] as const).map(u => (
                <Pressable
                  key={u}
                  style={[styles.segmentBtn, store.settings.unit === u && { backgroundColor: colors.primary }]}
                  onPress={() => {
                    updateSettings({
                      unit: u,
                      measurementUnit: store.settings.measurementUnit ?? (store.settings.unit === 'lbs' ? 'in' : 'cm'),
                    });
                    Haptics.selectionAsync();
                  }}
                >
                  <Text style={[styles.segmentText, { color: store.settings.unit === u ? '#fff' : colors.mutedForeground }]}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={[styles.rowIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="maximize-2" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1 }]}>Measurement Unit</Text>
            <View style={[styles.segmented, { backgroundColor: colors.secondary }]}>
              {(['cm', 'in'] as const).map(unit => {
                const selected = unit === (store.settings.measurementUnit ?? (store.settings.unit === 'lbs' ? 'in' : 'cm'));
                return (
                  <Pressable key={unit} accessibilityRole="button"
                    accessibilityLabel={unit === 'cm' ? 'Centimeters' : 'Inches'}
                    accessibilityState={{ selected }}
                    style={[styles.segmentBtn, selected && { backgroundColor: colors.primary }]}
                    onPress={() => { updateSettings({ measurementUnit: unit }); Haptics.selectionAsync(); }}>
                    <Text style={[styles.segmentText, { color: selected ? '#fff' : colors.mutedForeground }]}>{unit}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.row, { borderBottomColor: 'transparent' }]}>
            <View style={[styles.rowIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="eye" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1 }]}>Theme</Text>
            <View style={[styles.segmented, { backgroundColor: colors.secondary }]}>
              {themeOptions.map(opt => (
                <Pressable
                  key={opt.value}
                  style={[
                    styles.segmentBtn, styles.themeBtn,
                    store.settings.theme === opt.value && { backgroundColor: colors.primary },
                  ]}
                  onPress={() => { updateSettings({ theme: opt.value }); Haptics.selectionAsync(); }}
                >
                  <Feather name={opt.icon as any} size={13} color={store.settings.theme === opt.value ? '#fff' : colors.mutedForeground} />
                  <Text style={[styles.segmentText, { color: store.settings.theme === opt.value ? '#fff' : colors.mutedForeground }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            style={[styles.row, { borderBottomColor: colors.border }]}
            onPress={() => { setAccentModal(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          >
            <View style={[styles.rowIcon, { backgroundColor: colors.secondary }]}>
              <View style={[styles.colorPreview, { backgroundColor: colors.primary }]} />
            </View>
            <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1 }]}>Theme Color</Text>
            <View style={[styles.colorIndicator, { backgroundColor: colors.primary }]} />
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} style={{ marginLeft: 8 }} />
          </Pressable>

          {/* Week Starts On */}
          <Pressable
            style={[styles.row, { borderBottomColor: colors.border }]}
            onPress={() => { setWeekDayModal(true); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          >
            <View style={[styles.rowIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="calendar" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1 }]}>Week Starts On</Text>
            <Text style={[styles.rowValue, { color: colors.primary, fontWeight: '700' }]}>
              {DAY_LABELS[weekStartDay]}
            </Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} style={{ marginLeft: 8 }} />
          </Pressable>

        </View>

        {/* Library */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>LIBRARY</Text>
          <RowItem
            icon="book-open"
            label="Exercise Library"
            subtitle="Manage standard and custom exercises"
            onPress={() => router.push('/library')}
          />
        </View>

        {/* Backup & Restore */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>BACKUP & RESTORE</Text>
          <RowItem
            icon="upload"
            label="Export Backup"
            subtitle={exportSubtitle}
            onPress={handleExport}
          />
          <RowItem
            icon="download"
            label="Import Backup"
            subtitle={importSubtitle}
            onPress={handleImport}
          />
        </View>

        {/* Stats */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>DATA</Text>
          <RowItem icon="clipboard" label="Plans" value={String(store.plans.length)} />
          <RowItem icon="activity" label="Sessions Completed" value={String(store.sessions.filter(s => s.status === 'completed').length)} />
          <RowItem icon="award" label="PRs Recorded" value={String(store.prRecords.length)} />
        </View>

        {/* Danger */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>DANGER ZONE</Text>
          <RowItem icon="trash-2" label="Reset All Data" onPress={() => setResetConfirm(true)} destructive />
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, styles.aboutTitle, { color: colors.mutedForeground }]}>ABOUT</Text>
          <View style={styles.aboutHeader}>
            <View style={[styles.aboutIcon, { backgroundColor: colors.secondary }]}>
              <Feather name="activity" size={21} color={colors.primary} />
            </View>
            <View style={styles.aboutIdentity}>
              <Text style={[styles.aboutName, { color: colors.foreground }]}>Gymix</Text>
              <Text style={[styles.aboutText, { color: colors.mutedForeground }]}>
                Developed by <Text style={[styles.developerName, { color: colors.foreground }]}>TMM</Text> · Version 1.0.0
              </Text>
            </View>
          </View>
          <View style={[styles.developerCredit, { borderTopColor: colors.border }]}>
            <View style={styles.developerLinks}>
              {DEVELOPER_LINKS.map(({ label, icon, href }) => (
                <Link key={label} href={href} target="_blank" rel="noopener noreferrer" asChild>
                  <Pressable accessibilityRole="link" accessibilityLabel={`TMM on ${label}`}>
                    <View style={[styles.developerLink, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                      <Feather name={icon} size={16} color={colors.primary} />
                      <Text style={[styles.developerName, { color: colors.foreground }]}>{label}</Text>
                      <Feather name="external-link" size={13} color={colors.mutedForeground} />
                    </View>
                  </Pressable>
                </Link>
              ))}
            </View>
          </View>
        </View>

      </ScrollView>

      {/* Accent Color Modal */}
      <Modal visible={accentModal} animationType="fade" transparent>
        <Pressable style={styles.overlay} onPress={() => setAccentModal(false)}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.confirmTitle, { color: colors.foreground, marginBottom: 8 }]}>Theme Color</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground, marginBottom: 16 }]}>
              Choose a color to personalize Gymix
            </Text>

            <View style={styles.colorGrid}>
              {PRESET_COLORS.map(color => {
                const isActive = store.settings.accentColor === color.value;
                return (
                  <Pressable
                    key={color.value}
                    style={[
                      styles.colorChip,
                      { backgroundColor: color.value, borderColor: isActive ? colors.foreground : 'transparent' }
                    ]}
                    onPress={() => {
                      updateSettings({ accentColor: color.value });
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    }}
                  >
                    {isActive && <Feather name="check" size={20} color="#fff" />}
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={[styles.confirmCancel, { width: '100%', marginTop: 8, borderColor: colors.border }]}
              onPress={() => setAccentModal(false)}
            >
              <Text style={[styles.confirmCancelText, { color: colors.foreground }]}>Done</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Week Day Selector Modal */}
      <Modal visible={weekDayModal} animationType="fade" transparent>
        <Pressable style={styles.overlay} onPress={() => setWeekDayModal(false)}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.confirmTitle, { color: colors.foreground, marginBottom: 8 }]}>Week Starts On</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground, marginBottom: 16 }]}>
              Select the day your workout week begins
            </Text>
            
            <View style={styles.modalDayGrid}>
              {DAY_LABELS.map((label, idx) => {
                const isActive = weekStartDay === idx;
                return (
                  <Pressable
                    key={label}
                    style={[
                      styles.modalDayChip,
                      {
                        backgroundColor: isActive ? colors.primary : colors.secondary,
                        borderColor: isActive ? colors.primary : colors.border
                      }
                    ]}
                    onPress={() => {
                      updateSettings({ weekStartDay: idx as AppSettings['weekStartDay'] });
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      setWeekDayModal(false);
                    }}
                  >
                    <Text style={[
                      styles.modalDayText,
                      { color: isActive ? '#fff' : colors.foreground }
                    ]}>
                      {label}
                    </Text>
                    {isActive && <Feather name="check" size={14} color="#fff" />}
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={[styles.confirmCancel, { width: '100%', marginTop: 8, borderColor: colors.border }]}
              onPress={() => setWeekDayModal(false)}
            >
              <Text style={[styles.confirmCancelText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Toast */}
      {toast ? (
        <View style={[styles.toast, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="check-circle" size={16} color={colors.primary} />
          <Text style={[styles.toastText, { color: colors.foreground }]}>{toast}</Text>
        </View>
      ) : null}

      {/* Reset Confirm Modal */}
      <Modal visible={resetConfirm} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.confirmIcon, { backgroundColor: colors.destructive + '20' }]}>
              <Feather name="alert-triangle" size={28} color={colors.destructive} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.foreground }]}>Reset All Data?</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground }]}>
              This will permanently delete all plans, workouts, and records. This cannot be undone.
            </Text>
            <View style={styles.confirmBtns}>
              <Pressable style={[styles.confirmCancel, { borderColor: colors.border }]} onPress={() => setResetConfirm(false)}>
                <Text style={[styles.confirmCancelText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.confirmReset, { backgroundColor: colors.destructive }]} onPress={handleConfirmReset}>
                <Text style={styles.confirmResetText}>Reset</Text>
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
  header: { paddingHorizontal: 20, paddingBottom: 16, paddingTop: 4 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  content: { paddingHorizontal: 20, gap: 16 },
  section: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1,
  },
  rowIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 15, fontWeight: '500' },
  rowSub: { fontSize: 12, marginTop: 1 },
  rowValue: { fontSize: 14 },
  profileRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1,
  },
  profileAvatar: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
  },
  profileAvatarText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  segmented: { flexDirection: 'row', borderRadius: 14, padding: 2, gap: 2 },
  segmentBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  themeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  segmentText: { fontSize: 12, fontWeight: '700' },

  aboutTitle: { textAlign: 'center' },
  aboutHeader: { alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  aboutIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  aboutIdentity: { alignItems: 'center', gap: 2 },
  aboutName: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  aboutText: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  developerCredit: { borderTopWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  developerName: { fontSize: 13, fontWeight: '700' },
  developerLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  developerLink: {
    minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  toast: {
    position: 'absolute', bottom: 110, left: 24, right: 24,
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingVertical: 13,
    borderRadius: 14, borderWidth: 1,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
  },
  toastText: { flex: 1, fontSize: 14, fontWeight: '500' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  confirmCard: { width: '100%', borderRadius: 20, borderWidth: 1, padding: 28, alignItems: 'center', gap: 12 },
  confirmIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  confirmTitle: { fontSize: 20, fontWeight: '700' },
  confirmSub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  confirmBtns: { flexDirection: 'row', gap: 12, marginTop: 8, width: '100%' },
  confirmCancel: { flex: 1, padding: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  confirmCancelText: { fontSize: 15, fontWeight: '600' },
  confirmReset: { flex: 1, padding: 14, borderRadius: 14, alignItems: 'center' },
  confirmResetText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  
  modalDayGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 10 },
  modalDayChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1,
    minWidth: '45%', justifyContent: 'center'
  },
  modalDayText: { fontSize: 14, fontWeight: '600' },

  colorPreview: { width: 16, height: 16, borderRadius: 8 },
  colorIndicator: { width: 12, height: 12, borderRadius: 6 },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginBottom: 20 },
  colorChip: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
