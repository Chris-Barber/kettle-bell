import {
  AmrapBlock,
  ContinuousBlock,
  Day,
  EmomBlock,
  ForTimeBlock,
  MinutePatternEntry,
  RoundBlock,
  TabataBlock,
  WorkoutBlock,
  WorkoutExerciseReference
} from '../models/programme.models';
import { WorkoutStep, WorkoutStepTarget } from '../models/workout-step.models';

const DEFAULT_REP_EXERCISE_DURATION_SECONDS = 45;

export function generateStepsForDay(day: Day, includeOptional = false): readonly WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const blocks = (day.blocks ?? []).filter((block) => includeOptional || block.optional !== true);

  if (day.warmup?.durationMinutes && day.warmup.durationMinutes > 0) {
    steps.push({
      type: 'warmup',
      label: 'Warm-Up',
      durationSeconds: Math.round(day.warmup.durationMinutes * 60),
      dayId: day.dayId,
      notes: day.warmup.notes
    });
  }

  blocks.forEach((block, index) => {
    const isLastBlock = index === blocks.length - 1;

    switch (block.type) {
      case 'superset':
      case 'circuit':
        steps.push(...generateRoundBlockSteps(block, day.dayId, isLastBlock));
        break;
      case 'continuousBlock':
        steps.push(...generateContinuousBlockSteps(block, day.dayId, isLastBlock));
        break;
      case 'emom':
        steps.push(...generateEmomSteps(block, day.dayId, isLastBlock));
        break;
      case 'tabata':
        steps.push(...generateTabataSteps(block, day.dayId, isLastBlock));
        break;
      case 'amrap':
        steps.push(...generateAmrapSteps(block, day.dayId, isLastBlock));
        break;
      case 'forTime':
        steps.push(...generateForTimeSteps(block, day.dayId, isLastBlock));
        break;
      case 'rest':
        if (typeof block.durationSeconds === 'number' && block.durationSeconds > 0) {
          steps.push({
            type: 'rest',
            label: block.name || 'Rest',
            durationSeconds: block.durationSeconds,
            dayId: day.dayId,
            blockId: block.id,
            blockType: block.type
          });
        }
        break;
      default:
        break;
    }
  });

  if (day.cooldown?.durationMinutes && day.cooldown.durationMinutes > 0) {
    steps.push({
      type: 'cooldown',
      label: 'Cool Down',
      durationSeconds: Math.round(day.cooldown.durationMinutes * 60),
      dayId: day.dayId,
      notes: day.cooldown.notes
    });
  }

  return steps;
}

function generateRoundBlockSteps(block: RoundBlock, dayId: string, isLastBlock: boolean): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const exercises = sortExercises(block.exercises);
  const rounds = typeof block.rounds === 'number' && block.rounds > 0 ? block.rounds : 1;

  for (let round = 1; round <= rounds; round += 1) {
    exercises.forEach((exercise, index) => {
      steps.push({
        type: 'exercise',
        exerciseId: exercise.exerciseId,
        name: exercise.name,
        durationSeconds: resolveExerciseDuration(exercise, undefined),
        round,
        blockId: block.id,
        blockType: block.type,
        dayId,
        side: exercise.side ?? null,
        notes: exercise.notes ? [exercise.notes] : []
      });

      const isLastExercise = index === exercises.length - 1;
      const isLastRound = round === rounds;
      const restBetweenExercises = typeof block.restSeconds === 'number' ? block.restSeconds : 0;
      const restBetweenRounds = typeof block.restBetweenRoundsSeconds === 'number'
        ? block.restBetweenRoundsSeconds
        : restBetweenExercises;

      if (!isLastExercise && restBetweenExercises > 0) {
        steps.push({
          type: 'rest',
          label: 'Rest',
          durationSeconds: restBetweenExercises,
          round,
          blockId: block.id,
          blockType: block.type,
          dayId
        });
      } else if (isLastExercise && !isLastRound && restBetweenRounds > 0) {
        steps.push({
          type: 'rest',
          label: 'Rest Between Rounds',
          durationSeconds: restBetweenRounds,
          round,
          blockId: block.id,
          blockType: block.type,
          dayId
        });
      }
    });
  }

  addRestAfterBlock(steps, block, dayId, isLastBlock);
  return steps;
}

