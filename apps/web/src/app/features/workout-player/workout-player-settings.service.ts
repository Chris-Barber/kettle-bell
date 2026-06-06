import { Injectable, signal } from '@angular/core';

interface StoredWorkoutPlayerSettings {
  readonly soundEnabled?: boolean;
  readonly vibrationEnabled?: boolean;
  readonly wakeLockEnabled?: boolean;
}

const STORAGE_KEY = 'kettlebell.workoutPlayer.settings';
const DEFAULT_SETTINGS: Required<StoredWorkoutPlayerSettings> = {
  soundEnabled: true,
  vibrationEnabled: true,
  wakeLockEnabled: true
};

@Injectable({ providedIn: 'root' })
export class WorkoutPlayerSettingsService {
  readonly soundEnabled = signal(DEFAULT_SETTINGS.soundEnabled);
  readonly vibrationEnabled = signal(DEFAULT_SETTINGS.vibrationEnabled);
  readonly wakeLockEnabled = signal(DEFAULT_SETTINGS.wakeLockEnabled);

  constructor() {
    const storedSettings = readStoredSettings();
    this.soundEnabled.set(storedSettings.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled);
    this.vibrationEnabled.set(storedSettings.vibrationEnabled ?? DEFAULT_SETTINGS.vibrationEnabled);
    this.wakeLockEnabled.set(storedSettings.wakeLockEnabled ?? DEFAULT_SETTINGS.wakeLockEnabled);
  }

  setSoundEnabled(value: boolean): void {
    this.soundEnabled.set(value);
    this.persist();
  }

  setVibrationEnabled(value: boolean): void {
    this.vibrationEnabled.set(value);
    this.persist();
  }

  setWakeLockEnabled(value: boolean): void {
    this.wakeLockEnabled.set(value);
    this.persist();
  }

  private persist(): void {
    const storage = browserStorage();
    if (!storage) {
      return;
    }

    storage.setItem(STORAGE_KEY, JSON.stringify({
      soundEnabled: this.soundEnabled(),
      vibrationEnabled: this.vibrationEnabled(),
      wakeLockEnabled: this.wakeLockEnabled()
    }));
  }
}

function readStoredSettings(): StoredWorkoutPlayerSettings {
  const storage = browserStorage();
  if (!storage) {
    return {};
  }

  const rawValue = storage.getItem(STORAGE_KEY);
  if (!rawValue) {
    return {};
  }

  try {
    const parsed = JSON.parse(rawValue) as StoredWorkoutPlayerSettings;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function browserStorage(): Storage | null {
  return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
}
