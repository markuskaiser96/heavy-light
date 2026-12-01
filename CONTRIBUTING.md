# Contributing to HeavyLight

This page is for people who want to run HeavyLight from the source, build it or change it.
For using the app, see the [README](README.md).

## Run from the source

You need [git](https://git-scm.com/) and [Node.js](https://nodejs.org/en/download/) 24 or newer.

```
git clone https://github.com/markuskaiser96/heavy-light.git
cd heavy-light
npm install
npm run dev        # with reload while you edit; "npm start" runs the built app
```

On macOS start it from a terminal app that has the "Local Network" permission, otherwise unicast Art-Net is
blocked by the system.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app and reloads it when the source changes |
| `npm start` | Runs the app as it was last built |
| `npm run build` | Builds into `out/` |
| `npm test` | Runs the tests |
| `npm run typecheck` | Checks the types |
| `npm run dist` | Builds the installable app into `dist/` |
| `npm run icon` | Renders the app icons from `build/icon.svg` |

Please run `npm test` and `npm run typecheck` before you open a pull request.

## Layout

| Path | Purpose |
| --- | --- |
| `src/shared` | Show model, fixture resolver, effects, patch (used by engine and UI) |
| `src/engine` | Real-time core in its own process: MIDI in, rendering, Art-Net out |
| `src/main`, `src/preload` | Electron window, files, message relay |
| `src/renderer` | React UI and three.js stage |
| `tests` | Tests (vitest) |
| `build` | App icon and its renderer |
| `docs/screenshots` | Pictures for the README |

Fixture definitions use the [Open Fixture Library](https://open-fixture-library.org) format. The bundled ones
come from there (MIT) unless noted, see `src/shared/library/README.md`.

### The interface for AI assistants

The text that the sparkle button copies is built in `src/shared/assistant.ts` from `src/shared/assistant-guide.md`
and tables of every field a request may set. It has to stay true:

- A new field in the show model needs a line in the matching table in `assistant.ts`, and a check in
  `checkRequest` if a request may set it.
- New or renamed controls, tabs and ways of working belong into `assistant-guide.md`. The guide quotes labels
  word for word and must not name anything the interface does not have.

## Development aids

Environment variables for `npm run dev` and `npm start`:

| Variable | Effect |
| --- | --- |
| `HEAVYLIGHT_NO_OUTPUT=1` | Art-Net stays off |
| `HEAVYLIGHT_FRESH=1` | Opens the demo show instead of the last file |
| `HEAVYLIGHT_VIEW=stage\|looks\|effects\|chasers\|midi\|live\|assistant\|about` | Opens this tab or dialog |
| `HEAVYLIGHT_SHOT=/path/shot.png` | Saves a screenshot from a hidden window and quits |
| `HEAVYLIGHT_SHOT_DELAY=5000` | Waits this many milliseconds before the screenshot |
| `HEAVYLIGHT_SIZE=1920x1200` | Opens the window in this size |
| `HEAVYLIGHT_UPDATE=1.2.3` | Pretends that this version is out |

The screenshots in the README are made this way (then scaled to a width of 1920 pixels, `sips -Z 1920`):

```
npm run build
HEAVYLIGHT_SIZE=1920x1200 HEAVYLIGHT_FRESH=1 HEAVYLIGHT_NO_OUTPUT=1 HEAVYLIGHT_VIEW=looks HEAVYLIGHT_SHOT=$PWD/docs/screenshots/scenes.png npm start
```

`looks` gives `scenes.png`, `chasers` gives `flows.png`, `effects` gives `effects.png`.

## Build the app

```
npm run dist
```

- **macOS:** two disk images in `dist/`, one for Apple silicon (`arm64`) and one for Intel Macs (`x64`). They are
  signed only locally ("ad hoc") and not notarized, so users have to allow the app once with "Open Anyway".
- **Windows:** a setup file in `dist/`. It is not signed, so Windows shows its SmartScreen warning. It can also be
  built on a Mac: `npx electron-builder --win --x64 --publish never`.

Only `@julusian/midi` belongs under `dependencies` in `package.json`; it is packed with its ready-made binaries.
Everything that Vite bundles belongs under `devDependencies`, otherwise it ends up in the app twice.

## Publish a release

```
npm version minor            # or patch / major: sets the version, commits and tags it
git push --follow-tags
```

The pushed tag starts the workflow `.github/workflows/release.yml`. It runs the tests on macOS and Windows,
builds the disk images and the setup file, and attaches them to a new release on GitHub. The tag has to be the
version in `package.json`.

Installed apps ask GitHub for the newest release when they start and show a dot at the name in the top bar when
there is one. Nothing is downloaded or installed by itself.

## Licence

By contributing you agree that your work is published under GPL-3.0, like the rest of HeavyLight.
