import type { Exercise } from '@/types';

export interface BodyPart {
  id: string;
  name: string;
  color: string;
}

export const BODY_PARTS: BodyPart[] = [
  { id: 'chest', name: 'Chest', color: '#FF6B35' },
  { id: 'back', name: 'Back', color: '#4ECDC4' },
  { id: 'shoulders', name: 'Shoulders', color: '#45B7D1' },
  { id: 'traps', name: 'Traps', color: '#38BDF8' },
  { id: 'biceps', name: 'Biceps', color: '#96CEB4' },
  { id: 'triceps', name: 'Triceps', color: '#FFEAA7' },
  { id: 'forearms', name: 'Forearms', color: '#F59E0B' },
  { id: 'quads', name: 'Quads', color: '#C084FC' },
  { id: 'hamstrings', name: 'Hamstrings', color: '#F0A500' },
  { id: 'glutes', name: 'Glutes', color: '#FB7185' },
  { id: 'calves', name: 'Calves', color: '#6EE7B7' },
  { id: 'core', name: 'Core', color: '#F87171' },
  { id: 'fullbody', name: 'Full Body', color: '#A78BFA' },
];

export function getBodyPart(id: string): BodyPart | undefined {
  return BODY_PARTS.find(bp => bp.id === id);
}

export function getBodyPartColor(id: string): string {
  return getBodyPart(id)?.color ?? '#8891A4';
}

export const SLUG_TO_BODY_PART_ID: Record<string, string> = {
  chest: 'chest',
  pecs: 'chest',

  back: 'back',
  lats: 'back',
  midback: 'back',
  'upper-back': 'back',
  'lower-back': 'back',

  shoulders: 'shoulders',
  delts: 'shoulders',
  deltoids: 'shoulders',
  traps: 'traps',
  trapezius: 'traps',
  neck: 'traps',

  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearms',
  forearm: 'forearms',

  quads: 'quads',
  quadriceps: 'quads',
  adductors: 'quads',
  hamstrings: 'hamstrings',
  hamstring: 'hamstrings',
  glutes: 'glutes',
  gluteal: 'glutes',
  calves: 'calves',
  tibialis: 'calves',

  core: 'core',
  abs: 'core',
  obliques: 'core',

  fullbody: 'fullbody',
};

export function getExerciseBodyPartIds(exercise: Pick<Exercise, 'bodyPartId' | 'targetMuscles' | 'isCustom'>): string[] {
  const targets = (exercise.targetMuscles ?? []).map(slug => SLUG_TO_BODY_PART_ID[slug]).filter(Boolean);
  const primary = SLUG_TO_BODY_PART_ID[exercise.bodyPartId];
  const ordered = exercise.isCustom && targets.length ? targets : [primary, ...targets];
  const unique = [...new Set(ordered.filter(Boolean))];
  return unique.length ? unique : ['fullbody'];
}

export function matchesExerciseSearch(exercise: Exercise, query: string): boolean {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const parts = getExerciseBodyPartIds(exercise).map(id => getBodyPart(id)?.name ?? id);
  const text = normalize([exercise.name, exercise.equipmentType, ...parts, ...(exercise.targetMuscles ?? [])].join(' '));
  return query.trim().split(/\s+/).every(term => text.includes(normalize(term)));
}

export const MUSCLE_SLUG_NAMES: Record<string, string> = {
  chest: 'Chest',
  pecs: 'Chest',
  back: 'Back',
  lats: 'Lats',
  midback: 'Mid Back',
  'upper-back': 'Upper Back',
  'lower-back': 'Lower Back',
  shoulders: 'Shoulders',
  delts: 'Delts',
  deltoids: 'Shoulders',
  traps: 'Trap',
  trapezius: 'Trap',
  neck: 'Trap',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  forearm: 'Forearm',
  quads: 'Quads',
  quadriceps: 'Quadriceps',
  hamstrings: 'Hamstrings',
  hamstring: 'Hamstring',
  glutes: 'Glutes',
  gluteal: 'Glutes',
  calves: 'Calves',
  core: 'Core',
  abs: 'Abs',
  obliques: 'Obliques',
  fullbody: 'Full Body',
};

export const BODY_PART_TO_SLUGS: Record<string, string[]> = {
  chest: ['chest', 'pecs'],
  back: ['back', 'lats', 'midback', 'upper-back', 'lower-back'],
  shoulders: ['shoulders', 'delts', 'deltoids'],
  traps: ['traps', 'trapezius', 'neck'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearms', 'forearm'],
  quads: ['quads', 'quadriceps'],
  hamstrings: ['hamstrings', 'hamstring'],
  glutes: ['glutes', 'gluteal'],
  calves: ['calves'],
  core: ['core', 'abs', 'obliques'],
  fullbody: ['fullbody'],
};

export const FRONT_MUSCLE_SLUGS = new Set([
  'chest',
  'pecs',
  'shoulders',
  'delts',
  'deltoids',
  'biceps',
  'triceps',
  'forearms',
  'forearm',
  'quads',
  'quadriceps',
  'core',
  'abs',
  'obliques',
  'neck',
  'traps',
  'trapezius',
  'calves',
]);

export const BACK_MUSCLE_SLUGS = new Set([
  'back',
  'lats',
  'midback',
  'upper-back',
  'lower-back',
  'traps',
  'trapezius',
  // deltoids slug is used for rear-shoulder area in bodyBack SVG
  'deltoids',
  'delts',
  'shoulders',
  // triceps is visible from behind
  'triceps',
  'hamstrings',
  'hamstring',
  'glutes',
  'gluteal',
  'calves',
  'neck',
  'forearms',
  'forearm',
]);
