import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Day } from '../models/programme.models';
import { formatMinutes } from '../utils/display-helpers';

@Component({
  selector: 'app-day-card',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="surface-card day-card">
      <div class="day-card__copy">
        <p class="eyebrow">{{ weekLabel() }}</p>
        <h3 class="section-title">{{ day().dayName }}</h3>
        <p class="section-copy">
          {{ day().intensity ?? 'Self-paced session' }} · {{ formatMinutes(day().estimatedMinutes) }}
        </p>
      </div>

      <div class="pill-row">
        @if (day().warmup) {
          <span class="pill">Warm-up</span>
        }

        @if (day().cooldown) {
          <span class="pill">Cooldown</span>
        }

        <span class="pill">{{ day().blocks.length }} blocks</span>
      </div>

      <div class="day-card__actions">
        <a
          class="action-link"
          [routerLink]="['/phases', phaseId(), 'weeks', weekNumber(), 'days', day().dayId]"
        >
          Day detail
        </a>
        <a
          class="secondary-link"
          [routerLink]="['/phases', phaseId(), 'weeks', weekNumber(), 'days', day().dayId, 'steps']"
        >
          Step preview
        </a>
      </div>
    </article>
  `,
  styles: `
    .day-card {
      display: grid;
      gap: 0.9rem;
      align-content: start;
      border-left: 3px solid var(--accent);
    }

    .day-card__copy {
      display: grid;
      gap: 0.45rem;
    }

    .day-card__actions {
      display: grid;
      gap: 0.75rem;
    }

    @media (min-width: 40rem) {
      .day-card__actions {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `
})
export class DayCardComponent {
  readonly day = input.required<Day>();
  readonly phaseId = input.required<string>();
  readonly weekNumber = input.required<number>();
  readonly weekLabel = input.required<string>();
  protected readonly formatMinutes = formatMinutes;
}
