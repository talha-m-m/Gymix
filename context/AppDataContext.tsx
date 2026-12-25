import { sortedWeights } from '@/data/measurements';
import { addExercises } from '@/data/trainingDay';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { BodyPartMeasurement } from '@/types';
import { AppStore, BodyWeightMeasurement, ExerciseCompletion, Exercise, PRRecord, SetLog, WorkoutDay, WorkoutDayExercise, WorkoutPlan, WorkoutSession } from '@/types';
import { initDB, loadFullStore, saveFullStore, generateSQLBackup, executeSQLBackup } from './database';

const STORE_KEY = 'gymix_store_v1';

const DEFAULT_STORE: AppStore = {
  plans: [],
  days: [],
  bodyPartBlocks: [],
  workoutDayExercises: [],
  sessions: [],
  completions: [],
  setLogs: [],
  prRecords: [],
  customExercises: [],
  measurements: [],
  settings: {
    unit: 'kg',
    theme: 'system',
    weekStartDay: 6,
    accentColor: '#FF6B35',
    profile: {
      name: '',
      heightCm: undefined,
      heightUnit: 'ft',
      weightKg: undefined,
      targetWeightKg: undefined,
      notes: '',
    },
  },
};

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function isSameLocalDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

interface AppDataContextType {
  store: AppStore;
  isLoaded: boolean;

  // Plans
  createPlan: (name: string, description: string) => WorkoutPlan;
  updatePlan: (id: string, updates: Partial<WorkoutPlan>) => void;
  deletePlan: (id: string) => void;
  setActivePlan: (id: string) => void;

  // Days
  createDay: (planId: string, dayName: string) => WorkoutDay;
  updateDay: (id: string, updates: Partial<WorkoutDay>) => void;
  deleteDay: (id: string) => void;

  // Body Part Blocks
  renameGroup: (id: string, name: string) => void;
  moveToGroup: (id: string, blockId: string) => void;
  addDayExercises: (dayId: string, ids: string[], blockId?: string) => void;
  reorderBodyPartBlocks: (dayId: string, orderedIds: string[]) => void;

  // Workout Day Exercises
  updateWorkoutDayExercise: (id: string, updates: Partial<WorkoutDayExercise>) => void;
  removeExerciseFromBlock: (id: string) => void;
  reorderExercisesInBlock: (blockId: string, orderedIds: string[]) => void;
  createSuperset: (dayId: string, exerciseIds: string[]) => void;
  removeSuperset: (supersetId: string) => void;

  // Sessions
  startSession: (workoutDayId: string) => WorkoutSession;
  completeSession: (sessionId: string) => void;
  cancelSession: (sessionId: string) => void;
  getActiveSession: (workoutDayId: string) => WorkoutSession | undefined;

  // Completions
  toggleExerciseCompletion: (sessionId: string, workoutDayExerciseId: string) => void;

  // Set Logs
  addSetLog: (sessionId: string, exerciseId: string, setNumber: number, reps: number, weight: number, loadType?: 'weight' | 'bodyweight', bodyWeight?: number) => SetLog;
  deleteSetLog: (id: string) => void;
  getSetLogsForSession: (sessionId: string, exerciseId: string) => SetLog[];
  addBodyWeightLog: (weight: number, date?: string, note?: string) => BodyWeightMeasurement;
  deleteBodyWeightLog: (id: string) => void;
  addBodyPartMeasurements: (entries: Omit<BodyPartMeasurement, 'id'>[]) => void;
  deleteBodyPartMeasurement: (id: string) => void;
  updateProfile: (updates: Partial<AppStore['settings']['profile']>) => void;

  // PRs
  addPR: (exerciseId: string, type: PRRecord['type'], value: number) => PRRecord;
  getExercisePRs: (exerciseId: string) => PRRecord[];

  // Custom exercises
  addCustomExercise: (name: string, bodyPartId: string, equipmentType: Exercise['equipmentType'], targetMuscles?: string[]) => Exercise;
  deleteCustomExercise: (id: string) => void;
  updateCustomExercise: (id: string, updates: Partial<Exercise>) => void;

  // Settings
  updateSettings: (updates: Partial<AppStore['settings']>) => void;

  // Backup
  exportData: () => string; // Returns JSON for web/legacy
  importData: (json: string) => boolean;
  exportSQL: () => Promise<string>;
  importSQL: (sql: string) => Promise<boolean>;
}

