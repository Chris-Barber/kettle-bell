#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..');
const programmesDir = path.join(repoRoot, 'data', 'programmes');

if (require.main === module) {
  main();
}

module.exports = {
  buildProgrammeMarkdownArtifacts,
  markdownFileName,
  renderProgrammeMarkdown
};

function main() {
  try {
    const artifacts = buildProgrammeMarkdownArtifacts();
    const expectedFileNames = new Set();

    fs.mkdirSync(programmesDir, { recursive: true });

    for (const artifact of artifacts.files) {
      fs.writeFileSync(artifact.filePath, artifact.contents, 'utf8');
      expectedFileNames.add(path.basename(artifact.filePath));
    }

    const prunedFiles = pruneStaleMarkdownFiles(expectedFileNames);

    console.log(`Generated ${artifacts.files.length} programme Markdown file(s) in ${relativePath(programmesDir)}.`);
    if (prunedFiles.length > 0) {
      console.log(`Removed ${prunedFiles.length} stale programme Markdown file(s).`);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

function buildProgrammeMarkdownArtifacts() {
  const files = collectProgrammeFiles().map((programmeFile) => ({
    sourceFilePath: programmeFile.filePath,
    filePath: path.join(programmesDir, markdownFileName(programmeFile.fileName)),
    contents: renderProgrammeMarkdown(programmeFile.programme, { sourceFileName: programmeFile.fileName })
  }));

  return { files };
}

function collectProgrammeFiles() {
  if (!fs.existsSync(programmesDir)) {
    return [];
  }

  return fs.readdirSync(programmesDir)
    .filter((fileName) => fileName.endsWith('.programme.json'))
    .sort((left, right) => left.localeCompare(right))
    .map((fileName) => {
      const filePath = path.join(programmesDir, fileName);

      return {
        fileName,
        filePath,
        programme: readJson(filePath)
      };
    });
}

function pruneStaleMarkdownFiles(expectedFileNames) {
  if (!fs.existsSync(programmesDir)) {
    return [];
  }

  const prunedFiles = [];
  const existingFiles = fs.readdirSync(programmesDir)
    .filter((fileName) => fileName.endsWith('.programme.md'))
    .sort((left, right) => left.localeCompare(right));

  for (const fileName of existingFiles) {
    if (expectedFileNames.has(fileName)) {
      continue;
    }

    const filePath = path.join(programmesDir, fileName);
    fs.unlinkSync(filePath);
    prunedFiles.push(filePath);
  }

  return prunedFiles;
}

function markdownFileName(fileName) {
  return fileName.replace(/\.programme\.json$/u, '.programme.md');
}

function renderProgrammeMarkdown(programme, options = {}) {
  const lines = [];
  const sourceFileName = options.sourceFileName || '';

  lines.push(`# ${escapeMarkdown(programme.programmeName || programme.programmeId || 'Programme')}`);
  lines.push('');
  lines.push(...renderMetadataList([
    ['Programme ID', programme.programmeId],
    ['Programme Type', programme.programmeType],
    ['Source JSON', sourceFileName],
    ['Equipment', formatInlineList(programme.equipment)]
  ]));

  for (const phase of programme.phases || []) {
    lines.push('');
    lines.push(`## ${escapeMarkdown(phase.phaseName || phase.phaseId || 'Phase')}`);
    lines.push('');
    lines.push(...renderMetadataList([
      ['Phase ID', phase.phaseId],
      ['Notes', phase.notes]
    ]));

    for (const week of phase.weeks || []) {
      const weekTitle = Number.isInteger(week.weekNumber)
        ? `Week ${week.weekNumber}${week.label ? `: ${week.label}` : ''}`
        : (week.label || 'Week');
      lines.push('');
      lines.push(`### ${escapeMarkdown(weekTitle)}`);

      for (const day of week.days || []) {
        lines.push('');
        lines.push(`#### ${escapeMarkdown(day.dayName || day.dayId || 'Training Day')}`);
        lines.push('');
        lines.push(...renderMetadataList([
          ['Day ID', day.dayId],
          ['Estimated Duration', formatMinutes(day.estimatedMinutes)],
          ['Intensity', day.intensity]
        ]));

        appendSection(lines, 'Source Links', renderSourceLinks(day.sourceLinks));
        appendSection(lines, 'Session Summary', renderSessionSummary(day.sessionSummary));
        appendSection(lines, 'Warm-up', renderStructuredSection(day.warmup));
        appendSection(lines, 'Cool Down', renderStructuredSection(day.cooldown));
        appendSection(lines, 'Blocks', renderBlocks(day.blocks));
        appendSection(lines, 'Scaling Notes', renderBulletList(day.scalingNotes));
        appendSection(lines, 'Coaching Notes', renderBulletList(day.coachingNotes));
      }
    }
  }

  return `${trimTrailingBlankLines(lines).join('\n')}\n`;
}

function renderSourceLinks(sourceLinks) {
  if (!Array.isArray(sourceLinks) || sourceLinks.length === 0) {
    return [];
  }

  return sourceLinks.map((link) => {
    const label = escapeMarkdown(link.label || link.url || link.type || 'Source');
    const typeSuffix = link.type ? ` (${escapeMarkdown(link.type)})` : '';

    if (typeof link.url === 'string' && link.url.length > 0) {
      return `- [${label}](${link.url})${typeSuffix}`;
    }

    return `- ${label}${typeSuffix}`;
  });
}

function renderSessionSummary(sessionSummary) {
  if (!Array.isArray(sessionSummary) || sessionSummary.length === 0) {
    return [];
  }

  const rows = sessionSummary.map((item) => [
    item.label,
    item.durationText,
    formatMinutes(item.durationMinutes)
  ]);

  return renderTable(['Segment', 'Duration', 'Minutes'], rows);
}

function renderStructuredSection(section) {
  if (!section || typeof section !== 'object') {
    return [];
  }

  const lines = renderMetadataList([
    ['Duration', formatMinutes(section.durationMinutes)]
  ]);
  const notes = renderBulletList(section.notes);

  if (lines.length > 0 && notes.length > 0) {
    lines.push('');
  }

  return [...lines, ...notes];
}

function renderBlocks(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return [];
  }

  const lines = [];

  blocks.forEach((block, index) => {
    if (index > 0) {
      lines.push('');
    }

    lines.push(`###### ${escapeMarkdown(block.name || block.id || `Block ${index + 1}`)}`);
    lines.push('');
    lines.push(...renderMetadataList([
      ['Block ID', block.id],
      ['Type', block.type],
      ['Rounds', formatOptionalNumber(block.rounds)],
      ['Duration', formatSeconds(block.durationSeconds)],
      ['Work Interval', formatSeconds(block.workSeconds)],
      ['Rest Interval', formatSeconds(block.restSeconds)],
      ['Interval Length', formatSeconds(block.intervalSeconds)],
      ['Rest Between Rounds', formatSeconds(block.restBetweenRoundsSeconds)],
      ['Rest After Block', formatSeconds(block.restAfterBlockSeconds)],
      ['Optional', block.optional === true ? 'Yes' : block.optional === false ? 'No' : ''],
      ['Notes', block.notes]
    ]));

    const exercises = renderExercises(block.exercises, 'Exercises');
    if (exercises.length > 0) {
      lines.push('');
      lines.push(...exercises);
    }

    const minutePattern = renderMinutePattern(block.minutePattern);
    if (minutePattern.length > 0) {
      lines.push('');
      lines.push(...minutePattern);
    }
  });

  return trimTrailingBlankLines(lines);
}

function renderExercises(exercises, title) {
  if (!Array.isArray(exercises) || exercises.length === 0) {
    return [];
  }

  const rows = [...exercises]
    .sort(compareExerciseOrder)
    .map((exercise) => [
      formatOptionalNumber(exercise.order),
      exercise.name,
      exercise.exerciseId,
      exercise.side,
      formatSeconds(exercise.durationSeconds),
      exercise.repetitions,
      exercise.notes
    ]);

  return [
    `**${escapeMarkdown(title)}**`,
    '',
    ...renderTable(['Order', 'Exercise', 'Exercise ID', 'Side', 'Duration', 'Repetitions', 'Notes'], rows)
  ];
}

function renderMinutePattern(minutePattern) {
  if (!Array.isArray(minutePattern) || minutePattern.length === 0) {
    return [];
  }

  const rows = minutePattern.map((pattern) => [
    pattern.appliesTo,
    formatMinuteNumbers(pattern.minuteNumbers),
    pattern.label,
    Array.isArray(pattern.exercises) ? pattern.exercises.map(renderInlineExercise).join('; ') : '',
    pattern.notes
  ]);

  return [
    '**Minute Pattern**',
    '',
    ...renderTable(['Applies To', 'Minute Numbers', 'Label', 'Exercises', 'Notes'], rows)
  ];
}

function renderInlineExercise(exercise) {
  const parts = [];

  if (exercise.order !== undefined) {
    parts.push(`${exercise.order}.`);
  }

  parts.push(exercise.name || exercise.exerciseId || 'Exercise');

  const details = [];
  if (exercise.side) {
    details.push(exercise.side);
  }
  if (exercise.repetitions) {
    details.push(exercise.repetitions);
  }
  if (exercise.durationSeconds !== undefined) {
    details.push(formatSeconds(exercise.durationSeconds));
  }

  if (details.length > 0) {
    parts.push(`(${details.join(', ')})`);
  }

  return parts.join(' ');
}

function renderMetadataList(entries) {
  return entries
    .filter(([, value]) => isPresent(value))
    .map(([label, value]) => `- ${escapeMarkdown(label)}: ${escapeMarkdown(String(value))}`);
}

function renderBulletList(values) {
  if (!Array.isArray(values) || values.length === 0) {
    return [];
  }

  return values
    .filter((value) => isPresent(value))
    .map((value) => `- ${escapeMarkdown(String(value))}`);
}

function appendSection(lines, title, content) {
  if (!Array.isArray(content) || content.length === 0) {
    return;
  }

  lines.push('');
  lines.push(`##### ${escapeMarkdown(title)}`);
  lines.push('');
  lines.push(...content);
}

function renderTable(headers, rows) {
  return [
    `| ${headers.map((header) => escapeTableCell(header)).join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map((value) => escapeTableCell(value)).join(' | ')} |`)
  ];
}

function compareExerciseOrder(left, right) {
  const leftOrder = typeof left.order === 'number' ? left.order : Number.MAX_SAFE_INTEGER;
  const rightOrder = typeof right.order === 'number' ? right.order : Number.MAX_SAFE_INTEGER;

  return leftOrder - rightOrder;
}

function formatMinuteNumbers(minuteNumbers) {
  if (!Array.isArray(minuteNumbers) || minuteNumbers.length === 0) {
    return '';
  }

  return minuteNumbers.join(', ');
}

function formatInlineList(values) {
  if (!Array.isArray(values) || values.length === 0) {
    return '';
  }

  return values.filter((value) => isPresent(value)).join(', ');
}

function formatMinutes(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '';
  }

  return `${trimNumber(value)} min`;
}

