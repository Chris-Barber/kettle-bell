import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Phase } from '../../shared/models/programme.models';
import { ExerciseStore } from '../../shared/stores/exercise.store';
import { ProgrammeStore } from '../../shared/stores/programme.store';
import { phaseCoveredWeeks } from '../../shared/utils/display-helpers';

interface PhaseSummary {
  readonly phase: Phase;
  readonly weekCount: number;
  readonly dayCount: number;
  readonly estimatedMinutes: number;
  readonly averageSessionLength: string;
  readonly firstWeekNumber: number;
  readonly firstDayId: string | null;
  readonly firstDayName: string | null;
}

type RouteSegments = readonly (string | number)[];

@Component({
  standalone: true,
  selector: 'app-programme-overview-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page overview">
      <article class="hero-card overview__hero">
        <div class="overview__hero-copy stack">
          <p class="eyebrow">Kettlebell training library</p>
          <h1 class="page-title">A full year of kettlebell programming, organised for fast daily decisions.</h1>
          <p class="lede">
            Review the full training calendar, open the latest phase in seconds, and move from high-level planning to a single session with the coaching notes, timing, and exercise detail already in place.
          </p>

          <div class="overview__actions">
            <a class="action-link" routerLink="/phases">Explore all phases</a>
            @if (latestPhaseRoute(); as route) {
              <a class="secondary-link" [routerLink]="route">Open latest phase</a>
            }
          </div>

          <div class="pill-row">
            @for (equipmentItem of equipment(); track equipmentItem) {
              <span class="pill">{{ equipmentItem }}</span>
            }
          </div>
        </div>

        <div class="overview__hero-rail">
          <figure class="overview__hero-image-frame">
            <img class="overview__hero-image" src="/images/kb.png" alt="Decorative kettlebell" />
          </figure>

          <aside class="overview__spotlight">
            <p class="eyebrow">Phase spotlight</p>
            @if (latestPhaseSummary(); as summary) {
              <h2 class="overview__spotlight-title">{{ summary.phase.phaseName }}</h2>
              <p class="section-copy">
                {{ summary.phase.notes || 'Structured weekly progression with session detail ready for browsing and training.' }}
              </p>

              <div class="overview__spotlight-grid">
                <article class="overview__spotlight-tile">
                  <strong>{{ summary.weekCount }}</strong>
                  <span>Weeks in phase</span>
                </article>
                <article class="overview__spotlight-tile">
                  <strong>{{ summary.dayCount }}</strong>
                  <span>Scheduled sessions</span>
                </article>
                <article class="overview__spotlight-tile">
                  <strong>{{ summary.averageSessionLength }}</strong>
                  <span>Average session</span>
                </article>
                <article class="overview__spotlight-tile">
                  <strong>{{ totalEstimatedHours() }}</strong>
                  <span>Planned hours</span>
                </article>
              </div>

              <div class="overview__spotlight-actions">
                @if (latestWorkoutRoute(); as route) {
                  <a class="action-link" [routerLink]="route">Start {{ summary.firstDayName || 'opening session' }}</a>
                }
                @if (latestPhaseRoute(); as route) {
                  <a class="secondary-link" [routerLink]="route">Review first week</a>
                }
              </div>
            }
          </aside>
        </div>
      </article>

      <div class="metric-grid overview__metrics">
        <article class="metric-tile">
          <strong>{{ phases().length }}</strong>
          <span>Programme phases</span>
        </article>
        <article class="metric-tile">
          <strong>{{ programmeStore.totalWeeks() }}</strong>
          <span>Total weeks</span>
        </article>
        <article class="metric-tile">
          <strong>{{ programmeStore.totalDays() }}</strong>
          <span>Training sessions</span>
        </article>
        <article class="metric-tile">
          <strong>{{ exerciseStore.exerciseCount() }}</strong>
          <span>Exercises in library</span>
        </article>
      </div>

      <section class="overview__insight-grid">
        <article class="surface-card stack">
          <p class="eyebrow">Built for planning</p>
          <h2 class="section-title">Everything needed to choose the next session is already attached to the programme.</h2>
          <p class="section-copy">
            Phase notes, weekly structure, session summaries, warm-up guidance, block timing, and coaching cues all stay connected so the app can function as a practical training reference instead of a loose file browser.
          </p>
          <ul class="overview__bullet-list">
            <li>Open any phase and move straight into the relevant week.</li>
            <li>Inspect day structure before training, including warm-up, cooldown, and work blocks.</li>
            <li>Use step previews and workout routes when you want a more guided session flow.</li>
          </ul>
        </article>

        <article class="surface-card stack">
          <p class="eyebrow">Training formats</p>
          <h2 class="section-title">The programme already covers the main session styles used across the training year.</h2>
          <p class="section-copy">
            Mixed-format programming is surfaced directly from the imported plan, so interval work, density blocks, and structured strength sessions can all be navigated from one consistent interface.
          </p>
          <div class="pill-row">
            @for (label of blockTypeLabels(); track label) {
              <span class="pill">{{ label }}</span>
            }
          </div>
        </article>
      </section>

      <article class="surface-card stack">
        <div class="overview__section-head">
          <div class="stack overview__section-copy-block">
            <p class="eyebrow">Programme coverage</p>
            <h2 class="section-title">Browse each phase as its own focused training block.</h2>
            <p class="section-copy">
              Each phase card keeps the training emphasis visible while surfacing how much content is ready to open right now.
            </p>
          </div>
          <a class="secondary-link overview__section-link" routerLink="/phases">View phase list</a>
        </div>

        <div class="overview__phase-grid">
          @for (summary of phaseSummaries(); track summary.phase.phaseId) {
            <article class="overview__phase-card">
              <div class="stack">
                <p class="eyebrow">{{ summary.phase.phaseId }}</p>
                <h3 class="overview__phase-title">{{ summary.phase.phaseName }}</h3>
                <p class="section-copy">
                  {{ summary.phase.notes || 'Structured weekly progression with clearly defined training days.' }}
                </p>
              </div>

              <dl class="overview__phase-stats">
                <div>
                  <dt>Weeks</dt>
                  <dd>{{ summary.weekCount }}</dd>
                </div>
                <div>
                  <dt>Sessions</dt>
                  <dd>{{ summary.dayCount }}</dd>
                </div>
                <div>
                  <dt>Average length</dt>
                  <dd>{{ summary.averageSessionLength }}</dd>
                </div>
              </dl>

              <a
                class="secondary-link overview__phase-link"
                [routerLink]="['/phases', summary.phase.phaseId, 'weeks', summary.firstWeekNumber]"
              >
                Open {{ summary.phase.phaseName }}
              </a>
            </article>
          }
        </div>
      </article>
    </section>
  `,
  styles: `
    .overview {
      gap: 1rem;
    }

    .overview__hero {
      display: grid;
      gap: 1rem;
      overflow: hidden;
    }

    .overview__hero-rail {
      display: grid;
      gap: 0.9rem;
      align-content: start;
    }

    .overview__hero-copy,
    .overview__hero-rail,
    .overview__spotlight,
    .overview__section-copy-block {
      min-width: 0;
    }

    .overview__hero-image-frame {
      margin: 0;
      display: grid;
      place-items: center;
      padding: 0.85rem 0.85rem 0 0.85rem;
      border-radius: 0.9rem;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background:
        radial-gradient(circle at 50% 18%, color-mix(in srgb, var(--accent-2) 24%, transparent), transparent 42%),
        radial-gradient(circle at 24% 72%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 34%),
        rgba(8, 10, 14, 0.44);
      overflow: hidden;
    }

    .overview__hero-image {
      display: block;
      width: min(100%, 18rem);
      max-height: 19rem;
      object-fit: contain;
      object-position: center bottom;
      filter: drop-shadow(0 1.2rem 1.5rem rgba(0, 0, 0, 0.4));
    }

    .overview__spotlight {
      display: grid;
      gap: 0.9rem;
      padding: 1rem;
      border-radius: 0.75rem;
      border: 1px solid color-mix(in srgb, var(--accent) 26%, transparent);
      background:
        linear-gradient(160deg, color-mix(in srgb, var(--accent) 14%, transparent), color-mix(in srgb, var(--accent-2) 8%, transparent) 42%, rgba(15, 17, 21, 0.55)),
        rgba(10, 12, 16, 0.66);
    }

    .overview__spotlight-title,
    .overview__phase-title {
      font-family: var(--font-display);
      font-size: 1.3rem;
      line-height: 1.1;
      font-weight: 800;
    }

    .overview__spotlight-grid,
    .overview__phase-grid,
    .overview__insight-grid {
      display: grid;
      gap: 0.75rem;
    }

    .overview__spotlight-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .overview__spotlight-tile,
    .overview__phase-card {
      border-radius: 0.75rem;
      border: 1px solid var(--border-soft);
      background: rgba(255, 255, 255, 0.04);
    }

    .overview__spotlight-tile {
      padding: 0.85rem;
    }

    .overview__spotlight-tile strong {
      display: block;
      font-size: 1.35rem;
      line-height: 1;
      color: var(--accent);
    }

    .overview__spotlight-tile span {
      display: block;
      margin-top: 0.35rem;
      color: var(--text-muted);
      font-size: 0.82rem;
    }

    .overview__actions {
      display: grid;
      gap: 0.75rem;
    }

    .overview__spotlight-actions {
      display: grid;
      gap: 0.65rem;
    }

    .overview__metrics {
      margin-top: 0.1rem;
    }

    .overview__bullet-list {
      display: grid;
      gap: 0.65rem;
      color: var(--text-soft);
      line-height: 1.45;
      list-style: none;
    }

    .overview__bullet-list li {
      position: relative;
      padding-left: 1rem;
    }

    .overview__bullet-list li::before {
      content: '';
      position: absolute;
      top: 0.52rem;
      left: 0;
      width: 0.45rem;
      height: 0.45rem;
      border-radius: 999px;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      box-shadow: 0 0 0 0.2rem color-mix(in srgb, var(--accent) 16%, transparent);
    }

    .overview__section-head {
      display: grid;
      gap: 1rem;
      align-items: start;
    }

    .overview__section-link {
      width: 100%;
    }

    .overview__phase-grid {
      grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
    }

    .overview__phase-card {
      display: grid;
      gap: 1rem;
      padding: 1rem;
    }

    .overview__phase-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.75rem;
      padding: 0.9rem;
      border-radius: 0.7rem;
      background: rgba(0, 0, 0, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.06);
    }

    .overview__phase-stats div {
      min-width: 0;
    }

    .overview__phase-stats dt {
      color: var(--text-muted);
      font-size: 0.72rem;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .overview__phase-stats dd {
      margin: 0.28rem 0 0;
      font-size: 1rem;
      font-weight: 800;
      color: var(--text-strong);
    }

    .overview__phase-link {
      width: 100%;
    }

    @media (min-width: 40rem) {
      .overview__actions {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .overview__spotlight-actions {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (min-width: 64rem) {
      .overview__hero {
        grid-template-columns: minmax(0, 1.7fr) minmax(18rem, 1fr);
        align-items: stretch;
      }

      .overview__hero-image-frame {
        justify-items: end;
      }

      .overview__insight-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .overview__section-head {
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
      }

      .overview__section-link {
        width: auto;
      }
    }

  `
})
export class ProgrammeOverviewPageComponent {
  protected readonly programmeStore = inject(ProgrammeStore);
  protected readonly exerciseStore = inject(ExerciseStore);

  protected readonly equipment = computed(() => this.programmeStore.programme()?.equipment ?? []);
  protected readonly phases = computed(() => this.programmeStore.phases());
  protected readonly phaseSummaries = computed<readonly PhaseSummary[]>(() => this.phases().map((phase) => {
    const weekCount = phaseCoveredWeeks(phase);
    const dayCount = phase.weeks.reduce((sum, week) => sum + week.days.length, 0);
    const estimatedMinutes = phase.weeks.reduce(
      (phaseTotal, week) => phaseTotal + week.days.reduce((weekTotal, day) => weekTotal + (day.estimatedMinutes ?? 0), 0),
      0
    );
    const firstWeek = phase.weeks[0];
    const firstDay = firstWeek?.days[0];

    return {
      phase,
      weekCount,
      dayCount,
      estimatedMinutes,
      averageSessionLength: dayCount > 0 ? formatMinutes(Math.round(estimatedMinutes / dayCount)) : 'Varies',
      firstWeekNumber: firstWeek?.weekNumber ?? 1,
      firstDayId: firstDay?.dayId ?? null,
      firstDayName: firstDay?.dayName ?? null
    };
  }));
  protected readonly latestPhaseSummary = computed(() => {
    const phaseSummaries = this.phaseSummaries();
    return phaseSummaries.length > 0 ? phaseSummaries[phaseSummaries.length - 1] : null;
  });
  protected readonly latestPhaseRoute = computed<RouteSegments | null>(() => {
    const summary = this.latestPhaseSummary();
    return summary ? ['/phases', summary.phase.phaseId, 'weeks', summary.firstWeekNumber] : null;
  });
  protected readonly latestWorkoutRoute = computed<RouteSegments | null>(() => {
    const summary = this.latestPhaseSummary();

    if (!summary?.firstDayId) {
      return null;
    }

    return [
      '/phases',
      summary.phase.phaseId,
      'weeks',
      summary.firstWeekNumber,
      'days',
      summary.firstDayId,
      'workout'
    ];
  });
  protected readonly totalEstimatedHours = computed(() => {
    const totalMinutes = this.phaseSummaries().reduce((sum, summary) => sum + summary.estimatedMinutes, 0);
    return formatHours(totalMinutes);
  });
  protected readonly blockTypeLabels = computed(() => {
    const labels = new Set<string>();

    for (const phase of this.phases()) {
      for (const week of phase.weeks) {
        for (const day of week.days) {
          for (const block of day.blocks) {
            labels.add(formatBlockType(block.type));
          }
        }
      }
    }

    return Array.from(labels).sort((left, right) => left.localeCompare(right));
  });
}

function formatMinutes(minutes: number): string {
  return `${minutes} min`;
}

function formatHours(totalMinutes: number): string {
  if (totalMinutes <= 0) {
    return '0 h';
  }

  const hours = totalMinutes / 60;
  return `${hours.toFixed(1).replace(/\.0$/, '')} h`;
}

function formatBlockType(type: string): string {
  const labels: Record<string, string> = {
    amrap: 'AMRAP',
    circuit: 'Circuit',
    continuousBlock: 'Continuous block',
    emom: 'EMOM',
    forTime: 'For time',
    rest: 'Rest block',
    superset: 'Superset',
    tabata: 'Tabata'
  };

  return labels[type] ?? type;
}
