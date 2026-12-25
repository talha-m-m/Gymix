import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { AppStore, WorkoutPlan, WorkoutDay, BodyPartBlock, Exercise, WorkoutDayExercise, WorkoutSession, ExerciseCompletion, SetLog, PRRecord, AppSettings } from '@/types';

const DB_NAME = 'gymix.db';

// Singleton database connection — opened once and reused for all operations.
// Calling openDatabaseAsync() on every save created multiple concurrent
// native connections which caused silent Expo Go crashes.
let _dbInstance: SQLite.SQLiteDatabase | null = null;
let _dbPromise: Promise<SQLite.SQLiteDatabase | null> | null = null;

export const getDatabase = async (): Promise<SQLite.SQLiteDatabase | null> => {
  if (Platform.OS === 'web') return null;

  if (_dbInstance) return _dbInstance;

  if (_dbPromise) return _dbPromise;

  _dbPromise = SQLite.openDatabaseAsync(DB_NAME).then((db) => {
    _dbInstance = db;
    _dbPromise = null;
    return db;
  }).catch((e) => {
    _dbPromise = null;
    console.error('Failed to open database:', e);
    return null;
  });

  return _dbPromise;
};

export const initDB = async () => {
  const db = await getDatabase();
  if (!db) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      name TEXT,
      description TEXT,
      active INTEGER,
      createdAt TEXT,
      updatedAt TEXT
    );
    CREATE TABLE IF NOT EXISTS days (
      id TEXT PRIMARY KEY,
      planId TEXT,
      dayIndex INTEGER,
      dayName TEXT
    );
    CREATE TABLE IF NOT EXISTS body_part_blocks (
      id TEXT PRIMARY KEY,
      workoutDayId TEXT,
      bodyPartId TEXT,
      sequence INTEGER,
      groupName TEXT
    );
    CREATE TABLE IF NOT EXISTS custom_exercises (
      id TEXT PRIMARY KEY,
      name TEXT,
      bodyPartId TEXT,
      equipmentType TEXT,
      isCustom INTEGER,
      notes TEXT,
      targetMuscles TEXT
    );
    CREATE TABLE IF NOT EXISTS workout_day_exercises (
      id TEXT PRIMARY KEY,
      bodyPartBlockId TEXT,
      exerciseId TEXT,
      orderIndex INTEGER,
      targetSets INTEGER,
      targetReps INTEGER,
      targetWeight REAL,
      supersetId TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      workoutDayId TEXT,
      startedAt TEXT,
      completedAt TEXT,
      status TEXT
    );
    CREATE TABLE IF NOT EXISTS completions (
      id TEXT PRIMARY KEY,
      sessionId TEXT,
      workoutDayExerciseId TEXT,
      completed INTEGER,
      completedAt TEXT
    );
    CREATE TABLE IF NOT EXISTS set_logs (
      id TEXT PRIMARY KEY,
      sessionId TEXT,
      exerciseId TEXT,
      setNumber INTEGER,
      reps INTEGER,
      weight REAL
    );
    CREATE TABLE IF NOT EXISTS pr_records (
      id TEXT PRIMARY KEY,
      exerciseId TEXT,
      date TEXT,
      type TEXT,
      value REAL,
      unit TEXT,
      note TEXT
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS measurements (
      id TEXT PRIMARY KEY,
      date TEXT,
      weight REAL,
      note TEXT
    );
    
    -- Legacy support (keep kv_store for migration)
    CREATE TABLE IF NOT EXISTS kv_store (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Migration: add targetMuscles column if it doesn't exist yet
  try {
    await db.execAsync(`ALTER TABLE custom_exercises ADD COLUMN targetMuscles TEXT DEFAULT '[]'`);
  } catch (_) {
    // Column already exists — safe to ignore
  }
  const blockColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(body_part_blocks)');
  if (!blockColumns.some(column => column.name === 'groupName')) {
    await db.execAsync('ALTER TABLE body_part_blocks ADD COLUMN groupName TEXT');
  }
  const dayExerciseColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(workout_day_exercises)');
  if (!dayExerciseColumns.some(column => column.name === 'supersetId')) {
    await db.execAsync('ALTER TABLE workout_day_exercises ADD COLUMN supersetId TEXT');
  }
  const setLogColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(set_logs)');
  if (!setLogColumns.some(column => column.name === 'loadType')) {
    await db.execAsync("ALTER TABLE set_logs ADD COLUMN loadType TEXT DEFAULT 'weight'");
  }
  if (!setLogColumns.some(column => column.name === 'bodyWeight')) {
    await db.execAsync('ALTER TABLE set_logs ADD COLUMN bodyWeight REAL');
  }
};

export const saveFullStore = async (store: AppStore) => {
  const db = await getDatabase();
  if (!db) return;

  try {
    await db.withExclusiveTransactionAsync(async (tx) => {
      const clearTables = [
        'plans',
        'days',
        'body_part_blocks',
        'custom_exercises',
        'workout_day_exercises',
        'sessions',
        'completions',
        'set_logs',
        'pr_records',
        'settings',
        'measurements',
      ];

      for (const table of clearTables) {
        await tx.runAsync(`DELETE FROM ${table}`);
      }

      for (const p of store.plans) {
        await tx.runAsync(
          'INSERT INTO plans VALUES (?, ?, ?, ?, ?, ?)',
          [p.id, p.name, p.description, p.active ? 1 : 0, p.createdAt, p.updatedAt]
        );
      }

      for (const d of store.days) {
        await tx.runAsync(
          'INSERT INTO days VALUES (?, ?, ?, ?)',
          [d.id, d.planId, d.dayIndex, d.dayName]
        );
      }

      for (const b of store.bodyPartBlocks) {
        await tx.runAsync(
          'INSERT INTO body_part_blocks (id, workoutDayId, bodyPartId, sequence, groupName) VALUES (?, ?, ?, ?, ?)',
          [b.id, b.workoutDayId, b.bodyPartId, b.sequence, b.groupName ?? null]
        );
      }

      for (const e of store.customExercises) {
        await tx.runAsync(
          'INSERT INTO custom_exercises VALUES (?, ?, ?, ?, ?, ?, ?)',
          [e.id, e.name, e.bodyPartId, e.equipmentType, e.isCustom ? 1 : 0, e.notes || '', JSON.stringify(e.targetMuscles ?? [])]
        );
      }

      for (const de of store.workoutDayExercises) {
        await tx.runAsync(
          'INSERT INTO workout_day_exercises (id, bodyPartBlockId, exerciseId, orderIndex, targetSets, targetReps, targetWeight, supersetId) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [de.id, de.bodyPartBlockId, de.exerciseId, de.orderIndex, de.targetSets, de.targetReps, de.targetWeight || 0, de.supersetId ?? null]
        );
      }

      for (const s of store.sessions) {
        await tx.runAsync(
          'INSERT INTO sessions VALUES (?, ?, ?, ?, ?)',
          [s.id, s.workoutDayId, s.startedAt, s.completedAt || '', s.status]
        );
      }

      for (const c of store.completions) {
        await tx.runAsync(
          'INSERT INTO completions VALUES (?, ?, ?, ?, ?)',
          [c.id, c.sessionId, c.workoutDayExerciseId, c.completed ? 1 : 0, c.completedAt || '']
        );
      }

      for (const l of store.setLogs) {
        await tx.runAsync(
          'INSERT INTO set_logs (id, sessionId, exerciseId, setNumber, reps, weight, loadType, bodyWeight) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [l.id, l.sessionId, l.exerciseId, l.setNumber, l.reps, l.weight, l.loadType ?? 'weight', l.bodyWeight ?? null]
        );
      }

      for (const pr of store.prRecords) {
        await tx.runAsync(
          'INSERT INTO pr_records VALUES (?, ?, ?, ?, ?, ?, ?)',
          [pr.id, pr.exerciseId, pr.date, pr.type, pr.value, pr.unit, pr.note || '']
        );
      }

      for (const m of store.measurements || []) {
        await tx.runAsync(
          'INSERT INTO measurements VALUES (?, ?, ?, ?)',
          [m.id, m.date, m.weight, m.note || '']
        );
      }

      await tx.runAsync(
        'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
        ['app_settings', JSON.stringify(store.settings)]
      );
    });
  } catch (e) {
    console.error('CRITICAL: saveFullStore failed:', e);
  }
};

export const loadFullStore = async (): Promise<AppStore | null> => {
  const db = await getDatabase();
  if (!db) return null;

  try {
    const plans = await db.getAllAsync<any>('SELECT * FROM plans');
    const days = await db.getAllAsync<any>('SELECT * FROM days');
    const blocks = await db.getAllAsync<any>('SELECT * FROM body_part_blocks');
    const customEx = await db.getAllAsync<any>('SELECT * FROM custom_exercises');
    const dayEx = await db.getAllAsync<any>('SELECT * FROM workout_day_exercises');
    const sessions = await db.getAllAsync<any>('SELECT * FROM sessions');
    const completions = await db.getAllAsync<any>('SELECT * FROM completions');
    const logs = await db.getAllAsync<any>('SELECT * FROM set_logs');
    const prs = await db.getAllAsync<any>('SELECT * FROM pr_records');
    let measurements: any[] = [];
    try {
      measurements = await db.getAllAsync<any>('SELECT * FROM measurements');
    } catch (e) {
      console.warn('Measurements table not loaded, ignoring:', e);
    }
    const settingsRow = await db.getFirstAsync<any>('SELECT value FROM settings WHERE key = ?', ['app_settings']);

    if (plans.length === 0 && days.length === 0 && !settingsRow) {
      // Try legacy load
      const legacy = await db.getFirstAsync<any>('SELECT value FROM kv_store WHERE key = ?', ['gymix_store_v1']);
      if (legacy) return JSON.parse(legacy.value);
      return null;
    }

    return {
      plans: plans.map(p => ({ ...p, active: p.active === 1 })),
      days,
      bodyPartBlocks: blocks,
      workoutDayExercises: dayEx.map(e => ({ ...e, supersetId: e.supersetId ?? undefined })),
      sessions: sessions.map(s => ({ ...s, completedAt: s.completedAt || undefined })),
      completions: completions.map(c => ({ ...c, completed: c.completed === 1, completedAt: c.completedAt || undefined })),
      setLogs: logs.map(log => ({ ...log, bodyWeight: log.bodyWeight ?? undefined })),
      prRecords: prs,
      customExercises: customEx.map(e => ({ ...e, isCustom: e.isCustom === 1, targetMuscles: e.targetMuscles ? JSON.parse(e.targetMuscles) : [] })),
      measurements: measurements || [],
      settings: settingsRow ? JSON.parse(settingsRow.value) : { unit: 'kg', theme: 'system', weekStartDay: 0, accentColor: '#FF6B35' },
    };
  } catch (e) {
    console.error('Failed to load store from tables:', e);
    return null;
  }
};

/** Generates a .sql backup string */
export const generateSQLBackup = async (store: AppStore): Promise<string> => {
  let sql = '-- Gymix SQL Backup\n-- Generated: ' + new Date().toISOString() + '\n\n';
  sql += 'BEGIN TRANSACTION;\n\n';
  
  const esc = (s: any) => (typeof s === 'string' ? s.replace(/'/g, "''") : s);

  const tables = [
    { name: 'plans', data: store.plans, mapping: (p: any) => `('${p.id}', '${esc(p.name)}', '${esc(p.description)}', ${p.active ? 1 : 0}, '${p.createdAt}', '${p.updatedAt}')` },
    { name: 'days', data: store.days, mapping: (d: any) => `('${d.id}', '${d.planId}', ${d.dayIndex}, '${esc(d.dayName)}')` },
    { name: 'body_part_blocks', columns: ' (id, workoutDayId, bodyPartId, sequence, groupName)', data: store.bodyPartBlocks, mapping: (b: any) => `('${b.id}', '${b.workoutDayId}', '${b.bodyPartId}', ${b.sequence}, ${b.groupName ? "'" + esc(b.groupName) + "'" : "NULL"})` },
    { name: 'custom_exercises', data: store.customExercises, mapping: (e: any) => `('${e.id}', '${esc(e.name)}', '${e.bodyPartId}', '${e.equipmentType}', ${e.isCustom ? 1 : 0}, '${esc(e.notes || '')}', '${esc(JSON.stringify(e.targetMuscles ?? []))}')` },
    { name: 'workout_day_exercises', columns: ' (id, bodyPartBlockId, exerciseId, orderIndex, targetSets, targetReps, targetWeight, supersetId)', data: store.workoutDayExercises, mapping: (de: any) => `('${de.id}', '${de.bodyPartBlockId}', '${de.exerciseId}', ${de.orderIndex}, ${de.targetSets}, ${de.targetReps}, ${de.targetWeight || 0}, ${de.supersetId ? "'" + esc(de.supersetId) + "'" : 'NULL'})` },
    { name: 'completions', data: store.completions, mapping: (c: any) => `('${c.id}', '${c.sessionId}', '${c.workoutDayExerciseId}', ${c.completed ? 1 : 0}, '${c.completedAt || ''}')` },
    { name: 'set_logs', columns: ' (id, sessionId, exerciseId, setNumber, reps, weight, loadType, bodyWeight)', data: store.setLogs, mapping: (l: any) => `('${l.id}', '${l.sessionId}', '${l.exerciseId}', ${l.setNumber}, ${l.reps}, ${l.weight}, '${l.loadType === 'bodyweight' ? 'bodyweight' : 'weight'}', ${l.bodyWeight ?? 'NULL'})` },
    { name: 'pr_records', data: store.prRecords, mapping: (pr: any) => `('${pr.id}', '${pr.exerciseId}', '${pr.date}', '${pr.type}', ${pr.value}, '${pr.unit}', '${esc(pr.note || '')}')` },
    { name: 'measurements', data: store.measurements || [], mapping: (m: any) => `('${m.id}', '${m.date}', ${m.weight}, '${esc(m.note || '')}')` },
    { name: 'settings', data: [{ key: 'app_settings', value: JSON.stringify(store.settings) }], mapping: (s: any) => `('${s.key}', '${esc(s.value)}')` }
  ];

  for (const table of tables) {
    sql += `DELETE FROM ${table.name};\n`;
    if (table.data.length > 0) {
      sql += `INSERT INTO ${table.name}${table.columns ?? ''} VALUES \n  ` + table.data.map(table.mapping).join(',\n  ') + ';\n';
    }
    sql += '\n';
  }

  sql += 'COMMIT;';
  return sql;
};

/** Executes a .sql backup script */
export const executeSQLBackup = async (sql: string): Promise<boolean> => {
  const db = await getDatabase();
  if (!db) return false;
  try {
    const compatibleSql = sql
      .replace(/^INSERT INTO body_part_blocks VALUES\b/gm, 'INSERT INTO body_part_blocks (id, workoutDayId, bodyPartId, sequence) VALUES')
      .replace(/^INSERT INTO workout_day_exercises VALUES\b/gm, 'INSERT INTO workout_day_exercises (id, bodyPartBlockId, exerciseId, orderIndex, targetSets, targetReps, targetWeight) VALUES')
      .replace(/^INSERT INTO set_logs VALUES\b/gm, 'INSERT INTO set_logs (id, sessionId, exerciseId, setNumber, reps, weight) VALUES');
    await db.execAsync(compatibleSql);
    return true;
  } catch (e) {
    await db.execAsync('ROLLBACK').catch(() => {});
    console.error('Failed to execute SQL backup:', e);
    return false;
  }
};
