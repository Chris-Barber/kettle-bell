#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const Ajv2020 = require('ajv/dist/2020');
const addFormats = require('ajv-formats');
const {
  buildMergeArtifacts,
  mergeReportPath
} = require('../catalogue/merge-exercises');
const {
  generateStepsForDay,
  validateGeneratedSteps
} = require('../player/generate-steps');
const {
  collectWorkoutDays,
  stepFileName
} = require('../player/generate-all-steps');
const {
  buildProgrammeMarkdownArtifacts
} = require('../programmes/generate-programme-markdown');

const repoRoot = path.resolve(__dirname, '..', '..');
const schemaDir = path.join(repoRoot, 'data', 'schemas');
const examplesDir = path.join(repoRoot, 'data', 'examples');
const programmesDir = path.join(repoRoot, 'data', 'programmes');
const exercisesDir = path.join(repoRoot, 'data', 'exercises');
const generatedStepsDir = path.join(examplesDir, 'generated');
const masterExerciseFilePath = path.join(exercisesDir, 'exercises.json');

const isLintMode = process.argv.includes('--lint');
const supportedBlockTypes = new Set([
  'superset',
  'circuit',
  'continuousBlock',
  'emom',
  'tabata',
  'amrap',
  'forTime',
  'rest'
]);
const timedBlockTypes = new Set([
  'superset',
  'circuit',
  'continuousBlock',
  'emom',
  'tabata',
  'amrap',
  'forTime',
  'rest'
]);
const kebabCasePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

main();

