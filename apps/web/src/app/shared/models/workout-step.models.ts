export interface WorkoutStepTarget {
  readonly exerciseId: string;
  readonly name: string;
  readonly repetitions?: string | null;
  readonly side?: string | null;
  readonly notes?: string | null;
}

export type WorkoutStepType =
  | 'warmup'
  | 'cooldown'
  | 'rest'
  | 'exercise'
  | 'emomMinute'
  | 'amrapRound'
  | 'forTimeRound';

export interface StepBase {
  readonly type: WorkoutStepType;
  readonly durationSeconds: number;
  readonly dayId: string;
  readonly blockId?: string;
  readonly blockType?: string;
  readonly round?: number;
}

export interface WarmupStep extends StepBase {
  readonly type: 'warmup' | 'cooldown';
  readonly label: string;
  readonly notes?: readonly string[];
}

export interface RestStep extends StepBase {
  readonly type: 'rest';
  readonly label: string;
}

export interface ExerciseStep extends StepBase {
  readonly type: 'exercise';
  readonly exerciseId: string;
  readonly name: string;
  readonly side?: string | null;
  readonly notes?: readonly string[];
}

export interface EmomMinuteStep extends StepBase {
  readonly type: 'emomMinute';
  readonly label: string;
  readonly minuteNumber: number;
  readonly targets: readonly WorkoutStepTarget[];
  readonly restStrategy?: string;
  readonly notes?: readonly string[];
}

export interface StructuredRoundStep extends StepBase {
  readonly type: 'amrapRound' | 'forTimeRound';
  readonly label: string;
  readonly targets: readonly WorkoutStepTarget[];
  readonly notes?: readonly string[];
}

export type WorkoutStep = WarmupStep | RestStep | ExerciseStep | EmomMinuteStep | StructuredRoundStep;

export interface StepPreviewResult {
  readonly steps: readonly WorkoutStep[];
  readonly source: 'generated' | 'computed';
}