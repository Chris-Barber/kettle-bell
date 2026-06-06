#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..');

if (require.main === module) {
  main();
}

function main() {
  const args = process.argv.slice(2);
  const includeOptional = args.includes('--include-optional');
  const positionalArgs = args.filter((arg) => arg !== '--include-optional');
  const [programmeArg, dayId] = positionalArgs;

  if (!programmeArg || !dayId) {
    console.error('Usage: node tools/player/generate-steps.js <programme-file-path> <dayId> [--include-optional]');
    process.exit(1);
  }

  const programmePath = path.resolve(repoRoot, programmeArg);
  const programme = readJson(programmePath);
  const day = findDay(programme, dayId);

  if (!day) {
    console.error(`Day '${dayId}' was not found in ${path.relative(repoRoot, programmePath).replaceAll('\\', '/')}.`);
    process.exit(1);
  }

  const knownExerciseIds = loadKnownExerciseIds();
  const steps = generateStepsForDay(day, { includeOptional });
  validateGeneratedSteps(steps, day, knownExerciseIds);

  process.stdout.write(`${JSON.stringify(steps, null, 2)}\n`);
}

function generateStepsForDay(day, options = {}) {
  const steps = [];
  const blocks = Array.isArray(day.blocks)
    ? day.blocks.filter((block) => options.includeOptional || block.optional !== true)
    : [];

  if (day.warmup && Number.isInteger(day.warmup.durationMinutes) && day.warmup.durationMinutes > 0) {
    steps.push({
      type: 'warmup',
      label: 'Warm-Up',
      durationSeconds: day.warmup.durationMinutes * 60,
      dayId: day.dayId,
      notes: day.warmup.notes || []
    });
  }

  blocks.forEach((block, blockIndex) => {
    const isLastBlock = blockIndex === blocks.length - 1;
    if (block.type === 'superset' || block.type === 'circuit') {
      steps.push(...generateRoundBlockSteps(block, day, blockIndex, isLastBlock));
      return;
    }

    if (block.type === 'continuousBlock') {
      steps.push(...generateContinuousBlockSteps(block, day.dayId, isLastBlock));
      return;
    }

    if (block.type === 'emom') {
      steps.push(...generateEmomSteps(block, day.dayId, isLastBlock));
      return;
    }

    if (block.type === 'tabata') {
      steps.push(...generateTabataSteps(block, day.dayId, isLastBlock));
      return;
    }

    if (block.type === 'amrap') {
      steps.push(...generateAmrapSteps(block, day.dayId, isLastBlock));
      return;
    }

    if (block.type === 'forTime') {
      steps.push(...generateForTimeSteps(block, day.dayId, isLastBlock));
      return;
    }

    throw new Error(`Unsupported block type '${block.type}' for step generation.`);
  });

  if (day.cooldown && Number.isInteger(day.cooldown.durationMinutes) && day.cooldown.durationMinutes > 0) {
    steps.push({
      type: 'cooldown',
      label: 'Cool Down',
      durationSeconds: day.cooldown.durationMinutes * 60,
      dayId: day.dayId,
      notes: day.cooldown.notes || []
    });
  }

  return steps;
}

