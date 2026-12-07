import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlobalTabBar } from "@/components/GlobalTabBar";
import { TopBar } from "@/components/TopBar";
import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AnimatedPopup } from "@/components/ui/AnimatedPopup";
import { useAppData } from "@/context/AppDataContext";
import {
  BODY_PARTS,
  getBodyPartColor,
  BODY_PART_TO_SLUGS,
  FRONT_MUSCLE_SLUGS,
  BACK_MUSCLE_SLUGS,
} from "@/data/bodyParts";
import { EXERCISE_LIBRARY } from "@/data/exerciseLibrary";
import { useColors } from "@/hooks/useColors";
import { BodyMap, getBodySideForPart } from "@/components/BodyMap";

function getWeekStart(startDay: number): Date {
  const now = new Date();
  // Find how many days back we need to go to reach startDay
  const diff = (now.getDay() - startDay + 7) % 7;
  now.setDate(now.getDate() - diff);
  now.setHours(0, 0, 0, 0);
  return now;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { store, addBodyWeightLog } = useAppData();
  const [weekFilter, setWeekFilter] = useState<'this' | 'last'>('this');

  // ─── Weight Log FAB ──────────────────────────────────────────────────────────
  const [fabVisible, setFabVisible] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [fabSaved, setFabSaved] = useState(false);
  const fabScale = useRef(new Animated.Value(0)).current;
  const fabOpacity = useRef(new Animated.Value(0)).current;
  const weightField = useRef<TextInputInstance>(null);
  const savedTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusWeightField = useCallback(() => weightField.current?.focus(), []);

  // Entrance animation for FAB on mount
  useEffect(() => {
    Animated.parallel([
      Animated.spring(fabScale, { toValue: 1, tension: 120, friction: 8, useNativeDriver: true }),
      Animated.timing(fabOpacity, { toValue: 1, duration: 300, delay: 400, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => () => {
    if (savedTimeout.current) clearTimeout(savedTimeout.current);
  }, []);

  const openFab = useCallback(() => {
    const lastWeight = store.measurements?.slice(-1)[0]?.weight;
    setWeightInput(lastWeight ? String(lastWeight) : '');
    setFabSaved(false);
    setFabVisible(true);
  }, [store.measurements]);

  const closeFab = useCallback(() => {
    if (savedTimeout.current) clearTimeout(savedTimeout.current);
    savedTimeout.current = null;
    setFabVisible(false);
  }, []);

  const saveFabWeight = useCallback(() => {
    if (savedTimeout.current) return;
    const val = parseFloat(weightInput);
    if (Number.isNaN(val) || val <= 0) return;
    addBodyWeightLog(val);
    setFabSaved(true);
    savedTimeout.current = setTimeout(closeFab, 700);
  }, [weightInput, addBodyWeightLog, closeFab]);

  const activePlan = useMemo(
    () => store.plans.find((p) => p.active),
    [store.plans],
  );
  const activeDays = useMemo(
    () =>
      activePlan
        ? store.days
            .filter((d) => d.planId === activePlan.id)
            .sort((a, b) => a.dayIndex - b.dayIndex)
        : [],
    [activePlan, store.days],
  );



  const weekStartDay = store.settings.weekStartDay ?? 6;

  const currentWeekStart = useMemo(() => getWeekStart(weekStartDay), [weekStartDay]);
  const lastWeekStart = useMemo(() => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() - 7);
    return d;
  }, [currentWeekStart]);

  const activeWeekStart = weekFilter === 'this' ? currentWeekStart : lastWeekStart;
  const activeWeekEnd = useMemo(() => {
    const d = new Date(activeWeekStart);
    d.setDate(d.getDate() + 7);
    return d;
  }, [activeWeekStart]);

  const periodSessions = useMemo(() => {
    const startIso = activeWeekStart.toISOString();
    const endIso = activeWeekEnd.toISOString();
    return store.sessions.filter(
      (s) => s.status === 'completed' && s.startedAt >= startIso && s.startedAt < endIso,
    );
  }, [store.sessions, activeWeekStart, activeWeekEnd]);

  const bodyPartHitsThisWeek = useMemo(() => {
    const hits: Record<string, number> = {};
    periodSessions.forEach((session) => {
      const day = store.days.find((d) => d.id === session.workoutDayId);
      if (!day) return;
      const blocks = store.bodyPartBlocks.filter((b) => b.workoutDayId === day.id);
      const completedBlockIds = new Set(
        store.completions
          .filter((c) => c.sessionId === session.id && c.completed)
          .map((c) => {
            const wde = store.workoutDayExercises.find((e) => e.id === c.workoutDayExerciseId);
            return wde?.bodyPartBlockId;
          }),
      );
      blocks.forEach((block) => {
        if (completedBlockIds.has(block.id)) {
          hits[block.bodyPartId] = (hits[block.bodyPartId] ?? 0) + 1;
        }
      });
    });
    return hits;
  }, [periodSessions, store.days, store.bodyPartBlocks, store.completions, store.workoutDayExercises]);

  const periodBodyPartIds = useMemo(
    () => Object.entries(bodyPartHitsThisWeek).filter(([, hits]) => hits > 0).map(([id]) => id),
    [bodyPartHitsThisWeek],
  );

  const periodMuscleSlugs = useMemo(() => {
    const slugs = new Set<string>();
    periodBodyPartIds.forEach((bpId) => {
      (BODY_PART_TO_SLUGS[bpId] ?? []).forEach((s) => slugs.add(s));
    });
    return [...slugs];
  }, [periodBodyPartIds]);

  const frontMuscleSlugs = useMemo(
    () => periodMuscleSlugs.filter((s) => FRONT_MUSCLE_SLUGS.has(s)),
    [periodMuscleSlugs],
  );

  const backMuscleSlugs = useMemo(
    () => periodMuscleSlugs.filter((s) => BACK_MUSCLE_SLUGS.has(s)),
    [periodMuscleSlugs],
  );

  const weekDays = useMemo(() => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(activeWeekStart);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }, [activeWeekStart]);

  const completedDates = useMemo(
    () => new Set(periodSessions.map((s) => new Date(s.startedAt).toDateString())),
    [periodSessions],
  );

  const todayStr = new Date().toDateString();

  const recentPRs = useMemo(
    () =>
      [...store.prRecords]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 3),
    [store.prRecords],
  );

  const inProgressSession = useMemo(
    () =>
      [...store.sessions]
        .filter((s) => s.status === "in_progress")
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0],
    [store.sessions],
  );

  const inProgressDay = useMemo(
    () =>
      inProgressSession
        ? store.days.find((d) => d.id === inProgressSession.workoutDayId)
        : undefined,
    [inProgressSession, store.days],
  );

  const plannedBodyParts = useMemo(() => {
    if (!activePlan) return [];
    const bpIds = new Set<string>();
    activeDays.forEach((day) => {
      store.bodyPartBlocks
        .filter((b) => b.workoutDayId === day.id)
        .forEach((b) => bpIds.add(b.bodyPartId));
    });
    return BODY_PARTS.filter((bp) => bpIds.has(bp.id));
  }, [activePlan, activeDays, store.bodyPartBlocks]);

  const topBodyParts =
    plannedBodyParts.length > 0
      ? plannedBodyParts
      : BODY_PARTS.filter((bp) => bodyPartHitsThisWeek[bp.id]);
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          // Extra room for FAB (64 button + 16 gap + 56 tab bar + bottom inset)
          { paddingBottom: insets.bottom + 56 + 64 + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Resume banner */}
        {inProgressSession && inProgressDay && (
          <AnimatedPressable
            style={[styles.resumeBanner, { backgroundColor: colors.primary }]}
            onPress={() => router.push(`/session/${inProgressDay.id}`)}
          >
            <View style={styles.resumeLeft}>
              <Feather name="play-circle" size={20} color="#fff" />
              <View>
                <Text style={styles.resumeLabel}>In Progress</Text>
                <Text style={styles.resumeDay}>{inProgressDay.dayName}</Text>
              </View>
            </View>
            <Feather name="chevron-right" size={20} color="#fff" />
          </AnimatedPressable>
        )}

        <View
          style={[
            styles.bodyMapCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.bodyMapHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Muscle Coverage
              </Text>
              <Text style={[styles.bodyMapSub, { color: colors.mutedForeground }]}>
                {periodBodyPartIds.length} muscle{periodBodyPartIds.length !== 1 ? 's' : ''} hit
              </Text>
            </View>
          </View>

          {/* Period tabs */}
          <View style={[styles.periodTabRow, { borderBottomColor: colors.border }]}>
            {(['this', 'last'] as const).map(v => (
              <Pressable
                key={v}
                style={[styles.periodTab, weekFilter === v && { borderBottomColor: colors.primary }]}
                onPress={() => setWeekFilter(v)}
              >
                <Text style={[
                  styles.periodTabText,
                  { color: weekFilter === v ? colors.primary : colors.mutedForeground },
                ]}>
                  {v === 'this' ? 'This Week' : 'Last Week'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.bodyMapRow}>
            <View style={[styles.bodyMapCol, colors.isDark && styles.bodyMapDarkPanel]}>
              <Text
                style={[styles.bodyMapLabel, { color: colors.isDark ? colors.foreground : colors.mutedForeground }]}
              >
                Front
              </Text>
              <BodyMap
                activeMuscles={frontMuscleSlugs}
                side="front"
                size={120}
              />
            </View>

            <View style={[styles.bodyMapCol, colors.isDark && styles.bodyMapDarkPanel]}>
              <Text
                style={[styles.bodyMapLabel, { color: colors.isDark ? colors.foreground : colors.mutedForeground }]}
              >
                Back
              </Text>
              <BodyMap activeMuscles={backMuscleSlugs} side="back" size={120} />
            </View>
          </View>
        </View>

        {/* This Week */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            This Week
          </Text>

          <View style={styles.weekStrip}>
            {weekDays.map((day) => {
              const isToday = day.toDateString() === todayStr;
              const hasWorkout = completedDates.has(day.toDateString());
              const dayLabel = day.toLocaleDateString("en-US", {
                weekday: "narrow",
              });
              const dateNum = day.getDate();

              return (
                <View key={day.toISOString()} style={styles.dayCol}>
                  <Text
                    style={[
                      styles.dayLabel,
                      {
                        color: isToday
                          ? colors.primary
                          : colors.mutedForeground,
                      },
                    ]}
                  >
                    {dayLabel}
                  </Text>
                  <View
                    style={[
                      styles.dayCircle,
                      {
                        backgroundColor: hasWorkout
                          ? colors.primary
                          : colors.secondary,
                      },
                      isToday && {
                        borderColor: colors.primary,
                        borderWidth: 2,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayDateNum,
                        {
                          color: hasWorkout
                            ? "#fff"
                            : isToday
                              ? colors.primary
                              : colors.foreground,
                        },
                      ]}
                    >
                      {dateNum}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.weekRow}>
            <View
              style={[
                styles.weekStat,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.weekStatNum, { color: colors.primary }]}>
                {periodSessions.length}
              </Text>
              <Text
                style={[
                  styles.weekStatLabel,
                  { color: colors.mutedForeground },
                ]}
              >
                Workouts
              </Text>
            </View>
            <View
              style={[
                styles.weekStat,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View
                style={{ flexDirection: "row", alignItems: "baseline", gap: 2 }}
              >
                <Text style={[styles.weekStatNum, { color: colors.primary }]}>
                  {
                    plannedBodyParts.filter((bp) => bodyPartHitsThisWeek[bp.id])
                      .length
                  }
                </Text>
                {plannedBodyParts.length > 0 && (
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: colors.mutedForeground,
                    }}
                  >
                    /{plannedBodyParts.length}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.weekStatLabel,
                  { color: colors.mutedForeground },
                ]}
              >
                Body Parts
              </Text>
            </View>
          </View>
        </View>

        {/* Recent PRs */}
        {recentPRs.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Recent PRs
            </Text>
            {recentPRs.map((pr) => {
              const exName =
                [...EXERCISE_LIBRARY, ...store.customExercises].find(
                  (e) => e.id === pr.exerciseId,
                )?.name ?? "Exercise";
              return (
                <View
                  key={pr.id}
                  style={[
                    styles.prRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.prIcon,
                      { backgroundColor: colors.primary + "22" },
                    ]}
                  >
                    <Feather name="award" size={14} color={colors.primary} />
                  </View>
                  <View style={styles.prInfo}>
                    <Text
                      style={[styles.prExercise, { color: colors.foreground }]}
                    >
                      {exName}
                    </Text>
                    <Text
                      style={[
                        styles.prDetail,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      {pr.type === "max_weight"
                        ? `${pr.value} ${pr.unit}`
                        : pr.type === "max_reps"
                          ? `${pr.value} reps`
                          : `${pr.value} vol`}
                    </Text>
                  </View>
                  <Text
                    style={[styles.prDate, { color: colors.mutedForeground }]}
                  >
                    {new Date(pr.date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* ── Floating Weight Log Button ── */}
      <Animated.View
        style={[
          styles.fab,
          {
            bottom: insets.bottom + 56 + 16,
            opacity: fabOpacity,
            transform: [{ scale: fabScale }],
          },
        ]}
        pointerEvents="box-none"
      >
        <Pressable
          onPress={openFab}
          style={({ pressed }) => [
            styles.fabBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Feather name="trending-up" size={20} color="#fff" />
          <Text style={styles.fabLabel}>Log Weight</Text>
        </Pressable>
      </Animated.View>

      <AnimatedPopup visible={fabVisible} placement="bottom" onClose={closeFab} onOpened={focusWeightField}>
        <View style={[styles.fabSheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 }]}>
          {/* Handle */}
          <View style={[styles.fabHandle, { backgroundColor: colors.border }]} />

          <View style={styles.fabSheetHeader}>
            <View style={[styles.fabIconWrap, { backgroundColor: colors.primary + '22' }]}>
              <Feather name="trending-up" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fabTitle, { color: colors.foreground }]}>Log Weight</Text>
              <Text style={[styles.fabSub, { color: colors.mutedForeground }]}>
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </Text>
            </View>
            <Pressable onPress={closeFab} hitSlop={12}>
              <Feather name="x" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <View style={styles.fabInputRow}>
            <TextInput
              ref={weightField}
              style={[
                styles.fabInput,
                {
                  color: colors.foreground,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder="0.0"
              placeholderTextColor={colors.mutedForeground}
              selectTextOnFocus
            />
            <Text style={[styles.fabUnit, { color: colors.mutedForeground }]}>
              {store.settings.unit}
            </Text>
          </View>

          <Pressable
            style={[styles.fabSaveBtn, {
              backgroundColor: fabSaved ? '#22c55e' : colors.primary,
            }]}
            onPress={saveFabWeight}
            disabled={fabSaved}
          >
            <Feather
              name={fabSaved ? 'check' : 'save'}
              size={18}
              color="#fff"
            />
            <Text style={styles.fabSaveBtnText}>
              {fabSaved ? 'Saved!' : 'Save Weight'}
            </Text>
          </Pressable>
        </View>
      </AnimatedPopup>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 20 },

  // ── FAB ──
  fab: {
    position: 'absolute',
    right: 20,
    zIndex: 50,
  },
  fabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 8,
  },
  fabLabel: { color: '#fff', fontSize: 15, fontWeight: '700' },
  fabSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 24,
    gap: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 16,
  },
  fabHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  fabSheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fabIconWrap: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  fabTitle: { fontSize: 20, fontWeight: '700' },
  fabSub: { fontSize: 13, marginTop: 2 },
  fabInputRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fabInput: {
    flex: 1,
    fontSize: 36,
    fontWeight: '800',
    textAlign: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 16,
    paddingHorizontal: 20,
    letterSpacing: -0.5,
  },
  fabUnit: { fontSize: 22, fontWeight: '700', minWidth: 36 },
  fabSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 18,
    borderRadius: 18,
  },
  fabSaveBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  greeting: { fontSize: 13, fontWeight: "500" },
  appTitle: { fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  resumeBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 14,
  },
  resumeLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  resumeLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    fontWeight: "500",
  },
  resumeDay: { color: "#fff", fontSize: 16, fontWeight: "700" },
  section: { gap: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "700" },
  weekStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  dayCol: { alignItems: "center", gap: 6 },
  dayLabel: { fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dayDateNum: { fontSize: 13, fontWeight: "700" },
  weekRow: { flexDirection: "row", gap: 12 },
  weekStat: {
    flex: 1,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    gap: 4,
  },
  weekStatNum: { fontSize: 32, fontWeight: "800" },
  weekStatLabel: { fontSize: 12, fontWeight: "500" },
  bodyPartChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  bodyPartChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  bodyPartDot: { width: 7, height: 7, borderRadius: 4 },
  bodyPartChipText: { fontSize: 12, fontWeight: "600" },
  prRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  prIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  prInfo: { flex: 1 },
  prExercise: { fontSize: 14, fontWeight: "600" },
  prDetail: { fontSize: 12 },
  prDate: { fontSize: 12 },
  bodyMapCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  bodyMapHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  bodyMapSub: { fontSize: 12, fontWeight: "500", marginTop: 2 },
  periodTabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  periodTab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  periodTabText: { fontSize: 13, fontWeight: "700" },
  bodyMapRow: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 4,
  },
  bodyMapCol: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  bodyMapDarkPanel: {
    backgroundColor: "#111218",
    borderRadius: 12,
    paddingVertical: 10,
  },
  bodyMapLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
});
