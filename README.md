<p align="center">
  <img src="build/icon-win.png" width="112" alt="">
</p>

<h1 align="center">HeavyLight</h1>

<p align="center">
  Light shows that follow your music: MIDI notes in, Art-Net out,<br>
  and a 3D stage that shows what the rig is doing.
</p>

<p align="center">
  <a href="https://github.com/markuskaiser96/heavy-light/releases/latest"><img src="https://img.shields.io/github/v/release/markuskaiser96/heavy-light?label=download&color=f5a742" alt="Download the newest version"></a>
  <img src="https://img.shields.io/badge/macOS%20%C2%B7%20Windows-555" alt="macOS and Windows">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-GPL--3.0-555" alt="Licence: GPL-3.0"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#first-steps">First steps</a> ·
  <a href="#what-it-can-do">What it can do</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

![The Scenes tab: a warm wash on thirteen beams around a band](docs/screenshots/scenes.png)

HeavyLight is made for bands that play to a click. The DAW (for example Reaper) runs the song, and the light
cues are MIDI notes on a track of their own. HeavyLight plays a scene for every note and sends the light data
over the network to the fixtures. Nobody has to press a button during the show.

> [!NOTE]
> HeavyLight is a proof of concept. It runs a real rig, but expect rough edges. The Windows version is new and
> has been tried far less than the one for macOS.

## Install

