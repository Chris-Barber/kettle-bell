import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { ExerciseStore } from '../stores/exercise.store';
import { EmomBlock, WorkoutBlock, WorkoutExerciseReference } from '../models/programme.models';
import {
  blockTypeLabel,
  emomPatterns,
  formatExercisePrescription,
  summarizeBlock,
  sortWorkoutExercises
} from '../utils/display-helpers';

@Component({
  selector: 'app-block-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="surface-card block-card" [attr.data-block-type]="block().type">
      <div class="block-card__header">
        <div class="stack">
          <p class="eyebrow">{{ blockTypeLabel(block().type) }}</p>
          <h3 class="section-title">{{ block().name }}</h3>
        </div>

        <div class="pill-row">
          @for (item of summary(); track item) {
            <span class="pill">{{ item }}</span>
          }
        </div>
      </div>

      @if (block().notes) {
        <p class="section-copy">{{ block().notes }}</p>
      }

      @switch (block().type) {
        @case ('emom') {
          <div class="stack">
            @for (pattern of minutePatterns(); track pattern.appliesTo + (pattern.label ?? '')) {
              <section class="block-card__pattern">
                <div class="stack">
                  <strong>{{ pattern.label ?? pattern.appliesTo }}</strong>
                  @if (pattern.notes) {
                    <p class="subtle">{{ pattern.notes }}</p>
                  }
                </div>

                <ul class="block-card__exercise-list">
                  @for (exercise of pattern.exercises; track exercise.exerciseId + (exercise.side ?? '') + (exercise.order ?? 0)) {
                    <li class="block-card__exercise-row">
                      <div>
                        <strong>{{ exercise.name }}</strong>
                        @if (formatExercisePrescription(exercise)) {
                          <p class="subtle">{{ formatExercisePrescription(exercise) }}</p>
                        }
                      </div>
                      @if (catalogueLine(exercise)) {
                        <span class="pill">{{ catalogueLine(exercise) }}</span>
                      }
                    </li>
                  }
                </ul>
              </section>
            }
          </div>
        }
        @default {
          @if (orderedExercises().length > 0) {
            <ul class="block-card__exercise-list">
              @for (exercise of orderedExercises(); track exercise.exerciseId + (exercise.side ?? '') + (exercise.order ?? 0)) {
                <li class="block-card__exercise-row">
                  <div>
                    <strong>{{ exercise.name }}</strong>
                    @if (formatExercisePrescription(exercise)) {
                      <p class="subtle">{{ formatExercisePrescription(exercise) }}</p>
                    }
                    @if (exercise.notes) {
                      <p class="subtle">{{ exercise.notes }}</p>
                    }
                  </div>
                  @if (catalogueLine(exercise)) {
                    <span class="pill">{{ catalogueLine(exercise) }}</span>
                  }
                </li>
              }
            </ul>
          } @else {
            <p class="subtle">No exercise rows are attached to this block.</p>
          }
        }
      }
    </article>
  `,
  styles: `
    .block-card {
      display: grid;
      gap: 1rem;
      border-left: 3px solid var(--accent);
    }

    .block-card__header {
      display: grid;
      gap: 0.9rem;
    }

    .block-card__pattern {
      display: grid;
      gap: 0.75rem;
      padding: 0.85rem;
      border-radius: 0.5rem;
      background: rgba(255, 255, 255, 0.045);
      border: 1px solid var(--border-soft);
    }

    .block-card__exercise-list {
      display: grid;
      gap: 0.75rem;
    }

    .block-card__exercise-row {
      display: grid;
      gap: 0.5rem;
      align-items: start;
      padding: 0.65rem 0;
      border-top: 1px solid var(--border-soft);
    }

    @media (min-width: 40rem) {
      .block-card__header {
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: start;
      }

      .block-card__exercise-row {
        grid-template-columns: minmax(0, 1fr) auto;
      }
    }

    .block-card[data-block-type='emom'] {
      border-left-color: var(--accent-2);
    }

    .block-card[data-block-type='amrap'],
    .block-card[data-block-type='forTime'] {
      border-left-color: var(--danger);
    }
  `
})
export class BlockCardComponent {
  private readonly exerciseStore = inject(ExerciseStore);

  readonly block = input.required<WorkoutBlock>();

  protected readonly blockTypeLabel = blockTypeLabel;
  protected readonly formatExercisePrescription = formatExercisePrescription;
  protected readonly summary = computed(() => summarizeBlock(this.block()));
  protected readonly orderedExercises = computed(() => sortWorkoutExercises(this.block().exercises));
  protected readonly minutePatterns = computed(() => {
    const block = this.block();
    return block.type === 'emom' ? emomPatterns(block as EmomBlock) : [];
  });

  protected catalogueLine(exercise: WorkoutExerciseReference): string | null {
    const item = this.exerciseStore.byId(exercise.exerciseId);
    if (!item) {
      return null;
    }

    return [item.difficulty, ...item.equipment.slice(0, 1)].join(' · ');
  }
}
