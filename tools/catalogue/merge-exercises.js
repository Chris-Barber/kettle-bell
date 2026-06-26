#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..');
const exercisesDir = path.join(repoRoot, 'data', 'exercises');
const programmesDir = path.join(repoRoot, 'data', 'programmes');

const masterCataloguePath = path.join(exercisesDir, 'exercises.json');
const mergeReportPath = path.join(exercisesDir, 'exercises.merge-report.json');

if (require.main === module) {
  main();
}

module.exports = {
  buildMergeArtifacts,
  masterCataloguePath,
  mergeReportPath
};

function main() {
  const artifacts = buildMergeArtifacts();

  fs.writeFileSync(masterCataloguePath, `${JSON.stringify(artifacts.catalogue, null, 2)}\n`);
  fs.writeFileSync(mergeReportPath, `${JSON.stringify(artifacts.report, null, 2)}\n`);

  process.stdout.write(`${JSON.stringify(artifacts.summary, null, 2)}\n`);
}

function buildMergeArtifacts() {
  const phaseSources = discoverPhaseSources();
  const sourceEntries = loadPhaseEntries(phaseSources);
  const usageByExerciseId = collectProgrammeUsage();
  const mergeState = buildMergedCatalogue(sourceEntries, usageByExerciseId, phaseSources);

  return {
    phaseSources,
    sourceEntries,
    mergeState,
    catalogue: mergeState.catalogue,
    report: buildReport(sourceEntries, mergeState),
    summary: buildSummary(sourceEntries, mergeState)
  };
}

function discoverPhaseSources() {
  if (!fs.existsSync(exercisesDir)) {
    return [];
  }

  return fs.readdirSync(exercisesDir)
    .filter((fileName) => fileName.endsWith('.exercises.json'))
    .sort((left, right) => left.localeCompare(right))
    .map((fileName) => ({
      phaseId: fileName.replace(/\.exercises\.json$/u, ''),
      fileName
    }));
}

function loadPhaseEntries(phaseSources) {
  return phaseSources.flatMap((source) => {
    const filePath = path.join(exercisesDir, source.fileName);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const entries = Array.isArray(data) ? data : [data];

    return entries.map((entry, index) => ({
      phaseId: source.phaseId,
      filePath,
      sourceFileName: source.fileName,
      sourceIndex: index,
      exercise: normalizeExercise(entry)
    }));
  });
}

function collectProgrammeUsage() {
  const usageByExerciseId = new Map();
  const programmePaths = fs.readdirSync(programmesDir)
    .filter((fileName) => fileName.endsWith('.json'))
    .map((fileName) => path.join(programmesDir, fileName));

  for (const programmePath of programmePaths) {
    const programme = JSON.parse(fs.readFileSync(programmePath, 'utf8'));
    const phaseIds = Array.isArray(programme.phases) ? programme.phases.map((phase) => phase.phaseId).filter(Boolean) : [];

    for (const phase of programme.phases || []) {
      for (const week of phase.weeks || []) {
        for (const day of week.days || []) {
          for (const block of day.blocks || []) {
            recordExerciseRefs(block.exercises, phase.phaseId, usageByExerciseId);

            for (const minutePattern of block.minutePattern || []) {
              recordExerciseRefs(minutePattern.exercises, phase.phaseId, usageByExerciseId);
            }
          }
        }
      }
    }

    for (const phaseId of phaseIds) {
      for (const usage of usageByExerciseId.values()) {
        if (usage.programmePhaseIdsEncountered.has(phaseId)) {
          continue;
        }
      }
    }
  }

  return usageByExerciseId;
}

function recordExerciseRefs(exercises, phaseId, usageByExerciseId) {
  for (const exercise of exercises || []) {
    if (!exercise || typeof exercise.exerciseId !== 'string') {
      continue;
    }

    const current = usageByExerciseId.get(exercise.exerciseId) || {
      usageCount: 0,
      usedInPhases: [],
      programmePhaseIdsEncountered: new Set()
    };

    current.usageCount += 1;
    if (phaseId && !current.programmePhaseIdsEncountered.has(phaseId)) {
      current.programmePhaseIdsEncountered.add(phaseId);
      current.usedInPhases.push(phaseId);
    }

    usageByExerciseId.set(exercise.exerciseId, current);
  }
}

