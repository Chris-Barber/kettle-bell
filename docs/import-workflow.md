# Import Workflow

The import process should stay disciplined and reversible.

## Intended Workflow

1. Put original files in `data/raw-notes`.
2. Convert one phase at a time into `data/programmes`.
3. Run `npm run generate:programme-markdown` to create or refresh the `.programme.md` reference file beside each imported programme JSON file.
4. Extract phase-local exercises into `data/exercises/*.exercises.json` as import history.
5. Run `npm run merge:exercises` to rebuild `data/exercises/exercises.json` as the master catalogue.
6. Run `npm run generate:all-steps` to regenerate one deterministic `WorkoutStep` file for every imported workout day.
7. Run `npm run validate:data` so the repo checks schema validity, catalogue/report freshness, generated step coverage, stale generated step files, and stale programme Markdown references.
8. Only then build the Angular workout player.

## Practical Guidance

- Keep the raw notes untouched.
- Convert source text into structured JSON manually at first if needed.
- Keep the generated `.programme.md` files deterministic and do not hand-edit them.
- Programme Markdown generation discovers every `data/programmes/*.programme.json` file automatically.
- Prefer explicit fields over hidden assumptions.
- Add missing exercises to the phase import file as soon as they appear in a programme, then merge them into the master catalogue.
- Exercise merging discovers every `data/exercises/*.exercises.json` file automatically.
- Preserve original source links at the day level when they appear in the notes.
- Preserve session summary tables using `durationText`, and only add `durationMinutes` when the value is clearly numeric.
- Validate examples whenever a schema changes.
- Treat `data/exercises/exercises.json` as the source of truth for app reads and validator reference checks.
- Treat the phase-specific exercise files as import history, not parallel authorities.
- If a phase-specific exercise file changes, validation will fail until `npm run merge:exercises` regenerates both the master catalogue and the merge report.
- Treat `data/examples/generated/*.steps.json` as deterministic generated artifacts. Do not hand-edit them unless you also update the generator; validation will fail if they are missing or stale.
- Treat `data/programmes/*.programme.md` as deterministic reference artifacts. Regenerate them from JSON instead of editing them manually.
- The Angular app data sync generates `apps/web/public/data/programmes/manifest.json` automatically so newly imported programme JSON files are available without updating a TypeScript list.
- Step generation uses explicit `durationSeconds` where present. For reps-only round blocks, it may derive per-exercise seconds from numeric session-summary part durations so the live timer can remain deterministic.

## Future Tooling

The `tools/importer` folder is reserved for helpers that parse text notes into starter JSON. The `tools/player` folder owns deterministic workout-step generation. The `tools/validator` folder is reserved for schema validation and consistency checks.