function generateRoundBlockSteps(block, day, blockIndex, isLastBlock) {
  const steps = [];
  const dayId = day.dayId;
  const exercises = sortExercises(block.exercises || []);
  const rounds = Number.isInteger(block.rounds) && block.rounds > 0 ? block.rounds : 1;
  const fallbackExerciseDuration = deriveRoundExerciseDuration(block, day, blockIndex, exercises.length, rounds);

  for (let round = 1; round <= rounds; round += 1) {
    for (let index = 0; index < exercises.length; index += 1) {
      const exercise = exercises[index];
      const durationSeconds = resolveExerciseDuration(exercise, block, fallbackExerciseDuration);

      steps.push({
        type: 'exercise',
        exerciseId: exercise.exerciseId,
        name: exercise.name,
        durationSeconds,
        round,
        blockId: block.id,
        blockType: block.type,
        dayId,
        side: exercise.side || null
      });

      const isLastExerciseInRound = index === exercises.length - 1;
      const isLastRound = round === rounds;
      const restBetweenExercises = Number.isInteger(block.restSeconds) && block.restSeconds > 0 ? block.restSeconds : 0;
      const restBetweenRounds = Number.isInteger(block.restBetweenRoundsSeconds) && block.restBetweenRoundsSeconds > 0
        ? block.restBetweenRoundsSeconds
        : 0;

      if (!isLastExerciseInRound && restBetweenExercises > 0) {
        steps.push({
          type: 'rest',
          label: 'Rest',
          durationSeconds: restBetweenExercises,
          blockId: block.id,
          blockType: block.type,
          dayId,
          round
        });
      } else if (isLastExerciseInRound && !isLastRound) {
        const betweenRoundsDuration = restBetweenRounds || restBetweenExercises;
        if (betweenRoundsDuration > 0) {
          steps.push({
            type: 'rest',
            label: restBetweenRounds > 0 ? 'Rest Between Rounds' : 'Rest',
            durationSeconds: betweenRoundsDuration,
            blockId: block.id,
            blockType: block.type,
            dayId,
            round
          });
        }
      }
    }
  }

  if (!isLastBlock && Number.isInteger(block.restAfterBlockSeconds) && block.restAfterBlockSeconds > 0) {
    steps.push({
      type: 'rest',
      label: 'Rest Before Next Block',
      durationSeconds: block.restAfterBlockSeconds,
      blockId: block.id,
      blockType: block.type,
      dayId
    });
  }

  return steps;
}

function generateEmomSteps(block, dayId, isLastBlock) {
  const steps = [];
  const intervalSeconds = Number.isInteger(block.intervalSeconds) && block.intervalSeconds > 0 ? block.intervalSeconds : 60;
  let remainingSeconds = block.durationSeconds;
  let minuteNumber = 1;

  while (remainingSeconds > 0) {
    const pattern = resolveMinutePattern(block.minutePattern || [], minuteNumber);
    const durationSeconds = Math.min(intervalSeconds, remainingSeconds);
    steps.push({
      type: 'emomMinute',
      label: pattern && pattern.label ? pattern.label : `Minute ${minuteNumber}`,
      durationSeconds,
      minuteNumber,
      blockId: block.id,
      blockType: block.type,
      dayId,
      targets: normalizeMinuteTargets(pattern),
      restStrategy: 'remainderOfMinute',
      notes: [pattern && pattern.notes ? pattern.notes : null, block.notes || null].filter(Boolean)
    });

    remainingSeconds -= durationSeconds;
    minuteNumber += 1;
  }

  if (!isLastBlock && Number.isInteger(block.restAfterBlockSeconds) && block.restAfterBlockSeconds > 0) {
    steps.push({
      type: 'rest',
      label: 'Rest Before Next Block',
      durationSeconds: block.restAfterBlockSeconds,
      blockId: block.id,
      blockType: block.type,
      dayId
    });
  }

  return steps;
}

function generateTabataSteps(block, dayId, isLastBlock) {
  const steps = [];
  const rounds = Number.isInteger(block.rounds) && block.rounds > 0 ? block.rounds : 8;
  const workSeconds = Number.isInteger(block.workSeconds) && block.workSeconds > 0 ? block.workSeconds : 20;
  const restSeconds = Number.isInteger(block.restSeconds) && block.restSeconds > 0 ? block.restSeconds : 10;
  const exercises = sortExercises(block.exercises || []);

  if (exercises.length === 0) {
    throw new Error(`Tabata block '${block.id}' is missing exercises.`);
  }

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
      side: exercise.side || null,
      notes: exercise.notes ? [exercise.notes] : []
    });

    const isLastRound = round === rounds;
    if (restSeconds > 0 && !isLastRound) {
      steps.push({
        type: 'rest',
        label: 'Rest',
        durationSeconds: restSeconds,
        blockId: block.id,
        blockType: block.type,
        dayId,
        round
      });
    }
  }

  if (!isLastBlock && Number.isInteger(block.restAfterBlockSeconds) && block.restAfterBlockSeconds > 0) {
    steps.push({
      type: 'rest',
      label: 'Rest Before Next Block',
      durationSeconds: block.restAfterBlockSeconds,
      blockId: block.id,
      blockType: block.type,
      dayId
    });
  }

  return steps;
}

