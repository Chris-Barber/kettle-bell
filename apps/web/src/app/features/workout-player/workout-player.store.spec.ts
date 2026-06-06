import { ExerciseStep, RestStep, WarmupStep } from '../../shared/models/workout-step.models';
import { WorkoutPlayerStore } from './workout-player.store';

const warmupStep: WarmupStep = {
  type: 'warmup',
  dayId: 'test-day',
  durationSeconds: 2,
  label: 'Warm-up'
};

const exerciseStep: ExerciseStep = {
  type: 'exercise',
  dayId: 'test-day',
  durationSeconds: 3,
  exerciseId: 'swing',
  name: 'Kettlebell Swing'
};

const restStep: RestStep = {
  type: 'rest',
  dayId: 'test-day',
  durationSeconds: 1,
  label: 'Rest'
};

describe('WorkoutPlayerStore', () => {
  let store: WorkoutPlayerStore;

  beforeEach(() => {
    store = new WorkoutPlayerStore();
  });

  afterEach(() => {
    store.ngOnDestroy();
  });

  it('advances to the next step when the current timer reaches zero', () => {
    store.loadSteps([warmupStep, exerciseStep]);
    store.start();

    store.tick();
    store.tick();

    expect(store.currentStepIndex()).toBe(1);
    expect(store.currentStep()?.type).toBe('exercise');
    expect(store.remainingSeconds()).toBe(3);
  });

  it('does not count down while paused', () => {
    store.loadSteps([exerciseStep]);
    store.start();
    store.pause();

    store.tick();

    expect(store.remainingSeconds()).toBe(3);
    expect(store.isPaused()).toBe(true);
  });

  it('skip next changes the current step', () => {
    store.loadSteps([warmupStep, exerciseStep, restStep]);

    store.skipNext();

    expect(store.currentStepIndex()).toBe(1);
    expect(store.currentStep()?.type).toBe('exercise');
  });

  it('completes when the final step finishes', () => {
    store.loadSteps([restStep]);
    store.start();

    store.tick();

    expect(store.isComplete()).toBe(true);
    expect(store.completionReason()).toBe('completed');
    expect(store.completedStepCount()).toBe(1);
    expect(store.isRunning()).toBe(false);
    expect(store.progressPercent()).toBe(100);
  });

  it('marks manual endings separately from natural completion', () => {
    store.loadSteps([warmupStep, exerciseStep]);
    store.start();

    store.endWorkout();

    expect(store.isComplete()).toBe(true);
    expect(store.completionReason()).toBe('ended');
    expect(store.completedStepCount()).toBe(0);
  });
});
