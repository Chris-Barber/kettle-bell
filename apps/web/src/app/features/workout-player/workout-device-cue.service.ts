import { computed, inject, Injectable, OnDestroy, signal } from '@angular/core';

import { WorkoutStep } from '../../shared/models/workout-step.models';
import { WorkoutCueEvent } from './workout-player.store';
import { WorkoutPlayerSettingsService } from './workout-player-settings.service';

type WakeLockState = 'inactive' | 'active' | 'unavailable';
type WakeLockSentinelLike = {
  readonly released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void): void;
  removeEventListener(type: 'release', listener: () => void): void;
};
type NavigatorWithWakeLock = Navigator & {
  readonly wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
};

@Injectable()
export class WorkoutDeviceCueService implements OnDestroy {
  private readonly settings = inject(WorkoutPlayerSettingsService);

  readonly wakeLockState = signal<WakeLockState>('inactive');
  readonly wakeLockLabel = computed(() => {
    if (!this.settings.wakeLockEnabled()) {
      return 'off';
    }

    switch (this.wakeLockState()) {
      case 'active':
        return 'active';
      case 'unavailable':
        return 'unavailable';
      default:
        return 'inactive';
    }
  });

  private audioContext: AudioContext | null = null;
  private wakeLockSentinel: WakeLockSentinelLike | null = null;
  private shouldHoldWakeLock = false;
  private readonly handleVisibilityChange = (): void => {
    if (this.shouldHoldWakeLock && document.visibilityState === 'visible') {
      void this.requestWakeLock();
    }
  };
  private readonly handleWakeLockRelease = (): void => {
    this.wakeLockSentinel = null;
    if (this.wakeLockState() === 'active') {
      this.wakeLockState.set(this.shouldHoldWakeLock ? 'inactive' : 'inactive');
    }
  };

  constructor() {
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (!supportsWakeLock()) {
      this.wakeLockState.set('unavailable');
    }
  }

  ngOnDestroy(): void {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    void this.releaseWakeLock();
    void this.audioContext?.close();
    this.audioContext = null;
  }

  async requestWakeLock(): Promise<void> {
    this.shouldHoldWakeLock = true;
    if (!this.settings.wakeLockEnabled()) {
      await this.releaseWakeLock();
      return;
    }

    const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wakeLock) {
      this.wakeLockState.set('unavailable');
      return;
    }

    if (this.wakeLockSentinel && !this.wakeLockSentinel.released) {
      this.wakeLockState.set('active');
      return;
    }

    try {
      const sentinel = await wakeLock.request('screen');
      this.wakeLockSentinel = sentinel;
      this.wakeLockSentinel.addEventListener('release', this.handleWakeLockRelease);
      this.wakeLockState.set('active');
    } catch {
      this.wakeLockSentinel = null;
      this.wakeLockState.set('unavailable');
    }
  }

  async releaseWakeLock(): Promise<void> {
    this.shouldHoldWakeLock = false;
    const sentinel = this.wakeLockSentinel;
    this.wakeLockSentinel = null;

    if (!sentinel || sentinel.released) {
      this.wakeLockState.set(supportsWakeLock() ? 'inactive' : 'unavailable');
      return;
    }

    sentinel.removeEventListener('release', this.handleWakeLockRelease);
    try {
      await sentinel.release();
    } finally {
      this.wakeLockState.set(supportsWakeLock() ? 'inactive' : 'unavailable');
    }
  }

  handleCue(event: WorkoutCueEvent): void {
    switch (event.kind) {
      case 'stepStart':
        this.playStepStart(event.step);
        this.vibrateStepStart(event.step);
        break;
      case 'periodEnd':
        this.playPeriodEnd(event.step);
        this.vibrateStepStart(event.step);
        break;
      case 'warning':
        this.playWarning();
        break;
      case 'complete':
        this.playComplete();
        this.vibrateComplete();
        break;
    }
  }

  private playStepStart(step: WorkoutStep | null): void {
    if (!this.settings.soundEnabled()) {
      return;
    }

    const frequency = step?.type === 'rest' ? 440 : step?.type === 'warmup' || step?.type === 'cooldown' ? 660 : 880;
    void this.playTone(frequency, 0.12);
  }

  private playWarning(): void {
    if (!this.settings.soundEnabled()) {
      return;
    }

    void this.playTone(1200, 0.08);
  }

  private playPeriodEnd(step: WorkoutStep | null): void {
    if (!this.settings.soundEnabled()) {
      return;
    }

    const baseFrequency = step?.type === 'rest' ? 720 : step?.type === 'warmup' || step?.type === 'cooldown' ? 840 : 960;
    void this.playSequence([
      [baseFrequency, 0, 0.06],
      [baseFrequency, 130, 0.06],
      [baseFrequency - 120, 280, 0.22]
    ]);
  }

  private playComplete(): void {
    if (!this.settings.soundEnabled()) {
      return;
    }

    void this.playSequence([
      [660, 0, 0.12],
      [880, 120, 0.12],
      [1040, 260, 0.24]
    ]);
  }

  private vibrateStepStart(step: WorkoutStep | null): void {
    if (!this.settings.vibrationEnabled() || !supportsVibration()) {
      return;
    }

    navigator.vibrate(step?.type === 'rest' ? [80, 80, 80] : [90]);
  }

  private vibrateComplete(): void {
    if (!this.settings.vibrationEnabled() || !supportsVibration()) {
      return;
    }

    navigator.vibrate([180, 80, 180, 80, 260]);
  }

  private async playTone(frequency: number, durationSeconds: number): Promise<void> {
    const context = await this.audio();
    if (!context) {
      return;
    }

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSeconds);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + durationSeconds + 0.02);
  }

  private async playSequence(
    sequence: readonly (readonly [frequency: number, delayMs: number, durationSeconds: number])[]
  ): Promise<void> {
    for (const [frequency, delayMs, durationSeconds] of sequence) {
      globalThis.setTimeout(() => void this.playTone(frequency, durationSeconds), delayMs);
    }
  }

  private async audio(): Promise<AudioContext | null> {
    if (typeof AudioContext === 'undefined') {
      return null;
    }

    this.audioContext ??= new AudioContext();
    if (this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch {
        return null;
      }
    }

    return this.audioContext;
  }
}

function supportsWakeLock(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithWakeLock).wakeLock);
}

function supportsVibration(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}