function formatSeconds(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '';
  }

  if (value < 60) {
    return `${trimNumber(value)} sec`;
  }

  const minutes = value / 60;
  if (Number.isInteger(minutes)) {
    return `${trimNumber(value)} sec (${minutes} min)`;
  }

  return `${trimNumber(value)} sec (${trimNumber(minutes)} min)`;
}

function formatOptionalNumber(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '';
  }

  return trimNumber(value);
}

function trimNumber(value) {
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(2).replace(/\.00$/u, '').replace(/(\.\d*[1-9])0+$/u, '$1');
}

function escapeMarkdown(value) {
  return String(value)
    .replace(/\r\n/gu, '\n')
    .replace(/\n/gu, '<br>');
}

function escapeTableCell(value) {
  if (!isPresent(value)) {
    return '';
  }

  return escapeMarkdown(String(value)).replace(/\|/gu, '\\|');
}

function isPresent(value) {
  return value !== undefined && value !== null && String(value).length > 0;
}

function trimTrailingBlankLines(lines) {
  const trimmed = [...lines];

  while (trimmed.length > 0 && trimmed[trimmed.length - 1] === '') {
    trimmed.pop();
  }

  return trimmed;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function relativePath(filePath) {
  return path.relative(repoRoot, filePath).replaceAll('\\', '/');
}