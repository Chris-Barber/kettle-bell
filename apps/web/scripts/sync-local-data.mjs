import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(scriptDirectory, '..');
const repoRoot = resolve(appRoot, '..', '..');

const copyJobs = [
  {
    sourceDirectory: resolve(repoRoot, 'data', 'programmes'),
    targetDirectory: resolve(appRoot, 'public', 'data', 'programmes'),
    includeFile: (fileName) => fileName.endsWith('.programme.json')
  },
  {
    sourceDirectory: resolve(repoRoot, 'data', 'exercises'),
    targetDirectory: resolve(appRoot, 'public', 'data', 'exercises'),
    includeFile: (fileName) => fileName === 'exercises.json'
  },
  {
    sourceDirectory: resolve(repoRoot, 'data', 'examples', 'generated'),
    targetDirectory: resolve(appRoot, 'public', 'data', 'examples', 'generated'),
    includeFile: (fileName) => fileName.endsWith('.steps.json')
  }
];

const copiedFilesByTargetDirectory = new Map(
  await Promise.all(copyJobs.map(async (job) => [job.targetDirectory, await copyDirectory(job)]))
);

await writeProgrammeManifest(copiedFilesByTargetDirectory.get(resolve(appRoot, 'public', 'data', 'programmes')) ?? []);

async function copyDirectory(job) {
  await rm(job.targetDirectory, { recursive: true, force: true });
  await mkdir(job.targetDirectory, { recursive: true });

  let entries = [];

  try {
    entries = await readdir(job.sourceDirectory, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return;
    }

    throw error;
  }

  const fileNames = entries.filter((entry) => entry.isFile()).map((entry) => entry.name).filter(job.includeFile);

  await Promise.all(
    fileNames.map((fileName) => copyFile(resolve(job.sourceDirectory, fileName), resolve(job.targetDirectory, fileName)))
  );

  return fileNames.sort((left, right) => left.localeCompare(right));
}

async function writeProgrammeManifest(programmeFiles) {
  const manifestPath = resolve(appRoot, 'public', 'data', 'programmes', 'manifest.json');
  const manifest = {
    programmeFiles
  };

  await copyJson(manifestPath, manifest);
}

async function copyJson(filePath, value) {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}
