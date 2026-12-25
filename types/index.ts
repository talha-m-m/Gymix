export type EquipmentType =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'bodyweight'
  | 'kettlebell'
  | 'band'
  | 'other';

export interface WorkoutPlan {
  id: string;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutDay {
  id: string;
  planId: string;
  dayIndex: number;
  dayName: string;
}

export interface BodyPartBlock {
  id: string;
  workoutDayId: string;
  bodyPartId: string;
  sequence: number;
  groupName?: string;
}

export interface Exercise {
  id: string;
  name: string;
  bodyPartId: string;
  equipmentType: EquipmentType;
  isCustom: boolean;
  notes?: string;
  targetMuscles?: string[];
}

export interface WorkoutDayExercise {
  id: string;
  bodyPartBlockId: string;
  exerciseId: string;
  orderIndex: number;
  targetSets: number;
  targetReps: number;
  targetWeight?: number;
  supersetId?: string;
}

export interface SetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  reps: number;
  weight: number;
  loadType?: 'weight' | 'bodyweight';
  bodyWeight?: number;
}

export interface ExerciseCompletion {
  id: string;
  sessionId: string;
  workoutDayExerciseId: string;
  completed: boolean;
  completedAt?: string;
}

export interface WorkoutSession {
  id: string;
  workoutDayId: string;
  startedAt: string;
  completedAt?: string;
  status: 'in_progress' | 'completed';
}

export interface PRRecord {
  id: string;
  exerciseId: string;
  date: string;
  type: 'max_weight' | 'max_reps' | 'volume';
  value: number;
  unit: string;
  note?: string;
}

export interface BodyWeightMeasurement {
  id: string;
  date: string;
  weight: number;
  note?: string;
}

export const MEASUREMENT_SITES = [
  'Neck', 'Chest', 'Waist', 'Hips',
  'Left upper arm', 'Right upper arm', 'Left forearm', 'Right forearm',
  'Left thigh', 'Right thigh', 'Left calf', 'Right calf',
] as const;
export type MeasurementSite = typeof MEASUREMENT_SITES[number];

export interface BodyPartMeasurement {
  id: string;
  site: MeasurementSite;
  date: string;
  centimeters: number;
}

export const DEFAULT_REST_SECONDS = 90;

export interface AppSettings {
  measurementUnit?: 'cm' | 'in';
  restSeconds?: number;
  bodyPartMeasurements?: BodyPartMeasurement[];
  unit: 'kg' | 'lbs';
  theme: 'system' | 'light' | 'dark';
  weekStartDay: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  accentColor: string;
  profile: {
    name: string;
    heightCm?: number;
    heightUnit?: 'ft' | 'cm';
    weightKg?: number;
    targetWeightKg?: number;
    notes?: string;
  };
}

export interface AppStore {
  plans: WorkoutPlan[];
  days: WorkoutDay[];
  bodyPartBlocks: BodyPartBlock[];
  workoutDayExercises: WorkoutDayExercise[];
  sessions: WorkoutSession[];
  completions: ExerciseCompletion[];
  setLogs: SetLog[];
  prRecords: PRRecord[];
  customExercises: Exercise[];
  measurements: BodyWeightMeasurement[];
  settings: AppSettings;
}
