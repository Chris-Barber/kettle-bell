import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Day } from '../../shared/models/programme.models';
import { LoadingState } from '../../shared/models/loading-state.models';
import { WorkoutStep } from '../../shared/models/workout-step.models';
import { StepPreviewService } from '../../shared/services/step-preview.service';
import { ProgrammeStore } from '../../shared/stores/programme.store';
import { formatSeconds } from '../../shared/utils/display-helpers';

@Component({
  standalone: true,
  selector: 'app-step-preview-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (day(); as resolvedDay) {
      <section class="page stack">
        <article class="hero-card stack">
          <p class="eyebrow">Step preview</p>
          <h1 class="page-title">{{ resolvedDay.dayName }}</h1>
          <p class="lede">Linear workout sequence ready for a future live timer.</p>

          <div class="pill-row">
            @if (status() === 'ready') {
              <span class="pill">{{ steps().length }} steps</span>
              <span class="pill">{{ previewSource() === 'generated' ? 'Generated JSON' : 'Computed fallback' }}</span>
            }
          </div>

          <div class="step-preview__actions">
            <a class="secondary-link" [routerLink]="['/phases', phaseId(), 'weeks', weekNumberValue(), 'days', dayId()]">Back to day</a>
            <a class="action-link" [routerLink]="['/phases', phaseId(), 'weeks', weekNumberValue(), 'days', dayId(), 'workout']">
              Start Workout
            </a>
          </div>
        </article>

        @if (status() === 'loading') {
          <article class="surface-card stack">
            <h2 class="section-title">Building preview</h2>
            <p class="section-copy">Checking for a generated step file, then falling back to client-side generation if one is missing.</p>
          </article>
        } @else if (status() === 'error') {
          <article class="surface-card stack">
            <h2 class="section-title">Step preview unavailable</h2>
            <p class="section-copy">{{ error() }}</p>
          </article>
        } @else {
          <section class="stack">
            @for (step of steps(); track step.type + ':' + $index) {
              <article class="surface-card step-card" [attr.data-step-type]="step.type">
                <div class="step-card__header">
                  <span class="step-card__index">{{ $index + 1 }}</span>
                  <div class="stack">
                    <p class="eyebrow">{{ step.type }}</p>
                    <h2 class="section-title">{{ stepTitle(step) }}</h2>
                  </div>
                  <span class="pill">{{ formatSeconds(step.durationSeconds) }}</span>
                </div>

                @switch (step.type) {
                  @case ('exercise') {
                    <p class="section-copy">{{ step.name }}{{ step.side ? ' · ' + step.side : '' }}</p>
                  }
                  @case ('emomMinute') {
                    <ul class="stack">
                      @for (target of step.targets; track target.exerciseId + (target.side ?? '') + (target.repetitions ?? '')) {
                        <li>{{ target.name }}{{ target.repetitions ? ' · ' + target.repetitions : '' }}{{ target.side ? ' · ' + target.side : '' }}</li>
                      }
                    </ul>
                  }
                  @case ('amrapRound') {
                    <ul class="stack">
                      @for (target of step.targets; track target.exerciseId + (target.side ?? '') + (target.repetitions ?? '')) {
                        <li>{{ target.name }}{{ target.repetitions ? ' · ' + target.repetitions : '' }}</li>
                      }
                    </ul>
                  }
                  @case ('forTimeRound') {
                    <ul class="stack">
                      @for (target of step.targets; track target.exerciseId + (target.side ?? '') + (target.repetitions ?? '')) {
                        <li>{{ target.name }}{{ target.repetitions ? ' · ' + target.repetitions : '' }}</li>
                      }
                    </ul>
                  }
                  @default {
                    @if (stepNotes(step).length) {
                      <ul class="stack">
                        @for (note of stepNotes(step); track note) {
                          <li>{{ note }}</li>
                        }
                      </ul>
                    }
                  }
                }
              </article>
            }
          </section>
        }
      </section>
    } @else {
      <article class="surface-card stack">
        <p class="eyebrow">Step preview</p>
        <h1 class="section-title">That day could not be found.</h1>
        <a class="secondary-link" routerLink="/phases">Return to phase list</a>
      </article>
    }
  `,
  styles: `
    .step-preview__actions {
      display: grid;
      gap: 0.75rem;
    }

    .step-card {
      display: grid;
      gap: 0.85rem;
      position: relative;
      border-left: 3px solid var(--accent);
    }

    .step-card__header {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 0.75rem;
      align-items: center;
    }

    .step-card__index {
      display: inline-grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      border-radius: 0.5rem;
      background: color-mix(in srgb, var(--accent) 16%, transparent);
      color: var(--accent);
      font-weight: 900;
      font-size: 0.82rem;
    }

    .step-card__header > .pill {
      grid-column: 2;
      justify-self: start;
    }

    .step-card[data-step-type='rest'] {
      border-left-color: var(--text-muted);
      background: rgba(255, 255, 255, 0.035);
    }

    .step-card[data-step-type='warmup'],
    .step-card[data-step-type='cooldown'] {
      border-left-color: var(--cool);
    }

    .step-card[data-step-type='emomMinute'] {
      border-left-color: var(--accent-2);
    }

    .step-card[data-step-type='amrapRound'],
    .step-card[data-step-type='forTimeRound'] {
      border-left-color: var(--danger);
    }

    @media (min-width: 40rem) {
      .step-card__header {
        grid-template-columns: auto minmax(0, 1fr) auto;
      }

      .step-card__header > .pill {
        grid-column: auto;
        justify-self: end;
      }
    }
  `
})
export class StepPreviewPageComponent {
  private readonly programmeStore = inject(ProgrammeStore);
  private readonly stepPreviewService = inject(StepPreviewService);

  readonly phaseId = input.required<string>();
  readonly weekNumber = input.required<string>();
  readonly dayId = input.required<string>();

  protected readonly steps = signal<readonly WorkoutStep[]>([]);
  protected readonly previewSource = signal<'generated' | 'computed'>('computed');
  protected readonly status = signal<LoadingState>('idle');
  protected readonly error = signal<string | null>(null);
  protected readonly formatSeconds = formatSeconds;
  protected readonly weekNumberValue = computed(() => Number.parseInt(this.weekNumber(), 10));
  protected readonly day = computed(() => this.programmeStore.dayById(this.phaseId(), this.weekNumberValue(), this.dayId()));

  constructor() {
    effect(
      () => {
        const day = this.day();
        if (!day) {
          this.steps.set([]);
          return;
        }

        void this.loadSteps(day);
      }
    );
  }

  protected stepTitle(step: WorkoutStep): string {
    switch (step.type) {
      case 'warmup':
      case 'cooldown':
      case 'rest':
      case 'emomMinute':
      case 'amrapRound':
      case 'forTimeRound':
        return step.label;
      case 'exercise':
        return step.name;
      default:
        return 'Workout step';
    }
  }

  protected stepNotes(step: WorkoutStep): readonly string[] {
    switch (step.type) {
      case 'warmup':
      case 'cooldown':
      case 'exercise':
      case 'emomMinute':
      case 'amrapRound':
      case 'forTimeRound':
        return step.notes ?? [];
      default:
        return [];
    }
  }

  private async loadSteps(day: Day): Promise<void> {
    this.status.set('loading');
    this.error.set(null);

    try {
      const preview = await this.stepPreviewService.loadSteps(day);
      this.steps.set(preview.steps);
      this.previewSource.set(preview.source);
      this.status.set('ready');
    } catch (error: unknown) {
      this.steps.set([]);
      this.status.set('error');
      this.error.set(error instanceof Error ? error.message : 'Unknown step preview error.');
    }
  }
}
