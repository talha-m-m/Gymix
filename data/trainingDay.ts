import type { AppStore, BodyPartBlock, WorkoutSession } from '@/types';
import { getBodyPart, getExerciseBodyPartIds } from './bodyParts';
import { EXERCISE_LIBRARY } from './exerciseLibrary';
import { getDayExercises } from './supersets';

export function groupTitle(block: BodyPartBlock) {
  return block.groupName || getBodyPart(block.bodyPartId)?.name || 'Group 1';
}

function muscleMap(store: AppStore) {
  return new Map([...EXERCISE_LIBRARY, ...store.customExercises].map(ex => [ex.id, getExerciseBodyPartIds(ex)[0]]));
}

export function plannedMuscles(store: AppStore, dayId?: string) {
  const muscles = muscleMap(store);
  const blocks = store.bodyPartBlocks.filter(b => !dayId || b.workoutDayId === dayId).sort((a,b) => a.sequence - b.sequence);
  return [...new Set(getDayExercises(blocks, store.workoutDayExercises).map(e => muscles.get(e.exerciseId) ?? 'fullbody'))];
}

export function muscleHits(store: AppStore, sessions: WorkoutSession[]) {
  const muscles = muscleMap(store);
  const byRow = new Map(store.workoutDayExercises.map(e => [e.id, muscles.get(e.exerciseId)]));
  const hits: Record<string, number> = {};
  for (const session of sessions) {
    const parts = new Set(store.completions.filter(c => c.completed && c.sessionId === session.id)
      .map(c => byRow.get(c.workoutDayExerciseId)));
    for (const part of parts) {
      if (part) hits[part] = (hits[part] ?? 0) + 1;
    }
  }
  return hits;
}

export function addExercises(store: AppStore, dayId: string, ids: string[], blockId: string | undefined, newId: () => string) {
  const blocks = store.bodyPartBlocks.filter(b => b.workoutDayId === dayId);
  const existing = blocks.find(b => b.id === blockId);
  if (blockId && !existing) return store;

  const rows = getDayExercises(blocks, store.workoutDayExercises);
  const muscles = muscleMap(store);
  const added = new Set(rows.map(row => row.exerciseId));
  const selected = [...new Set(ids)].filter(id => muscles.has(id) && !added.has(id));
  if (!selected.length) return store;

  let block = existing;
  if (!block) {
    const parts = new Set(selected.map(id => muscles.get(id)!));
    const bodyPartId = parts.size === 1 ? muscles.get(selected[0])! : '';
    const used = new Set(blocks.map(b => groupTitle(b).toLowerCase()));
    let number = 1;
    while (used.has('group ' + number)) number++;
    block = {
      id: newId(), workoutDayId: dayId, bodyPartId,
      groupName: bodyPartId ? undefined : 'Group ' + number,
      sequence: blocks.reduce((next, b) => Math.max(next, b.sequence + 1), 0),
    };
  }
  const start = rows.filter(e => e.bodyPartBlockId === block.id)
    .reduce((next, e) => Math.max(next, e.orderIndex + 1), 0);
  const additions = selected.map((exerciseId, i) => ({
    id: newId(), exerciseId, bodyPartBlockId: block.id,
    orderIndex: start + i, targetSets: 3, targetReps: 10,
  }));
  return { ...store,
    bodyPartBlocks: existing ? store.bodyPartBlocks : [...store.bodyPartBlocks, block],
    workoutDayExercises: [...store.workoutDayExercises, ...additions],
  };
}
