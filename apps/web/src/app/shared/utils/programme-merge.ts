import { Programme } from '../models/programme.models';

export function mergeProgrammeFiles(programmeFiles: readonly Programme[]): Programme {
  if (programmeFiles.length === 0) {
    throw new Error('No programme files were available to merge.');
  }

  const [firstProgramme] = programmeFiles;
  const seenPhaseIds = new Set<string>();
  const phases = programmeFiles.flatMap((programme) => programme.phases).filter((phase) => {
    if (seenPhaseIds.has(phase.phaseId)) {
      return false;
    }

    seenPhaseIds.add(phase.phaseId);
    return true;
  });

  return {
    ...firstProgramme,
    phases
  };
}