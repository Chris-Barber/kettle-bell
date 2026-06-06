import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ExerciseStore } from './shared/stores/exercise.store';
import { ProgrammeStore } from './shared/stores/programme.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  private readonly programmeStore = inject(ProgrammeStore);
  private readonly exerciseStore = inject(ExerciseStore);

  protected readonly navItems = [
    { label: 'Overview', href: '/' },
    { label: 'Phases', href: '/phases' }
  ] as const;

  protected readonly isLoading = computed(
    () => this.programmeStore.isLoading() || this.exerciseStore.isLoading()
  );

  protected readonly programmeError = computed(() => this.programmeStore.error());
  protected readonly exerciseError = computed(() => this.exerciseStore.error());

  constructor() {
    void this.programmeStore.load();
    void this.exerciseStore.load();
  }
}
