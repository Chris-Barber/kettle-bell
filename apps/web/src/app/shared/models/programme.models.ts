export type WorkoutBlockType =
  | 'superset'
  | 'circuit'
  | 'continuousBlock'
  | 'emom'
  | 'tabata'
  | 'amrap'
  | 'forTime'
  | 'rest';

export interface Programme {
  readonly programmeId: string;
  readonly programmeName: string;
  readonly programmeType: string;
  readonly equipment: readonly string[];
  readonly phases: readonly Phase[];
}

export interface Phase {
  readonly phaseId: string;
  readonly phaseName: string;
  readonly notes?: string;
  readonly weeks: readonly Week[];
}

export interface Week {
  readonly weekNumber: number;
  readonly label: string;
  readonly days: readonly Day[];
}

export interface Day {
  readonly dayId: string;
  readonly dayName: string;
  readonly estimatedMinutes?: number;
  readonly intensity?: string;
  readonly sourceLinks?: readonly SourceLink[];
  readonly sessionSummary?: readonly SessionSummaryEntry[];
  readonly warmup?: NoteBlock;
  readonly cooldown?: NoteBlock;
  readonly blocks: readonly WorkoutBlock[];
  readonly scalingNotes?: readonly string[];
  readonly coachingNotes?: readonly string[];
}

export interface SourceLink {
  readonly type: string;
  readonly label: string;
  readonly url: string;
}

export interface SessionSummaryEntry {
  readonly label: string;
  readonly durationText: string;
  readonly durationMinutes?: number;
}

export interface NoteBlock {
  readonly durationMinutes?: number;
  readonly notes: readonly string[];
}

export interface WorkoutExerciseReference {
  readonly exerciseId: string;
  readonly name: string;
  readonly order?: number;
  readonly repetitions?: string;
  readonly durationSeconds?: number;
  readonly side?: string;
  readonly notes?: string;
}

export interface MinutePatternEntry {
  readonly appliesTo: 'all' | 'odd' | 'even' | 'custom';
  readonly minuteNumbers?: readonly number[];
  readonly label?: string;
  readonly notes?: string;
  readonly exercises: readonly WorkoutExerciseReference[];
}

export interface BaseBlock {
  readonly id: string;
  readonly name: string;
  readonly type: WorkoutBlockType;
  readonly notes?: string;
  readonly optional?: boolean;
  readonly exercises?: readonly WorkoutExerciseReference[];
  readonly restAfterBlockSeconds?: number;
}

export interface RoundBlock extends BaseBlock {
  readonly type: 'superset' | 'circuit';
  readonly rounds?: number;
  readonly restSeconds?: number;
  readonly restBetweenRoundsSeconds?: number;
  readonly exercises: readonly WorkoutExerciseReference[];
}

export interface ContinuousBlock extends BaseBlock {
  readonly type: 'continuousBlock';
  readonly durationSeconds: number;
  readonly restSeconds?: number;
  readonly workSeconds?: number;
  readonly exercises: readonly WorkoutExerciseReference[];
}

export interface EmomBlock extends BaseBlock {
  readonly type: 'emom';
  readonly durationSeconds: number;
  readonly intervalSeconds?: number;
  readonly minutePattern: readonly MinutePatternEntry[];
}

export interface TabataBlock extends BaseBlock {
  readonly type: 'tabata';
  readonly rounds?: number;
  readonly workSeconds?: number;
  readonly restSeconds?: number;
  readonly exercises: readonly WorkoutExerciseReference[];
}

export interface AmrapBlock extends BaseBlock {
  readonly type: 'amrap';
  readonly rounds?: number;
  readonly workSeconds?: number;
  readonly durationSeconds?: number;
  readonly restSeconds?: number;
  readonly restBetweenRoundsSeconds?: number;
  readonly exercises: readonly WorkoutExerciseReference[];
}

export interface ForTimeBlock extends BaseBlock {
  readonly type: 'forTime';
  readonly rounds?: number;
  readonly durationSeconds?: number;
  readonly workSeconds?: number;
  readonly restSeconds?: number;
  readonly restBetweenRoundsSeconds?: number;
  readonly exercises: readonly WorkoutExerciseReference[];
}

export interface RestBlock extends BaseBlock {
  readonly type: 'rest';
  readonly durationSeconds?: number;
}

export type WorkoutBlock =
  | RoundBlock
  | ContinuousBlock
  | EmomBlock
  | TabataBlock
  | AmrapBlock
  | ForTimeBlock
  | RestBlock;