function generateContinuousBlockSteps(block: ContinuousBlock, dayId: string, isLastBlock: boolean): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const exercises = sortExercises(block.exercises);
  let remainingSeconds = block.durationSeconds;
  let cycleIndex = 0;

  while (remainingSeconds > 0 && exercises.length > 0) {
    const exercise = exercises[cycleIndex % exercises.length];
    const round = Math.floor(cycleIndex / exercises.length) + 1;
    const exerciseDuration = Math.min(resolveExerciseDuration(exercise, block.workSeconds), remainingSeconds);

    steps.push({
      type: 'exercise',
      exerciseId: exercise.exerciseId,
      name: exercise.name,
      durationSeconds: exerciseDuration,
      round,
      blockId: block.id,
      blockType: block.type,
      dayId,
      side: exercise.side ?? null,
      notes: exercise.notes ? [exercise.notes] : []
    });

    remainingSeconds -= exerciseDuration;

    if (remainingSeconds <= 0) {
      break;
    }

    const restDuration = typeof block.restSeconds === 'number' ? Math.min(block.restSeconds, remainingSeconds) : 0;
    if (restDuration > 0) {
      steps.push({
        type: 'rest',
        label: 'Rest',
        durationSeconds: restDuration,
        round,
        blockId: block.id,
        blockType: block.type,
        dayId
      });
      remainingSeconds -= restDuration;
    }

    cycleIndex += 1;
  }

  addRestAfterBlock(steps, block, dayId, isLastBlock);
  return steps;
}

function generateEmomSteps(block: EmomBlock, dayId: string, isLastBlock: boolean): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const intervalSeconds = typeof block.intervalSeconds === 'number' && block.intervalSeconds > 0 ? block.intervalSeconds : 60;
  let remainingSeconds = block.durationSeconds;
  let minuteNumber = 1;

  while (remainingSeconds > 0) {
    const pattern = resolveMinutePattern(block.minutePattern, minuteNumber);
    const durationSeconds = Math.min(intervalSeconds, remainingSeconds);

    steps.push({
      type: 'emomMinute',
      label: pattern?.label ?? `Minute ${minuteNumber}`,
      durationSeconds,
      minuteNumber,
      blockId: block.id,
      blockType: block.type,
      dayId,
      targets: normalizeMinuteTargets(pattern),
      restStrategy: 'remainderOfMinute',
      notes: [pattern?.notes, block.notes].filter((value): value is string => Boolean(value))
    });

    remainingSeconds -= durationSeconds;
    minuteNumber += 1;
  }

  addRestAfterBlock(steps, block, dayId, isLastBlock);
  return steps;
}

function generateTabataSteps(block: TabataBlock, dayId: string, isLastBlock: boolean): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const rounds = typeof block.rounds === 'number' && block.rounds > 0 ? block.rounds : 8;
  const workSeconds = typeof block.workSeconds === 'number' && block.workSeconds > 0 ? block.workSeconds : 20;
  const restSeconds = typeof block.restSeconds === 'number' && block.restSeconds > 0 ? block.restSeconds : 10;
  const exercises = sortExercises(block.exercises);

  for (let round = 1; round <= rounds; round += 1) {
    const exercise = exercises[(round - 1) % exercises.length];
    steps.push({
      type: 'exercise',
      exerciseId: exercise.exerciseId,
      name: exercise.name,
      durationSeconds: workSeconds,
      round,
      blockId: block.id,
      blockType: block.type,
      dayId,
      side: exercise.side ?? null,
      notes: exercise.notes ? [exercise.notes] : []
    });

    if (round < rounds && restSeconds > 0) {
      steps.push({
        type: 'rest',
        label: 'Rest',
        durationSeconds: restSeconds,
        round,
        blockId: block.id,
        blockType: block.type,
        dayId
      });
    }
  }

  addRestAfterBlock(steps, block, dayId, isLastBlock);
  return steps;
}

function generateAmrapSteps(block: AmrapBlock, dayId: string, isLastBlock: boolean): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const rounds = typeof block.rounds === 'number' && block.rounds > 0 ? block.rounds : 1;
  const durationSeconds = resolveStructuredRoundDuration(block.workSeconds, block.durationSeconds, rounds, 180);
  const restBetweenRounds = typeof block.restBetweenRoundsSeconds === 'number'
    ? block.restBetweenRoundsSeconds
    : (typeof block.restSeconds === 'number' ? block.restSeconds : 0);

  for (let round = 1; round <= rounds; round += 1) {
    steps.push({
      type: 'amrapRound',
      label: rounds > 1 ? `AMRAP Round ${round}` : block.name,
      durationSeconds,
      round,
      blockId: block.id,
      blockType: block.type,
      dayId,
      targets: normalizeBlockTargets(block.exercises),
      notes: block.notes ? [block.notes] : []
    });

    if (round < rounds && restBetweenRounds > 0) {
      steps.push({
        type: 'rest',
        label: 'Rest Between Rounds',
        durationSeconds: restBetweenRounds,
        round,
        blockId: block.id,
        blockType: block.type,
        dayId
      });
    }
  }

  addRestAfterBlock(steps, block, dayId, isLastBlock);
  return steps;
}

