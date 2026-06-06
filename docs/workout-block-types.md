# Workout Block Types

Workout blocks are explicit, typed units of work that the future app can display and eventually play back with timers.

## Supported Block Types

- `superset`: a small ordered group of exercises repeated for rounds.
- `circuit`: a larger ordered group of exercises repeated for rounds.
- `continuousBlock`: sustained work without a round-based stop/start structure.
- `emom`: every minute on the minute.
- `tabata`: fixed work and rest intervals.
- `amrap`: as many rounds or reps as possible in a duration.
- `forTime`: complete the work as fast as possible.
- `rest`: an explicit recovery block.

## Shared Fields

All block types can use the same base shape:

- `id`
- `name`
- `type`
- `rounds`
- `restBetweenRoundsSeconds`
- `durationSeconds`
- `workSeconds`
- `intervalSeconds`
- `restSeconds`
- `restAfterBlockSeconds`
- `exercises`
- `minutePattern`
- `notes`
- `optional`

Not every field is required for every type. The schema intentionally keeps the base contract simple so the project can model real notes before introducing stricter type-specific rules.

## Why Explicit Types Matter

Explicit block types reduce guesswork during import, make validation easier, and give the future Angular workout player a predictable control model.

## Step Generation

The current player tooling can linearize these block types into timer steps:

- `superset`: repeats the ordered exercise list for the configured rounds and inserts rest steps between exercise steps.
- `circuit`: uses the same step-generation rules as `superset`, but can also use `restBetweenRoundsSeconds` when round transitions need longer recovery.
- `continuousBlock`: cycles through the ordered exercise list using `workSeconds` and `restSeconds` until `durationSeconds` is consumed without exceeding the block duration.
- `emom`: emits one minute-sized step per interval with the rep targets for that minute and a `remainderOfMinute` rest strategy.

This translation is implemented in `tools/player/generate-steps.js` and is intended to prove that the current JSON model can drive a future workout timer.

For EMOM blocks, `minutePattern` captures odd/even or all-minute prescriptions, `intervalSeconds` defaults to 60 when omitted, and the timer can treat the remainder of each minute as built-in recovery after the prescribed reps are completed.