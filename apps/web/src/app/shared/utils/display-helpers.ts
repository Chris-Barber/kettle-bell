import {
  Day,
  EmomBlock,
  MinutePatternEntry,
  WorkoutBlock,
  WorkoutBlockType,
  WorkoutExerciseReference
} from '../models/programme.models';

const BLOCK_LABELS: Record<WorkoutBlockType, string> = {
  superset: 'Superset',
  circuit: 'Circuit',
  continuousBlock: 'Continuous Block',
  emom: 'EMOM',
  tabata: 'Tabata',
  amrap: 'AMRAP',
  forTime: 'For Time',
  rest: 'Rest'
};

export function formatMinutes(value?: number): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 'Not set';
  }

  const rounded = Number.isInteger(value) ? value.toString() : value.toFixed(1);
  return `${rounded} min`;
}

export function formatSeconds(value?: number): string {
  if (typeof value !== 'number' || Number.isNaN(value) || value <= 0) {
    return 'Not set';
  }

  const minutes = Math.floor(value / 60);
  const seconds = value % 60;

  if (minutes > 0 && seconds > 0) {
    return `${minutes}m ${seconds}s`;
  }

  if (minutes > 0) {
    return `${minutes} min`;
  }

  return `${seconds}s`;
}

export function blockTypeLabel(type: WorkoutBlockType): string {
  return BLOCK_LABELS[type];
}

export function sortWorkoutExercises(
  exercises: readonly WorkoutExerciseReference[] | undefined
): readonly WorkoutExerciseReference[] {
  return [...(exercises ?? [])].sort((left, right) => {
    const leftOrder = typeof left.order === 'number' ? left.order : Number.MAX_SAFE_INTEGER;
    const rightOrder = typeof right.order === 'number' ? right.order : Number.MAX_SAFE_INTEGER;
    return leftOrder - rightOrder;
  });
}

export function formatExercisePrescription(exercise: WorkoutExerciseReference): string {
  const parts = [exercise.repetitions, typeof exercise.durationSeconds === 'number' ? formatSeconds(exercise.durationSeconds) : undefined, exercise.side]
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0);

  return parts.join(' · ');
}

export function formatPhaseWeekDay(day: Day, phaseName: string, weekLabel: string): string {
  return `${phaseName} / ${weekLabel} / ${day.dayName}`;
}

export function summarizeBlock(block: WorkoutBlock): readonly string[] {
  const summary = [blockTypeLabel(block.type)];

  if ('rounds' in block && typeof block.rounds === 'number') {
    summary.push(`${block.rounds} rounds`);
  }

  if ('durationSeconds' in block && typeof block.durationSeconds === 'number') {
    summary.push(formatSeconds(block.durationSeconds));
  }

  if ('workSeconds' in block && typeof block.workSeconds === 'number') {
    summary.push(`Work ${formatSeconds(block.workSeconds)}`);
  }

  if ('restSeconds' in block && typeof block.restSeconds === 'number') {
    summary.push(`Rest ${formatSeconds(block.restSeconds)}`);
  }

  if ('restBetweenRoundsSeconds' in block && typeof block.restBetweenRoundsSeconds === 'number') {
    summary.push(`Round rest ${formatSeconds(block.restBetweenRoundsSeconds)}`);
  }

  if (typeof block.restAfterBlockSeconds === 'number') {
    summary.push(`After block ${formatSeconds(block.restAfterBlockSeconds)}`);
  }

  return summary;
}

export function emomPatterns(block: EmomBlock): readonly MinutePatternEntry[] {
  return block.minutePattern ?? [];
}