# Kettlebell Programme App

This repository is the starting point for a personal kettlebell training web app.

The current phase is data modelling, not app development. The goal of this phase is to turn coach-written plain text programme notes into a clean, structured JSON model that can later power an Angular web app, a workout player, timers, media support, and eventually a .NET API.

## Current Scope

- Preserve original notes in `data/raw-notes`.
- Convert programme content into structured JSON in `data/programmes`.
- Generate matching Markdown reference files beside each programme JSON file.
- Extract exercises into a deduplicated catalogue in `data/exercises`.
- Define and enforce JSON schemas in `data/schemas`.
- Maintain examples in `data/examples` to prove the model before app work begins.

## How Raw Notes Become Structured Data

1. Place the original coach-written notes in `data/raw-notes` without editing them.
2. Convert one phase at a time into structured programme JSON files in `data/programmes`.
3. Generate a matching `.programme.md` reference file for each imported programme JSON file.
4. Break each training day into explicit workout blocks such as `superset`, `circuit`, `emom`, or `rest`.
5. Record warm-up, cooldown, coaching notes, intensity, and scaling notes directly in programme data.
6. Validate each JSON file against the schemas in `data/schemas`.

## How Exercises Become a Catalogue

1. Extract exercise names from programme files during import or manual conversion.
2. Deduplicate similar names and record aliases.
3. Store reusable metadata such as movement patterns, equipment, body regions, difficulty, coaching cues, common mistakes, and media links.
4. Keep catalogue entries stable so programme files can reference `exerciseId` values consistently.

## Future App Workflow

The intended app flow is:

1. Select a programme and training day.
2. Start a workout session.
3. Step through warm-up, blocks, exercise intervals, and rest periods.
4. Show the current exercise, remaining time, and upcoming transition.
5. Later add exercise images, GIFs, or videos.
6. Eventually back the app with a .NET API once the JSON model is stable.

## Repository Layout

- `data/`: raw notes, structured data, generated programme references, schemas, and examples.
- `docs/`: modelling decisions, workflow notes, and roadmap.
- `tools/`: future importer and validator utilities.
- `apps/web/`: future Angular frontend.
- `api/`: future .NET backend.

## NPM Scripts

- `npm run validate:data`: placeholder for schema validation over programme and exercise JSON.
- `npm run lint:data`: placeholder for structural and naming checks over data files.
- `npm run generate:programme-markdown`: regenerate deterministic Markdown references from `data/programmes/*.programme.json`.

No dependencies are installed yet by design. The repository is intentionally minimal until the data model is proven.