function buildMergedCatalogue(sourceEntries, usageByExerciseId, phaseSources) {
  const mergedByExerciseId = new Map();
  const duplicateSources = [];
  const conflicts = [];
  const phaseOrder = new Map(phaseSources.map((source, index) => [source.phaseId, index]));

  for (const entry of sourceEntries) {
    const { exercise } = entry;
    const existing = mergedByExerciseId.get(exercise.exerciseId);

    if (!existing) {
      mergedByExerciseId.set(exercise.exerciseId, {
        exercise: clone(exercise),
        sourceEntries: [entry],
        firstSeenPhase: entry.phaseId
      });
      continue;
    }

    existing.sourceEntries.push(entry);
    duplicateSources.push({
      exerciseId: exercise.exerciseId,
      sources: existing.sourceEntries.map((sourceEntry) => formatSourceRef(sourceEntry))
    });

    existing.exercise = mergeExerciseEntries(existing.exercise, exercise, existing.sourceEntries[0], entry, conflicts);
  }

  const catalogue = Array.from(mergedByExerciseId.values())
    .map((record) => {
      const usage = usageByExerciseId.get(record.exercise.exerciseId);
      const phaseIds = usage ? usage.usedInPhases : record.sourceEntries.map((entry) => entry.phaseId);

      return {
        ...record.exercise,
        usedInPhases: uniqueStrings(phaseIds),
        usageCount: usage ? usage.usageCount : record.sourceEntries.length,
        firstSeenPhase: record.firstSeenPhase
      };
    })
    .sort((left, right) => compareExercises(left, right, phaseOrder));

  return {
    catalogue,
    duplicateSources: dedupeDuplicateSources(duplicateSources),
    conflicts
  };
}

function mergeExerciseEntries(existingExercise, incomingExercise, preferredSource, incomingSource, conflicts) {
  const existingScore = getCompletenessScore(existingExercise);
  const incomingScore = getCompletenessScore(incomingExercise);
  const preferredExercise = incomingScore > existingScore ? incomingExercise : existingExercise;
  const fallbackExercise = incomingScore > existingScore ? existingExercise : incomingExercise;
  const preferredEntry = incomingScore > existingScore ? incomingSource : preferredSource;
  const fallbackEntry = incomingScore > existingScore ? preferredSource : incomingSource;

  const merged = clone(preferredExercise);

  merged.aliases = uniqueStrings([...existingExercise.aliases, ...incomingExercise.aliases]);
  merged.coachingCues = uniqueStrings([...existingExercise.coachingCues, ...incomingExercise.coachingCues]);
  merged.commonMistakes = uniqueStrings([...existingExercise.commonMistakes, ...incomingExercise.commonMistakes]);
  merged.equipment = uniqueStrings([...existingExercise.equipment, ...incomingExercise.equipment]);
  merged.movementPatterns = uniqueStrings([...existingExercise.movementPatterns, ...incomingExercise.movementPatterns]);
  merged.bodyRegions = uniqueStrings([...existingExercise.bodyRegions, ...incomingExercise.bodyRegions]);
  merged.variations = mergeVariations(existingExercise.variations, incomingExercise.variations);
  merged.media = choosePreferredMedia(existingExercise.media, incomingExercise.media, preferredEntry, fallbackEntry, existingExercise.exerciseId, conflicts);

  mergeScalarConflict('name', existingExercise.name, incomingExercise.name, preferredEntry, fallbackEntry, merged, conflicts, existingExercise.exerciseId);
  mergeScalarConflict('difficulty', existingExercise.difficulty, incomingExercise.difficulty, preferredEntry, fallbackEntry, merged, conflicts, existingExercise.exerciseId);

  if (!Array.isArray(merged.aliases)) {
    merged.aliases = [];
  }

  return merged;
}

function mergeScalarConflict(fieldName, existingValue, incomingValue, preferredEntry, fallbackEntry, merged, conflicts, exerciseId) {
  if (existingValue === incomingValue) {
    merged[fieldName] = existingValue;
    return;
  }

  conflicts.push({
    exerciseId,
    field: fieldName,
    chosenValue: merged[fieldName],
    chosenSource: formatSourceRef(preferredEntry),
    conflictingValue: fallbackEntry === preferredEntry ? incomingValue : fallbackEntry.exercise ? fallbackEntry.exercise[fieldName] : incomingValue,
    conflictingSource: formatSourceRef(fallbackEntry)
  });

  merged[fieldName] = merged[fieldName] || existingValue || incomingValue;
}

function choosePreferredMedia(existingMedia, incomingMedia, preferredEntry, fallbackEntry, exerciseId, conflicts) {
  const existingScore = getMediaScore(existingMedia);
  const incomingScore = getMediaScore(incomingMedia);

  if (existingScore === incomingScore && JSON.stringify(existingMedia) === JSON.stringify(incomingMedia)) {
    return clone(existingMedia);
  }

  const chosenMedia = incomingScore > existingScore ? incomingMedia : existingMedia;
  const discardedMedia = incomingScore > existingScore ? existingMedia : incomingMedia;

  if (JSON.stringify(existingMedia) !== JSON.stringify(incomingMedia)) {
    conflicts.push({
      exerciseId,
      field: 'media',
      chosenValue: chosenMedia,
      chosenSource: formatSourceRef(incomingScore > existingScore ? preferredEntry : fallbackEntry),
      conflictingValue: discardedMedia,
      conflictingSource: formatSourceRef(incomingScore > existingScore ? fallbackEntry : preferredEntry)
    });
  }

  return clone(chosenMedia);
}

