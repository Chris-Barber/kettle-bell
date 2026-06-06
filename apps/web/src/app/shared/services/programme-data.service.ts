import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { PROGRAMME_PHASE_FILES } from '../models/data-manifest';
import { Programme } from '../models/programme.models';
import { WorkoutStep } from '../models/workout-step.models';
import { mergeProgrammeFiles } from '../utils/programme-merge';

@Injectable({ providedIn: 'root' })
export class ProgrammeDataService {
  private readonly httpClient = inject(HttpClient);

  async loadProgramme(): Promise<Programme> {
    const programmeFiles = await Promise.all(
      PROGRAMME_PHASE_FILES.map((fileName) =>
        firstValueFrom(this.httpClient.get<Programme>(`/data/programmes/${fileName}`))
      )
    );

    return mergeProgrammeFiles(programmeFiles);
  }

  async loadGeneratedSteps(dayId: string): Promise<readonly WorkoutStep[] | null> {
    try {
      return await firstValueFrom(
        this.httpClient.get<readonly WorkoutStep[]>(`/data/examples/generated/${dayId}.steps.json`)
      );
    } catch {
      return null;
    }
  }
}