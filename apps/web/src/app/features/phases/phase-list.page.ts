import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Phase } from '../../shared/models/programme.models';
import { ProgrammeStore } from '../../shared/stores/programme.store';
import { phaseCoveredWeeks } from '../../shared/utils/display-helpers';

@Component({
  standalone: true,
  selector: 'app-phase-list-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page stack">
      <article class="hero-card stack">
        <p class="eyebrow">Phase list</p>
        <h1 class="page-title">Choose a phase and jump directly into a week.</h1>
        <p class="lede">
          Each imported phase stays intact and reads from the same validated JSON files that power the data tooling in the repo.
        </p>
      </article>

      <section class="card-grid">
        @for (phase of phases(); track phase.phaseId) {
          <article class="surface-card phase-card stack">
            <div class="stack">
              <p class="eyebrow">{{ phase.phaseId }}</p>
              <h2 class="section-title">{{ phase.phaseName }}</h2>
              @if (phase.notes) {
                <p class="section-copy">{{ phase.notes }}</p>
              }
            </div>

            <div class="pill-row">
              <span class="pill">{{ coveredWeeks(phase) }} weeks</span>
              <span class="pill">{{ dayCount(phase) }} days</span>
            </div>

            <div class="stack">
              @for (week of phase.weeks; track week.weekNumber) {
                <a class="secondary-link" [routerLink]="['/phases', phase.phaseId, 'weeks', week.weekNumber]">
                  {{ week.label }}
                </a>
              }
            </div>
          </article>
        }
      </section>
    </section>
  `,
  styles: `
    .phase-card {
      align-content: start;
      border-left: 3px solid var(--accent);
    }
  `
})
export class PhaseListPageComponent {
  private readonly programmeStore = inject(ProgrammeStore);

  protected readonly phases = computed(() => this.programmeStore.phases());

  protected dayCount(phase: Phase): number {
    return phase.weeks.reduce((sum, week) => sum + week.days.length, 0);
  }

  protected coveredWeeks(phase: Phase): number {
    return phaseCoveredWeeks(phase);
  }
}
