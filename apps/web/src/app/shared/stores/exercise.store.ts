import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

import { Exercise } from '../models/exercise.models';
import { LoadingState } from '../models/loading-state.models';
import { ExerciseDataService } from '../services/exercise-data.service';

interface ExerciseState {
  readonly status: LoadingState;
  readonly catalogue: readonly Exercise[];
  readonly error: string | null;
}

const initialState: ExerciseState = {
  status: 'idle',
  catalogue: [],
  error: null
};

export const ExerciseStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => ({
    isLoading: computed(() => store.status() === 'loading'),
    isReady: computed(() => store.status() === 'ready'),
    exerciseCount: computed(() => store.catalogue().length),
    exerciseMap: computed(() => new Map(store.catalogue().map((exercise) => [exercise.exerciseId, exercise])))
  })),
  withMethods((store, exerciseDataService = inject(ExerciseDataService)) => ({
    async load(): Promise<void> {
      if (store.status() === 'loading' || store.status() === 'ready') {
        return;
      }

      patchState(store, { status: 'loading', error: null });

      try {
        const catalogue = await exerciseDataService.loadExercises();
        patchState(store, { status: 'ready', catalogue, error: null });
      } catch (error: unknown) {
        patchState(store, { status: 'error', error: errorMessage(error) });
      }
    },

    byId(exerciseId: string): Exercise | undefined {
      return store.exerciseMap().get(exerciseId);
    }
  }))
);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown exercise loading error.';
}