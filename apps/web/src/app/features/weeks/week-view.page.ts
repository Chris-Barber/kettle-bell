import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { DayCardComponent } from '../../shared/components/day-card.component';
import { ProgrammeStore } from '../../shared/stores/programme.store';

@Component({
  standalone: true,
  selector: 'app-week-view-page',
  imports: [RouterLink, DayCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (week(); as resolvedWeek) {
      <section class="page stack">
        <article class="hero-card stack">
          <p class="eyebrow">{{ phase()?.phaseName }}</p>
          <h1 class="page-title">{{ resolvedWeek.label }}</h1>
          <p class="lede">{{ resolvedWeek.days.length }} day cards ready for detail and step preview.</p>
          <div class="pill-row">
            <a class="secondary-link" routerLink="/phases">Back to phases</a>
          </div>
        </article>

        <section class="card-grid">
          @for (day of resolvedWeek.days; track day.dayId) {
            <app-day-card
              [day]="day"
              [phaseId]="phaseId()"
              [weekNumber]="weekNumberValue()"
              [weekLabel]="resolvedWeek.label"
            />
          }
        </section>
      </section>
    } @else {
      <article class="surface-card stack">
        <p class="eyebrow">Week view</p>
        <h1 class="section-title">That week could not be found.</h1>
        <a class="secondary-link" routerLink="/phases">Return to phase list</a>
      </article>
    }
  `
})
export class WeekViewPageComponent {
  private readonly programmeStore = inject(ProgrammeStore);

  readonly phaseId = input.required<string>();
  readonly weekNumber = input.required<string>();

  protected readonly weekNumberValue = computed(() => Number.parseInt(this.weekNumber(), 10));
  protected readonly phase = computed(() => this.programmeStore.phaseById(this.phaseId()));
  protected readonly week = computed(() => this.programmeStore.weekById(this.phaseId(), this.weekNumberValue()));
}