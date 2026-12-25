import { groupTitle } from '@/data/trainingDay';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { TopBar } from '@/components/TopBar';
import { useAppData } from '@/context/AppDataContext';
import { BODY_PARTS, getBodyPartColor, getExerciseBodyPartIds } from '@/data/bodyParts';
import { EXERCISE_LIBRARY } from '@/data/exerciseLibrary';
import { getDayExercises, getSupersetPartner, getWorkoutSections } from '@/data/supersets';
import { useColors } from '@/hooks/useColors';
import { DEFAULT_REST_SECONDS, SetLog } from '@/types';
import { BodyMap, getBodySideForPart } from '@/components/BodyMap';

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

function formatLoad(log: SetLog, unit: string) {
  if (log.loadType !== 'bodyweight') return `${log.weight} ${unit}`;
  return log.weight > 0 ? `BW + ${log.weight} ${unit}` : 'BW';
}

export default function SessionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { dayId } = useLocalSearchParams<{ dayId: string }>();
  const {
    store, isLoaded, startSession, completeSession, cancelSession, toggleExerciseCompletion,
    addSetLog, deleteSetLog, getSetLogsForSession, addPR, getExercisePRs,
  } = useAppData();

  const [expandedExercise, setExpandedExercise] = useState<string | null>(null);
  const [logModal, setLogModal] = useState<{ wdeId: string; exerciseId: string } | null>(null);
  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [bodyweightByExercise, setBodyweightByExercise] = useState<Record<string, boolean>>({});
  const isBodyweight = !!(logModal && bodyweightByExercise[logModal.wdeId]);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [restRemaining, setRestRemaining] = useState(0);
  const [nextSupersetExerciseId, setNextSupersetExerciseId] = useState<string | null>(null);

  useEffect(() => {
    if (restUntil === null) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((restUntil - Date.now()) / 1000));
      setRestRemaining(remaining);
      if (remaining === 0) {
        clearInterval(timer);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [restUntil]);
  const [focusedBodyPartId, setFocusedBodyPartId] = useState<string | null>(null);
  const [isPR, setIsPR] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [prBanner, setPrBanner] = useState<string | null>(null);

  const day = useMemo(() => store.days.find(d => d.id === dayId), [store.days, dayId]);
  const blocks = useMemo(() =>
    store.bodyPartBlocks.filter(b => b.workoutDayId === dayId).sort((a, b) => a.sequence - b.sequence),
    [store.bodyPartBlocks, dayId]
  );
  const allExercises = useMemo(() => [...EXERCISE_LIBRARY, ...store.customExercises], [store.customExercises]);
  const dayExercises = useMemo(() => getDayExercises(blocks, store.workoutDayExercises), [blocks, store.workoutDayExercises]);
  const sections = useMemo(() => getWorkoutSections(dayExercises), [dayExercises]);

  // Derive session directly from store — never stale local state
  const session = useMemo(
    () => store.sessions.find(s => s.workoutDayId === dayId && s.status === 'in_progress') ?? null,
    [store.sessions, dayId]
  );

  const didAutoStartRef = React.useRef<string | null>(null);
  const isCancellingRef = React.useRef(false);

  useEffect(() => {
    if (!isLoaded || !dayId) return;

    if (isCancellingRef.current) {
      return;
    }

    const existing = store.sessions.find(
      s => s.workoutDayId === dayId &&
        s.status === 'in_progress'
    );

    if (existing) return;
    if (didAutoStartRef.current === dayId) return;

    didAutoStartRef.current = dayId;

    startSession(dayId);
  }, [dayId, isLoaded]);

  const sessionId = session?.id ?? '';

  const completions = useMemo(() =>
    store.completions.filter(c => c.sessionId === sessionId),
    [store.completions, sessionId]
  );

  const totalExercises = useMemo(() => {
    const blockIds = blocks.map(b => b.id);
    return store.workoutDayExercises.filter(e => blockIds.includes(e.bodyPartBlockId)).length;
  }, [blocks, store.workoutDayExercises]);

  const completedCount = useMemo(() =>
    completions.filter(c => c.completed).length,
    [completions]
  );

  function isCompleted(wdeId: string): boolean {
    return completions.some(c => c.workoutDayExerciseId === wdeId && c.completed);
  }

  const sessionLogs = useMemo(() => {
    if (!sessionId) return [];
    return store.setLogs.filter(l => l.sessionId === sessionId);
  }, [store.setLogs, sessionId]);

  function getSetLogs(exerciseId: string): SetLog[] {
    return sessionLogs
      .filter(l => l.exerciseId === exerciseId)
      .sort((a, b) => a.setNumber - b.setNumber);
  }

  function handleToggle(wdeId: string) {
    if (!sessionId) return;
    toggleExerciseCompletion(sessionId, wdeId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  function handleOpenLog(wdeId: string, exerciseId: string) {
    setLogModal({ wdeId, exerciseId });
    const logs = getSetLogs(exerciseId);
    setReps(String(logs.length > 0 ? logs[logs.length - 1].reps : 10));
    const latestLoad = logs.findLast(log => (log.loadType === 'bodyweight') === !!bodyweightByExercise[wdeId]);
    setWeight(String(latestLoad?.weight ?? 0));
    setIsPR(false);
  }

  function handleSaveSet() {
    if (!logModal || !sessionId) return;

    const r = Number(reps);
    const w = Number(weight.trim().replace(',', '.'));
    if (!Number.isSafeInteger(r) || r <= 0 || !Number.isFinite(w) || w < 0) return;

    const existing = getSetLogs(logModal.exerciseId);

    addSetLog(
      sessionId,
      logModal.exerciseId,
      (existing.at(-1)?.setNumber ?? 0) + 1,
      r,
      w,
      isBodyweight ? 'bodyweight' : 'weight',
      isBodyweight ? store.settings.profile?.weightKg : undefined,
    );

    if (isPR && !isBodyweight) {
      addPR(logModal.exerciseId, 'max_weight', w);
    } else if (!isBodyweight) {
      const prs = getExercisePRs(logModal.exerciseId);
      const bestWeight = prs.filter(p => p.type === 'max_weight').reduce((max, p) => Math.max(max, p.value), 0);
      if (w > bestWeight && bestWeight > 0) {
        addPR(logModal.exerciseId, 'max_weight', w);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const exName = allExercises.find(e => e.id === logModal.exerciseId)?.name ?? 'Exercise';
        setPrBanner(`New PR on ${exName}: ${w} ${store.settings.unit}`);
        setTimeout(() => setPrBanner(null), 3000);
      }
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const loggedExercise = dayExercises.find(e => e.id === logModal.wdeId);
    const partner = loggedExercise && getSupersetPartner(loggedExercise, dayExercises);
    const partnerSets = partner ? getSetLogs(partner.exerciseId).length : 0;
    const waitingForPartner = !!partner && partnerSets < existing.length + 1 && partnerSets < partner.targetSets && !isCompleted(partner.id);
    const restSeconds = waitingForPartner ? 0 : store.settings.restSeconds ?? DEFAULT_REST_SECONDS;
    setRestRemaining(restSeconds);
    setRestUntil(restSeconds > 0 ? Date.now() + restSeconds * 1000 : null);
    setNextSupersetExerciseId(waitingForPartner && partner ? partner.id : null);
    if (partner && (waitingForPartner || (partnerSets < partner.targetSets && !isCompleted(partner.id)))) {
      setExpandedExercise(partner.id);
    }
    setLogModal(null);
    setIsPR(false);
  }

  function handleCancelSession() {
    if (!sessionId) return;
    setShowCancelConfirm(true);
  }

  function handleConfirmCancel() {
    if (!sessionId) return;
    isCancellingRef.current = true;
    cancelSession(sessionId);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setShowCancelConfirm(false);
    if (router.canDismiss()) {
      router.dismiss();
    } else {
      router.back();
    }
  }

  function handleConfirmFinish() {
    if (!sessionId) return;
    completeSession(sessionId);
    setShowFinishConfirm(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (router.canDismiss()) {
      router.dismiss();
    } else {
      router.back();
    }
  }

  if (!day) return null;

  const progress = totalExercises > 0 ? completedCount / totalExercises : 0;
  const nextSupersetExercise = dayExercises.find(e => e.id === nextSupersetExerciseId);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TopBar showBack />
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.dismiss()} hitSlop={12}>
          <Feather name="x" size={22} color={colors.foreground} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>{day.dayName}</Text>
          <Text style={[styles.headerProgress, { color: colors.mutedForeground }]}>
            {completedCount}/{totalExercises}
          </Text>
        </View>

        <Pressable
          style={[styles.cancelBtn, { backgroundColor: colors.destructive + '18' }]}
          onPress={handleCancelSession}
          hitSlop={12}
        >
          <Text style={[styles.cancelBtnText, { color: colors.destructive }]}>Cancel</Text>
        </Pressable>

        <Pressable style={[styles.finishBtn, { backgroundColor: colors.primary }]} onPress={() => setShowFinishConfirm(true)}>
          <Text style={styles.finishBtnText}>Done</Text>
        </Pressable>
      </View>

      {/* Progress Bar */}
      <View style={[styles.progressBg, { backgroundColor: colors.secondary }]}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` as any, backgroundColor: colors.primary }]} />
      </View>

      {restUntil !== null && (
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <Feather name="clock" size={18} color={colors.primary} />
          <Text style={{ flex: 1, color: colors.foreground, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {restRemaining > 0
              ? `Rest · ${Math.floor(restRemaining / 60)}:${String(restRemaining % 60).padStart(2, '0')}`
              : 'Rest complete · Ready for your next set'}
          </Text>
          <Pressable onPress={() => setRestUntil(null)} hitSlop={8}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{restRemaining > 0 ? 'Skip' : 'Dismiss'}</Text>
          </Pressable>
        </View>
      )}

      {nextSupersetExercise && !isCompleted(nextSupersetExercise.id) && (
        <Pressable
          accessibilityRole="button"
          style={[styles.header, { backgroundColor: colors.primary + '16', borderBottomColor: colors.primary + '40' }]}
          onPress={() => handleOpenLog(nextSupersetExercise.id, nextSupersetExercise.exerciseId)}
        >
          <Feather name="link" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>NEXT IN SUPERSET</Text>
            <Text style={{ color: colors.foreground, fontWeight: '700' }}>
              {allExercises.find(e => e.id === nextSupersetExercise.exerciseId)?.name}
            </Text>
          </View>
          <Feather name="arrow-right" size={19} color={colors.primary} />
        </Pressable>
      )}

      {/* PR Banner */}
      {prBanner && (
        <View style={[styles.prBanner, { backgroundColor: colors.primary }]}>
          <Feather name="award" size={16} color="#fff" />
          <Text style={styles.prBannerText}>{prBanner}</Text>
        </View>
      )}

      {!!focusedBodyPartId && (
        <View style={[styles.focusCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.focusTitle, { color: colors.foreground }]}>
            Focused Muscle
          </Text>
          <Text style={[styles.focusSub, { color: colors.mutedForeground }]}>
            Tap any training block to zoom it in
          </Text>
          <View style={styles.focusMapWrap}>
            <BodyMap
              activeBodyPartIds={[focusedBodyPartId]}
              side={getBodySideForPart(focusedBodyPartId)}
              size={240}
              style={{ transform: [{ scale: 1.25 }] }}
            />
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {sections.map(section => {
          const block = blocks.find(b => b.id === section.exercises[0].bodyPartBlockId)!;
          const bpColor = block.bodyPartId ? getBodyPartColor(block.bodyPartId) : colors.primary;

          return (
            <View key={section.id} style={[styles.blockSection, section.superset && { borderWidth: 1, borderColor: colors.primary + '65', borderRadius: 16, padding: 10 }]}>
              {section.superset ? (
                <View style={styles.blockLabel}>
                  <Feather name="link" size={17} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bpName, { color: colors.primary }]}>Superset</Text>
                    <Text style={{ fontSize: 12, color: colors.mutedForeground }}>Alternate one set per exercise. Rest after both.</Text>
                  </View>
                </View>
              ) : (
                <Pressable style={styles.blockLabel} disabled={!block.bodyPartId} onPress={() => setFocusedBodyPartId(block.bodyPartId)}>
                  <View style={[styles.bpDot, { backgroundColor: bpColor }]} />
                  <Text style={[styles.bpName, { color: bpColor }]}>{groupTitle(block)}</Text>
                </Pressable>
              )}

              {section.exercises.map((wde, index) => {
                const block = blocks.find(b => b.id === wde.bodyPartBlockId)!;
                const ex = allExercises.find(e => e.id === wde.exerciseId);
                const bpColor = getBodyPartColor(ex ? getExerciseBodyPartIds(ex)[0] : block.bodyPartId);
                const done = isCompleted(wde.id);
                const logs = getSetLogs(wde.exerciseId);
                const expanded = expandedExercise === wde.id;

                const lastSessionWithEx = (() => {
                  if (!expanded) return null;
                  const pastLogs = store.setLogs.filter(l => l.exerciseId === wde.exerciseId && l.sessionId !== sessionId);
                  if (pastLogs.length === 0) return null;
                  const pastSessionIds = Array.from(new Set(pastLogs.map(l => l.sessionId)));
                  const pastSessions = store.sessions.filter(s => pastSessionIds.includes(s.id));
                  pastSessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
                  const lastS = pastSessions[0];
                  if (!lastS) return null;
                  return {
                    session: lastS,
                    logs: pastLogs.filter(l => l.sessionId === lastS.id).sort((a, b) => a.setNumber - b.setNumber)
                  };
                })();

                return (
                  <View
                    key={wde.id}
                    style={[
                      styles.exCard,
                      {
                        backgroundColor: done ? bpColor + '12' : colors.card,
                        borderColor: done ? bpColor + '40' : colors.border,
                      },
                    ]}
                  >
                    <Pressable
                      style={styles.exCardTop}
                      onPress={() => setExpandedExercise(expanded ? null : wde.id)}
                    >
                      <AnimatedPressable
                        style={[
                          styles.checkCircle,
                          { borderColor: done ? bpColor : colors.border, backgroundColor: done ? bpColor : 'transparent' },
                        ]}
                        onPress={() => handleToggle(wde.id)}
                      >
                        {done && <Feather name="check" size={14} color="#fff" />}
                      </AnimatedPressable>

                      <View style={styles.exCardRow}>
                        <View style={[styles.exBodyIcon, { backgroundColor: done ? bpColor + '20' : colors.secondary, borderColor: done ? bpColor + '40' : colors.border }]}>
                          <Image
                            source={getMuscleThumb(ex ? getExerciseBodyPartIds(ex)[0] : block.bodyPartId)}
                            style={{ width: '100%', height: '100%', opacity: done ? 0.6 : 1 }}
                            resizeMode="cover"
                          />
                        </View>

                        <View style={styles.exCardInfo}>
                          <Text style={[styles.exName, { color: done ? colors.mutedForeground : colors.foreground }]}>
                            {section.superset ? `${index === 0 ? 'A' : 'B'} · ` : ''}{ex?.name ?? 'Exercise'}
                          </Text>
                          <Text style={[styles.exTarget, { color: colors.mutedForeground }]}>
                            {wde.targetSets} × {wde.targetReps} · {logs.length} sets logged
                          </Text>
                        </View>
                      </View>

                      <Feather
                        name={expanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={colors.mutedForeground}
                      />
                    </Pressable>

                    {expanded && (
                      <View style={[styles.exExpanded, { borderTopColor: colors.border }]}>
                        {lastSessionWithEx && (
                          <View style={styles.pastLogsWrap}>
                            <Text style={[styles.pastLogsTitle, { color: colors.mutedForeground }]}>
                              Previous Session ({new Date(lastSessionWithEx.session.startedAt).toLocaleDateString()})
                            </Text>
                            <View style={[styles.logsTable, { opacity: 0.7 }]}>
                              {lastSessionWithEx.logs.map((log, i) => (
                                <View key={log.id} style={[styles.logRow, { borderTopColor: colors.border, paddingVertical: 4 }]}>
                                  <Text style={[styles.logCell, { color: colors.mutedForeground }]}>{i + 1}</Text>
                                  <Text style={[styles.logCell, { color: colors.mutedForeground }]}>{log.reps}</Text>
                                  <Text style={[styles.logCell, { color: colors.mutedForeground }]}>
                                    {formatLoad(log, store.settings.unit)}
                                  </Text>
                                  <View style={{ width: 14 }} />
                                </View>
                              ))}
                            </View>
                          </View>
                        )}

                        {logs.length > 0 && (
                          <View style={styles.logsTable}>
                            <View style={styles.logsHeader}>
                              {['Set', 'Reps', 'Weight', ''].map(h => (
                                <Text key={h} style={[styles.logsHeaderText, { color: colors.mutedForeground }]}>{h}</Text>
                              ))}
                            </View>
                            {logs.map((log, i) => (
                              <View key={log.id} style={[styles.logRow, { borderTopColor: colors.border }]}>
                                <Text style={[styles.logCell, { color: colors.mutedForeground }]}>{i + 1}</Text>
                                <Text style={[styles.logCell, { color: colors.foreground, fontWeight: '600' }]}>{log.reps}</Text>
                                <Text style={[styles.logCell, { color: colors.foreground, fontWeight: '600' }]}>
                                  {formatLoad(log, store.settings.unit)}
                                </Text>
                                <Pressable onPress={() => deleteSetLog(log.id)} hitSlop={10}>
                                  <Feather name="x" size={14} color={colors.mutedForeground} />
                                </Pressable>
                              </View>
                            ))}
                          </View>
                        )}



                        <Pressable
                          style={[styles.addSetBtn, { borderColor: bpColor + '50', backgroundColor: bpColor + '10' }]}
                          onPress={() => handleOpenLog(wde.id, wde.exerciseId)}
                        >
                          <Feather name="plus" size={14} color={bpColor} />
                          <Text style={[styles.addSetText, { color: bpColor }]}>Log Set</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          );
        })}

        <AnimatedPressable style={[styles.bigFinishBtn, { backgroundColor: colors.primary }]} onPress={() => setShowFinishConfirm(true)}>
          <Feather name="flag" size={18} color="#fff" />
          <Text style={styles.bigFinishText}>Finish Workout</Text>
        </AnimatedPressable>
      </ScrollView>

      {/* Finish Confirmation Modal */}
      <Modal visible={showFinishConfirm} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.confirmIcon, { backgroundColor: colors.primary + '20' }]}>
              <Feather name="flag" size={28} color={colors.primary} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.foreground }]}>Finish Workout?</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground }]}>
              {completedCount < totalExercises
                ? `You completed ${completedCount} of ${totalExercises} exercises.`
                : `All ${totalExercises} exercises completed. Great work!`}
            </Text>
            <View style={styles.confirmBtns}>
              <Pressable
                style={[styles.confirmCancel, { borderColor: colors.border }]}
                onPress={() => setShowFinishConfirm(false)}
              >
                <Text style={[styles.confirmCancelText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmFinish, { backgroundColor: colors.primary }]}
                onPress={handleConfirmFinish}
              >
                <Text style={styles.confirmFinishText}>Save & Finish</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cancel Session Confirmation Modal */}
      <Modal visible={showCancelConfirm} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.confirmIcon, { backgroundColor: colors.destructive + '20' }]}>
              <Feather name="x-circle" size={28} color={colors.destructive} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.foreground }]}>Cancel Session?</Text>
            <Text style={[styles.confirmSub, { color: colors.mutedForeground }]}>
              This will remove the in-progress session and any logged sets.
            </Text>
            <View style={styles.confirmBtns}>
              <Pressable
                style={[styles.confirmCancel, { borderColor: colors.border }]}
                onPress={() => setShowCancelConfirm(false)}
              >
                <Text style={[styles.confirmCancelText, { color: colors.foreground }]}>Keep Session</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmFinish, { backgroundColor: colors.destructive }]}
                onPress={handleConfirmCancel}
              >
                <Text style={styles.confirmFinishText}>Cancel Session</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Log Set Modal */}
      <Modal visible={!!logModal} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setLogModal(null)}>
        <KeyboardAvoidingView
          style={[
            styles.modal,
            {
              backgroundColor: colors.background,
              paddingTop: Platform.OS === 'android' ? insets.top + 12 : 0,
            },
          ]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground, flex: 1 }]}>
              Log Set · {allExercises.find(e => e.id === logModal?.exerciseId)?.name ?? 'Exercise'}
            </Text>
            <Pressable onPress={() => setLogModal(null)} hitSlop={12}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>
          <View style={styles.logForm}>
            <View style={styles.logFields}>
              <View style={styles.logField}>
                <Text style={[styles.logLabel, { color: colors.mutedForeground }]}>Reps</Text>
                <TextInput
                  style={[styles.logInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  value={reps}
                  onChangeText={setReps}
                  keyboardType="numeric"
                  placeholder="10"
                  placeholderTextColor={colors.mutedForeground}
                  selectTextOnFocus={true}
                />
              </View>
              <View style={styles.logField}>
                <Text style={[styles.logLabel, { color: colors.mutedForeground }]}>
                  {isBodyweight ? 'Added Weight' : 'Weight'} ({store.settings.unit})
                </Text>
                <TextInput
                  style={[styles.logInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                  selectTextOnFocus={true}
                />
              </View>
            </View>

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <Text
                style={{
                  color: colors.foreground,
                  fontWeight: '600',
                }}
              >
                Bodyweight Exercise
              </Text>

              <Pressable
                accessibilityRole="switch"
                accessibilityLabel="Bodyweight exercise"
                accessibilityState={{ checked: isBodyweight }}
                onPress={() => {
                  if (!logModal) return;
                  const key = logModal.wdeId;
                  setBodyweightByExercise(previous => ({ ...previous, [key]: !previous[key] }));
                  const latestLoad = getSetLogs(logModal.exerciseId).findLast(log => (log.loadType === 'bodyweight') !== isBodyweight);
                  setWeight(String(latestLoad?.weight ?? 0));
                  setIsPR(false);
                }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: isBodyweight
                    ? colors.primary
                    : colors.secondary,
                }}
              >
                <Text
                  style={{
                    color: isBodyweight
                      ? '#fff'
                      : colors.mutedForeground,
                    fontWeight: '600',
                  }}
                >
                  {isBodyweight ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
            {!isBodyweight && (
              <Pressable
                style={[styles.prToggle, { backgroundColor: isPR ? colors.primary + '20' : colors.secondary, borderColor: isPR ? colors.primary : colors.border }]}
                onPress={() => setIsPR(v => !v)}
              >
                <Feather name="award" size={16} color={isPR ? colors.primary : colors.mutedForeground} />
                <Text style={[styles.prToggleText, { color: isPR ? colors.primary : colors.mutedForeground }]}>Mark as PR</Text>
              </Pressable>
            )}
            <Pressable
              style={[styles.saveSetBtn, { backgroundColor: colors.primary }]}
              onPress={handleSaveSet}
            >
              <Text style={styles.saveSetText}>Save Set</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1,
  },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  headerProgress: { fontSize: 13 },
  finishBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 },
  finishBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700' },
  progressBg: { height: 4 },
  progressFill: { height: 4, borderRadius: 2 },
  prBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingVertical: 10,
  },
  prBannerText: { color: '#fff', fontSize: 14, fontWeight: '600', flex: 1 },
  content: { padding: 20, gap: 24 },
  blockSection: { gap: 10 },
  blockLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bpDot: { width: 8, height: 8, borderRadius: 4 },
  bpName: { fontSize: 14, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  exCard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  exCardTop: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  checkCircle: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  exCardInfo: { flex: 1 },
  exCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  exBodyIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  exName: { fontSize: 15, fontWeight: '600' },
  exTarget: { fontSize: 12, marginTop: 2 },
  exExpanded: { borderTopWidth: 1, padding: 14, gap: 12 },
  pastLogsWrap: { gap: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  pastLogsTitle: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  logsTable: { gap: 0 },
  logsHeader: { flexDirection: 'row', paddingBottom: 6 },
  logsHeaderText: { flex: 1, fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  logRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingVertical: 8 },
  logCell: { flex: 1, fontSize: 14 },
  addSetBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, padding: 10, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed',
  },
  addSetText: { fontSize: 13, fontWeight: '600', },
  bigFinishBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, padding: 18, borderRadius: 16,
  },
  bigFinishText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  confirmCard: {
    width: '100%', borderRadius: 20, borderWidth: 1,
    padding: 28, alignItems: 'center', gap: 12,
  },
  confirmIcon: {
    width: 60, height: 60, borderRadius: 30,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4,
  },
  confirmTitle: { fontSize: 20, fontWeight: '700' },
  confirmSub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  confirmBtns: { flexDirection: 'row', gap: 12, marginTop: 8, width: '100%' },
  confirmCancel: {
    flex: 1, padding: 14, borderRadius: 14, borderWidth: 1,
    alignItems: 'center',
  },
  confirmCancelText: { fontSize: 15, fontWeight: '600' },
  confirmFinish: {
    flex: 1, padding: 14, borderRadius: 14, alignItems: 'center',
  },
  confirmFinishText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  logForm: { padding: 24, gap: 20 },
  logFields: { flexDirection: 'row', gap: 16 },
  logField: { flex: 1, gap: 8 },
  logLabel: { fontSize: 13, fontWeight: '600' },
  logInput: { borderRadius: 12, padding: 14, fontSize: 20, fontWeight: '700', borderWidth: 1, textAlign: 'center' },
  prToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 14, borderRadius: 12, borderWidth: 1,
  },
  prToggleText: { fontSize: 14, fontWeight: '600' },
  saveSetBtn: { padding: 16, borderRadius: 14, alignItems: 'center' },
  saveSetText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  focusCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
    marginBottom: 14,
  },
  focusTitle: { fontSize: 16, fontWeight: '700' },
  focusSub: { fontSize: 12 },
  focusMapWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modeText: { fontSize: 13, fontWeight: '700' },
});