function generateAmrapSteps(block, dayId, isLastBlock) {
  const steps = [];
  const rounds = Number.isInteger(block.rounds) && block.rounds > 0 ? block.rounds : 1;
  const roundDurationSeconds = resolveStructuredRoundDuration(block, rounds, 'amrap');
  const restBetweenRoundsSeconds = Number.isInteger(block.restBetweenRoundsSeconds) && block.restBetweenRoundsSeconds > 0
    ? block.restBetweenRoundsSeconds
    : (Number.isInteger(block.restSeconds) && block.restSeconds > 0 ? block.restSeconds : 0);

  for (let round = 1; round <= rounds; round += 1) {
    steps.push({
      type: 'amrapRound',
      label: rounds > 1 ? `AMRAP Round ${round}` : block.name,
      durationSeconds: roundDurationSeconds,
      round,
      blockId: block.id,
      blockType: block.type,
      dayId,
      targets: normalizeBlockTargets(block),
      notes: [block.notes || null].filter(Boolean)
    });

    const isLastRound = round === rounds;
    if (!isLastRound && restBetweenRoundsSeconds > 0) {
      steps.push({
        type: 'rest',
        label: 'Rest Between Rounds',
        durationSeconds: restBetweenRoundsSeconds,
        blockId: block.id,
        blockType: block.type,
        dayId,
        round
      });
    }
  }

  if (!isLastBlock && Number.isInteger(block.restAfterBlockSeconds) && block.restAfterBlockSeconds > 0) {
    steps.push({
      type: 'rest',
      label: 'Rest Before Next Block',
      durationSeconds: block.restAfterBlockSeconds,
      blockId: block.id,
      blockType: block.type,
      dayId
    });
  }

  return steps;
}

function generateForTimeSteps(block, dayId, isLastBlock) {
  const steps = [];
  const rounds = Number.isInteger(block.rounds) && block.rounds > 0 ? block.rounds : 1;
  const roundDurationSeconds = resolveStructuredRoundDuration(block, rounds, 'forTime');
  const restBetweenRoundsSeconds = Number.isInteger(block.restBetweenRoundsSeconds) && block.restBetweenRoundsSeconds > 0
    ? block.restBetweenRoundsSeconds
    : (Number.isInteger(block.restSeconds) && block.restSeconds > 0 ? block.restSeconds : 0);

  for (let round = 1; round <= rounds; round += 1) {
    steps.push({
      type: 'forTimeRound',
      label: rounds > 1 ? `For Time Round ${round}` : block.name,
      durationSeconds: roundDurationSeconds,
      round,
      blockId: block.id,
      blockType: block.type,
      dayId,
      targets: normalizeBlockTargets(block),
      notes: [block.notes || null].filter(Boolean)
    });

    const isLastRound = round === rounds;
    if (!isLastRound && restBetweenRoundsSeconds > 0) {
      steps.push({
        type: 'rest',
        label: 'Rest Between Rounds',
        durationSeconds: restBetweenRoundsSeconds,
        blockId: block.id,
        blockType: block.type,
        dayId,
        round
      });
    }
  }

  if (!isLastBlock && Number.isInteger(block.restAfterBlockSeconds) && block.restAfterBlockSeconds > 0) {
    steps.push({
      type: 'rest',
      label: 'Rest Before Next Block',
      durationSeconds: block.restAfterBlockSeconds,
      blockId: block.id,
      blockType: block.type,
      dayId
    });
  }

  return steps;
}