export const AppDataContext = createContext<AppDataContextType | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<AppStore>(DEFAULT_STORE);
  const [isLoaded, setIsLoaded] = useState(false);

  const saveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveInFlightRef = React.useRef(false);
  const saveAgainRef = React.useRef(false);
  const latestSnapshotRef = React.useRef<AppStore>(DEFAULT_STORE);
  const lastSavedJsonRef = React.useRef<string>(JSON.stringify(DEFAULT_STORE));

  const persistSnapshot = useCallback(async (snapshot: AppStore) => {
    const json = JSON.stringify(snapshot);

    // Skip exact duplicates
    if (json === lastSavedJsonRef.current) return;

    if (saveInFlightRef.current) {
      saveAgainRef.current = true;
      latestSnapshotRef.current = snapshot;
      return;
    }

    saveInFlightRef.current = true;
    try {
      if (Platform.OS === 'web') {
        await AsyncStorage.setItem(STORE_KEY, json);
      } else {
        await saveFullStore(snapshot);
      }
      lastSavedJsonRef.current = json;
    } catch (e) {
      console.error('Failed to persist store:', e);
    } finally {
      saveInFlightRef.current = false;

      if (saveAgainRef.current) {
        saveAgainRef.current = false;
        await persistSnapshot(latestSnapshotRef.current);
      }
    }
  }, []);

  const queuePersist = useCallback((snapshot: AppStore) => {
    latestSnapshotRef.current = snapshot;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      void persistSnapshot(latestSnapshotRef.current);
    }, 150);
  }, [persistSnapshot]);
  
  useEffect(() => {
    const load = async () => {
      let loadedStore: AppStore | null = null;

      if (Platform.OS !== 'web') {
        try {
          await initDB();
          loadedStore = await loadFullStore();
        } catch (e) {
          console.error('Failed to init/load SQLite:', e);
        }
      }

      if (!loadedStore) {
        try {
          const raw = await AsyncStorage.getItem(STORE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<AppStore>;
            loadedStore = { ...DEFAULT_STORE, ...parsed };

            if (Platform.OS !== 'web') {
              console.log('Migrating data to SQLite tables...');
              await saveFullStore(loadedStore);
            }
          }
        } catch (e) {
          console.error('Failed to load from AsyncStorage:', e);
        }
      }

      if (loadedStore) {
        lastSavedJsonRef.current = JSON.stringify(loadedStore);
        setStore(loadedStore);
      }

      setIsLoaded(true);
    };

    load();

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const persist = useCallback((newStore: AppStore) => {
    if (Platform.OS === 'web') {
      AsyncStorage.setItem(STORE_KEY, JSON.stringify(newStore));
    } else {
      saveFullStore(newStore).catch(e => console.error('Failed to save to SQLite:', e));
    }
  }, []);

  // Persist store whenever it changes, but only after initial load is complete
  useEffect(() => {
    if (!isLoaded) return;
    queuePersist(store);
  }, [store, isLoaded, queuePersist]);

  const update = useCallback((updater: (s: AppStore) => AppStore) => {
    setStore(prev => {
      let next = updater(prev);
      if (next.workoutDayExercises.length < prev.workoutDayExercises.length) {
        const occupied = new Set(next.workoutDayExercises.map(e => e.bodyPartBlockId));
        const emptied = new Set(prev.workoutDayExercises.filter(e => !occupied.has(e.bodyPartBlockId)).map(e => e.bodyPartBlockId));
        next = { ...next, bodyPartBlocks: next.bodyPartBlocks.filter(b => !emptied.has(b.id)) };
      }
      const grouped = next.workoutDayExercises.filter(e => e.supersetId);
      const counts = new Map<string, number>();
      grouped.forEach(e => counts.set(e.supersetId!, (counts.get(e.supersetId!) ?? 0) + 1));
      if (grouped.every(e => counts.get(e.supersetId!) === 2)) return next;
      return { ...next, workoutDayExercises: next.workoutDayExercises.map(e =>
        e.supersetId && counts.get(e.supersetId) !== 2 ? { ...e, supersetId: undefined } : e
      ) };
    });
  }, []);

  const createPlan = useCallback((name: string, description: string): WorkoutPlan => {
    const plan: WorkoutPlan = {
      id: genId(),
      name,
      description,
      active: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    update(s => ({ ...s, plans: [...s.plans, plan] }));
    return plan;
  }, [update]);

  const updatePlan = useCallback((id: string, updates: Partial<WorkoutPlan>) => {
    update(s => ({
      ...s,
      plans: s.plans.map(p => p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p),
    }));
  }, [update]);

  const deletePlan = useCallback((id: string) => {
    update(s => {
      const dayIds = s.days.filter(d => d.planId === id).map(d => d.id);
      const blockIds = s.bodyPartBlocks.filter(b => dayIds.includes(b.workoutDayId)).map(b => b.id);
      return {
        ...s,
        plans: s.plans.filter(p => p.id !== id),
        days: s.days.filter(d => d.planId !== id),
        bodyPartBlocks: s.bodyPartBlocks.filter(b => !dayIds.includes(b.workoutDayId)),
        workoutDayExercises: s.workoutDayExercises.filter(e => !blockIds.includes(e.bodyPartBlockId)),
      };
    });
  }, [update]);

  const setActivePlan = useCallback((id: string) => {
    update(s => ({
      ...s,
      plans: s.plans.map(p => ({ ...p, active: p.id === id })),
    }));
  }, [update]);

  const createDay = useCallback((planId: string, dayName: string): WorkoutDay => {
    const day: WorkoutDay = {
      id: genId(),
      planId,
      dayIndex: 0,
      dayName,
    };
    update(s => {
      const planDays = s.days.filter(d => d.planId === planId);
      return { ...s, days: [...s.days, { ...day, dayIndex: planDays.length }] };
    });
    return day;
  }, [update]);

  const updateDay = useCallback((id: string, updates: Partial<WorkoutDay>) => {
    update(s => ({ ...s, days: s.days.map(d => d.id === id ? { ...d, ...updates } : d) }));
  }, [update]);

  const deleteDay = useCallback((id: string) => {
    update(s => {
      const blockIds = s.bodyPartBlocks.filter(b => b.workoutDayId === id).map(b => b.id);
      return {
        ...s,
        days: s.days.filter(d => d.id !== id),
        bodyPartBlocks: s.bodyPartBlocks.filter(b => b.workoutDayId !== id),
        workoutDayExercises: s.workoutDayExercises.filter(e => !blockIds.includes(e.bodyPartBlockId)),
      };
    });
  }, [update]);

  const renameGroup = useCallback((id: string, name: string) => {
    const groupName = name.trim();
    if (!groupName) return;
    update(s => ({ ...s, bodyPartBlocks: s.bodyPartBlocks.map(b => b.id === id ? { ...b, groupName } : b) }));
  }, [update]);

  const moveToGroup = useCallback((id: string, blockId: string) => {
    update(s => {
      const row = s.workoutDayExercises.find(e => e.id === id);
      const source = s.bodyPartBlocks.find(b => b.id === row?.bodyPartBlockId);
      const target = s.bodyPartBlocks.find(b => b.id === blockId);
      if (!source || !target || source.id === blockId || source.workoutDayId !== target.workoutDayId) return s;
      const orderIndex = s.workoutDayExercises.filter(e => e.bodyPartBlockId === blockId)
        .reduce((next, e) => Math.max(next, e.orderIndex + 1), 0);
      const workoutDayExercises = s.workoutDayExercises.map(e =>
        e.id === id ? { ...e, bodyPartBlockId: blockId, orderIndex } : e);
      const occupied = workoutDayExercises.some(e => e.bodyPartBlockId === source.id);
      return { ...s, workoutDayExercises,
        bodyPartBlocks: occupied ? s.bodyPartBlocks : s.bodyPartBlocks.filter(b => b.id !== source.id) };
    });
  }, [update]);

  const addDayExercises = useCallback((dayId: string, ids: string[], blockId?: string) => {
    update(s => addExercises(s, dayId, ids, blockId, genId));
  }, [update]);

  const updateWorkoutDayExercise = useCallback((id: string, updates: Partial<WorkoutDayExercise>) => {
    update(s => ({ ...s, workoutDayExercises: s.workoutDayExercises.map(e => e.id === id ? { ...e, ...updates } : e) }));
  }, [update]);

  const removeExerciseFromBlock = useCallback((id: string) => {
    update(s => ({ ...s, workoutDayExercises: s.workoutDayExercises.filter(e => e.id !== id) }));
  }, [update]);

  const createSuperset = useCallback((dayId: string, exerciseIds: string[]) => {
    const supersetId = genId();
    update(s => {
      const blockIds = new Set(s.bodyPartBlocks.filter(b => b.workoutDayId === dayId).map(b => b.id));
      const selected = s.workoutDayExercises.filter(e => exerciseIds.includes(e.id));
      if (selected.length !== 2 || selected.some(e => e.supersetId || !blockIds.has(e.bodyPartBlockId)) ||
          selected[0].exerciseId === selected[1].exerciseId) return s;
      return { ...s, workoutDayExercises: s.workoutDayExercises.map(e =>
        exerciseIds.includes(e.id) ? { ...e, supersetId } : e
      ) };
    });
  }, [update]);

  const removeSuperset = useCallback((supersetId: string) => {
    update(s => ({ ...s, workoutDayExercises: s.workoutDayExercises.map(e =>
      e.supersetId === supersetId ? { ...e, supersetId: undefined } : e
    ) }));
  }, [update]);

  const reorderExercisesInBlock = useCallback((blockId: string, orderedIds: string[]) => {
    update(s => ({
      ...s,
      workoutDayExercises: s.workoutDayExercises.map(e => {
        if (e.bodyPartBlockId !== blockId) return e;
        const idx = orderedIds.indexOf(e.id);
        return idx === -1 ? e : { ...e, orderIndex: idx };
      }),
    }));
  }, [update]);

  const startSession = useCallback((workoutDayId: string): WorkoutSession => {
    const nowIso = new Date().toISOString();

    const hasActivity = (sessionId: string) =>
      store.completions.some(c => c.sessionId === sessionId && c.completed) ||
      store.setLogs.some(l => l.sessionId === sessionId);

    const existing = store.sessions.find(
      s => s.workoutDayId === workoutDayId && s.status === 'in_progress'
    );

    // If the same workout already has an active session:
    // - keep it if it was started today, or if it already has real data
    // - otherwise remove the stale empty session and start fresh
    if (existing && (isSameLocalDay(existing.startedAt, nowIso) || hasActivity(existing.id))) {
      return existing;
    }

    const session: WorkoutSession = {
      id: genId(),
      workoutDayId,
      startedAt: nowIso,
      status: 'in_progress',
    };

    update(s => {
      let sessions = [...s.sessions];
      let completions = [...s.completions];
      let setLogs = [...s.setLogs];

      // Remove stale empty session for this same workout day
      if (existing && !hasActivity(existing.id)) {
        sessions = sessions.filter(ses => ses.id !== existing.id);
        completions = completions.filter(c => c.sessionId !== existing.id);
        setLogs = setLogs.filter(l => l.sessionId !== existing.id);
      }

      // Clean up other in-progress sessions from different days
      const othersInProgress = sessions.filter(
        ses => ses.status === 'in_progress' && ses.workoutDayId !== workoutDayId
      );

      othersInProgress.forEach(old => {
        const oldHasActivity =
          completions.some(c => c.sessionId === old.id && c.completed) ||
          setLogs.some(l => l.sessionId === old.id);

        if (oldHasActivity) {
          sessions = sessions.map(ses =>
            ses.id === old.id
              ? { ...ses, status: 'completed', completedAt: new Date().toISOString() }
              : ses
          );
        } else {
          sessions = sessions.filter(ses => ses.id !== old.id);
          completions = completions.filter(c => c.sessionId !== old.id);
          setLogs = setLogs.filter(l => l.sessionId !== old.id);
        }
      });

      return { ...s, sessions: [...sessions, session], completions, setLogs };
    });

    return session;
  }, [store.completions, store.setLogs, store.sessions, update]);

  const completeSession = useCallback((sessionId: string) => {
    update(s => ({
      ...s,
      sessions: s.sessions.map(ses => ses.id === sessionId
        ? { ...ses, status: 'completed', completedAt: new Date().toISOString() }
        : ses
      ),
    }));
  }, [update]);

  const cancelSession = useCallback((sessionId: string) => {
    update(s => ({
      ...s,
      sessions: s.sessions.filter(ses => ses.id !== sessionId),
      completions: s.completions.filter(c => c.sessionId !== sessionId),
      setLogs: s.setLogs.filter(l => l.sessionId !== sessionId),
    }));
  }, [update]);

  const getActiveSession = useCallback((workoutDayId: string): WorkoutSession | undefined => {
    return store.sessions.find(s => s.workoutDayId === workoutDayId && s.status === 'in_progress');
  }, [store.sessions]);

  const toggleExerciseCompletion = useCallback((sessionId: string, workoutDayExerciseId: string) => {
    update(s => {
      const existing = s.completions.find(c => c.sessionId === sessionId && c.workoutDayExerciseId === workoutDayExerciseId);
      if (existing) {
        return {
          ...s,
          completions: s.completions.map(c =>
            c.id === existing.id
              ? { ...c, completed: !c.completed, completedAt: !c.completed ? new Date().toISOString() : undefined }
              : c
          ),
        };
      }
      const newCompletion: ExerciseCompletion = {
        id: genId(),
        sessionId,
        workoutDayExerciseId,
        completed: true,
        completedAt: new Date().toISOString(),
      };
      return { ...s, completions: [...s.completions, newCompletion] };
    });
  }, [update]);

  const addSetLog = useCallback((
    sessionId: string,
    exerciseId: string,
    setNumber: number,
    reps: number,
    weight: number,
    loadType: 'weight' | 'bodyweight' = 'weight',
    bodyWeight?: number,
  ): SetLog => {
    const log: SetLog = {
      id: genId(),
      sessionId,
      exerciseId,
      setNumber,
      reps,
      weight,
      loadType,
      bodyWeight,
    };
    update(s => ({ ...s, setLogs: [...s.setLogs, log] }));
    return log;
  }, [update]);

  const deleteSetLog = useCallback((id: string) => {
    update(s => ({ ...s, setLogs: s.setLogs.filter(l => l.id !== id) }));
  }, [update]);

  const getSetLogsForSession = useCallback((sessionId: string, exerciseId: string): SetLog[] => {
    return store.setLogs.filter(l => l.sessionId === sessionId && l.exerciseId === exerciseId);
  }, [store.setLogs]);

  const addPR = useCallback((exerciseId: string, type: PRRecord['type'], value: number): PRRecord => {
    const pr: PRRecord = {
      id: genId(),
      exerciseId,
      date: new Date().toISOString(),
      type,
      value,
      unit: store.settings.unit,
    };
    update(s => ({ ...s, prRecords: [...s.prRecords, pr] }));
    return pr;
  }, [store.settings.unit, update]);

  const addBodyWeightLog = useCallback((weight: number, date: string = new Date().toISOString(), note?: string): BodyWeightMeasurement => {
    const log: BodyWeightMeasurement = {
      id: genId(),
      date,
      weight,
      note,
    };
    update(s => {
      const nextMeasurements = [...(s.measurements ?? []), log];
      const latestWeight = sortedWeights(nextMeasurements).at(-1)?.weight;
      return {
        ...s,
        measurements: nextMeasurements,
        settings: {
          ...s.settings,
          profile: {
            ...s.settings.profile,
            weightKg: latestWeight,
          },
        },
      };
    });
    return log;
  }, [update]);

  const deleteBodyWeightLog = useCallback((id: string) => {
    update(s => {
      const nextMeasurements = (s.measurements ?? []).filter(m => m.id !== id);
      const latestWeight = sortedWeights(nextMeasurements).at(-1)?.weight;
      return {
        ...s,
        measurements: nextMeasurements,
        settings: {
          ...s.settings,
          profile: {
            ...s.settings.profile,
            weightKg: latestWeight,
          },
        },
      };
    });
  }, [update]);

  const getExercisePRs = useCallback((exerciseId: string): PRRecord[] => {
    return store.prRecords.filter(p => p.exerciseId === exerciseId).sort((a, b) => b.date.localeCompare(a.date));
  }, [store.prRecords]);

  const addCustomExercise = useCallback((name: string, bodyPartId: string, equipmentType: Exercise['equipmentType'], targetMuscles?: string[]): Exercise => {
    const ex: Exercise = { id: genId(), name, bodyPartId, equipmentType, isCustom: true, targetMuscles };
    update(s => ({ ...s, customExercises: [...s.customExercises, ex] }));
    return ex;
  }, [update]);

  const deleteCustomExercise = useCallback((id: string) => {
    update(s => ({
      ...s,
      customExercises: s.customExercises.filter(e => e.id !== id),
      workoutDayExercises: s.workoutDayExercises.filter(e => e.exerciseId !== id),
      setLogs: s.setLogs.filter(l => l.exerciseId !== id),
      prRecords: s.prRecords.filter(p => p.exerciseId !== id),
    }));
  }, [update]);

  const updateCustomExercise = useCallback((id: string, updates: Partial<Exercise>) => {
    update(s => ({
      ...s,
      customExercises: s.customExercises.map(e => e.id === id ? { ...e, ...updates } : e),
    }));
  }, [update]);

  const updateSettings = useCallback((updates: Partial<AppStore['settings']>) => {
    update(s => ({
      ...s,
      settings: {
        ...s.settings,
        ...updates,
        profile: {
          ...s.settings.profile,
          ...(updates.profile ?? {}),
        },
      },
    }));
  }, [update]);

  const updateProfile = useCallback((updates: Partial<AppStore['settings']['profile']>) => {
    update(s => ({
      ...s,
      settings: {
        ...s.settings,
        profile: {
          ...s.settings.profile,
          ...updates,
        },
      },
    }));
  }, [update]);

  const reorderBodyPartBlocks = useCallback((dayId: string, orderedIds: string[]) => {
    const order = new Map(orderedIds.map((id, index) => [id, index]));
    update(s => ({
      ...s,
      bodyPartBlocks: s.bodyPartBlocks.map(block => {
        const sequence = order.get(block.id);
        return block.workoutDayId === dayId && sequence !== undefined ? { ...block, sequence } : block;
      }),
    }));
  }, [update]);

  const addBodyPartMeasurements = useCallback((entries: Omit<BodyPartMeasurement, 'id'>[]) => {
    if (!entries.length) return;
    const logs = entries.map(entry => ({ ...entry, id: genId() }));
    update(s => ({
      ...s,
      settings: { ...s.settings, bodyPartMeasurements: [...(s.settings.bodyPartMeasurements ?? []), ...logs] },
    }));
  }, [update]);

  const deleteBodyPartMeasurement = useCallback((id: string) => {
    update(s => ({
      ...s,
      settings: { ...s.settings, bodyPartMeasurements: (s.settings.bodyPartMeasurements ?? []).filter(log => log.id !== id) },
    }));
  }, [update]);

  const exportData = useCallback((): string => {
    return JSON.stringify(store, null, 2);
  }, [store]);

  const importData = useCallback((json: string): boolean => {
    try {
      const parsed = JSON.parse(json) as Partial<AppStore>;
      const newStore: AppStore = {
        ...DEFAULT_STORE,
        ...parsed,
        settings: {
          ...DEFAULT_STORE.settings,
          ...(parsed.settings ?? {}),
          profile: {
            ...DEFAULT_STORE.settings.profile,
            ...(parsed.settings?.profile ?? {}),
          },
        },
        measurements: parsed.measurements ?? [],
      };

      setStore(newStore);
      queuePersist(newStore);

      return true;
    } catch {
      return false;
    }
  }, [queuePersist]);

  const exportSQL = useCallback(async (): Promise<string> => {
    return await generateSQLBackup(store);
  }, [store]);

  const importSQL = useCallback(async (sql: string): Promise<boolean> => {
    const ok = await executeSQLBackup(sql);
    if (!ok) return false;

    const newStore = await loadFullStore();
    if (!newStore) return false;

    lastSavedJsonRef.current = JSON.stringify(newStore);
    setStore(newStore);
    return true;
  }, []);

  return (
    <AppDataContext.Provider value={{
      store,
      isLoaded,
      createPlan,
      updatePlan,
      deletePlan,
      setActivePlan,
      createDay,
      updateDay,
      deleteDay,
      renameGroup,
      moveToGroup,
      addDayExercises,
      reorderBodyPartBlocks,
      updateWorkoutDayExercise,
      removeExerciseFromBlock,
      reorderExercisesInBlock,
      createSuperset,
      removeSuperset,
      startSession,
      completeSession,
      cancelSession,
      getActiveSession,
      toggleExerciseCompletion,
      addSetLog,
      deleteSetLog,
      getSetLogsForSession,
      addPR,
      getExercisePRs,
      addCustomExercise,
      deleteCustomExercise,
      updateCustomExercise,
      updateSettings,
      exportData,
      importData,
      exportSQL,
      importSQL,
      addBodyWeightLog,
      deleteBodyWeightLog,
      addBodyPartMeasurements,
      deleteBodyPartMeasurement,
      updateProfile,
    }}>
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextType {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}