Download the newest version from the [releases page](https://github.com/markuskaiser96/heavy-light/releases/latest).

| Your computer | File |
| --- | --- |
| Mac with Apple silicon (M1 or newer) | `HeavyLight-…-mac-arm64.dmg` |
| Mac with an Intel processor | `HeavyLight-…-mac-x64.dmg` |
| Windows | `HeavyLight-…-windows-x64-setup.exe` |

HeavyLight is not signed with a paid developer certificate, so both systems ask once whether you trust it.

### macOS

1. Open the disk image and drag HeavyLight into the Applications folder.
2. Open HeavyLight. macOS says it could not verify the app. Choose "Done".
3. Open System Settings, "Privacy & Security", scroll down and click "Open Anyway" next to HeavyLight. Confirm
   with Touch ID or your password.
4. When macOS asks whether HeavyLight may find devices in your local network, allow it. Without this no light
   data reaches the fixtures.

If nothing happens after step 3, see the [FAQ](#nothing-happens-after-open-anyway-on-my-mac).

### Windows

1. Run the setup file. Windows shows "Windows protected your PC": choose "More info", then "Run anyway".
2. Windows has no virtual MIDI ports. Install [loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html)
   and create a port in it. HeavyLight listens on every MIDI input it finds.

### Linux

There is no ready-made build yet. HeavyLight runs from the source, see [CONTRIBUTING.md](CONTRIBUTING.md).

## First steps

HeavyLight opens with a demo rig, so you can try everything before any hardware is connected.

1. **Look around.** Open the "Scenes" tab and click a scene: the 3D stage plays it.
2. **Build your rig.** In the "Stage" tab add your fixtures, give each one its IP address, Art-Net universe and
   start address, and put it where it stands on your stage.
3. **Make scenes.** A scene is one or more layers. Each layer puts an effect on some of the fixtures.
4. **Give every scene a note.** Press "Learn from MIDI" and send the note from your DAW, or type the note number.
5. **Send MIDI from your DAW.** On macOS and Linux pick the MIDI output named `HeavyLight`. On Windows pick your
   loopMIDI port.
6. **Switch the output on** in the top bar. From now on the fixtures show what the stage shows.

The "Live" tab is the one for the show: a pad for every scene, the notes that arrive, and how long HeavyLight
needs from a note to the network.

## What it can do

![The Flows tab: scenes linked in a flow chart below the stage](docs/screenshots/flows.png)

- **Stage.** RGB pixel strips and matrices, or any fixture from the
  [Open Fixture Library](https://open-fixture-library.org). Musicians, risers, monitors and truss make the 3D
  view easier to read; they are scenery only.
- **Scenes.** Layers of effects on fixtures or groups, with fades. A layer can play on fixtures that are drawn
  at random on every beat. A picture can be laid over the whole rig and moved, turned and zoomed.
- **Effects.** Ten presets, and an editor for your own: draw a curve and let it drive brightness or colour, over
  time or along the pixels, in seconds or in beats.
- **Flows.** Scenes linked in time as a flow chart, started by one note. Arrows say what comes next; several
  arrows start several scenes at once or one at random, an arrow back makes a loop.
- **Tempo.** Lengths are note values (1/4, 1/8T, 1 bar …). Flows and effects can follow the MIDI clock of the
  DAW, so they keep up with tempo changes.
- **MIDI.** One table with all scenes and flows and their notes. Play them, learn notes, see what is active.
- **Live.** Pads, master, blackout, a MIDI monitor and timing measurements.
- **Timing.** The engine runs in a process of its own and sends a packet the moment a note arrives, without
  waiting for the next frame.
- **Drafts.** What you change in an editor is a draft. The stage shows it, but the running show keeps the saved
  state until you press "Save".

![The Effects tab: a brightness curve drawn by hand](docs/screenshots/effects.png)

### Building with an AI assistant

HeavyLight has no AI built in and needs no account. The sparkle button in the top bar copies a text that
explains the program and the open show (without network addresses). Paste it into the assistant of your choice
together with what you want, for example "a white dot that runs up every beam on each beat". It answers with
step-by-step instructions, or with a request that you paste back: HeavyLight checks it, shows what it would
create, and puts the scenes, effects, flows and groups into the show in one undo step.

### Keys on the stage

| Key | What it does |
| --- | --- |
| Arrow keys | Move the selection on the floor, as the camera sees it |
| Alt + Up / Down | Raise or lower it |
| Q / E | Turn it |
| Shift | Bigger steps |
| G / R | Handles for moving / turning |
| Cmd/Ctrl + D | Duplicate |
| Delete | Remove |
| Cmd/Ctrl + F | Search the list |
| Cmd/Ctrl + Enter | Save the open editor |

## FAQ

### Nothing happens after "Open Anyway" on my Mac

You clicked "Open Anyway", typed your password, the dialog closed, and HeavyLight does not appear. This is a
fault in macOS, seen on macOS 26: the confirmation gets stuck when the password is typed instead of Touch ID.
The app is waiting, not broken.

- Lock the Mac (Ctrl + Cmd + Q) and unlock it again. HeavyLight opens right away.
- Next time, confirm the dialog with Touch ID instead of "Use Password"; this may avoid the fault.
- Or skip the question altogether. After dragging HeavyLight into Applications, run this in the Terminal and
  then open the app as usual:

  ```
  xattr -dr com.apple.quarantine /Applications/HeavyLight.app
  ```

  The command removes the mark "downloaded from the internet" from the app. Only do this for apps you trust.

### Why does my computer warn me about HeavyLight?

A certificate that makes the warning go away costs money every year, and HeavyLight is a free hobby project.
The builds are made by GitHub from the public source in this repository; the
[workflow](.github/workflows/release.yml) shows how.

### The stage lights up, but my fixtures stay dark

- Is the output switched on in the top bar?
- Is the computer in the same network as the fixtures? After changing networks, restart HeavyLight.
- Do IP address, universe and start address in the "Stage" tab match the fixture?
- On macOS: System Settings, "Privacy & Security", "Local Network" must have HeavyLight switched on.
- WLED fixtures must receive Art-Net in the DMX mode "Multi RGB".

### No MIDI notes arrive

Open the "Live" tab: "MIDI in" lists the ports HeavyLight listens on, and notes appear there as they arrive.
On macOS and Linux send to the port named `HeavyLight`. On Windows create a port in loopMIDI first, then start
HeavyLight.

### How do I update?

HeavyLight asks GitHub for the newest version when it starts and shows a dot at its name in the top bar when
there is one. Click the name, then "Open the download page", and install the new version over the old one.
Nothing is downloaded or installed by itself, so an update can never interrupt a show. Your shows stay where
they are. On macOS the new version has to be allowed again with "Open Anyway".

### Does it need internet or an account?

No. The only thing HeavyLight ever asks the internet is the number of the newest version, and the dialog
behind its name in the top bar switches that off.

### Which fixtures work?

Everything that understands Art-Net and has RGB or dimmer channels: LED strips and matrices on WLED, and DMX
fixtures behind an Art-Net node. Other channels (pan, tilt, colour wheels, strobe ranges) stay at their default
values for now.

## Licence

GPL-3.0, see [LICENSE](LICENSE). Fixture definitions use the format of the
[Open Fixture Library](https://open-fixture-library.org) (MIT).

Want to build HeavyLight yourself or change it? See [CONTRIBUTING.md](CONTRIBUTING.md).