function generateContinuousBlockSteps(block, dayId, isLastBlock) {
  const steps = [];
  const exercises = sortExercises(block.exercises || []);
  let remainingSeconds = block.durationSeconds;
  let cycleIndex = 0;

  while (remainingSeconds > 0) {
    const exercise = exercises[cycleIndex % exercises.length];
    const round = Math.floor(cycleIndex / exercises.length) + 1;
    const exerciseDuration = Math.min(resolveExerciseDuration(exercise, block), remainingSeconds);

    if (exerciseDuration <= 0) {
      break;
    }

    steps.push({
      type: 'exercise',
      exerciseId: exercise.exerciseId,
      name: exercise.name,
      durationSeconds: exerciseDuration,
      round,
      blockId: block.id,
      blockType: block.type,
      dayId,
      side: exercise.side || null
    });
    remainingSeconds -= exerciseDuration;

    if (remainingSeconds <= 0) {
      break;
    }

    const restDuration = Number.isInteger(block.restSeconds) && block.restSeconds > 0
      ? Math.min(block.restSeconds, remainingSeconds)
      : 0;

    if (restDuration > 0) {
      steps.push({
        type: 'rest',
        label: 'Rest',
        durationSeconds: restDuration,
        blockId: block.id,
        blockType: block.type,
        dayId,
        round
      });
      remainingSeconds -= restDuration;
    }

    cycleIndex += 1;
  }

  if (!isLastBlock && Number.isInteger(block.restAfterBlockSeconds) && block.restAfterBlockSeconds > 0) {
    steps.push({
      type: 'rest',
      label: 'Rest Before Next Block',
      durationSeconds: block.restAfterBlockSeconds,
      blockId: block.id,
      blockType: block.type,
      dayId
    });
  }

  return steps;
}

function validateGeneratedSteps(steps, day, knownExerciseIds, options = {}) {
  if (!Array.isArray(steps) || steps.length === 0) {
    throw new Error(`No steps were generated for day '${day.dayId}'.`);
  }

  steps.forEach((step, index) => {
    if (!Number.isInteger(step.durationSeconds) || step.durationSeconds <= 0) {
      throw new Error(`Generated step ${index} has a non-positive duration.`);
    }

    if (step.type === 'exercise' && !knownExerciseIds.has(step.exerciseId)) {
      throw new Error(`Generated step ${index} references unknown exerciseId '${step.exerciseId}'.`);
    }

    if (step.type === 'emomMinute' || step.type === 'amrapRound' || step.type === 'forTimeRound') {
      (step.targets || []).forEach((target, targetIndex) => {
        if (!knownExerciseIds.has(target.exerciseId)) {
          throw new Error(`Generated ${step.type} step ${index} target ${targetIndex} references unknown exerciseId '${target.exerciseId}'.`);
        }
      });
    }
  });

  if (options.checkExpectedDuration === false) {
    return;
  }

  const totalSeconds = steps.reduce((sum, step) => sum + step.durationSeconds, 0);
  const expectedSecondsCandidates = deriveExpectedSecondsCandidates(day);
  if (expectedSecondsCandidates.length > 0) {
    const closestExpectedSeconds = expectedSecondsCandidates.reduce((closest, candidate) => {
      if (closest === null) {
        return candidate;
      }

      return Math.abs(candidate - totalSeconds) < Math.abs(closest - totalSeconds) ? candidate : closest;
    }, null);

    const toleranceSeconds = Math.max(120, Math.round(closestExpectedSeconds * 0.1));
    if (Math.abs(totalSeconds - closestExpectedSeconds) > toleranceSeconds) {
      throw new Error(
        `Generated total time ${Math.round(totalSeconds / 60)} min is not sensible for '${day.dayId}'. `
        + `Closest expected value was ${Math.round(closestExpectedSeconds / 60)} min.`
      );
    }
  }
}

