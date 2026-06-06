# Programme Data Model

The programme model is designed for readability first, then validation, then app playback.

## Shape

- A programme contains one or more phases.
- A phase contains one or more weeks.
- A week contains one or more training days.
- A day contains session metadata plus explicit workout blocks.

## Core Fields

- `programmeId`: stable machine-readable identifier.
- `programmeName`: human-readable title.
- `programmeType`: optional high-level label such as `Full Body Kettlebell + Bodyweight`.
- `equipment`: optional programme-level equipment summary.
- `phases`: ordered training phases.

## Day Fields

Each day is the smallest unit needed by the future workout player.

- `dayId`
- `dayName`
- `estimatedMinutes`
- `intensity`
- `sourceLinks`
- `sessionSummary`
- `warmup`
- `cooldown`
- `blocks`
- `scalingNotes`
- `coachingNotes`

Warm-up and cooldown are represented as lightweight segments with `durationMinutes` and note arrays. This keeps the model simple while still supporting future playback and richer instructions later.

`sourceLinks` preserves original coach references such as YouTube videos or web pages without coupling the programme model to a media system.

`sessionSummary` preserves the structured time table from the source notes. Each entry keeps the original text in `durationText` and can optionally include a numeric `durationMinutes` when the value is a single usable number.

## Why Phases And Weeks Exist Already

Even though the first example contains only one day, phases and weeks are already part of the model so the data shape does not need to change once more source material is imported.

## Design Principles

- Keep identifiers stable.
- Keep the structure explicit rather than inferred.
- Prefer arrays over freeform blobs so ordering is preserved.
- Keep data app-ready without coupling it to Angular components or database tables.

## Exercise References

Programme blocks should continue to reference exercises by stable `exerciseId`. Those IDs are now resolved against the master catalogue at `data/exercises/exercises.json`.

The phase-specific exercise files remain useful as import history, but they are no longer treated as the long-term source of truth for validation or app reads.