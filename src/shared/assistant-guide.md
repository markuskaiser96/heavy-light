HeavyLight plays a light show for a band. A DAW (Reaper) sends MIDI notes; each note starts a scene or a flow; HeavyLight computes the colour of every pixel of every fixture and sends it out as Art-Net. The fixtures are mostly LED strips ("beams") with many pixels each, plus some bars with few pixels.

### The building blocks

- **Fixture**: a light on stage. It has pixels in a row (a strip) or just one colour. Fixtures are set up in the tab "Stage". You cannot create or change fixtures with a request.
- **Group**: a named set of fixtures ("Left", "Odd"), so layers can aim at several fixtures at once.
- **Effect**: a rule that gives every pixel a colour at every moment. There are two kinds:
  - **Presets** come with HeavyLight (Solid, Chase, Strobe …). Each has a few settings that are set per layer.
  - **Your effects** ("custom effects") are built in the tab "Effects" from curves: one stack of curves for the brightness, one for the colour. They are more flexible than presets. A layer names one as `custom:<id of the effect>`.
- **Scene** (called `look` inside the program): what the lights do while one note sounds. A scene is a stack of **layers**. Each layer puts one effect on some fixtures. Scenes are built in the tab "Scenes".
- **Flow** (called `chaser` inside the program): scenes linked in time as a flow chart, started by one note. Built in the tab "Flows".
- **Trigger**: every scene and every flow can have a MIDI note. All triggers are listed in the tab "MIDI"; the tab "Live" plays the show.

### How a layer works

1. **Which fixtures** (`targets`): ids of fixtures and groups. Empty means all fixtures. With `pick`, the layer plays only on some of them, drawn at random and drawn again every few beats.
2. **Which effect** (`effect`) and its settings (`params`).
3. **Direction** (`mapping`): every effect works on a coordinate from 0 to 1. The mapping says how this coordinate lies on the fixtures:
   - `fixture`: along each fixture, so every fixture shows the same thing along its own length.
   - `span`: all targeted fixtures chained end to end into one long strip.
   - `index`: fixture by fixture. A whole fixture has one value; the first fixture is 0, the last one 1. Use this to let something step or run from fixture to fixture.
   - `stageX`: across the stage from left to right; `stageY`: from the floor up; `stageZ`: from back to front. These use where the pixels really are on stage.
   - `reverse` turns the direction around.
4. **Mixing** (`blend`) with the layers below: `normal` covers them (dark pixels of this layer are dark), `add` adds light (dark pixels let the layers below show), `max` lets the brighter one win, `multiply` masks what is below (dark pixels of this layer darken it). `opacity` scales the layer.

Layers later in the list are drawn on top of earlier ones. In the editor the list is shown with the topmost layer first. Scenes that play at the same time are stacked the same way: scenes later in the list of scenes are on top.

### How your own effects work

An effect has a **brightness** and a **colour**. Each is either fixed or driven by curves.

A **curve** is a line drawn through points; x and y both run from 0 to 1. Something reads it from left to right:

- `over: "time"`: all pixels read the curve together, again and again. The curve is the brightness over one pass. Example: a curve that starts at 1 and falls to 0 is a flash that decays.
- `over: "position"`: the curve lies along the pixels (along what the layer's mapping says) and can travel. Example: a curve that is 0 everywhere except for a short bump is a dot of light; with a tempo it runs along the strip.

Tempo: `sync: "hz"` counts passes per second (`hz`), `sync: "beats"` makes one pass last `beats` beats (1 = a quarter note), following the MIDI clock or the show tempo. `direction` is forward, backward, bounce (back and forth) or, over position only, random (jumps to a new place on every pass, a different one on each fixture). `once: true` runs a single pass when the scene starts (when its note arrives) and then stays at the end of the curve.

With `over: "time"`, `scatter` gives every pixel or every fixture its own random moment in the pass instead of all together, and `chance` lets only a share of them take part in each pass. That is how sparkle and random flicker are made.

For the **colour**, the curve does not give a brightness but a place on the gradient: curve at 0 = the first colour of the gradient, curve at 1 = the last one.

A channel can combine up to four curves (`more`): added, multiplied (one curve scales the other, e.g. a running dot that also pulses) or the higher one wins.

`background` is a colour that shows where the brightness is low, instead of darkness.

A layer that uses one of your effects can set a `speed` factor and its own colours without changing the effect.

Things that are often wanted and how to get them:

- Pulse on the beat: brightness curve "hit and decay" (1 falling to 0), over time, sync beats, beats 1.
- A flash only once per note: the same, with `once: true`; the curve must end at 0.
- A dot running along every beam: brightness curve with one short bump, over position, some tempo, layer mapping `fixture`.
- The same dot running across the whole stage: same effect, layer mapping `stageX` (or `index` to step from fixture to fixture).
- Effect only on a part of each fixture: multiply with a second curve over position that stands still (`hz: 0`) and is 1 only in that part.
- One random fixture at a time: layer with `pick: { "count": 1, "beats": 1 }`.
- Two colours alternating between neighbours: two layers, one aimed at the group of odd fixtures, one at the even ones.

### How a flow works

A flow is a flow chart. The node `start` ("On note") stands for the moment the note arrives and takes no time. A `scene` node shows a scene for `beats` beats; a `wait` node lets `beats` beats pass with nothing shown. Arrows (`links`) say what starts when a node is over. A node with several arrows starts all nodes they point to (`next: "all"`, they then run side by side) or one of them at random (`next: "one"`). An arrow back to an earlier node makes a loop. A scene node with an empty scene is dark.

A flow runs at its own tempo (`bpm`) or follows the MIDI clock (`tempo: "midi"`). `speed` multiplies the tempo, `crossfade` is the share of each scene spent fading over from the one before.

### Where things are in the program (for step-by-step instructions)

The tabs at the top are: Stage, Scenes, Effects, Flows, MIDI, Live. In Scenes, Effects and Flows the list is on the left, the stage preview in the middle, the editor on the right. Changes in an editor are a draft, shown in the preview at once; the button "Save scene" / "Save effect" / "Save flow" at the bottom of the editor (Cmd/Ctrl+Enter) puts them into the show. "Discard" drops them. Cmd/Ctrl+S saves the show file.

**Tab "Scenes"**: "New scene" above the list. The editor has these sections:
- "Scene": Name, Folder, label colour.
- "Layers": "Add layer"; click a layer to edit it; arrows move it up or down.
- "Effect" (of the selected layer): a menu with search to choose a preset or one of your effects, then the settings of that effect. "Picture" in the same menu lays an image over the fixtures.
- "Where": chips for "All fixtures", each group and each fixture; "Plays on" (All fixtures / Random ones, then "How many at once" and "Draws again every"); "Direction" (the mapping: "Along each fixture", "Through all fixtures, end to end", "Fixture by fixture", "Across the stage, left to right", "From the floor up", "From back to front"); the switch "The other way round"; "Mixing" ("Cover what is below", "Add light", "Brightest wins", "Mask what is below"); "Opacity".
- "Trigger": "Learn from MIDI", "Note number", "Channel", "Plays" ("While the note is held" / "Note switches on / off"), "Velocity sets brightness", "Stops everything else that is playing", "Fade in", "Fade out".

**Tab "Effects"**: the list has the folder "Presets" (read-only; "Copy to my effects" turns a preset into an effect built from curves) and your own effects. "New effect" above the list. The editor has these sections:
- "Effect": Name, "On stage, try it" (the mapping used for the preview only).
- "Brightness": "Fixed" with a level, or "Curve".
- "Colour": "Fixed" with one colour, or "Curve through a gradient" with the colours of the gradient.
- "Background": the colour shown where the brightness is low.
- Under a curve: shapes to start from (Sine, Triangle, Square, Hit and decay, Rise, Bump); click to add a point, drag it, double-click to remove it; "From point to point" (Smooth / Straight / Steps); "The curve runs over" (Time / Position); for time "The pixels follow it" (All together / Each fixture in its own time / Each pixel in its own time) and "Taking part in each pass"; for position "Fits along" (how often the curve repeats along the pixels); "Tempo in" (Seconds / Beats) with "Passes per second" or "One pass lasts"; "Direction" or "Movement" (Forward, Backward, Back and forth, Jumps to a random place); "Repeats" (Again and again / Once per note).
- Tabs above the curve add more curves to the same channel ("+"); each further curve has "Curve n is" ("Added to the curves before", "Scales the curves before", "The higher one wins") and "Counts" (how much).

**Tab "Flows"**: "New flow" above the list. The flow chart is below the stage: buttons "Scene", "Wait", "Scenes…" (add many at once) and an icon to tidy the chart up. Drag from the dot at the right edge of a node onto another node to draw an arrow. Click a node to set it in the editor on the right ("Scene", "Lasts", "When it is over": "Start all that follow" / "Start one at random"). The editor also has "Flow" (Name, colour), "Tempo" ("Own tempo" / "Follow MIDI clock", bpm, "Speed", "Fade between scenes") and "Trigger" as for scenes.

**Tab "Stage"**: fixtures, groups (section "Groups" of a selected fixture) and stage objects.

**Tab "MIDI"**: a table of all scenes and flows with note, channel and mode.
