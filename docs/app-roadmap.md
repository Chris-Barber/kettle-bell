# App Roadmap

This roadmap keeps delivery sequenced around stable data.

## Phase 1: Data Modelling

- Capture raw notes.
- Define schemas.
- Create representative examples.
- Prove the import workflow.

## Phase 2: Data Tooling

- Add JSON schema validation.
- Add data linting and reference checks.
- Build lightweight importer helpers.
- Build a workout step generator that converts a day into linear timer steps.
- Generate and validate one deterministic step file for every imported workout day.

## Phase 3: Angular Web App

- Scaffold `apps/web` as an Angular app.
- Load programme JSON locally.
- Browse phases, weeks, and days.
- Start a local workout session with generated timer steps, basic playback controls, wake lock, sound cues, and vibration cues.
- Add installable PWA shell and first-load offline caching for app assets and local JSON.

## Phase 4: PWA And Media

- Make the web app mobile-first.
- Add richer timer UX, rest transitions, completion feedback, and local-only workout history.
- Add exercise images, GIFs, and video links.

## Phase 5: API And Persistence

- Introduce a .NET API only after the JSON model is stable.
- Decide whether a database is necessary based on real usage and editing needs.
