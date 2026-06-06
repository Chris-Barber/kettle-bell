import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LoadingState } from '../../shared/models/loading-state.models';
import { Day } from '../../shared/models/programme.models';
import { WorkoutStep } from '../../shared/models/workout-step.models';
import { StepPreviewService } from '../../shared/services/step-preview.service';
import { ProgrammeStore } from '../../shared/stores/programme.store';
import { formatSeconds } from '../../shared/utils/display-helpers';
import { WorkoutDeviceCueService } from './workout-device-cue.service';
import { WorkoutPlayerSettingsService } from './workout-player-settings.service';
import { WorkoutPlayerStore } from './workout-player.store';

interface StepFocusItem {
  readonly id: string;
  readonly title: string;
  readonly metadata: readonly string[];
  readonly note: string | null;
}

interface StepFocusDisplay {
  readonly label: string;
  readonly items: readonly StepFocusItem[];
  readonly footer: string | null;
}

@Component({
  standalone: true,
  selector: 'app-workout-player-page',
  imports: [RouterLink],
  providers: [WorkoutPlayerStore, WorkoutDeviceCueService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (day(); as resolvedDay) {
      <section class="workout-player page" [attr.data-current-step-type]="store.currentStep()?.type ?? 'none'">
        <article class="workout-player__panel surface-card">
          <div class="workout-player__topbar">
            <a class="secondary-link workout-player__back" [routerLink]="['/phases', phaseId(), 'weeks', weekNumberValue(), 'days', dayId()]">
              Back to day
            </a>
            <span class="pill">{{ store.stepProgressLabel() }}</span>
          </div>

          <div class="workout-player__progress" aria-label="Workout progress">
            <span [style.width.%]="store.progressPercent()"></span>
          </div>

          @if (status() === 'loading') {
            <section class="workout-player__state">
              <p class="eyebrow">Workout player</p>
              <h1 class="page-title">Loading steps</h1>
              <p class="lede">Preparing the local workout sequence.</p>
            </section>
          } @else if (status() === 'error') {
            <section class="workout-player__state">
              <p class="eyebrow">Workout player</p>
              <h1 class="page-title">Workout unavailable</h1>
              <p class="lede">{{ error() }}</p>
            </section>
          } @else if (store.isComplete()) {
            <section class="workout-player__state workout-player__state--complete">
              <p class="eyebrow">{{ store.completionReason() === 'completed' ? 'Complete' : 'Ended' }}</p>
              <h1 class="page-title">{{ completionTitle() }}</h1>
              <p class="workout-player__timer">00:00</p>
              <p class="lede">{{ completionCopy() }}</p>
            </section>
          } @else if (store.currentStep(); as step) {
            <section class="workout-player__state">
              <p class="eyebrow">{{ stepTypeLabel(step) }}</p>
              <h1 class="workout-player__title">{{ stepTitle(step) }}</h1>
              <p class="workout-player__timer">{{ formatTimer(store.remainingSeconds()) }}</p>
              @if (currentStepFocus(); as focus) {
                <section class="workout-player__focus" aria-label="Current exercise details">
                  <p class="workout-player__focus-label">{{ focus.label }}</p>

                  @if (focus.items.length > 0) {
                    <div class="workout-player__focus-list">
                      @for (item of focus.items; track item.id) {
                        <article class="workout-player__focus-card">
                          <strong class="workout-player__focus-title">{{ item.title }}</strong>

                          @if (item.metadata.length > 0) {
                            <div class="pill-row workout-player__focus-meta">
                              @for (meta of item.metadata; track meta) {
                                <span class="pill">{{ meta }}</span>
                              }
                            </div>
                          }

                          @if (item.note) {
                            <p class="workout-player__focus-note">{{ item.note }}</p>
                          }
                        </article>
                      }
                    </div>
                  }

                  @if (focus.footer) {
                    <p class="workout-player__detail">{{ focus.footer }}</p>
                  }
                </section>
              }
            </section>
          }

          @if (store.isComplete()) {
            <section class="workout-player__completion surface-card" aria-label="Workout result">
              <div>
                <p class="eyebrow">Result</p>
                <strong>{{ store.completedStepCount() }} / {{ store.steps().length }} steps</strong>
                <span>{{ phaseWeekDayLabel() }}</span>
                <span>Total elapsed {{ formatTimer(store.totalElapsedSeconds()) }}</span>
              </div>
              <div class="workout-player__completion-actions">
                <a class="secondary-link" [routerLink]="['/phases', phaseId(), 'weeks', weekNumberValue(), 'days', dayId()]">
                  Return to day detail
                </a>
                <button class="action-link workout-player__control" type="button" (click)="store.restartWorkout()">
                  Restart workout
                </button>
              </div>
            </section>
          } @else {
            <section class="workout-player__next" aria-label="Next step">
              <p class="eyebrow">Next</p>
              @if (store.nextStep(); as nextStep) {
                <strong>{{ stepTitle(nextStep) }}</strong>
                <span>{{ stepTypeLabel(nextStep) }} / {{ formatSeconds(nextStep.durationSeconds) }}</span>
              } @else {
                <strong>Finish</strong>
                <span>No more steps after this one.</span>
              }
            </section>

            <section class="workout-player__settings" aria-label="Workout player settings">
              <div class="workout-player__setting-row">
                <label class="workout-player__setting">
                  <input
                    type="checkbox"
                    [checked]="settings.soundEnabled()"
                    (change)="settings.setSoundEnabled(checkedValue($event))"
                  />
                  <span>Sound</span>
                </label>
                <label class="workout-player__setting">
                  <input
                    type="checkbox"
                    [checked]="settings.vibrationEnabled()"
                    (change)="settings.setVibrationEnabled(checkedValue($event))"
                  />
                  <span>Vibration</span>
                </label>
                <label class="workout-player__setting">
                  <input
                    type="checkbox"
                    [checked]="settings.wakeLockEnabled()"
                    (change)="settings.setWakeLockEnabled(checkedValue($event))"
                  />
                  <span>Wake lock</span>
                </label>
              </div>
              <p class="workout-player__wake-status">Screen lock: {{ cues.wakeLockLabel() }}</p>
            </section>

            <section class="workout-player__controls" aria-label="Workout controls">
              @if (!store.isRunning() && !store.isPaused()) {
                <button class="action-link workout-player__control workout-player__control--primary" type="button" (click)="store.start()">
                  Start
                </button>
              }

              @if (store.isRunning()) {
                <button class="action-link workout-player__control workout-player__control--primary" type="button" (click)="store.pause()">
                  Pause
                </button>
              }

              @if (store.isPaused()) {
                <button class="action-link workout-player__control workout-player__control--primary" type="button" (click)="store.resume()">
                  Resume
                </button>
              }

              <button class="secondary-link workout-player__control" type="button" (click)="store.skipBack()" [disabled]="store.steps().length === 0">
                Skip Back
              </button>
              <button class="secondary-link workout-player__control" type="button" (click)="store.skipNext()" [disabled]="store.steps().length === 0">
                Skip Next
              </button>
              <button class="secondary-link workout-player__control workout-player__control--danger" type="button" (click)="store.endWorkout()" [disabled]="store.steps().length === 0">
                End Workout
              </button>
            </section>
          }
        </article>
      </section>
    } @else {
      <article class="surface-card stack">
        <p class="eyebrow">Workout player</p>
        <h1 class="section-title">That day could not be found.</h1>
        <a class="secondary-link" routerLink="/phases">Return to phase list</a>
      </article>
    }
  `,
  styles: `
    .workout-player {
      min-height: calc(100dvh - 8rem);
      align-content: stretch;
    }

    .workout-player__panel {
      min-height: calc(100dvh - 7rem);
      display: grid;
      grid-template-rows: auto auto minmax(0, 1fr) auto auto auto;
      gap: 1rem;
      background:
        linear-gradient(160deg, color-mix(in srgb, var(--accent) 14%, transparent), transparent 32%),
        var(--surface-card);
    }

    .workout-player__topbar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.75rem;
      align-items: center;
    }

    .workout-player__back {
      min-height: 2.25rem;
      justify-self: start;
    }

    .workout-player__progress {
      height: 0.55rem;
      overflow: hidden;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid var(--border-soft);
    }

    .workout-player__progress span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      transition: width 220ms ease;
    }

    .workout-player__state {
      display: grid;
      gap: 0.9rem;
      align-content: center;
      text-align: center;
      padding: 1.2rem 0;
    }

    .workout-player__state .eyebrow {
      justify-content: center;
    }

    .workout-player__title {
      font-size: clamp(2rem, 9vw, 4.8rem);
      line-height: 0.98;
      letter-spacing: 0;
      font-weight: 900;
    }

    .workout-player__timer {
      font-size: clamp(4.5rem, 25vw, 9rem);
      line-height: 0.9;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      color: var(--accent);
    }

    .workout-player__detail {
    }

    .workout-player__next {
      display: grid;
      gap: 0.25rem;
      padding: 0.85rem;
      border-radius: 0.5rem;
      border: 1px solid var(--border-soft);
      background: rgba(255, 255, 255, 0.045);
    }

    .workout-player__next span {
      color: var(--text-muted);
      font-size: 0.9rem;
    }

    .workout-player__settings {
      display: grid;
      gap: 0.55rem;
      padding: 0.75rem;
      border-radius: 0.5rem;
      border: 1px solid var(--border-soft);
      background: rgba(255, 255, 255, 0.035);
    }

    .workout-player__setting-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.5rem;
    }

    .workout-player__setting {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.4rem;
      min-height: 2rem;
      padding: 0.2rem 0.45rem;
      border: 1px solid var(--border-soft);
      border-radius: 999px;
      color: var(--text-soft);
      font-size: 0.78rem;
      font-weight: 800;
    }

    .workout-player__setting input {
      accent-color: var(--accent);
    }

    .workout-player__wake-status {
      color: var(--text-muted);
      font-size: 0.82rem;
      text-align: center;
    }

    .workout-player__completion {
      display: grid;
      gap: 0.85rem;
      box-shadow: none;
      background: rgba(255, 255, 255, 0.045);
    }

    .workout-player__completion div:first-child {
      display: grid;
      gap: 0.35rem;
    }

    .workout-player__completion strong {
      font-size: 1.35rem;
    }

    .workout-player__completion span {
      color: var(--text-soft);
      line-height: 1.4;
    }

    .workout-player__completion-actions {
      display: grid;
      gap: 0.65rem;
    }

    .workout-player__controls {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.65rem;
    }

    .workout-player__control {
      width: 100%;
      border: 0;
      cursor: pointer;
    }

    .workout-player__control:disabled {
      cursor: not-allowed;
      opacity: 0.45;
    }

    .workout-player__control--primary,
    .workout-player__control--danger {
      grid-column: 1 / -1;
    }

    .workout-player__control--danger {
      color: var(--danger);
      border-color: color-mix(in srgb, var(--danger) 42%, transparent);
    }

    .workout-player[data-current-step-type='rest'] .workout-player__panel {
      background:
        linear-gradient(160deg, rgba(154, 163, 175, 0.16), transparent 36%),
        var(--surface-card);
    }

    .workout-player[data-current-step-type='rest'] .workout-player__timer {
      color: var(--text-soft);
    }

    .workout-player[data-current-step-type='warmup'] .workout-player__timer,
    .workout-player[data-current-step-type='cooldown'] .workout-player__timer {
      color: var(--cool);
    }

    @media (min-width: 48rem) {
      .workout-player__controls {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }

      .workout-player__control--primary {
        grid-column: span 2;
      }

      .workout-player__control--danger {
        grid-column: span 2;
      }

      .workout-player__completion-actions {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `
})
export class WorkoutPlayerPageComponent {
  protected readonly store = inject(WorkoutPlayerStore);
  protected readonly settings = inject(WorkoutPlayerSettingsService);
  protected readonly cues = inject(WorkoutDeviceCueService);
  private readonly programmeStore = inject(ProgrammeStore);
  private readonly stepPreviewService = inject(StepPreviewService);

  readonly phaseId = input.required<string>();
  readonly weekNumber = input.required<string>();
  readonly dayId = input.required<string>();

  protected readonly status = signal<LoadingState>('idle');
  protected readonly error = signal<string | null>(null);
  protected readonly formatSeconds = formatSeconds;
  protected readonly weekNumberValue = computed(() => Number.parseInt(this.weekNumber(), 10));
  protected readonly phase = computed(() => this.programmeStore.phaseById(this.phaseId()));
  protected readonly week = computed(() => this.programmeStore.weekById(this.phaseId(), this.weekNumberValue()));
  protected readonly day = computed(() => this.programmeStore.dayById(this.phaseId(), this.weekNumberValue(), this.dayId()));
  protected readonly currentStepFocus = computed<StepFocusDisplay | null>(() => buildStepFocus(this.store.currentStep()));

  constructor() {
    effect(
      () => {
        const day = this.day();
        if (!day) {
          return;
        }

        void this.loadWorkout(day);
      }
    );

    effect(() => {
      const event = this.store.cueEvent();
      if (event) {
        untracked(() => this.cues.handleCue(event));
      }
    });

    effect(() => {
      const shouldHoldWakeLock = this.settings.wakeLockEnabled() && this.store.isRunning() && !this.store.isPaused() && !this.store.isComplete();
      if (shouldHoldWakeLock) {
        void this.cues.requestWakeLock();
      } else {
        void this.cues.releaseWakeLock();
      }
    });
  }

  protected checkedValue(event: Event): boolean {
    return event.target instanceof HTMLInputElement ? event.target.checked : false;
  }

  protected completionTitle(): string {
    return this.store.completionReason() === 'completed' ? 'Workout complete' : 'Workout ended';
  }

  protected completionCopy(): string {
    return this.store.completionReason() === 'completed'
      ? 'Session finished. Take a moment to cool down and note how it felt.'
      : 'Session stopped early. No workout history has been saved.';
  }

  protected phaseWeekDayLabel(): string {
    return [
      this.phase()?.phaseName ?? 'Phase',
      this.week()?.label ?? 'Week',
      this.day()?.dayName ?? 'Day'
    ].join(' / ');
  }

  protected formatTimer(totalSeconds: number): string {
    const safeSeconds = Math.max(0, totalSeconds);
    const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, '0');
    const seconds = (safeSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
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

  protected stepTypeLabel(step: WorkoutStep): string {
    switch (step.type) {
      case 'warmup':
        return 'Warm-up';
      case 'cooldown':
        return 'Cooldown';
      case 'rest':
        return 'Rest';
      case 'exercise':
        return 'Exercise';
      case 'emomMinute':
        return 'EMOM';
      case 'amrapRound':
        return 'AMRAP';
      case 'forTimeRound':
        return 'For Time';
      default:
        return 'Step';
    }
  }

  private async loadWorkout(day: Day): Promise<void> {
    this.status.set('loading');
    this.error.set(null);

    try {
      const preview = await this.stepPreviewService.loadSteps(day);
      this.store.loadSteps(preview.steps);
      this.status.set('ready');
    } catch (error: unknown) {
      this.store.loadSteps([]);
      this.status.set('error');
      this.error.set(error instanceof Error ? error.message : 'Unknown workout loading error.');
    }
  }
}

function buildStepFocus(step: WorkoutStep | null): StepFocusDisplay | null {
  if (!step) {
    return null;
  }

  switch (step.type) {
    case 'exercise':
      return {
        label: 'Current movement',
        items: [
          {
            id: `${step.type}-${step.exerciseId}`,
            title: step.name,
            metadata: compact([formatSide(step.side)]),
            note: joinNotes(step.notes)
          }
        ],
        footer: null
      };
    case 'emomMinute':
      return {
        label: 'Minute targets',
        items: step.targets.map((target, index) => ({
          id: `${step.type}-${step.minuteNumber}-${target.exerciseId}-${index}`,
          title: target.name,
          metadata: compact([target.repetitions ?? undefined, formatSide(target.side)]),
          note: target.notes ?? null
        })),
        footer: joinNotes(step.notes)
      };
    case 'amrapRound':
    case 'forTimeRound':
      return {
        label: 'Current targets',
        items: step.targets.map((target, index) => ({
          id: `${step.type}-${step.label}-${target.exerciseId}-${index}`,
          title: target.name,
          metadata: compact([target.repetitions ?? undefined, formatSide(target.side)]),
          note: target.notes ?? null
        })),
        footer: joinNotes(step.notes)
      };
    case 'warmup':
      return {
        label: 'Warm-up focus',
        items: [],
        footer: joinNotes(step.notes)
      };
    case 'cooldown':
      return {
        label: 'Cooldown focus',
        items: [],
        footer: joinNotes(step.notes)
      };
    default:
      return null;
  }
}

function joinNotes(notes: readonly string[] | undefined): string | null {
  if (!notes || notes.length === 0) {
    return null;
  }

  return notes.join(' ');
}

function compact(values: readonly (string | null | undefined)[]): readonly string[] {
  return values.filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
}

function formatSide(side: string | null | undefined): string | undefined {
  if (!side) {
    return undefined;
  }

  const labels: Record<string, string> = {
    alternating: 'Alternating',
    bilateral: 'Both sides',
    left: 'Left side',
    right: 'Right side'
  };

  return labels[side] ?? side;
}
