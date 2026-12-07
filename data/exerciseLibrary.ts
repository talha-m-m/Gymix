import { Exercise, EquipmentType } from '@/types';
import { getExerciseBodyPartIds } from './bodyParts';

function ex(id: string, name: string, bodyPartId: string, equipmentType: EquipmentType, targetMuscles?: string[]): Exercise {
  return { id, name, bodyPartId, equipmentType, targetMuscles, isCustom: false };
}

export const EXERCISE_LIBRARY: Exercise[] = [
  // Chest
  ex('e_pushup', 'Push-Up', 'chest', 'bodyweight', ['chest', 'triceps', 'deltoids']),
  ex('e_dips_chest', 'Chest Dips', 'chest', 'bodyweight', ['chest', 'triceps', 'deltoids']),
  ex('e_parallal_bar_dips', 'Parallel Bar Dips', 'chest', 'bodyweight', ['chest', 'triceps', 'deltoids']),
  ex('e_bench_press', 'Bench Press', 'chest', 'barbell', ['chest', 'triceps', 'deltoids']),
  ex('e_incline_bench', 'Incline Bench Press', 'chest', 'barbell'),
  ex('e_decline_bench', 'Decline Bench Press', 'chest', 'barbell'),
  ex('e_incline_db_press', 'Incline Dumbbell Press', 'chest', 'dumbbell'),
  ex('e_flat_db_press', 'Flat Dumbbell Press', 'chest', 'dumbbell'),
  ex('e_cable_fly', 'Cable Fly', 'chest', 'cable'),
  ex('e_db_fly', 'Dumbbell Fly', 'chest', 'dumbbell'),
  ex('e_pec_deck', 'Pec Deck Machine', 'chest', 'machine'),
  ex('e_pullover', 'Pullover', 'chest', 'dumbbell'),

  // Back
  ex('e_pullup', 'Pull-Up', 'back', 'bodyweight', ['lats', 'biceps', 'forearm']),
  ex('e_chinup', 'Chin-Up', 'back', 'bodyweight', ['lats', 'biceps', 'forearm']),
  ex('e_barbell_row', 'Barbell Row', 'back', 'barbell', ['upper-back', 'lats', 'trapezius', 'biceps']),
  ex('e_db_row', 'Dumbbell Row', 'back', 'dumbbell'),
  ex('e_lat_pulldown_front', 'Front Lat Pulldown', 'back', 'cable'),
  ex('e_lat_pulldown_back', 'Back Lat Pulldown', 'back', 'cable'),
  ex('e_cable_row', 'Seated Cable Row', 'back', 'cable'),
  ex('e_deadlift', 'Deadlift', 'back', 'barbell', ['lower-back', 'gluteal', 'hamstring', 'trapezius', 'forearm']),
  ex('e_tbar_row', 'T-Bar Row', 'back', 'barbell'),
  ex('e_face_pull', 'Face Pull', 'back', 'cable'),
  ex('e_hyperextension', 'Hyperextension', 'back', 'bodyweight'),
  ex('e_bentover_lat_raise', 'Bentover Lateral raise', 'back', 'dumbbell'),

  // Shoulders
  ex('e_f_ohp', 'Front Barbell Overhead Press', 'shoulders', 'barbell'),
  ex('e_b_ohp', 'Back Barbell Overhead Press', 'shoulders', 'barbell'),
  ex('e_db_ohp', 'Dumbbell Shoulder Press', 'shoulders', 'dumbbell'),
  ex('e_lateral_raise', 'Lateral Raise', 'shoulders', 'dumbbell'),
  ex('e_front_raise', 'Front Raise', 'shoulders', 'dumbbell'),
  ex('e_arnold_press', 'Arnold Press', 'shoulders', 'dumbbell'),
  ex('e_cable_lateral', 'Cable Lateral Raise', 'shoulders', 'cable'),
  ex('e_upright_row', 'Upright Row', 'shoulders', 'barbell'),
  ex('e_rear_delt_fly', 'Rear Delt Fly', 'shoulders', 'dumbbell'),

  // Biceps
  ex('e_barbell_curl', 'Barbell Curl', 'biceps', 'barbell'),
  ex('e_db_curl', 'Dumbbell Curl', 'biceps', 'dumbbell'),
  ex('e_hammer_curl', 'Hammer Curl', 'biceps', 'dumbbell'),
  ex('e_cable_curl', 'Cable Curl', 'biceps', 'cable'),
  ex('e_preacher_curl', 'Preacher Curl', 'biceps', 'barbell'),
  ex('e_incline_db_curl', 'Incline Dumbbell Curl', 'biceps', 'dumbbell'),
  ex('e_concentration_curl', 'Concentration Curl', 'biceps', 'dumbbell'),
  ex('e_rev_biceps_curl', 'Reverse Biceps Curl', 'biceps', 'barbell'),

  // Triceps
  ex('e_skull_crusher', 'Skull Crusher', 'triceps', 'barbell'),
  ex('e_tricep_pushdown', 'Pushdown Triceps', 'triceps', 'cable'),
  ex('e_tricep_pushdown_rev', 'Reverse Grip Pushdown Triceps', 'triceps', 'cable'),
  ex('e_overhead_extension', 'Overhead Tricep Extension', 'triceps', 'dumbbell'),
  ex('e_close_grip_bench', 'Close Grip Bench Press', 'triceps', 'barbell'),
  ex('e_dips_tricep', 'Tricep Dips', 'triceps', 'bodyweight'),
  ex('e_kickback', 'Tricep Kickback', 'triceps', 'dumbbell'),
  ex('e_single_dum_tricep', 'Single Dumbbell Tricep Extension', 'triceps', 'dumbbell'),

  // Traps
  ex('e_shrugs', 'Barbell Shrugs', 'traps', 'barbell'),
  ex('e_db_shrugs', 'Dumbbell Shrugs', 'traps', 'dumbbell'),
  ex('e_farmers_walk', "Farmer's Walk", 'traps', 'dumbbell'),

  // Forearms
  ex('e_wrist_curl', 'Wrist Curl', 'forearms', 'dumbbell'),
  ex('e_reverse_wrist_curl', 'Reverse Wrist Curl', 'forearms', 'dumbbell'),
  ex('e_reverse_curl', 'Reverse Barbell Curl', 'forearms', 'barbell'),

  // Quads
  ex('e_free_squats', 'Free Squats', 'quads', 'bodyweight'),
  ex('e_squat', 'Back Squat', 'quads', 'barbell', ['quadriceps', 'gluteal', 'adductors', 'core']),
  ex('e_goblet_squat', 'Kettlebell Goblet Squat', 'quads', 'kettlebell', ['quadriceps', 'gluteal', 'core']),
  ex('e_front_squat', 'Front Squat', 'quads', 'barbell'),
  ex('e_leg_press', 'Leg Press', 'quads', 'machine'),
  ex('e_hack_squat', 'Hack Squat', 'quads', 'machine'),
  ex('e_leg_extension', 'Leg Extension', 'quads', 'machine'),
  ex('e_lunges', 'Barbell Lunges', 'quads', 'barbell'),
  ex('e_db_lunges', 'Dumbbell Lunges', 'quads', 'dumbbell'),
  ex('e_bulgarian_split', 'Bulgarian Split Squat', 'quads', 'dumbbell'),

  // Hamstrings
  ex('e_rdl', 'Romanian Deadlift', 'hamstrings', 'barbell', ['hamstring', 'gluteal', 'lower-back']),
  ex('e_db_rdl', 'Dumbbell Romanian Deadlift', 'hamstrings', 'dumbbell', ['hamstring', 'gluteal', 'lower-back']),
  ex('e_leg_curl', 'Leg Curl', 'hamstrings', 'machine'),
  ex('e_nordic_curl', 'Nordic Curl', 'hamstrings', 'bodyweight'),
  ex('e_stiff_leg_dl', 'Stiff-Leg Deadlift', 'hamstrings', 'barbell'),

  // Glutes
  ex('e_hip_thrust', 'Hip Thrust', 'glutes', 'barbell'),
  ex('e_glute_bridge', 'Glute Bridge', 'glutes', 'bodyweight'),
  ex('e_cable_kickback', 'Cable Kickback', 'glutes', 'cable'),
  ex('e_sumo_squat', 'Sumo Squat', 'glutes', 'barbell'),

  // Calves
  ex('e_calf_raises', 'Calf Raises', 'calves', 'bodyweight'),
  ex('e_standing_calf', 'Standing Calf Raise', 'calves', 'machine'),
  ex('e_seated_calf', 'Seated Calf Raise', 'calves', 'machine'),
  ex('e_donkey_calf', 'Donkey Calf Raise', 'calves', 'bodyweight'),

  // Core
  ex('e_plank', 'Plank', 'core', 'bodyweight'),
  ex('e_crunches', 'Crunches', 'core', 'bodyweight'),
  ex('e_leg_raise', 'Leg Raise', 'core', 'bodyweight'),
  ex('e_russian_twist', 'Russian Twist', 'core', 'bodyweight'),
  ex('e_cable_crunch', 'Cable Crunch', 'core', 'cable'),
  ex('e_pallof_press', 'Pallof Press', 'core', 'cable', ['obliques', 'abs']),
  ex('e_band_pallof_press', 'Band Pallof Press', 'core', 'band', ['obliques', 'abs']),
  ex('e_ab_wheel', 'Ab Wheel Rollout', 'core', 'other'),
  ex('e_hollow_hold', 'Hollow Body Hold', 'core', 'bodyweight'),
  ex('e_hanging_leg_raise', 'Hanging Leg Raise', 'core', 'bodyweight'),

  // Full Body
  ex('e_burpee', 'Burpee', 'fullbody', 'bodyweight'),
  ex('e_clean_jerk', 'Clean & Jerk', 'fullbody', 'barbell'),
  ex('e_snatch', 'Snatch', 'fullbody', 'barbell'),
  ex('e_thruster', 'Thruster', 'fullbody', 'barbell'),
  ex('e_turkish_getup', 'Turkish Get Up', 'fullbody', 'kettlebell'),
  ex('e_kb_swing', 'Kettlebell Swing', 'fullbody', 'kettlebell'),
];

export function getExerciseById(id: string): Exercise | undefined {
  return EXERCISE_LIBRARY.find(e => e.id === id);
}

export function getExercisesByBodyPart(bodyPartId: string): Exercise[] {
  return EXERCISE_LIBRARY.filter(e => getExerciseBodyPartIds(e).includes(bodyPartId));
}
