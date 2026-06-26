import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

import { LoadingState } from '../models/loading-state.models';
import { Day, Phase, Programme, Week } from '../models/programme.models';
import { ProgrammeDataService } from '../services/programme-data.service';
import { phaseCoveredWeeks } from '../utils/display-helpers';

interface ProgrammeState {
  readonly status: LoadingState;
  readonly programme: Programme | null;
  readonly error: string | null;
}

const initialState: ProgrammeState = {
  status: 'idle',
  programme: null,
  error: null
};

export const ProgrammeStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => {
    const phases = computed<readonly Phase[]>(() => store.programme()?.phases ?? []);

    return {
      phases,
      isLoading: computed(() => store.status() === 'loading'),
      isReady: computed(() => store.status() === 'ready'),
      totalWeeks: computed(() => phases().reduce((sum: number, phase: Phase) => sum + phaseCoveredWeeks(phase), 0)),
      totalDays: computed(() => phases().reduce(
        (sum: number, phase: Phase) => sum + phase.weeks.reduce(
          (weekSum: number, week: Week) => weekSum + week.days.length,
          0
        ),
        0
      ))
    };
  }),
  withMethods((store, programmeDataService = inject(ProgrammeDataService)) => ({
    async load(): Promise<void> {
      if (store.status() === 'loading' || store.status() === 'ready') {
        return;
      }

      patchState(store, { status: 'loading', error: null });

      try {
        const programme = await programmeDataService.loadProgramme();
        patchState(store, { status: 'ready', programme, error: null });
      } catch (error: unknown) {
        patchState(store, { status: 'error', error: errorMessage(error) });
      }
    },

    phaseById(phaseId: string): Phase | undefined {
      return store.phases().find((phase) => phase.phaseId === phaseId);
    },

    weekById(phaseId: string, weekNumber: number): Week | undefined {
      return store.phases()
        .find((phase) => phase.phaseId === phaseId)
        ?.weeks.find((week) => week.weekNumber === weekNumber);
    },

    dayById(phaseId: string, weekNumber: number, dayId: string): Day | undefined {
      return store.phases()
        .find((phase) => phase.phaseId === phaseId)
        ?.weeks.find((week) => week.weekNumber === weekNumber)
        ?.days.find((day) => day.dayId === dayId);
    }
  }))
);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown programme loading error.';
}