function mergeVariations(existingVariations, incomingVariations) {
  const merged = [];
  const seen = new Set();

  for (const variation of [...existingVariations, ...incomingVariations]) {
    const key = `${variation.name.toLowerCase()}::${variation.notes || ''}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    merged.push(variation);
  }

  return merged;
}

function normalizeExercise(exercise) {
  return {
    exerciseId: exercise.exerciseId,
    name: exercise.name,
    aliases: uniqueStrings(exercise.aliases || []),
    movementPatterns: uniqueStrings(exercise.movementPatterns || []),
    equipment: uniqueStrings(exercise.equipment || []),
    bodyRegions: uniqueStrings(exercise.bodyRegions || []),
    difficulty: exercise.difficulty,
    coachingCues: uniqueStrings(exercise.coachingCues || []),
    commonMistakes: uniqueStrings(exercise.commonMistakes || []),
    media: normalizeMedia(exercise.media),
    variations: normalizeVariations(exercise.variations || [])
  };
}

function normalizeMedia(media) {
  return {
    imageUrls: uniqueStrings((media && media.imageUrls) || []),
    gifUrls: uniqueStrings((media && media.gifUrls) || []),
    videoUrls: uniqueStrings((media && media.videoUrls) || [])
  };
}

function normalizeVariations(variations) {
  return variations.map((variation) => ({
    name: variation.name,
    ...(variation.notes ? { notes: variation.notes } : {})
  }));
}

function buildReport(sourceEntries, mergeState) {
  return {
    scannedEntries: sourceEntries.length,
    uniqueMasterExercises: mergeState.catalogue.length,
    duplicateExerciseIds: mergeState.duplicateSources,
    conflicts: mergeState.conflicts
  };
}

function buildSummary(sourceEntries, mergeState) {
  return {
    scannedEntries: sourceEntries.length,
    uniqueMasterExercises: mergeState.catalogue.length,
    duplicateExerciseIds: mergeState.duplicateSources.length,
    conflicts: mergeState.conflicts.length,
    masterCataloguePath: relativePath(masterCataloguePath),
    mergeReportPath: relativePath(mergeReportPath)
  };
}

function getCompletenessScore(exercise) {
  return [
    exercise.name ? 1 : 0,
    exercise.aliases.length,
    exercise.movementPatterns.length,
    exercise.equipment.length,
    exercise.bodyRegions.length,
    exercise.coachingCues.length,
    exercise.commonMistakes.length,
    exercise.variations.length,
    getMediaScore(exercise.media),
    exercise.difficulty ? 1 : 0
  ].reduce((sum, value) => sum + value, 0);
}

function getMediaScore(media) {
  if (!media) {
    return 0;
  }

  return ((media.imageUrls || []).length + (media.gifUrls || []).length + (media.videoUrls || []).length);
}

function compareExercises(left, right, phaseOrder) {
  if (left.firstSeenPhase !== right.firstSeenPhase) {
    const leftIndex = phaseOrder.get(left.firstSeenPhase) ?? Number.MAX_SAFE_INTEGER;
    const rightIndex = phaseOrder.get(right.firstSeenPhase) ?? Number.MAX_SAFE_INTEGER;
    return leftIndex - rightIndex;
  }

  return left.exerciseId.localeCompare(right.exerciseId);
}

function dedupeDuplicateSources(duplicateSources) {
  const byExerciseId = new Map();

  for (const duplicate of duplicateSources) {
    byExerciseId.set(duplicate.exerciseId, duplicate);
  }

  return Array.from(byExerciseId.values()).sort((left, right) => left.exerciseId.localeCompare(right.exerciseId));
}

function uniqueStrings(values) {
  const uniqueValues = [];
  const seen = new Set();

  for (const value of values) {
    if (typeof value !== 'string') {
      continue;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      continue;
    }

    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    uniqueValues.push(trimmed);
  }

  return uniqueValues;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function formatSourceRef(sourceEntry) {
  return `${sourceEntry.phaseId}:${relativePath(sourceEntry.filePath)}#${sourceEntry.sourceIndex}`;
}

function relativePath(filePath) {
  return path.relative(repoRoot, filePath).replaceAll('\\', '/');
}
