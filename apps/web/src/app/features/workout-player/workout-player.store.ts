import { computed, Injectable, OnDestroy, signal } from '@angular/core';

import { WorkoutStep } from '../../shared/models/workout-step.models';

type TimerId = ReturnType<typeof setInterval>;

export type WorkoutCueKind = 'stepStart' | 'periodEnd' | 'warning' | 'complete';
export type WorkoutCompletionReason = 'completed' | 'ended';

export interface WorkoutCueEvent {
  readonly id: number;
  readonly kind: WorkoutCueKind;
  readonly step: WorkoutStep | null;
  readonly stepIndex: number;
}

@Injectable()
export class WorkoutPlayerStore implements OnDestroy {
  readonly steps = signal<readonly WorkoutStep[]>([]);
  readonly currentStepIndex = signal(0);
  readonly remainingSeconds = signal(0);
  readonly isRunning = signal(false);
  readonly isPaused = signal(false);
  readonly totalElapsedSeconds = signal(0);
  readonly isComplete = signal(false);
  readonly completionReason = signal<WorkoutCompletionReason | null>(null);
  readonly completedStepCount = signal(0);
  readonly cueEvent = signal<WorkoutCueEvent | null>(null);

  readonly currentStep = computed<WorkoutStep | null>(() => {
    const steps = this.steps();
    const index = this.currentStepIndex();
    return index >= 0 && index < steps.length ? steps[index] : null;
  });
  readonly nextStep = computed<WorkoutStep | null>(() => {
    const steps = this.steps();
    const index = this.currentStepIndex() + 1;
    return index >= 0 && index < steps.length ? steps[index] : null;
  });
  readonly progressPercent = computed(() => {
    const steps = this.steps();
    if (steps.length === 0) {
      return 0;
    }

    if (this.isComplete()) {
      return 100;
    }

    const completedDuration = steps
      .slice(0, this.currentStepIndex())
      .reduce((sum, step) => sum + Math.max(0, step.durationSeconds), 0);
    const currentDuration = Math.max(1, this.currentStep()?.durationSeconds ?? 1);
    const currentElapsed = Math.min(currentDuration, currentDuration - this.remainingSeconds());
    const totalDuration = this.totalDurationSeconds();

    return totalDuration > 0 ? Math.min(100, Math.max(0, ((completedDuration + currentElapsed) / totalDuration) * 100)) : 0;
  });
  readonly stepProgressLabel = computed(() => {
    const totalSteps = this.steps().length;
    if (totalSteps === 0) {
      return '0 / 0';
    }

    return `${Math.min(this.currentStepIndex() + 1, totalSteps)} / ${totalSteps}`;
  });
  readonly totalDurationSeconds = computed(() => this.steps().reduce((sum, step) => sum + Math.max(0, step.durationSeconds), 0));

  private intervalId: TimerId | null = null;
  private cueEventId = 0;

  ngOnDestroy(): void {
    this.clearTimer();
  }

  loadSteps(steps: readonly WorkoutStep[]): void {
    this.clearTimer();
    this.steps.set(steps);
    this.currentStepIndex.set(0);
    this.remainingSeconds.set(Math.max(0, steps[0]?.durationSeconds ?? 0));
    this.isRunning.set(false);
    this.isPaused.set(false);
    this.totalElapsedSeconds.set(0);
    this.isComplete.set(steps.length === 0);
    this.completionReason.set(null);
    this.completedStepCount.set(0);
    this.cueEvent.set(null);
  }

  restartWorkout(): void {
    this.clearTimer();
    this.currentStepIndex.set(0);
    this.remainingSeconds.set(Math.max(0, this.steps()[0]?.durationSeconds ?? 0));
    this.isRunning.set(false);
    this.isPaused.set(false);
    this.totalElapsedSeconds.set(0);
    this.isComplete.set(this.steps().length === 0);
    this.completionReason.set(null);
    this.completedStepCount.set(0);
    this.cueEvent.set(null);
  }

