import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { TopBar } from '@/components/TopBar';
import { useAppData } from '@/context/AppDataContext';
import { useColors } from '@/hooks/useColors';

export default function PlanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store, deletePlan, setActivePlan, updatePlan } = useAppData();

  const [editModal, setEditModal] = useState<{ id: string; name: string; description: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  function handleSaveEdit() {
    if (!editModal || !editModal.name.trim()) return;
    updatePlan(editModal.id, { name: editModal.name.trim(), description: editModal.description.trim() });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditModal(null);
  }

  function handleConfirmDelete(id: string) {
    deletePlan(id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setDeleteConfirm(null);
  }

  function handleSetActive(id: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActivePlan(id);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TopBar />
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Plans</Text>
        <AnimatedPressable
          style={[styles.createBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push('/plan/create')}
        >
          <Feather name="plus" size={18} color="#fff" />
          <Text style={styles.createBtnText}>New Plan</Text>
        </AnimatedPressable>
      </View>

      {store.plans.length === 0 ? (
        <EmptyState
          icon="clipboard"
          title="No plans yet"
          subtitle="Create your first workout plan to get started"
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        >
          {store.plans.map(plan => {
            const dayCount = store.days.filter(d => d.planId === plan.id).length;
            return (
              <AnimatedPressable
                key={plan.id}
                style={[styles.planCard, { backgroundColor: colors.card, borderColor: plan.active ? colors.primary : colors.border }]}
                onPress={() => router.push(`/plan/${plan.id}`)}
              >
                {plan.active && (
                  <View style={[styles.activeBadge, { backgroundColor: colors.primary }]}>
                    <Text style={styles.activeBadgeText}>Active</Text>
                  </View>
                )}
                <View style={styles.planCardBody}>
                  <View style={styles.planInfo}>
                    <Text style={[styles.planName, { color: colors.foreground }]}>{plan.name}</Text>
                    {plan.description ? (
                      <Text style={[styles.planDesc, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {plan.description}
                      </Text>
                    ) : null}
                    <Text style={[styles.planMeta, { color: colors.mutedForeground }]}>
                      {dayCount} {dayCount === 1 ? 'day' : 'days'}
                    </Text>
                  </View>
                  <View style={styles.planActions}>
                    {!plan.active && (
                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: colors.secondary }]}
                        onPress={() => handleSetActive(plan.id)}
                        hitSlop={8}
                      >
                        <Feather name="check-circle" size={16} color={colors.primary} />
                      </Pressable>
                    )}
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.secondary }]}
                      onPress={() => setEditModal({ id: plan.id, name: plan.name, description: plan.description })}
                      hitSlop={8}
                    >
                      <Feather name="edit-2" size={16} color={colors.foreground} />
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.secondary }]}
                      onPress={() => setDeleteConfirm(plan.id)}
                      hitSlop={8}
                    >
                      <Feather name="trash-2" size={16} color={colors.destructive} />
                    </Pressable>
                  </View>
                </View>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      )}

      {/* Edit Plan Modal */}
      <Modal visible={!!editModal} animationType="slide" presentationStyle="formSheet">
        <KeyboardAvoidingView
          style={[
            styles.modalContainer,
            {
              backgroundColor: colors.background,
              paddingTop: Platform.OS === 'android' ? insets.top + 12 : 0,
            },
          ]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => setEditModal(null)} hitSlop={12}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Edit Plan</Text>
            <Pressable
              onPress={handleSaveEdit}
              disabled={!editModal?.name.trim()}
              hitSlop={12}
            >
              <Text style={[styles.saveText, { color: editModal?.name.trim() ? colors.primary : colors.mutedForeground }]}>
                Save
              </Text>
            </Pressable>
          </View>
          <View style={styles.modalForm}>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>PLAN NAME</Text>
              <TextInput
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                value={editModal?.name ?? ''}
                onChangeText={v => setEditModal(prev => prev ? { ...prev, name: v } : null)}
                placeholder="e.g. Push Pull Legs"
                placeholderTextColor={colors.mutedForeground}
                autoFocus
                returnKeyType="next"
              />
            </View>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>DESCRIPTION (OPTIONAL)</Text>
              <TextInput
                style={[styles.input, styles.textArea, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                value={editModal?.description ?? ''}
                onChangeText={v => setEditModal(prev => prev ? { ...prev, description: v } : null)}
                placeholder="Describe your program..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>
            <Pressable
              style={[styles.saveBtn, { backgroundColor: editModal?.name.trim() ? colors.primary : colors.secondary }]}
              onPress={handleSaveEdit}
              disabled={!editModal?.name.trim()}
            >
              <Text style={[styles.saveBtnText, { color: editModal?.name.trim() ? '#fff' : colors.mutedForeground }]}>
                Save Changes
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal visible={!!deleteConfirm} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.confirmIcon, { backgroundColor: colors.destructive + '20' }]}>
              <Feather name="trash-2" size={28} color={colors.destructive} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.foreground }]}>Delete Plan?</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground }]}>
              This will permanently remove all days and exercises in this plan.
            </Text>
            <View style={styles.confirmBtns}>
              <Pressable
                style={[styles.confirmCancel, { borderColor: colors.border }]}
                onPress={() => setDeleteConfirm(null)}
              >
                <Text style={[styles.confirmCancelText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmDelete, { backgroundColor: colors.destructive }]}
                onPress={() => deleteConfirm && handleConfirmDelete(deleteConfirm)}
              >
                <Text style={styles.confirmDeleteText}>Delete</Text>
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
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingBottom: 16, paddingTop: 4,
  },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  createBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20,
  },
  createBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  list: { paddingHorizontal: 20, gap: 14, paddingTop: 4 },
  planCard: { borderRadius: 16, borderWidth: 1.5, overflow: 'hidden' },
  activeBadge: {
    paddingHorizontal: 12, paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  activeBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  planCardBody: { flexDirection: 'row', padding: 16, alignItems: 'center' },
  planInfo: { flex: 1, gap: 3 },
  planName: { fontSize: 17, fontWeight: '700' },
  planDesc: { fontSize: 13 },
  planMeta: { fontSize: 12, fontWeight: '500' },
  planActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  saveText: { fontSize: 16, fontWeight: '700' },
  modalForm: { padding: 20, gap: 20 },
  field: { gap: 8 },
  fieldLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  input: { borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1 },
  textArea: { minHeight: 90 },
  saveBtn: { padding: 16, borderRadius: 14, alignItems: 'center', marginTop: 8 },
  saveBtnText: { fontSize: 16, fontWeight: '700' },
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  confirmCard: {
    width: '100%', borderRadius: 20, borderWidth: 1,
    padding: 28, alignItems: 'center', gap: 12,
  },
  confirmIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  confirmTitle: { fontSize: 20, fontWeight: '700' },
  confirmSub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  confirmBtns: { flexDirection: 'row', gap: 12, marginTop: 8, width: '100%' },
  confirmCancel: { flex: 1, padding: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  confirmCancelText: { fontSize: 15, fontWeight: '600' },
  confirmDelete: { flex: 1, padding: 14, borderRadius: 14, alignItems: 'center' },
  confirmDeleteText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