function generateForTimeSteps(block: ForTimeBlock, dayId: string, isLastBlock: boolean): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const rounds = typeof block.rounds === 'number' && block.rounds > 0 ? block.rounds : 1;
  const durationSeconds = resolveStructuredRoundDuration(block.workSeconds, block.durationSeconds, rounds, 180);
  const restBetweenRounds = typeof block.restBetweenRoundsSeconds === 'number'
    ? block.restBetweenRoundsSeconds
    : (typeof block.restSeconds === 'number' ? block.restSeconds : 0);

  for (let round = 1; round <= rounds; round += 1) {
    steps.push({
      type: 'forTimeRound',
      label: rounds > 1 ? `For Time Round ${round}` : block.name,
      durationSeconds,
      round,
      blockId: block.id,
      blockType: block.type,
      dayId,
      targets: normalizeBlockTargets(block.exercises),
      notes: block.notes ? [block.notes] : []
    });

    if (round < rounds && restBetweenRounds > 0) {
      steps.push({
        type: 'rest',
        label: 'Rest Between Rounds',
        durationSeconds: restBetweenRounds,
        round,
        blockId: block.id,
        blockType: block.type,
        dayId
      });
    }
  }

  addRestAfterBlock(steps, block, dayId, isLastBlock);
  return steps;
}

function addRestAfterBlock(steps: WorkoutStep[], block: WorkoutBlock, dayId: string, isLastBlock: boolean): void {
  if (!isLastBlock && typeof block.restAfterBlockSeconds === 'number' && block.restAfterBlockSeconds > 0) {
    steps.push({
      type: 'rest',
      label: 'Rest Before Next Block',
      durationSeconds: block.restAfterBlockSeconds,
      blockId: block.id,
      blockType: block.type,
      dayId
    });
  }
}

function sortExercises(exercises: readonly WorkoutExerciseReference[] | undefined): readonly WorkoutExerciseReference[] {
  return [...(exercises ?? [])].sort((left, right) => {
    const leftOrder = typeof left.order === 'number' ? left.order : Number.MAX_SAFE_INTEGER;
    const rightOrder = typeof right.order === 'number' ? right.order : Number.MAX_SAFE_INTEGER;
    return leftOrder - rightOrder;
  });
}

function resolveMinutePattern(
  minutePatterns: readonly MinutePatternEntry[] | undefined,
  minuteNumber: number
): MinutePatternEntry | undefined {
  if (!minutePatterns || minutePatterns.length === 0) {
    return undefined;
  }

  const parity = minuteNumber % 2 === 1 ? 'odd' : 'even';
  return minutePatterns.find((pattern) => pattern.appliesTo === 'custom' && pattern.minuteNumbers?.includes(minuteNumber))
    ?? minutePatterns.find((pattern) => pattern.appliesTo === parity)
    ?? minutePatterns.find((pattern) => pattern.appliesTo === 'all')
    ?? minutePatterns[0];
}

function normalizeMinuteTargets(pattern: MinutePatternEntry | undefined): readonly WorkoutStepTarget[] {
  return sortExercises(pattern?.exercises).map((exercise) => ({
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    repetitions: exercise.repetitions ?? null,
    side: exercise.side ?? null,
    notes: exercise.notes ?? null
  }));
}

function normalizeBlockTargets(exercises: readonly WorkoutExerciseReference[] | undefined): readonly WorkoutStepTarget[] {
  return sortExercises(exercises).map((exercise) => ({
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    repetitions: exercise.repetitions ?? null,
    side: exercise.side ?? null,
    notes: exercise.notes ?? null
  }));
}

function resolveStructuredRoundDuration(
  workSeconds: number | undefined,
  durationSeconds: number | undefined,
  rounds: number,
  fallbackSeconds: number
): number {
  if (typeof workSeconds === 'number' && workSeconds > 0) {
    return workSeconds;
  }

  if (typeof durationSeconds === 'number' && durationSeconds > 0) {
    return Math.max(1, Math.floor(durationSeconds / rounds));
  }

  return fallbackSeconds;
}

function resolveExerciseDuration(exercise: WorkoutExerciseReference, workSeconds: number | undefined): number {
  if (typeof exercise.durationSeconds === 'number' && exercise.durationSeconds > 0) {
    return exercise.durationSeconds;
  }

  if (typeof workSeconds === 'number' && workSeconds > 0) {
    return workSeconds;
  }

  return DEFAULT_REP_EXERCISE_DURATION_SECONDS;
}