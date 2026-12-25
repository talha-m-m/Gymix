import type { BodyPartBlock, WorkoutDayExercise } from '@/types';

export function getDayExercises(blocks: BodyPartBlock[], exercises: WorkoutDayExercise[]) {
  return blocks.flatMap(block => exercises
    .filter(exercise => exercise.bodyPartBlockId === block.id)
    .sort((a, b) => a.orderIndex - b.orderIndex));
}

export function getSupersetPartner(exercise: WorkoutDayExercise, exercises: WorkoutDayExercise[]) {
  if (!exercise.supersetId) return undefined;
  const members = exercises.filter(member => member.supersetId === exercise.supersetId);
  return members.length === 2 ? members.find(member => member.id !== exercise.id) : undefined;
}

export function getWorkoutSections(exercises: WorkoutDayExercise[]) {
  const sections: { id: string; superset: boolean; exercises: WorkoutDayExercise[] }[] = [];
  const placed = new Set<string>();
  for (const exercise of exercises) {
    if (placed.has(exercise.id)) continue;
    placed.add(exercise.id);
    const partner = getSupersetPartner(exercise, exercises);
    if (partner) {
      placed.add(partner.id);
      sections.push({ id: exercise.supersetId!, superset: true, exercises: [exercise, partner] });
      continue;
    }
    const previous = sections.at(-1);
    if (previous && !previous.superset && previous.exercises[0].bodyPartBlockId === exercise.bodyPartBlockId) {
      previous.exercises.push(exercise);
    } else {
      sections.push({ id: exercise.id, superset: false, exercises: [exercise] });
    }
  }
  return sections;
}
