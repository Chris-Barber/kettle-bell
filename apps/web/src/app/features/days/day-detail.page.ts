import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BlockCardComponent } from '../../shared/components/block-card.component';
import { SourceLink } from '../../shared/models/programme.models';
import { ProgrammeStore } from '../../shared/stores/programme.store';
import { formatMinutes, formatPhaseWeekDay } from '../../shared/utils/display-helpers';

@Component({
  standalone: true,
  selector: 'app-day-detail-page',
  imports: [RouterLink, BlockCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (day(); as resolvedDay) {
      <section class="page stack">
        <article class="hero-card stack">
          <p class="eyebrow">Day detail</p>
          <h1 class="page-title">{{ resolvedDay.dayName }}</h1>
          <p class="lede">{{ formatPhaseWeekDay(resolvedDay, phase()?.phaseName ?? 'Phase', week()?.label ?? 'Week') }}</p>

          <div class="pill-row">
            <span class="pill">{{ formatMinutes(resolvedDay.estimatedMinutes) }}</span>
            @if (resolvedDay.intensity) {
              <span class="pill">{{ resolvedDay.intensity }}</span>
            }
            <span class="pill">{{ resolvedDay.blocks.length }} blocks</span>
          </div>

          <div class="day-detail__actions">
            <a class="secondary-link" [routerLink]="['/phases', phaseId(), 'weeks', weekNumberValue()]">Back to week</a>
            <a class="action-link" [routerLink]="['/phases', phaseId(), 'weeks', weekNumberValue(), 'days', resolvedDay.dayId, 'workout']">
              Start Workout
            </a>
            <a class="action-link" [routerLink]="['/phases', phaseId(), 'weeks', weekNumberValue(), 'days', resolvedDay.dayId, 'steps']">
              Open step preview
            </a>
          </div>
        </article>

        @if (resolvedDay.sourceLinks?.length) {
          <article class="surface-card stack">
            <h2 class="section-title">Source links</h2>
            <div class="stack">
              @for (link of resolvedDay.sourceLinks; track link.url) {
                <a class="secondary-link source-link" [href]="link.url" target="_blank" rel="noreferrer">
                  @if (isYoutubeLink(link)) {
                    <svg class="source-link__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path
                        d="M21.6 7.2a3 3 0 0 0-2.1-2.1C17.7 4.6 12 4.6 12 4.6s-5.7 0-7.5.5a3 3 0 0 0-2.1 2.1C2 9 2 12 2 12s0 3 .4 4.8a3 3 0 0 0 2.1 2.1c1.8.5 7.5.5 7.5.5s5.7 0 7.5-.5a3 3 0 0 0 2.1-2.1C22 15 22 12 22 12s0-3-.4-4.8Z"
                      />
                      <path class="source-link__icon-play" d="m10 15.3 5.2-3.3L10 8.7v6.6Z" />
                    </svg>
                  }
                  <span>{{ link.label }}</span>
                </a>
              }
            </div>
          </article>
        }

        <section class="card-grid day-detail__summary-grid">
          @if (resolvedDay.warmup) {
            <article class="surface-card stack">
              <h2 class="section-title">Warm-up</h2>
              <p class="subtle">{{ formatMinutes(resolvedDay.warmup.durationMinutes) }}</p>
              <ul class="stack">
                @for (note of resolvedDay.warmup.notes; track note) {
                  <li>{{ note }}</li>
                }
              </ul>
            </article>
          }

          @if (resolvedDay.cooldown) {
            <article class="surface-card stack">
              <h2 class="section-title">Cooldown</h2>
              <p class="subtle">{{ formatMinutes(resolvedDay.cooldown.durationMinutes) }}</p>
              <ul class="stack">
                @for (note of resolvedDay.cooldown.notes; track note) {
                  <li>{{ note }}</li>
                }
              </ul>
            </article>
          }
        </section>

        @if (resolvedDay.sessionSummary?.length) {
          <article class="surface-card stack">
            <h2 class="section-title">Session summary</h2>
            <ul class="stack">
              @for (entry of resolvedDay.sessionSummary; track entry.label + entry.durationText) {
                <li class="day-detail__row">
                  <strong>{{ entry.label }}</strong>
                  <span class="subtle">{{ entry.durationText }}</span>
                </li>
              }
            </ul>
          </article>
        }

        <section class="stack">
          <div class="stack">
            <p class="eyebrow">Blocks</p>
            @for (block of resolvedDay.blocks; track block.id) {
              <app-block-card [block]="block" />
            }
          </div>
        </section>

        @if (resolvedDay.coachingNotes?.length || resolvedDay.scalingNotes?.length) {
          <section class="card-grid day-detail__summary-grid">
            @if (resolvedDay.coachingNotes?.length) {
              <article class="surface-card stack">
                <h2 class="section-title">Coaching notes</h2>
                <ul class="stack">
                  @for (note of resolvedDay.coachingNotes; track note) {
                    <li>{{ note }}</li>
                  }
                </ul>
              </article>
            }

            @if (resolvedDay.scalingNotes?.length) {
              <article class="surface-card stack">
                <h2 class="section-title">Scaling notes</h2>
                <ul class="stack">
                  @for (note of resolvedDay.scalingNotes; track note) {
                    <li>{{ note }}</li>
                  }
                </ul>
              </article>
            }
          </section>
        }
      </section>
    } @else {
      <article class="surface-card stack">
        <p class="eyebrow">Day detail</p>
        <h1 class="section-title">That day could not be found.</h1>
        <a class="secondary-link" routerLink="/phases">Return to phase list</a>
      </article>
    }
  `,
  styles: `
    .day-detail__actions {
      display: grid;
      gap: 0.75rem;
    }

    .day-detail__row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      padding: 0.65rem 0;
      border-top: 1px solid var(--border-soft);
    }

    .source-link {
      justify-content: flex-start;
      gap: 0.65rem;
      text-align: left;
    }

    .source-link__icon {
      flex: 0 0 auto;
      width: 1.55rem;
      height: 1.55rem;
      color: #ff0033;
      filter: drop-shadow(0 0.35rem 0.7rem rgba(255, 0, 51, 0.25));
    }

    .source-link__icon path {
      fill: currentColor;
    }

    .source-link__icon .source-link__icon-play {
      fill: #ffffff;
    }

    @media (min-width: 40rem) {
      .day-detail__actions,
      .day-detail__summary-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `
})
export class DayDetailPageComponent {
  private readonly programmeStore = inject(ProgrammeStore);

  readonly phaseId = input.required<string>();
  readonly weekNumber = input.required<string>();
  readonly dayId = input.required<string>();

  protected readonly formatMinutes = formatMinutes;
  protected readonly formatPhaseWeekDay = formatPhaseWeekDay;
  protected readonly weekNumberValue = computed(() => Number.parseInt(this.weekNumber(), 10));
  protected readonly phase = computed(() => this.programmeStore.phaseById(this.phaseId()));
  protected readonly week = computed(() => this.programmeStore.weekById(this.phaseId(), this.weekNumberValue()));
  protected readonly day = computed(() => this.programmeStore.dayById(this.phaseId(), this.weekNumberValue(), this.dayId()));

  protected isYoutubeLink(link: SourceLink): boolean {
    return link.type.toLowerCase() === 'youtube' || /(?:youtube\.com|youtu\.be)/iu.test(link.url);
  }
}