function main() {
  try {
    const jsonFiles = getAllJsonFiles([examplesDir, programmesDir, exercisesDir]);
    const parsedFiles = jsonFiles.map(parseJsonFile);

    if (isLintMode) {
      const lintErrors = runLintChecks(parsedFiles);
      reportAndExit(lintErrors, 'Lint');
      return;
    }

    const validationErrors = runValidationChecks(parsedFiles);
    reportAndExit(validationErrors, 'Validation');
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

function runValidationChecks(parsedFiles) {
  const ajv = new Ajv2020({ allErrors: true, strict: false, allowUnionTypes: true });
  addFormats(ajv);

  const workoutBlockSchema = readJson(path.join(schemaDir, 'workout-block.schema.json'));
  const exerciseSchema = readJson(path.join(schemaDir, 'exercise.schema.json'));
  const programmeSchema = readJson(path.join(schemaDir, 'programme.schema.json'));

  ajv.addSchema(workoutBlockSchema);
  ajv.addSchema(exerciseSchema);
  ajv.addSchema(programmeSchema);

  const validateProgramme = ajv.getSchema(programmeSchema.$id) || ajv.compile(programmeSchema);
  const validateExercise = ajv.getSchema(exerciseSchema.$id) || ajv.compile(exerciseSchema);

  const errors = [];
  const programmeFiles = parsedFiles.filter(isProgrammeFile);
  const exerciseFiles = parsedFiles.filter(isExerciseFile);
  const masterExerciseFiles = parsedFiles.filter(isMasterExerciseFile);
  const catalogueIds = collectMasterExerciseIds(masterExerciseFiles, errors);

  errors.push(...validateMasterExerciseCatalogueIsCurrent(parsedFiles));

  for (const file of exerciseFiles) {
    if (!validateExercise(file.data)) {
      errors.push(...formatAjvErrors(file.path, validateExercise.errors));
    }
  }

  for (const file of programmeFiles) {
    if (!validateProgramme(file.data)) {
      errors.push(...formatAjvErrors(file.path, validateProgramme.errors));
      continue;
    }

    errors.push(...validateProgrammeRelationships(file, catalogueIds));
  }

  errors.push(...validateGeneratedStepFiles(catalogueIds));
  errors.push(...validateProgrammeMarkdownFiles());

  return errors;
}

function runLintChecks(parsedFiles) {
  const errors = [];
  const seenExerciseIds = new Map();
  let hasMasterExerciseFile = false;

  for (const file of parsedFiles) {
    if (isExerciseFile(file)) {
      const entries = Array.isArray(file.data) ? file.data : [file.data];
      const trackDuplicates = isMasterExerciseFile(file);

      if (trackDuplicates) {
        hasMasterExerciseFile = true;
      }

      entries.forEach((exercise, index) => {
        const pointer = Array.isArray(file.data) ? `/${index}` : '';

        if (typeof exercise.exerciseId !== 'string' || !kebabCasePattern.test(exercise.exerciseId)) {
          errors.push(`${relativePath(file.path)}${pointer}: exerciseId must be kebab-case.`);
        }

        if (typeof exercise.exerciseId === 'string' && trackDuplicates) {
          const locations = seenExerciseIds.get(exercise.exerciseId) || [];
          locations.push(`${relativePath(file.path)}${pointer}`);
          seenExerciseIds.set(exercise.exerciseId, locations);
        }
      });
    }

    if (isProgrammeFile(file)) {
      if (!file.data.programmeId) {
        errors.push(`${relativePath(file.path)}: programmeId is required.`);
      }

      if (!Array.isArray(file.data.phases) || file.data.phases.length === 0) {
        errors.push(`${relativePath(file.path)}: at least one phase is required.`);
        continue;
      }

      file.data.phases.forEach((phase, index) => {
        if (!phase || !phase.phaseName) {
          errors.push(`${relativePath(file.path)}/phases/${index}: phaseName is required.`);
        }
      });
    }
  }

  if (!hasMasterExerciseFile) {
    errors.push(`${relativePath(masterExerciseFilePath)}: master exercise catalogue is required.`);
  }

  for (const [exerciseId, locations] of seenExerciseIds.entries()) {
    if (locations.length > 1) {
      errors.push(`Duplicate exerciseId '${exerciseId}' found at ${locations.join(', ')}.`);
    }
  }

  return errors;
}

function validateProgrammeRelationships(file, catalogueIds) {
  const errors = [];
  const shouldCheckExerciseReferences = catalogueIds.size > 0;

  file.data.phases.forEach((phase, phaseIndex) => {
    phase.weeks.forEach((week, weekIndex) => {
      week.days.forEach((day, dayIndex) => {
        day.blocks.forEach((block, blockIndex) => {
          const blockPath = `${relativePath(file.path)}/phases/${phaseIndex}/weeks/${weekIndex}/days/${dayIndex}/blocks/${blockIndex}`;

          if (!supportedBlockTypes.has(block.type)) {
            errors.push(`${blockPath}/type: unsupported block type '${block.type}'.`);
          }

          if (timedBlockTypes.has(block.type)) {
            const hasBlockTiming = Number.isInteger(block.durationSeconds) || Number.isInteger(block.workSeconds);
            const hasExerciseTiming = Array.isArray(block.exercises)
              && block.exercises.length > 0
              && block.exercises.every((exercise) => Number.isInteger(exercise.durationSeconds) || typeof exercise.repetitions === 'string');
            const isPlayableRestBlock = block.type === 'rest' && (Number.isInteger(block.durationSeconds) || Number.isInteger(block.restSeconds));
            const isPlayableEmomBlock = block.type === 'emom'
              && Number.isInteger(block.durationSeconds)
              && Array.isArray(block.minutePattern)
              && block.minutePattern.length > 0;

            if (!hasBlockTiming && !hasExerciseTiming && !isPlayableRestBlock && !isPlayableEmomBlock) {
              errors.push(`${blockPath}: timed block '${block.type}' needs durationSeconds, workSeconds, a rest duration, or timed/repetition exercise entries to be playable.`);
            }
          }

          if (block.type === 'emom') {
            const intervalSeconds = Number.isInteger(block.intervalSeconds) && block.intervalSeconds > 0 ? block.intervalSeconds : 60;
            if (!Number.isInteger(block.durationSeconds) || block.durationSeconds <= 0) {
              errors.push(`${blockPath}/durationSeconds: emom blocks need a positive durationSeconds value.`);
            } else if (block.durationSeconds % intervalSeconds !== 0) {
              errors.push(`${blockPath}/durationSeconds: emom durationSeconds should divide evenly by intervalSeconds.`);
            }

            if (!Array.isArray(block.minutePattern) || block.minutePattern.length === 0) {
              errors.push(`${blockPath}/minutePattern: emom blocks need at least one minute pattern entry.`);
            }
          }

          if (Array.isArray(block.exercises)) {
            block.exercises.forEach((exercise, exerciseIndex) => {
              if (shouldCheckExerciseReferences && !catalogueIds.has(exercise.exerciseId)) {
                errors.push(`${blockPath}/exercises/${exerciseIndex}/exerciseId: '${exercise.exerciseId}' does not exist in the exercise catalogue.`);
              }
            });
          }

          if (Array.isArray(block.minutePattern)) {
            block.minutePattern.forEach((pattern, patternIndex) => {
              if (!Array.isArray(pattern.exercises)) {
                return;
              }

              pattern.exercises.forEach((exercise, exerciseIndex) => {
                if (shouldCheckExerciseReferences && !catalogueIds.has(exercise.exerciseId)) {
                  errors.push(`${blockPath}/minutePattern/${patternIndex}/exercises/${exerciseIndex}/exerciseId: '${exercise.exerciseId}' does not exist in the exercise catalogue.`);
                }
              });
            });
          }
        });
      });
    });
  });

  return errors;
}

function collectMasterExerciseIds(exerciseFiles, errors) {
  if (exerciseFiles.length === 0) {
    errors.push(`${relativePath(masterExerciseFilePath)}: master exercise catalogue is required.`);
    return new Set();
  }

  if (exerciseFiles.length > 1) {
    errors.push(`Expected exactly one master exercise catalogue at ${relativePath(masterExerciseFilePath)}.`);
  }

  const ids = new Set();

  for (const file of exerciseFiles) {
    const entries = Array.isArray(file.data) ? file.data : [file.data];
    entries.forEach((exercise, index) => {
      if (!exercise || typeof exercise.exerciseId !== 'string') {
        errors.push(`${relativePath(file.path)}${Array.isArray(file.data) ? `/${index}` : ''}: missing exerciseId.`);
        return;
      }

      ids.add(exercise.exerciseId);
    });
  }

  return ids;
}

function validateMasterExerciseCatalogueIsCurrent(parsedFiles) {
  const masterExerciseFile = parsedFiles.find(isMasterExerciseFile);
  const mergeReportFile = parsedFiles.find((file) => path.resolve(file.path) === mergeReportPath);
  const staleMessage = 'Master exercise catalogue is stale. Run npm run merge:exercises.';

  if (!masterExerciseFile || !mergeReportFile) {
    return [staleMessage];
  }

  const expectedArtifacts = buildMergeArtifacts();

  if (!jsonValuesEqual(masterExerciseFile.data, expectedArtifacts.catalogue)) {
    return [staleMessage];
  }

  if (!jsonValuesEqual(mergeReportFile.data, expectedArtifacts.report)) {
    return [staleMessage];
  }

  return [];
}

function validateGeneratedStepFiles(catalogueIds) {
  const errors = [];
  const expectedFileNames = new Set();
  const workoutDays = collectWorkoutDays();

  for (const entry of workoutDays) {
    const fileName = stepFileName(entry.day);
    const filePath = path.join(generatedStepsDir, fileName);
    expectedFileNames.add(fileName);

    let expectedSteps;
    try {
      expectedSteps = generateStepsForDay(entry.day);
      validateGeneratedSteps(expectedSteps, entry.day, catalogueIds, { checkExpectedDuration: false });
    } catch (error) {
      errors.push(`${relativePath(entry.filePath)}:${entry.day.dayId}: ${error.message}`);
      continue;
    }

    if (!fs.existsSync(filePath)) {
      errors.push(`${relativePath(filePath)}: missing generated step file. Run npm run generate:all-steps.`);
      continue;
    }

    let actualSteps;
    try {
      actualSteps = readJson(filePath);
      validateGeneratedSteps(actualSteps, entry.day, catalogueIds, { checkExpectedDuration: false });
    } catch (error) {
      errors.push(`${relativePath(filePath)}: ${error.message}`);
      continue;
    }

    if (!jsonValuesEqual(actualSteps, expectedSteps)) {
      errors.push(`${relativePath(filePath)}: generated step file is stale. Run npm run generate:all-steps.`);
    }
  }

  if (fs.existsSync(generatedStepsDir)) {
    const generatedFiles = fs.readdirSync(generatedStepsDir)
      .filter((fileName) => fileName.endsWith('.steps.json'))
      .sort((left, right) => left.localeCompare(right));

    generatedFiles.forEach((fileName) => {
      if (!expectedFileNames.has(fileName)) {
        errors.push(`${relativePath(path.join(generatedStepsDir, fileName))}: stale generated step file. Run npm run generate:all-steps.`);
      }
    });
  }

  return errors;
}

function validateProgrammeMarkdownFiles() {
  const errors = [];
  const expectedFileNames = new Set();
  const expectedArtifacts = buildProgrammeMarkdownArtifacts();

  for (const artifact of expectedArtifacts.files) {
    expectedFileNames.add(path.basename(artifact.filePath));

    if (!fs.existsSync(artifact.filePath)) {
      errors.push(`${relativePath(artifact.filePath)}: missing programme Markdown file. Run npm run generate:programme-markdown.`);
      continue;
    }

    const actualContents = fs.readFileSync(artifact.filePath, 'utf8');
    if (actualContents !== artifact.contents) {
      errors.push(`${relativePath(artifact.filePath)}: programme Markdown file is stale. Run npm run generate:programme-markdown.`);
    }
  }

  if (fs.existsSync(programmesDir)) {
    const markdownFiles = fs.readdirSync(programmesDir)
      .filter((fileName) => fileName.endsWith('.programme.md'))
      .sort((left, right) => left.localeCompare(right));

    markdownFiles.forEach((fileName) => {
      if (!expectedFileNames.has(fileName)) {
        errors.push(`${relativePath(path.join(programmesDir, fileName))}: stale programme Markdown file. Run npm run generate:programme-markdown.`);
      }
    });
  }

  return errors;
}

function parseJsonFile(filePath) {
  try {
    return {
      path: filePath,
      data: readJson(filePath)
    };
  } catch (error) {
    const location = extractJsonLocation(error.message);
    throw new Error(`${relativePath(filePath)}${location ? `:${location}` : ''}: ${error.message}`);
  }
}

function formatAjvErrors(filePath, ajvErrors) {
  return (ajvErrors || []).map((error) => {
    const pointer = error.instancePath || '/';
    const suffix = error.params && error.params.missingProperty
      ? ` Missing property: ${error.params.missingProperty}.`
      : '';
    return `${relativePath(filePath)}${pointer}: ${error.message}.${suffix}`;
  });
}

function getAllJsonFiles(directories) {
  return directories
    .filter((directory) => fs.existsSync(directory))
    .flatMap((directory) => walk(directory))
    .filter((filePath) => filePath.endsWith('.json'));
}

function walk(directory) {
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

function isProgrammeFile(file) {
  return file.path.endsWith('.programme.json') || file.path.includes(`${path.sep}programmes${path.sep}`);
}

function isExerciseFile(file) {
  const fileName = path.basename(file.path);

  return fileName === 'exercises.json'
    || fileName.endsWith('.exercises.json')
    || file.path.endsWith('example-exercises.json');
}

function isMasterExerciseFile(file) {
  return path.resolve(file.path) === masterExerciseFilePath;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function relativePath(filePath) {
  return path.relative(repoRoot, filePath).replaceAll('\\', '/');
}

function extractJsonLocation(message) {
  const match = message.match(/position\s+(\d+)/i);
  if (!match) {
    return '';
  }

  return `byte ${match[1]}`;
}

function jsonValuesEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function reportAndExit(errors, label) {
  if (errors.length === 0) {
    console.log(`${label} passed.`);
    process.exit(0);
  }

  console.error(`${label} failed with ${errors.length} error(s):`);
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}
