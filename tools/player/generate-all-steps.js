#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const {
  generateStepsForDay,
  validateGeneratedSteps
} = require('./generate-steps');

const repoRoot = path.resolve(__dirname, '..', '..');
const programmesDir = path.join(repoRoot, 'data', 'programmes');
const generatedDir = path.join(repoRoot, 'data', 'examples', 'generated');
const masterExerciseFilePath = path.join(repoRoot, 'data', 'exercises', 'exercises.json');

if (require.main === module) {
  main();
}

function main() {
  try {
    const knownExerciseIds = loadKnownExerciseIds();
    const workoutDays = collectWorkoutDays();
    const expectedFileNames = new Set();
    const generatedFiles = [];

    fs.mkdirSync(generatedDir, { recursive: true });

    for (const entry of workoutDays) {
      const steps = generateStepsForDay(entry.day);
      validateGeneratedSteps(steps, entry.day, knownExerciseIds, { checkExpectedDuration: false });

      const fileName = stepFileName(entry.day);
      expectedFileNames.add(fileName);
      const filePath = path.join(generatedDir, fileName);
      const contents = `${JSON.stringify(steps, null, 2)}\n`;
      fs.writeFileSync(filePath, contents, 'utf8');
      generatedFiles.push(filePath);
    }

    const prunedFiles = pruneStaleGeneratedFiles(expectedFileNames);

    console.log(`Found ${workoutDays.length} workout day(s).`);
    console.log(`Generated ${generatedFiles.length} step file(s) in ${relativePath(generatedDir)}.`);
    if (prunedFiles.length > 0) {
      console.log(`Removed ${prunedFiles.length} stale generated step file(s).`);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

function collectWorkoutDays() {
  const entries = [];
  const programmeFiles = fs.readdirSync(programmesDir)
    .filter((fileName) => fileName.endsWith('.programme.json'))
    .sort((left, right) => left.localeCompare(right));

  for (const fileName of programmeFiles) {
    const filePath = path.join(programmesDir, fileName);
    const programme = readJson(filePath);

    for (const phase of programme.phases || []) {
      for (const week of phase.weeks || []) {
        for (const day of week.days || []) {
          entries.push({
            day,
            filePath,
            phaseId: phase.phaseId,
            weekNumber: week.weekNumber
          });
        }
      }
    }
  }

  return entries;
}

function pruneStaleGeneratedFiles(expectedFileNames) {
  if (!fs.existsSync(generatedDir)) {
    return [];
  }

  const pruned = [];
  const existingFiles = fs.readdirSync(generatedDir)
    .filter((fileName) => fileName.endsWith('.steps.json'))
    .sort((left, right) => left.localeCompare(right));

  for (const fileName of existingFiles) {
    if (expectedFileNames.has(fileName)) {
      continue;
    }

    const filePath = path.join(generatedDir, fileName);
    fs.unlinkSync(filePath);
    pruned.push(filePath);
  }

  return pruned;
}

function stepFileName(day) {
  return `${day.dayId}.steps.json`;
}

function loadKnownExerciseIds() {
  const data = readJson(masterExerciseFilePath);
  const entries = Array.isArray(data) ? data : [data];
  return new Set(entries.map((entry) => entry.exerciseId).filter((value) => typeof value === 'string'));
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function relativePath(filePath) {
  return path.relative(repoRoot, filePath).replaceAll('\\', '/');
}

module.exports = {
  collectWorkoutDays,
  stepFileName
};