function deriveExpectedSecondsCandidates(day) {
  const candidates = [];

  if (Number.isInteger(day.estimatedMinutes) && day.estimatedMinutes > 0) {
    candidates.push(day.estimatedMinutes * 60);
  }

  if (Array.isArray(day.sessionSummary) && day.sessionSummary.length > 0) {
    const totalEntry = day.sessionSummary.find((entry) => /^total$/i.test(entry.label || ''));
    if (totalEntry && Number.isFinite(totalEntry.durationMinutes)) {
      candidates.push(Math.round(totalEntry.durationMinutes * 60));
    }

    let rowSumSeconds = 0;
    let rowCount = 0;

    day.sessionSummary.forEach((entry) => {
      if (/^total$/i.test(entry.label || '')) {
        return;
      }

      if (Number.isFinite(entry.durationMinutes)) {
        rowSumSeconds += Math.round(entry.durationMinutes * 60);
        rowCount += 1;
        return;
      }

      const parsedSeconds = parseDurationTextToSeconds(entry.durationText);
      if (parsedSeconds !== null) {
        rowSumSeconds += parsedSeconds;
        rowCount += 1;
      }
    });

    if (rowCount > 0) {
      candidates.push(rowSumSeconds);
    }
  }

  return Array.from(new Set(candidates.filter((seconds) => Number.isFinite(seconds) && seconds > 0)));
}

function parseDurationTextToSeconds(durationText) {
  if (typeof durationText !== 'string' || durationText.trim() === '') {
    return null;
  }

  const matches = durationText.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) {
    return null;
  }

  const values = matches.map((value) => Number.parseFloat(value)).filter((value) => Number.isFinite(value));
  if (values.length === 0) {
    return null;
  }

  const minutes = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.round(minutes * 60);
}

function loadKnownExerciseIds() {
  const exerciseDir = path.join(repoRoot, 'data', 'exercises');
  const files = walk(exerciseDir).filter((filePath) => filePath.endsWith('.json'));
  const ids = new Set();

  files.forEach((filePath) => {
    const data = readJson(filePath);
    const entries = Array.isArray(data) ? data : [data];
    entries.forEach((entry) => {
      if (entry && typeof entry.exerciseId === 'string') {
        ids.add(entry.exerciseId);
      }
    });
  });

  return ids;
}

function findDay(programme, dayId) {
  for (const phase of programme.phases || []) {
    for (const week of phase.weeks || []) {
      for (const day of week.days || []) {
        if (day.dayId === dayId) {
          return day;
        }
      }
    }
  }

  return null;
}

function sortExercises(exercises) {
  return [...exercises].sort((left, right) => {
    const leftOrder = Number.isInteger(left.order) ? left.order : Number.MAX_SAFE_INTEGER;
    const rightOrder = Number.isInteger(right.order) ? right.order : Number.MAX_SAFE_INTEGER;
    return leftOrder - rightOrder;
  });
}

function resolveMinutePattern(minutePatterns, minuteNumber) {
  if (!Array.isArray(minutePatterns) || minutePatterns.length === 0) {
    throw new Error('EMOM block is missing minutePattern entries.');
  }

  const parity = minuteNumber % 2 === 1 ? 'odd' : 'even';
  return minutePatterns.find((pattern) => pattern.appliesTo === 'custom' && Array.isArray(pattern.minuteNumbers) && pattern.minuteNumbers.includes(minuteNumber))
    || minutePatterns.find((pattern) => pattern.appliesTo === parity)
    || minutePatterns.find((pattern) => pattern.appliesTo === 'all')
    || minutePatterns[0];
}

function normalizeMinuteTargets(pattern) {
  return sortExercises((pattern && Array.isArray(pattern.exercises)) ? pattern.exercises : []).map((exercise) => ({
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    repetitions: exercise.repetitions || null,
    side: exercise.side || null,
    notes: exercise.notes || null
  }));
}

