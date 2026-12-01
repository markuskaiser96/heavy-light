# HeavyLight

Lighting control with a modern interface: MIDI notes in (for example from Reaper), Art-Net out,
with a 3D stage that shows what the rig is doing. Runs on macOS, Windows and Linux (Electron).

Status: proof of concept.

## How to use

Ready-made builds for macOS and Windows are on the [releases page](https://github.com/markuskaiser96/heavy-light/releases/latest).
To run HeavyLight from the source instead:

### Clone the repository

1. Install git from here: https://git-scm.com/
2. Clone the repository: `git clone https://github.com/markuskaiser96/heavy-light.git`

### Install node.js

Install node.js from here: https://nodejs.org/en/download/.

### Run

Navigate into the project root folder and run the following commands:

```
npm install
npm start        
```

On macOS start it from a terminal app that has the "Local Network" permission, otherwise
unicast Art-Net is blocked by the system.

### Build an app for macOS

```
npm run dist
```

This puts two disk images into `dist/`, one for Apple silicon (`arm64`) and one for Intel Macs (`x64`).
The app is not signed with an Apple developer account, so macOS does not open it on the first try:

1. Drag HeavyLight into the Applications folder and open it. macOS says it could not verify the app. Choose "Done".
2. Open System Settings, "Privacy & Security", scroll down and click "Open Anyway" next to HeavyLight.
3. When macOS asks whether HeavyLight may find devices in your local network, allow it. Without this no light data reaches the fixtures.

After an update macOS may ask for the local network again, because it cannot tell that the new version
comes from the same maker.

### Build an app for Windows

`npm run dist` on a Windows computer puts a setup file into `dist/`. It is not signed either, so Windows shows
"Windows protected your PC" at the first start: choose "More info", then "Run anyway".

Windows has no virtual MIDI ports, so HeavyLight cannot offer its own port there. Install
[loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html), create a port and send to it from Reaper;
HeavyLight listens on every MIDI input it finds.

The Windows build is new and has been tried far less than the one for macOS.

### Publish a release

```
npm version minor            # or patch / major: sets the version, commits and tags it
git push --follow-tags
```

The pushed tag starts the workflow `.github/workflows/release.yml`. It runs the tests on macOS and Windows, builds the disk images
and the setup file, and attaches them to a new release on GitHub.

Installed apps ask GitHub for the newest release when they start and show a dot at the name in the top bar when
there is one. Nothing is downloaded or installed by itself; a click on the name opens a dialog with the way to the
download page. The same dialog switches the check off.

## How it works

- **Stage**: add fixtures (RGB pixel strips and matrices, or any Open Fixture Library JSON),
  set IP, universe and start address, and place them in 3D.
  Stage objects (musicians with their instruments, risers, monitors, truss) make the 3D view easier to read;
  they are scenery only. The selection moves with handles or keys: arrows on the floor (following the camera),
  Alt+Up/Down for height, Q/E to turn, Shift for big steps, G/R for move/rotate handles, Delete, Cmd/Ctrl+D.
- **Scenes**: a scene is one or more layers; each layer puts an effect on some fixtures.
  A MIDI note plays a scene ("Learn from MIDI" assigns it). The list can be searched (name or note, Cmd/Ctrl+F)
  and sorted into folders by drag and drop.
  The lists of fixtures, effects and flows have the same search field and folders.
- **Tempo**: lengths that follow the beat are chosen as note values (1/4, 1/8T, 1 bar …, counted in 4/4) or typed in
  beats. A flow has a speed factor (×¼ to ×4). A curve of a custom effect can run once per MIDI note instead of looping.
- **Random**: a curve over position can jump to a random place on every pass, and a layer can play on randomly drawn
  fixtures instead of all its targets. Both follow the beat, so preview and output always agree.
- **MIDI tab**: all scenes and flows in one table with their notes; play them, see what is active, learn or type
  notes in place (applies right away).
- **Saving edits**: what you change in an editor (a fixture or stage object, a scene, an effect, a flow) is a
  draft. The 3D stage and the preview show it, but MIDI, the Live view and the show file keep the saved state
  until you press "Save" at the bottom of the editor (Cmd/Ctrl+Enter); "Discard" goes back. Entries with
  unsaved changes carry a dot in their list. Adding, duplicating, deleting, sorting and show settings apply right away.
  The Image effect lays a picture over the fixtures and can move, spin and zoom it.
- **Effects**: build your own effects. Draw a curve and let it drive brightness or colour (through a gradient),
  over time or along the pixels, in seconds or in beats of the MIDI clock. Own effects appear next to the built-in
  ones in every layer.
- **Flows**: scenes linked in time as a flow chart below the stage, started by a MIDI note. Nodes are scenes or
  waits with a length (note value); arrows say what comes next. Several arrows start several nodes at once or one at
  random, an arrow back makes a loop. Runs at its own tempo or along the MIDI clock, with a speed factor and
  crossfades. Drag from the dot of a node onto another node to link them; Delete removes nodes and arrows.
- **Live**: pads for every scene, master, blackout, MIDI monitor and timing measurements.

### Building with an AI assistant

HeavyLight has no AI built in and needs no account. The sparkle button in the top bar copies a text that
explains the program and the open show (no network addresses). Paste it into the assistant of your choice
together with what you want, e.g. "a white dot that runs up every beam on each beat". It answers with
step-by-step instructions, or with a request (JSON) that you paste back: HeavyLight checks it, shows what it
would create, and puts the scenes, effects, flows and groups into the show in one undo step.

On macOS and Linux the app opens a virtual MIDI port named `HeavyLight`; pick it as MIDI output
in the DAW. On Windows use a loopback port such as loopMIDI.

## Layout

| Path | Purpose |
| --- | --- |
| `src/shared` | Show model, OFL fixture resolver, effects, patch (used by engine and UI) |
| `src/engine` | Real-time core in its own process: MIDI in, rendering, Art-Net out |
| `src/main`, `src/preload` | Electron window, files, message relay |
| `src/renderer` | React UI and three.js stage |

Fixture definitions use the [Open Fixture Library](https://open-fixture-library.org) format (MIT).

## Licence

GPL-3.0, see `LICENSE`. Bundled fixture definitions come from the Open Fixture Library (MIT) unless noted,
see `src/shared/library/README.md`.
