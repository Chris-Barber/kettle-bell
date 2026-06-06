import { inject, Injectable } from '@angular/core';

import { Day } from '../models/programme.models';
import { StepPreviewResult } from '../models/workout-step.models';
import { generateStepsForDay } from '../utils/workout-step-generator';
import { ProgrammeDataService } from './programme-data.service';

@Injectable({ providedIn: 'root' })
export class StepPreviewService {
  private readonly programmeDataService = inject(ProgrammeDataService);

  async loadSteps(day: Day): Promise<StepPreviewResult> {
    const generatedSteps = await this.programmeDataService.loadGeneratedSteps(day.dayId);
    if (generatedSteps) {
      return {
        source: 'generated',
        steps: generatedSteps
      };
    }

    return {
      source: 'computed',
      steps: generateStepsForDay(day)
    };
  }
}