function normalizeBlockTargets(block) {
  return sortExercises(Array.isArray(block.exercises) ? block.exercises : []).map((exercise) => ({
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    repetitions: exercise.repetitions || null,
    side: exercise.side || null,
    notes: exercise.notes || null
  }));
}

function resolveStructuredRoundDuration(block, rounds, blockType) {
  if (Number.isInteger(block.workSeconds) && block.workSeconds > 0) {
    return block.workSeconds;
  }

  if (Number.isInteger(block.durationSeconds) && block.durationSeconds > 0) {
    return Math.max(1, Math.floor(block.durationSeconds / rounds));
  }

  throw new Error(`Block '${block.id}' of type '${blockType}' is missing a playable durationSeconds or workSeconds value.`);
}

function deriveRoundExerciseDuration(block, day, blockIndex, exerciseCount, rounds) {
  if (exerciseCount <= 0 || rounds <= 0) {
    return null;
  }

  if (Number.isInteger(block.workSeconds) && block.workSeconds > 0) {
    return null;
  }

  const exercises = Array.isArray(block.exercises) ? block.exercises : [];
  const hasExplicitExerciseDuration = exercises.some((exercise) => Number.isInteger(exercise.durationSeconds) && exercise.durationSeconds > 0);
  if (hasExplicitExerciseDuration) {
    return null;
  }

  const blockDurationSeconds = deriveBlockDurationSeconds(day, blockIndex);
  if (!blockDurationSeconds) {
    return null;
  }

  const restBetweenExercises = Number.isInteger(block.restSeconds) && block.restSeconds > 0 ? block.restSeconds : 0;
  const restBetweenRounds = Number.isInteger(block.restBetweenRoundsSeconds) && block.restBetweenRoundsSeconds > 0
    ? block.restBetweenRoundsSeconds
    : 0;
  const perRoundExerciseRests = Math.max(0, exerciseCount - 1) * restBetweenExercises * rounds;
  const roundRests = Math.max(0, rounds - 1) * (restBetweenRounds || restBetweenExercises);
  const workSeconds = blockDurationSeconds - perRoundExerciseRests - roundRests;
  const workSlots = exerciseCount * rounds;

  if (workSeconds <= 0 || workSlots <= 0) {
    return null;
  }

  return Math.max(1, Math.round(workSeconds / workSlots));
}

function deriveBlockDurationSeconds(day, blockIndex) {
  if (!Array.isArray(day.sessionSummary)) {
    return null;
  }

  const candidates = [
    `part ${blockIndex + 1}`,
    `block ${blockIndex + 1}`,
    `section ${blockIndex + 1}`
  ];

  const entry = day.sessionSummary.find((summaryEntry) => {
    const label = String(summaryEntry.label || '').trim().toLowerCase();
    return candidates.includes(label);
  });

  if (!entry) {
    return null;
  }

  if (Number.isFinite(entry.durationMinutes) && entry.durationMinutes > 0) {
    return Math.round(entry.durationMinutes * 60);
  }

  return parseDurationTextToSeconds(entry.durationText);
}

function resolveExerciseDuration(exercise, block, fallbackDurationSeconds = null) {
  if (Number.isInteger(exercise.durationSeconds) && exercise.durationSeconds > 0) {
    return exercise.durationSeconds;
  }

  if (Number.isInteger(block.workSeconds) && block.workSeconds > 0) {
    return block.workSeconds;
  }

  if (Number.isInteger(fallbackDurationSeconds) && fallbackDurationSeconds > 0) {
    return fallbackDurationSeconds;
  }

  throw new Error(`Block '${block.id}' is missing a playable exercise duration.`);
}

function walk(directory) {
  if (!fs.existsSync(directory)) {
    return [];
  }

  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const filePaths = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      filePaths.push(...walk(fullPath));
      continue;
    }

    filePaths.push(fullPath);
  }

  return filePaths;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

module.exports = {
  generateStepsForDay,
  validateGeneratedSteps,
  deriveExpectedSecondsCandidates,
  parseDurationTextToSeconds,
  deriveBlockDurationSeconds
};
