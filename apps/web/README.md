# Kettlebell Web Prototype

This is the first read-only Angular prototype for the kettlebell programme app. It is intentionally local-first and uses only the JSON files already committed in the repository.

## Run The App

From the repository root:

```powershell
Push-Location apps/web
npm install
npm run start:host
Pop-Location
```

Use `npm run build` inside `apps/web` to produce a production build.

The app automatically runs `npm run sync:data` before `start`, `start:host`, `build`, and `watch`. That script copies the repo JSON into `apps/web/public/data` because Angular cannot serve assets from outside the app workspace. It also writes `public/data/programmes/manifest.json` so the app can discover all imported programme JSON files automatically.

`start:host` binds to `0.0.0.0` so you can open the dev server from another device on the same network.

When programme JSON changes, regenerate and validate the shared data from the repository root before running the web app:

```powershell
npm run generate:programme-markdown
npm run merge:exercises
npm run generate:all-steps
npm run validate:data
```

## PWA And Offline Use

The app includes a dependency-free web manifest and service worker. Build the installable production app with:

```powershell
Push-Location apps/web
npm run build
Pop-Location
```

The production output is written to `apps/web/dist/web/browser`. Serve that folder from a secure origin (`https://`), or from `localhost` for local testing. Mobile install prompts generally require a secure origin, so a plain `http://` LAN URL may not be installable even though the app still runs.

Offline support is first-load based:

- The app shell, manifest, and placeholder icons are cached when the service worker installs.
- Angular JavaScript and CSS chunks are cached as they are requested.
- `/data/**` JSON files are cached after the first successful request, including programme JSON, exercise JSON, and generated step JSON.
- After a route and its data have been visited once, programme browsing and workout-player step loading can continue offline from the service worker cache.

## Current Routes

- `/` programme overview
- `/phases` phase list
- `/phases/:phaseId/weeks/:weekNumber` week view
- `/phases/:phaseId/weeks/:weekNumber/days/:dayId` day detail
- `/phases/:phaseId/weeks/:weekNumber/days/:dayId/steps` step preview
- `/phases/:phaseId/weeks/:weekNumber/days/:dayId/workout` live workout player

## How Data Is Loaded

- Programme phase JSON is served from `/data/programmes/*.programme.json`
- The master exercise catalogue is served from `/data/exercises/exercises.json`
- Generated step previews are served from `/data/examples/generated/*.steps.json`
- `npm run generate:all-steps` writes one generated step file per imported workout day
- `npm run validate:data` fails when any imported day is missing a generated step file or when a generated file is stale

The live workout player consumes the same `WorkoutStep` sequence as the step preview. It loads generated JSON first and falls back to client-side generation only if a generated file cannot be loaded at runtime. The player includes optional screen wake lock, Web Audio sound cues, and vibration cues for phone use during training.

The Angular app copies these JSON files into its build through `angular.json` asset configuration. The app still has no backend, no database, and no authentication.

## Current Limitations

- The live workout player is local-only and does not persist completed sessions
- Workout player sound, vibration, and wake lock preferences are stored in browser `localStorage`
- There is no persistence for favourites, history, or completed workouts
- Exercise media is not wired in yet even though the data model can support it later
- Sound, vibration, and wake lock rely on browser support and may be unavailable on some devices or browsers
- PWA installability depends on browser support and serving the production build from a secure origin
- If source JSON changes while the dev server is already running, rerun `npm run sync:data` or restart the dev server so `public/data` is refreshed

## Next Recommended Step

Add local-only workout history and improved completion feedback once the live timer has been used in a few real sessions.
