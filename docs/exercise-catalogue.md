# Exercise Catalogue

The exercise catalogue is a deduplicated list of reusable exercise definitions.

The source of truth is [data/exercises/exercises.json](../data/exercises/exercises.json). The phase-specific files in `data/exercises/*.exercises.json` are kept as import history so earlier conversions remain auditable.

## Purpose

- Prevent repeated exercise descriptions across programme files.
- Allow programme blocks to reference stable `exerciseId` values.
- Provide a single place for media, cues, and variations.
- Preserve derived metadata such as `usedInPhases`, `usageCount`, and `firstSeenPhase` for future filtering and reporting.

## Recommended Rules

- Keep `exerciseId` stable once introduced.
- Store the canonical exercise name in `name`.
- Use `aliases` for alternate spellings or coach-specific naming.
- Record movement patterns and body regions as arrays so filtering remains simple later.
- Leave media arrays empty when assets do not exist yet instead of inventing URLs.
- Run `npm run merge:exercises` after phase imports so the master catalogue stays current.
- `npm run validate:data` now checks that both `exercises.json` and `exercises.merge-report.json` still match the current phase-specific import-history files.
- Do not hand-edit the phase-specific catalogue files to represent long-term app truth; update the master catalogue via the merge flow.

If validation reports `Master exercise catalogue is stale. Run npm run merge:exercises.`, regenerate the master catalogue before continuing.

## Side-Specific Entries

If the source notes clearly treat left and right versions as separate named items, keep them separate during early modelling. They can be normalized later if that reduces noise.

## Future Extensions

Later additions may include tempo, default rep schemes, regressions, progressions, tags for mobility or conditioning, and richer media metadata.