  start(): void {
    if (this.steps().length === 0 || this.isComplete()) {
      return;
    }

    const wasPaused = this.isPaused();
    if (this.remainingSeconds() <= 0) {
      this.remainingSeconds.set(Math.max(0, this.currentStep()?.durationSeconds ?? 0));
    }

    this.isRunning.set(true);
    this.isPaused.set(false);
    if (!wasPaused) {
      this.emitCue('stepStart');
    }
    this.ensureTimer();
  }

  pause(): void {
    if (!this.isRunning()) {
      return;
    }

    this.isRunning.set(false);
    this.isPaused.set(true);
    this.clearTimer();
  }

  resume(): void {
    if (!this.isPaused()) {
      return;
    }

    this.start();
  }

  skipNext(): void {
    if (this.steps().length === 0 || this.isComplete()) {
      return;
    }

    this.advanceStep('stepStart');
  }

  skipBack(): void {
    if (this.steps().length === 0) {
      return;
    }

    if (this.isComplete()) {
      this.isComplete.set(false);
      this.completionReason.set(null);
      this.completedStepCount.set(0);
      this.currentStepIndex.set(Math.max(0, this.steps().length - 1));
      this.remainingSeconds.set(Math.max(0, this.currentStep()?.durationSeconds ?? 0));
      this.emitCue('stepStart');
      return;
    }

    const nextIndex = Math.max(0, this.currentStepIndex() - 1);
    this.currentStepIndex.set(nextIndex);
    this.remainingSeconds.set(Math.max(0, this.currentStep()?.durationSeconds ?? 0));
    this.emitCue('stepStart');
  }

  endWorkout(): void {
    this.finishWorkout('ended');
  }

  tick(): void {
    if (!this.isRunning() || this.isPaused() || this.isComplete()) {
      return;
    }

    if (this.remainingSeconds() > 1) {
      const nextRemaining = this.remainingSeconds() - 1;
      this.remainingSeconds.set(nextRemaining);
      this.totalElapsedSeconds.update((value) => value + 1);
      if (nextRemaining === 3) {
        this.emitCue('warning');
      }
      return;
    }

    if (this.remainingSeconds() === 1) {
      this.totalElapsedSeconds.update((value) => value + 1);
    }

    this.advanceStep('periodEnd');
  }

  private advanceStep(cueKind: Extract<WorkoutCueKind, 'stepStart' | 'periodEnd'>): void {
    const nextIndex = this.currentStepIndex() + 1;
    if (nextIndex >= this.steps().length) {
      this.finishWorkout('completed');
      return;
    }

    this.currentStepIndex.set(nextIndex);
    this.remainingSeconds.set(Math.max(0, this.currentStep()?.durationSeconds ?? 0));
    this.emitCue(cueKind);
  }

  private emitCue(kind: WorkoutCueKind): void {
    this.cueEvent.set({
      id: ++this.cueEventId,
      kind,
      step: this.currentStep(),
      stepIndex: this.currentStepIndex()
    });
  }

  private finishWorkout(reason: WorkoutCompletionReason): void {
    const wasComplete = this.isComplete();
    this.clearTimer();
    this.isRunning.set(false);
    this.isPaused.set(false);
    this.isComplete.set(true);
    this.completionReason.set(reason);
    this.completedStepCount.set(reason === 'completed' ? this.steps().length : Math.min(this.currentStepIndex(), this.steps().length));
    this.currentStepIndex.set(this.steps().length > 0 ? this.steps().length - 1 : 0);
    this.remainingSeconds.set(0);
    if (!wasComplete && reason === 'completed') {
      this.emitCue('complete');
    }
  }

  private ensureTimer(): void {
    if (this.intervalId !== null) {
      return;
    }

    this.intervalId = setInterval(() => this.tick(), 1000);
  }

  private clearTimer(): void {
    if (this.intervalId === null) {
      return;
    }

    clearInterval(this.intervalId);
    this.intervalId = null;
  }
}
