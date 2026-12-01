import guide from './assistant-guide.md?raw'
import { CURVE_PRESETS, customId, customKey, layerParams, MAX_CURVES, normalizeEffect } from './custom'
import { defaultParams, EFFECT_BY_ID, EFFECTS, type ParamDef } from './effects'
import { flowFromSteps, normalizeFlow, START, tidy } from './flow'
import { resolveMode } from './ofl'
import { newChaser, newId, newLook } from './show'
import type { Blend, Chaser, CurveDrive, CustomEffect, FlowLink, FlowNode, Group, Layer, Look, Mapping, MidiNote, ParamValue, Plane, Show, Triggerable, Vec3 } from './types'

/**
 * The bridge to an AI assistant of the user's choice, without any account in the program:
 * `assistantContext` writes a text that explains HeavyLight and the open show, to be pasted into a
 * chat. The assistant answers with instructions, or with a request (JSON) that `checkRequest` reads
 * and `applyPlan` puts into the show: new or changed groups, effects, scenes and flows.
 *
 * Whatever the program learns to do has to show up here, or assistants will not know about it:
 * - a new field of a type below needs a line in its table (the compiler insists) and, if a request
 *   may set it, a check in the matching function further down;
 * - what a user can do and where it is in the interface goes into assistant-guide.md.
 */

export const REQUEST_FORMAT = 'heavylight-request'

// ---------- what can be set: one line per field ----------

/** A line for every field of a type. null = not part of a request. Adding a field to the type without a line here does not compile. */
type Docs<T> = Record<keyof Required<T>, string | null>

/** How the parts of a show reach an assistant. A new part of the show has to be sorted in here. */
export const SHOW_PARTS: Record<keyof Show, 'request' | 'described' | 'left out'> = {
  format: 'left out',
  version: 'left out',
  name: 'described',
  definitions: 'described',
  fixtures: 'described',
  groups: 'request',
  props: 'described',
  looks: 'request',
  lookFolders: 'described',
  fixtureFolders: 'left out',
  effectFolders: 'described',
  chaserFolders: 'described',
  effects: 'request',
  chasers: 'request',
  images: 'described',
  stage: 'described',
  settings: 'described'
}

const TRIGGER: Docs<Triggerable> = {
  id: 'Text. Names the entry, see "Ids" above.',
  name: 'Text. Required for a new entry.',
  color: 'Label colour in the lists, "#rrggbb". Has no effect on the light.',
  fadeIn: 'Milliseconds from dark to full when it starts, 0 to 5000. 0 = at once.',
  fadeOut: 'Milliseconds it takes to fade away when it stops, 0 to 5000.',
  midi: 'The note that starts it: { "channel": 0 to 16 (0 = any channel), "note": 0 to 127 }, or null for none.',
  triggerMode: '"hold": on while the note is held. "toggle": every note switches it on or off.',
  velocity: 'true: the velocity of the note sets the brightness.',
  solo: 'true: starting it stops everything else that is playing.'
}

const SCENE: Docs<Look> = {
  ...TRIGGER,
  layers: 'List of layers, see "Layer". Later layers are drawn on top of earlier ones. Required for a new scene. If given for an existing scene, it replaces all of its layers.',
  folder: 'Id of a scene folder of the show, or null. Only sorts the list.'
}

const LAYER: Docs<Layer> = {
  id: 'Text, optional. Unique within the scene.',
  effect: 'Required. The id of a preset (see "Presets"), "image", or "custom:<id>" for one of the effects of the show or of this request.',
  params: 'The settings of the effect, as { "key": value }. For a preset: the keys listed under "Presets"; what is left out gets the default. For a custom effect: see "Settings of a layer with a custom effect".',
  plane: 'Effect "image" only, optional: where the picture stands on stage, { "position": {x,y,z}, "rotation": {x,y,z}, "width": metres, "height": metres }. Left out = stretched over the targeted fixtures as seen from the front.',
  targets: 'List of fixture ids and group ids. Empty list = all fixtures.',
  pick: 'Optional: { "count": n, "beats": b }. The layer plays on only n of its fixtures at a time, drawn at random, and draws again every b beats.',
  mapping: 'How the effect lies on the fixtures: "fixture", "span", "index", "stageX", "stageY" or "stageZ". Default "fixture".',
  reverse: 'true turns the direction of the mapping around.',
  blend: 'How it mixes with the layers below: "normal" (covers), "add", "max" or "multiply". Default "normal".',
  opacity: '0 to 1. Default 1.'
}

const EFFECT: Docs<CustomEffect> = {
  id: 'Text. Layers name the effect as "custom:<id>".',
  name: 'Text. Required for a new effect.',
  folder: 'Id of an effect folder of the show, or null. Only sorts the list.',
  brightness:
    '{ "mode": "fixed", "value": 0 to 1 } or { "mode": "curve", "drive": <curve>, "amount": 0 to 1 (optional), "more": [ { "drive": <curve>, "mix": "add" | "multiply" | "max", "amount": 0 to 1 } ] (optional) }. "more" combines further curves with the first one, in order.',
  colour:
    '{ "mode": "fixed", "color": "#rrggbb" } or { "mode": "curve", "gradient": [ { "at": 0 to 1, "color": "#rrggbb" }, … ], "drive": <curve>, "amount", "more" as for brightness }. The curve picks the place on the gradient: 0 = its start, 1 = its end. Note the spelling: the field is "colour", the values inside are "color".',
  background: 'Optional "#rrggbb": shows where the brightness is low, instead of darkness.'
}

const DRIVE: Docs<CurveDrive> = {
  curve: '{ "shape": "smooth" | "linear" | "step", "points": [ { "x": 0 to 1, "y": 0 to 1 }, … ] }, points sorted by x. Before the first and after the last point the curve stays level. "step" holds each point until the next one.',
  over: '"time": all pixels follow the curve together. "position": the curve lies along the pixels (as the mapping of the layer says) and can travel.',
  repeats: 'Position only: how often the curve fits along the mapping, 0.1 to 32. Default 1.',
  sync: '"hz": the tempo is `hz`. "beats": the tempo is `beats`, counted by the MIDI clock or the show tempo.',
  hz: 'Passes per second (over position: lengths travelled per second), 0 to 30. 0 = stands still.',
  beats: 'Length of one pass in beats (1 = quarter note, 4 = one bar, 0.5 = eighth note), 0.0625 to 64.',
  direction: '"forward", "backward", "bounce" (back and forth) or, over position only, "random" (jumps to another place every pass, a different one on each fixture).',
  once: 'true: runs through once when the scene starts and then stays at the end of the curve. false: again and again.',
  scatter: 'Time only, optional: "pixel" or "fixture". Each pixel (or fixture) is at its own random point of the pass instead of all together.',
  chance: 'With scatter, optional: share (0.01 to 1) of the pixels or fixtures that take part in each pass, drawn anew every pass. The others stay at 0.'
}

const FLOW: Docs<Chaser> = {
  ...TRIGGER,
  nodes: 'List of nodes, see "Node of a flow". Together with `links`, replaces the whole chart of an existing flow. Instead of nodes and links, a plain sequence can be given as "steps": [ { "sceneId": id, "beats": n }, … ] with "loop": true or false.',
  links: 'List of arrows { "from": node id, "to": node id }. The arrows from "start" say what begins with the note.',
  folder: 'Id of a flow folder of the show, or null. Only sorts the list.',
  tempo: '"own": runs at `bpm`. "midi": follows the MIDI clock, and uses `bpm` while there is none.',
  bpm: 'Beats per minute, 20 to 400.',
  speed: 'Multiplies the tempo: 0.25, 0.5, 1, 2 or 4.',
  crossfade: 'Share of each scene (0 to 1) spent fading over from the one before. 0 = hard cut.'
}

const NODE: Docs<FlowNode> = {
  id: 'Text, unique within the flow. The node "start" always exists and need not be listed; list it as { "id": "start", "kind": "start", "next": "one" } only to let it draw one of its arrows at random.',
  kind: '"scene" or "wait".',
  lookId: 'Scene nodes: the id of the scene it shows, or "" for dark.',
  beats: 'How long it lasts, in beats (1 = quarter note).',
  x: null,
  y: null,
  next: 'When it is over: "all" starts every node its arrows point to, "one" starts one of them at random. Default "all".'
}

const GROUP: Docs<Group> = {
  id: 'Text. Layers name the group in `targets`.',
  name: 'Text. Required for a new group.',
  fixtureIds: 'List of fixture ids. Replaces who is in the group.'
}

/** Fields that have another name in a request than in the program. */
const RENAMED: Record<string, string> = { lookId: 'sceneId' }

const MAPPINGS: readonly Mapping[] = ['fixture', 'span', 'index', 'stageX', 'stageY', 'stageZ']
const BLENDS: readonly Blend[] = ['normal', 'add', 'max', 'multiply']

// ---------- the text for the assistant ----------

const table = (docs: Record<string, string | null>): string =>
  Object.entries(docs)
    .filter(([, doc]) => doc !== null)
    .map(([key, doc]) => `- \`${RENAMED[key] ?? key}\`: ${doc}`)
    .join('\n')

function paramLine(p: ParamDef): string {
  if (p.type === 'color') return `\`${p.key}\` (${p.label}): colour, default "${p.default}"`
  if (p.type === 'toggle') return `\`${p.key}\` (${p.label}): true or false, default ${p.default}`
  if (p.type === 'select') return `\`${p.key}\` (${p.label}): ${p.options.map((o) => `"${o.value}" (${o.label})`).join(', ')}; default "${p.default}"`
  return `\`${p.key}\` (${p.label}): ${p.min} to ${p.max}${p.unit ? ` ${p.unit}` : ''}, default ${p.default}`
}

const presets = (): string =>
  EFFECTS.map((e) => `- \`${e.id}\` (${e.name}): ${e.hint}.${e.id === 'image' ? ' Needs `image`: the key of a picture of the show. Pictures can only be added in the program.' : ''}\n${e.params.map((p) => `  - ${paramLine(p)}`).join('\n')}`).join('\n')

/** A request that shows every kind of entry. It is part of the text, and the tests apply it. */
export const EXAMPLE_REQUEST = {
  format: REQUEST_FORMAT,
  version: 1,
  effects: [
    {
      id: 'beat-flash',
      name: 'Beat flash',
      brightness: {
        mode: 'curve',
        drive: { curve: { shape: 'linear', points: [{ x: 0, y: 1 }, { x: 0.6, y: 0 }] }, over: 'time', sync: 'beats', beats: 1, direction: 'forward', once: false }
      },
      colour: { mode: 'fixed', color: '#ffffff' }
    }
  ],
  scenes: [
    {
      id: 'red-floor',
      name: 'Red floor',
      fadeIn: 300,
      fadeOut: 600,
      layers: [{ effect: 'solid', params: { color: '#b00018' }, targets: [] }]
    },
    {
      id: 'red-with-flash',
      name: 'Red with flash',
      midi: { channel: 0, note: 60 },
      layers: [
        { effect: 'solid', params: { color: '#b00018' }, targets: [] },
        { effect: 'custom:beat-flash', params: { speed: 1, color: '#ffd9a0' }, targets: [], mapping: 'fixture', blend: 'add', opacity: 0.8 }
      ]
    }
  ],
  flows: [
    {
      id: 'floor-then-flash',
      name: 'Floor, then flash',
      tempo: 'midi',
      bpm: 120,
      nodes: [
        { id: 'a', kind: 'scene', sceneId: 'red-floor', beats: 4 },
        { id: 'b', kind: 'scene', sceneId: 'red-with-flash', beats: 4 }
      ],
      links: [
        { from: 'start', to: 'a' },
        { from: 'a', to: 'b' },
        { from: 'b', to: 'a' }
      ]
    }
  ]
}

const INTRO = `# HeavyLight: description for an AI assistant

You are helping a user of HeavyLight, a program that plays a light show from MIDI notes. This text was copied out of the program. It explains how the program works (1), lists everything that can be set (2), defines a request with which you can create things in the program (3) and shows the show the user has open (4). What the user wants is at the end (5) or follows in the conversation.

How to answer:

- Work only with what is described here. Never invent settings, effects or fields. If something cannot be built with what is here, say so and offer the closest thing that can.
- Unless the user asks otherwise, answer with a short description of what you built, followed by one request (section 3) in a single \`\`\`json block. The user pastes your answer into HeavyLight, which checks it and creates everything.
- If the user asks for instructions instead, explain step by step where to click, with the names of tabs, sections and controls exactly as section 1 gives them.
- If HeavyLight finds problems in a request, the user will paste them. Answer with a corrected, complete request.
- Answer in the language the user writes in. Names of controls stay in English, as they are in the program.`

const REQUEST_RULES = `A request is one JSON object:

\`\`\`json
{ "format": "${REQUEST_FORMAT}", "version": 1, "groups": [], "effects": [], "scenes": [], "flows": [] }
\`\`\`

Each of the four lists is optional. Section 2 says what an entry of each list may contain.

**Ids.** Every entry has an \`id\`. An entry whose id is already in the show (section 4) changes that entry: the fields you give replace the old ones, fields you leave out stay as they are. A field that holds a list or an object is replaced as a whole. An entry with a new id is created; choose short readable ids (letters, digits, "-" and "_") that the show does not use yet. Entries of a request can refer to each other by these ids: a layer to an effect ("custom:<id>") or a group, a node of a flow to a scene.

**What a request cannot do.** It cannot delete anything, and it cannot create or change fixtures, pictures, folders or stage objects. Tell the user to do these in the program.

**Notes.** Give a scene or flow a MIDI note only if the user asks for one; otherwise leave \`midi\` out. Do not reuse a note that section 4 shows as taken, unless the user wants both to start together.

**Care.** Change existing entries only if the user asks for it; otherwise build new ones next to them. Every change of a request can be undone in the program in one step.

Example: an effect, two scenes that use it, and a flow that alternates between them.`

/** Everything an assistant needs to know that does not depend on the show: the guide, the reference and the request format. */
export function assistantManual(): string {
  return [
    INTRO,
    `## 1. How HeavyLight works\n\n${guide.trim()}`,
    [
      '## 2. Everything that can be set',
      'Colours are written "#rrggbb". Lengths in beats: 1 = a quarter note, 4 = one bar in 4/4, 0.5 = an eighth note, 1/3 = an eighth triplet.',
      `### Scene (list \`scenes\`)\n\n${table(SCENE)}`,
      `### Layer\n\n${table(LAYER)}`,
      `### Presets\n\nThe values for \`effect\` of a layer, each with the keys its \`params\` can hold. Speeds can be negative where the range allows it: the effect then runs the other way.\n\n${presets()}`,
      `### Settings of a layer with a custom effect\n\n\`params\` of a layer whose effect is "custom:<id>" can hold: \`speed\` (factor on every tempo of the effect, 0.1 to 8, default 1); \`color\` if the colour of the effect is fixed, or \`stop1\`, \`stop2\` … for the colours of its gradient in order; \`background\` if the effect has one. Colours left out follow the effect.`,
      `### Custom effect (list \`effects\`)\n\n${table(EFFECT)}`,
      `### Curve (the \`drive\` of a brightness or colour)\n\nAt most ${MAX_CURVES} curves per brightness or colour.\n\n${table(DRIVE)}\n\nShapes to start from:\n\n${CURVE_PRESETS.map((p) => `- ${p.label}: \`${JSON.stringify(p.curve)}\``).join('\n')}`,
      `### Flow (list \`flows\`)\n\n${table(FLOW)}`,
      `### Node of a flow\n\n${table(NODE)}`,
      `### Group (list \`groups\`)\n\n${table(GROUP)}`
    ].join('\n\n'),
    `## 3. The request\n\n${REQUEST_RULES}\n\n\`\`\`json\n${JSON.stringify(EXAMPLE_REQUEST, null, 1)}\n\`\`\``
  ].join('\n\n')
}

const round = (v: number): number => Math.round(v * 100) / 100
const vec = (v: Vec3): Vec3 => ({ x: round(v.x), y: round(v.y), z: round(v.z) })

/** A flow's nodes as a request writes them: no places in the editor, `sceneId` for the scene. */
const requestNodes = (nodes: FlowNode[]): unknown[] =>
  nodes.map((n) => (n.kind === 'start' ? { id: n.id, kind: n.kind, next: n.next } : n.kind === 'wait' ? { id: n.id, kind: n.kind, beats: n.beats, next: n.next } : { id: n.id, kind: n.kind, sceneId: n.lookId, beats: n.beats, next: n.next }))

/** The show in the shape of a request, so that what an assistant reads is what it can send back. */
export function requestOf(show: Show): { groups: Group[]; effects: CustomEffect[]; scenes: Look[]; flows: unknown[] } {
  return { groups: show.groups, effects: show.effects, scenes: show.looks, flows: show.chasers.map((c) => ({ ...c, nodes: requestNodes(c.nodes) })) }
}

const jsonLines = (items: unknown[]): string => (items.length === 0 ? '(none)' : `\`\`\`json\n${items.map((i) => JSON.stringify(i)).join('\n')}\n\`\`\``)

/** The open show for an assistant. Network addresses and picture data stay out: they are of no use to it. */
export function describeShow(show: Show): string {
  const fixtures = show.fixtures.map((f) => {
    const type = show.definitions[f.definition]
    let pixels = 1
    try {
      if (type) pixels = resolveMode(type, f.mode).cells.length
    } catch {
      /* a type that cannot be read counts as one pixel */
    }
    return { id: f.id, name: f.name, type: type?.name ?? f.definition, pixels, lengthMetres: round(f.size.w), position: vec(f.position), rotation: vec(f.rotation) }
  })
  const { groups, effects, scenes, flows } = requestOf(show)
  const folders = [
    ['Scene folders', show.lookFolders],
    ['Effect folders', show.effectFolders],
    ['Flow folders', show.chaserFolders]
  ] as const
  return [
    `## 4. The show that is open: "${show.name}"`,
    `Stage: ${show.stage.width} m wide, ${show.stage.depth} m deep. Positions are in metres: x = left/right, y = up, z = towards the audience. Show tempo while no MIDI clock arrives: ${show.settings.bpm} bpm.`,
    `### Fixtures (cannot be changed by a request)\n\nPixels run along the fixture; \`rotation\` is in degrees.\n\n${jsonLines(fixtures)}`,
    `### Groups\n\n${jsonLines(groups)}`,
    `### Stage objects (scenery only: where the musicians stand)\n\n${jsonLines(show.props.map((p) => ({ name: p.name, kind: p.kind, position: vec(p.position) })))}`,
    `### Pictures (for the effect "image")\n\n${jsonLines(Object.entries(show.images).map(([key, i]) => ({ key, name: i.name, width: i.width, height: i.height })))}`,
    ...folders.filter(([, list]) => list.length > 0).map(([title, list]) => `### ${title}\n\n${jsonLines(list)}`),
    `### Custom effects\n\n${jsonLines(effects)}`,
    `### Scenes\n\n${jsonLines(scenes)}`,
    `### Flows\n\n${jsonLines(flows)}`
  ].join('\n\n')
}

/** The whole text to paste into a chat with an assistant. `wish` is what the user wants built, if they wrote it down. */
export function assistantContext(show: Show, wish = ''): string {
  const asked = wish.trim()
  return [assistantManual(), describeShow(show), `## 5. What the user wants\n\n${asked || '(The user will say so in the conversation. Ask what they would like to build.)'}`].join('\n\n') + '\n'
}

// ---------- reading a request ----------

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Finds the request in what an assistant answered: the text itself, a ``` block in it, or whatever
 * stands between the first and the last brace. Throws with a message for the user.
 */
export function extractRequest(text: string): Rec {
  const fenced = [...text.matchAll(/```[a-zA-Z0-9]*\s*\n([\s\S]*?)```/g)].map((m) => m[1])
  const braces = text.includes('{') && text.lastIndexOf('}') > text.indexOf('{') ? [text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)] : []
  let other = false
  let broken = ''
  for (const candidate of [text, ...fenced, ...braces]) {
    try {
      const value: unknown = JSON.parse(candidate)
      if (isRec(value) && value.format === REQUEST_FORMAT) return value
      if (isRec(value)) other = true
    } catch (err) {
      if (candidate !== text) broken = (err as Error).message
    }
  }
  if (other) throw new Error(`This is JSON, but not a HeavyLight request: "format": "${REQUEST_FORMAT}" is missing.`)
  if (broken) throw new Error(`The request cannot be read, its JSON is faulty: ${broken}`)
  throw new Error('There is no request in this text. It should contain a JSON object, usually in a ```json block.')
}

/** What a request would do, checked against the show and ready to apply. */
export interface Plan {
  groups: Group[]
  effects: CustomEffect[]
  looks: Look[]
  chasers: Chaser[]
  /** One line per entry, for the user to read before applying. */
  changes: string[]
  /** Things that were put right or left out. The request still applies. */
  warnings: string[]
}

export type Checked = { ok: true; plan: Plan } | { ok: false; errors: string[] }

interface Notes {
  errors: string[]
  warnings: string[]
}

const ID = /^[A-Za-z0-9_.-]{1,48}$/
const HEX = /^#[0-9a-f]{6}$/i
const quote = (v: unknown): string => JSON.stringify(v) ?? String(v)
const list = (ids: string[]): string => (ids.length ? ids.map((i) => `"${i}"`).join(', ') : 'none')

/** Notes an error and hands back what to carry on with. */
function fail<T>(c: Notes, message: string, instead: T): T {
  c.errors.push(message)
  return instead
}

function num(c: Notes, raw: Rec, key: string, path: string, min: number, max: number, fallback: number): number {
  const v = raw[key]
  if (v === undefined) return fallback
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    c.errors.push(`${path}.${key} must be a number, not ${quote(v)}.`)
    return fallback
  }
  const clamped = Math.min(max, Math.max(min, v))
  if (clamped !== v) c.warnings.push(`${path}.${key}: ${v} is outside ${min} to ${max}; ${clamped} is used.`)
  return clamped
}

function oneOf<T extends string>(c: Notes, raw: Rec, key: string, path: string, options: readonly T[], fallback: T): T {
  const v = raw[key]
  if (v === undefined) return fallback
  if (options.includes(v as T)) return v as T
  c.errors.push(`${path}.${key} must be one of ${list([...options])}, not ${quote(v)}.`)
  return fallback
}

function bool(c: Notes, raw: Rec, key: string, path: string, fallback: boolean): boolean {
  const v = raw[key]
  if (v === undefined) return fallback
  if (typeof v !== 'boolean') c.errors.push(`${path}.${key} must be true or false, not ${quote(v)}.`)
  return typeof v === 'boolean' ? v : fallback
}

function unknownFields(c: Notes, raw: Rec, docs: Record<string, string | null>, path: string, also: string[] = []): void {
  const known = new Set([...Object.entries(docs).filter(([, d]) => d !== null).map(([k]) => RENAMED[k] ?? k), ...also])
  for (const key of Object.keys(raw)) if (!known.has(key)) c.warnings.push(`${path}.${key} is not a field HeavyLight knows here; it is ignored.`)
}

/** The entries of one list of the request, each with its id (given or new) and where it stands for messages. */
function entries(c: Notes, request: Rec, key: string): { raw: Rec; id: string; path: string }[] {
  const value = request[key]
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) {
    c.errors.push(`${key} must be a list.`)
    return []
  }
  const seen = new Set<string>()
  const out: { raw: Rec; id: string; path: string }[] = []
  value.forEach((raw: unknown, i) => {
    const path = `${key}[${i}]`
    if (!isRec(raw)) return void c.errors.push(`${path} must be an object.`)
    if (raw.id !== undefined && (typeof raw.id !== 'string' || !ID.test(raw.id))) return void c.errors.push(`${path}.id must be a short text of letters, digits, "-" and "_", not ${quote(raw.id)}.`)
    const id = typeof raw.id === 'string' ? raw.id : newId()
    if (seen.has(id)) return void c.errors.push(`${path}.id: "${id}" is used twice in ${key}.`)
    seen.add(id)
    out.push({ raw, id, path })
  })
  return out
}

function nameOf(c: Notes, raw: Rec, path: string, existing: { name: string } | undefined): string {
  if (typeof raw.name === 'string' && raw.name.trim()) return raw.name.trim()
  if (raw.name !== undefined) c.errors.push(`${path}.name must be a text.`)
  else if (!existing) c.errors.push(`${path}.name is missing. A new entry needs a name.`)
  return existing?.name ?? 'Untitled'
}

/** The folder an entry is filed in: as given if the show has it, otherwise as it was. */
function folderOf(c: Notes, raw: Rec, path: string, folders: { id: string }[], before: string | undefined): { folder?: string } {
  const v = raw.folder
  if (v === undefined) return before ? { folder: before } : {}
  if (v === null || v === '') return {}
  if (typeof v === 'string' && folders.some((f) => f.id === v)) return { folder: v }
  c.errors.push(`${path}.folder: the show has no such folder ${quote(v)}. Folders it has: ${list(folders.map((f) => f.id))}. Leave the field out if in doubt.`)
  return {}
}

function triggerOf(c: Notes, raw: Rec, path: string, base: Triggerable, existing: Triggerable | undefined): Triggerable {
  let midi: MidiNote | null = base.midi
  if (raw.midi === null) midi = null
  else if (isRec(raw.midi)) {
    const { channel = 0, note } = raw.midi
    if (!Number.isInteger(note) || (note as number) < 0 || (note as number) > 127) c.errors.push(`${path}.midi.note must be a whole number from 0 to 127, not ${quote(note)}.`)
    else if (!Number.isInteger(channel) || (channel as number) < 0 || (channel as number) > 16) c.errors.push(`${path}.midi.channel must be a whole number from 0 (any) to 16, not ${quote(channel)}.`)
    else midi = { channel: channel as number, note: note as number }
  } else if (raw.midi !== undefined) c.errors.push(`${path}.midi must be { "channel": …, "note": … } or null.`)
  let color = base.color
  if (typeof raw.color === 'string' && HEX.test(raw.color)) color = raw.color
  else if (raw.color !== undefined) c.errors.push(`${path}.color must be a colour like "#ff8800", not ${quote(raw.color)}.`)
  return {
    id: base.id,
    name: nameOf(c, raw, path, existing),
    color,
    fadeIn: num(c, raw, 'fadeIn', path, 0, 5000, base.fadeIn),
    fadeOut: num(c, raw, 'fadeOut', path, 0, 5000, base.fadeOut),
    midi,
    triggerMode: oneOf(c, raw, 'triggerMode', path, ['hold', 'toggle'], base.triggerMode),
    velocity: bool(c, raw, 'velocity', path, base.velocity),
    solo: bool(c, raw, 'solo', path, base.solo)
  }
}

/**
 * Says where a normalised entry differs from what was asked for: values that were put right and
 * fields that were dropped. Fields left out for being at their default are no difference.
 */
function differences(c: Notes, given: unknown, result: unknown, path: string): void {
  if (isRec(given)) {
    if (!isRec(result)) return
    for (const [key, value] of Object.entries(given)) {
      if (key in result) differences(c, value, result[key], `${path}.${key}`)
      else if (!((key === 'amount' && value === 1) || (key === 'chance' && value === 1) || (key === 'background' && value === '#000000') || (key === 'more' && Array.isArray(value) && value.length === 0) || value === null))
        c.warnings.push(`${path}.${key} cannot be used here; it is ignored.`)
    }
  } else if (Array.isArray(given)) {
    if (!Array.isArray(result)) return
    if (given.length !== result.length) c.warnings.push(`${path}: ${given.length} entries were given, ${result.length} could be used.`)
    else given.forEach((g, i) => differences(c, g, result[i], `${path}[${i}]`))
  } else if (given !== result && !(typeof given === 'string' && typeof result === 'string' && given.toLowerCase() === result.toLowerCase())) {
    c.warnings.push(`${path}: ${quote(given)} cannot be used here; ${quote(result)} is used instead.`)
  }
}

function vecOf(v: unknown): Vec3 | null {
  if (!isRec(v)) return null
  const { x = 0, y = 0, z = 0 } = v
  return [x, y, z].every((n) => typeof n === 'number' && Number.isFinite(n)) ? { x: x as number, y: y as number, z: z as number } : null
}

interface Known {
  show: Show
  fixtures: Set<string>
  groups: Set<string>
  effects: Map<string, CustomEffect>
  looks: Map<string, string>
}

function layerOf(c: Notes, raw: unknown, path: string, known: Known, ids: Set<string>): Layer | null {
  if (!isRec(raw)) return fail(c, `${path} must be an object.`, null)
  unknownFields(c, raw, LAYER, path)
  const effect = raw.effect
  if (typeof effect !== 'string') return fail(c, `${path}.effect is missing. It names a preset (${list(EFFECTS.map((e) => e.id))}) or "custom:<id>".`, null)
  const own = customId(effect)
  const custom = own === null ? undefined : known.effects.get(own)
  const preset = own === null ? EFFECT_BY_ID.get(effect) : undefined
  if (own !== null && !custom) c.errors.push(`${path}.effect: there is no custom effect with the id "${own}". Create it under "effects" in the same request, or use one of: ${list([...known.effects.keys()].map(customKey))}.`)
  if (own === null && !preset) c.errors.push(`${path}.effect: there is no preset "${effect}". Presets are ${list(EFFECTS.map((e) => e.id))}; custom effects are written "custom:<id>".`)
  const defs: ParamDef[] = custom ? layerParams(custom) : (preset?.params ?? [])

  const params: Record<string, ParamValue> = own === null ? defaultParams(effect) : { speed: 1 }
  if (raw.params !== undefined && !isRec(raw.params)) c.errors.push(`${path}.params must be an object like { "color": "#ff0000" }.`)
  for (const [key, value] of Object.entries(isRec(raw.params) ? raw.params : {})) {
    const at = `${path}.params.${key}`
    const def = defs.find((d) => d.key === key)
    if (effect === 'image' && key === 'image') {
      if (typeof value === 'string' && known.show.images[value]) params.image = value
      else c.errors.push(`${at}: the show has no picture ${quote(value)}. Pictures it has: ${list(Object.keys(known.show.images))}. Pictures can only be added in the program.`)
    } else if (!def) {
      if (custom || preset) c.warnings.push(`${at} is not a setting of this effect (it has ${list(defs.map((d) => d.key))}); it is ignored.`)
    } else if (def.type === 'color') {
      if (typeof value === 'string' && HEX.test(value)) params[key] = value
      else c.errors.push(`${at} must be a colour like "#ff8800", not ${quote(value)}.`)
    } else if (def.type === 'toggle') {
      if (typeof value === 'boolean') params[key] = value
      else c.errors.push(`${at} must be true or false, not ${quote(value)}.`)
    } else if (def.type === 'select') {
      if (def.options.some((o) => o.value === value)) params[key] = value as string
      else c.errors.push(`${at} must be one of ${list(def.options.map((o) => o.value))}, not ${quote(value)}.`)
    } else params[key] = num(c, { [key]: value }, key, `${path}.params`, def.min, def.max, def.default)
  }
  if (effect === 'image' && typeof params.image !== 'string' && !(isRec(raw.params) && 'image' in raw.params)) c.errors.push(`${path}.params.image is missing: the key of a picture of the show (${list(Object.keys(known.show.images))}).`)

  let plane: Plane | undefined
  if (raw.plane !== undefined && raw.plane !== null) {
    const position = isRec(raw.plane) ? vecOf(raw.plane.position) : null
    const rotation = isRec(raw.plane) ? vecOf(raw.plane.rotation ?? {}) : null
    const { width, height } = isRec(raw.plane) ? raw.plane : ({} as Rec)
    if (effect !== 'image') c.warnings.push(`${path}.plane only applies to the effect "image"; it is ignored.`)
    else if (position && rotation && typeof width === 'number' && width > 0 && typeof height === 'number' && height > 0) plane = { position, rotation, width, height }
    else c.errors.push(`${path}.plane must be { "position": {x,y,z}, "rotation": {x,y,z}, "width": metres, "height": metres }.`)
  }

  const targets: string[] = []
  if (raw.targets !== undefined && !Array.isArray(raw.targets)) c.errors.push(`${path}.targets must be a list of fixture and group ids. An empty list means all fixtures.`)
  for (const t of Array.isArray(raw.targets) ? raw.targets : []) {
    if (typeof t === 'string' && (known.fixtures.has(t) || known.groups.has(t))) targets.push(t)
    else c.errors.push(`${path}.targets: there is no fixture or group with the id ${quote(t)}. Groups: ${list([...known.groups])}. Fixtures: ${list([...known.fixtures])}.`)
  }

  let pick: Layer['pick']
  if (isRec(raw.pick)) pick = { count: Math.round(num(c, raw.pick, 'count', `${path}.pick`, 1, 512, 1)), beats: num(c, raw.pick, 'beats', `${path}.pick`, 1 / 8, 64, 1) }
  else if (raw.pick !== undefined && raw.pick !== null) c.errors.push(`${path}.pick must be { "count": …, "beats": … }.`)

  if (raw.id !== undefined && (typeof raw.id !== 'string' || !ID.test(raw.id))) c.errors.push(`${path}.id must be a short text of letters, digits, "-" and "_", not ${quote(raw.id)}.`)
  const id = typeof raw.id === 'string' && ID.test(raw.id) ? raw.id : newId()
  if (ids.has(id)) c.errors.push(`${path}.id: "${id}" is used twice in this scene.`)
  ids.add(id)

  return {
    id,
    effect,
    params,
    ...(plane ? { plane } : {}),
    targets,
    ...(pick ? { pick } : {}),
    mapping: oneOf(c, raw, 'mapping', path, MAPPINGS, 'fixture'),
    ...(bool(c, raw, 'reverse', path, false) ? { reverse: true } : {}),
    blend: oneOf(c, raw, 'blend', path, BLENDS, 'normal'),
    opacity: num(c, raw, 'opacity', path, 0, 1, 1)
  }
}

type Graph = Pick<Chaser, 'nodes' | 'links'>

/** The chart of a flow as the request gives it: as nodes and links, as plain steps, or not at all (then it stays as it was). */
function graphOf(c: Notes, raw: Rec, path: string, known: Known, before: Graph): Graph {
  const sceneName = (id: string): string | undefined => known.looks.get(id)
  const sceneId = (v: unknown, at: string): string => {
    if (v === undefined || v === null || v === '') return ''
    if (typeof v === 'string' && known.looks.has(v)) return v
    c.errors.push(`${at}.sceneId: there is no scene with the id ${quote(v)}. Create it under "scenes" in the same request, or use one of: ${list([...known.looks.keys()])}.`)
    return ''
  }

  if (raw.nodes === undefined && raw.steps !== undefined) {
    if (!Array.isArray(raw.steps)) return fail(c, `${path}.steps must be a list of { "sceneId": …, "beats": … }.`, before)
    const steps = raw.steps.map((s: unknown, i) => {
      const at = `${path}.steps[${i}]`
      if (!isRec(s)) return fail(c, `${at} must be { "sceneId": …, "beats": … }.`, { lookId: '', beats: 1 })
      return { lookId: sceneId(s.sceneId, at), beats: num(c, s, 'beats', at, 0.01, 1024, 1) }
    })
    return flowFromSteps({ steps, order: 'forward', loop: bool(c, raw, 'loop', path, true) }, sceneName)
  }
  if (raw.nodes === undefined) {
    if (raw.links !== undefined) c.errors.push(`${path}.links needs "nodes" next to it: the two replace the chart together.`)
    return before
  }
  if (!Array.isArray(raw.nodes)) return fail(c, `${path}.nodes must be a list.`, before)

  const placed = new Map(before.nodes.map((n) => [n.id, n]))
  const ids = new Set<string>([START])
  let loose = false
  const nodes: Partial<FlowNode>[] = []
  raw.nodes.forEach((n: unknown, i) => {
    const at = `${path}.nodes[${i}]`
    if (!isRec(n)) return void c.errors.push(`${at} must be an object.`)
    unknownFields(c, n, NODE, at, ['x', 'y'])
    if (typeof n.id !== 'string' || !ID.test(n.id)) return void c.errors.push(`${at}.id is missing or not a short text of letters, digits, "-" and "_".`)
    const next = oneOf(c, n, 'next', at, ['all', 'one'], 'all')
    const old = placed.get(n.id)
    const x = typeof n.x === 'number' ? n.x : old?.x
    const y = typeof n.y === 'number' ? n.y : old?.y
    if (x === undefined || y === undefined) loose = true
    if (n.id === START || n.kind === 'start') {
      if (n.id !== START) return void c.errors.push(`${at}: the start node always has the id "start".`)
      nodes.push({ id: START, kind: 'start', next, x, y })
      return
    }
    if (ids.has(n.id)) return void c.errors.push(`${at}.id: "${n.id}" is used twice in this flow.`)
    ids.add(n.id)
    const kind = oneOf(c, n, 'kind', at, ['scene', 'wait'], 'scene')
    if (typeof n.beats !== 'number') c.errors.push(`${at}.beats is missing: how many beats the node lasts.`)
    nodes.push({ id: n.id, kind, lookId: kind === 'scene' ? sceneId(n.sceneId ?? n.lookId, at) : '', beats: num(c, n, 'beats', at, 0.01, 1024, 1), next, x, y })
  })

  const links: FlowLink[] = []
  if (raw.links !== undefined && !Array.isArray(raw.links)) c.errors.push(`${path}.links must be a list of { "from": …, "to": … }.`)
  ;(Array.isArray(raw.links) ? raw.links : []).forEach((l: unknown, i) => {
    const at = `${path}.links[${i}]`
    if (!isRec(l) || typeof l.from !== 'string' || typeof l.to !== 'string') return void c.errors.push(`${at} must be { "from": node id, "to": node id }.`)
    for (const end of [l.from, l.to]) if (!ids.has(end)) c.errors.push(`${at}: there is no node "${end}" in this flow. Nodes: ${list([...ids])}.`)
    links.push({ from: l.from, to: l.to })
  })
  if (nodes.some((n) => n.id !== START) && !links.some((l) => l.from === START)) c.warnings.push(`${path}: no arrow leaves "start", so nothing begins when the note arrives. Add a link { "from": "start", "to": … }.`)

  if (!nodes.some((n) => n.id === START)) {
    const start = placed.get(START)
    nodes.unshift({ id: START, kind: 'start', next: start?.next ?? 'all', x: start?.x, y: start?.y })
  }
  const graph = normalizeFlow({ nodes: nodes as FlowNode[], links }, sceneName)
  return loose ? tidy(graph, sceneName) : graph
}

/** Reads a request out of `text` and checks it against the show. Nothing is changed yet. */
export function checkRequest(now: Show, text: string): Checked {
  let request: Rec
  try {
    request = extractRequest(text)
  } catch (err) {
    return { ok: false, errors: [(err as Error).message] }
  }
  const c: Notes = { errors: [], warnings: [] }
  const plan: Plan = { groups: [], effects: [], looks: [], chasers: [], changes: [], warnings: c.warnings }
  if (request.version !== 1) c.errors.push(`version must be 1, not ${quote(request.version)}.`)
  for (const key of Object.keys(request)) if (!['format', 'version', 'groups', 'effects', 'scenes', 'flows'].includes(key)) c.warnings.push(`${key} is not part of a request; it is ignored.`)

  const groups = entries(c, request, 'groups')
  const effects = entries(c, request, 'effects')
  const scenes = entries(c, request, 'scenes')
  const flows = entries(c, request, 'flows')
  const known: Known = {
    show: now,
    fixtures: new Set(now.fixtures.map((f) => f.id)),
    groups: new Set([...now.groups.map((g) => g.id), ...groups.map((g) => g.id)]),
    effects: new Map(now.effects.map((e) => [e.id, e])),
    looks: new Map([...now.looks.map((l): [string, string] => [l.id, l.name]), ...scenes.map((s): [string, string] => [s.id, typeof s.raw.name === 'string' ? s.raw.name : (now.looks.find((l) => l.id === s.id)?.name ?? 'Scene')])])
  }
  const what = (existing: unknown, kind: string, name: string): string => `${existing ? 'Changes the' : 'New'} ${kind} “${name}”`

  for (const { raw, id, path } of groups) {
    const existing = now.groups.find((g) => g.id === id)
    unknownFields(c, raw, GROUP, path)
    const fixtureIds: string[] = []
    if (raw.fixtureIds === undefined && !existing) c.errors.push(`${path}.fixtureIds is missing: the ids of the fixtures in the group.`)
    else if (raw.fixtureIds !== undefined && !Array.isArray(raw.fixtureIds)) c.errors.push(`${path}.fixtureIds must be a list of fixture ids.`)
    for (const f of Array.isArray(raw.fixtureIds) ? raw.fixtureIds : []) {
      if (typeof f === 'string' && known.fixtures.has(f)) fixtureIds.push(f)
      else c.errors.push(`${path}.fixtureIds: there is no fixture with the id ${quote(f)}. Fixtures: ${list([...known.fixtures])}.`)
    }
    const group: Group = { id, name: nameOf(c, raw, path, existing), fixtureIds: raw.fixtureIds === undefined && existing ? existing.fixtureIds : fixtureIds }
    plan.groups.push(group)
    plan.changes.push(`${what(existing, 'group', group.name)} with ${group.fixtureIds.length} fixture${group.fixtureIds.length === 1 ? '' : 's'}`)
  }

  for (const { raw, id, path } of effects) {
    const existing = now.effects.find((e) => e.id === id)
    unknownFields(c, raw, EFFECT, path)
    const name = nameOf(c, raw, path, existing)
    for (const key of ['brightness', 'colour'] as const) if (raw[key] !== undefined && !isRec(raw[key])) c.errors.push(`${path}.${key} must be an object with a "mode".`)
    const given = Object.fromEntries(['brightness', 'colour', 'background'].filter((k) => raw[k] !== undefined && raw[k] !== null).map((k) => [k, raw[k]]))
    const { folder: _folder, ...kept } = existing ?? ({} as Partial<CustomEffect>)
    const effect = normalizeEffect({ ...kept, ...(raw.background === null ? { background: undefined } : {}), ...given, id, name, ...folderOf(c, raw, path, now.effectFolders, existing?.folder) } as Partial<CustomEffect>)
    differences(c, given, effect, path)
    known.effects.set(id, effect)
    plan.effects.push(effect)
    plan.changes.push(what(existing, 'effect', name))
  }

  for (const { raw, id, path } of scenes) {
    const existing = now.looks.find((l) => l.id === id)
    unknownFields(c, raw, SCENE, path)
    const base = existing ?? { ...newLook('', now.looks.length + plan.looks.length), id }
    let layers = base.layers
    if (raw.layers === undefined) {
      if (!existing) c.errors.push(`${path}.layers is missing. A scene needs at least one layer to show anything.`)
    } else if (!Array.isArray(raw.layers)) c.errors.push(`${path}.layers must be a list.`)
    else {
      const ids = new Set<string>()
      layers = raw.layers.map((l: unknown, i) => layerOf(c, l, `${path}.layers[${i}]`, known, ids)).filter((l): l is Layer => l !== null)
    }
    const look: Look = { ...triggerOf(c, raw, path, base, existing), layers, ...folderOf(c, raw, path, now.lookFolders, existing?.folder) }
    plan.looks.push(look)
    plan.changes.push(`${what(existing, 'scene', look.name)} with ${layers.length} layer${layers.length === 1 ? '' : 's'}${look.midi ? `, on note ${look.midi.note}` : ''}`)
  }

  for (const { raw, id, path } of flows) {
    const existing = now.chasers.find((f) => f.id === id)
    unknownFields(c, raw, FLOW, path, ['steps', 'loop'])
    const base = existing ?? { ...newChaser('', now.chasers.length + plan.chasers.length), id }
    const { folder: _folder, ...kept } = base
    const graph = graphOf(c, raw, path, known, base)
    const flow: Chaser = {
      ...kept,
      ...triggerOf(c, raw, path, base, existing),
      ...graph,
      tempo: oneOf(c, raw, 'tempo', path, ['own', 'midi'], base.tempo),
      bpm: num(c, raw, 'bpm', path, 20, 400, base.bpm),
      speed: num(c, raw, 'speed', path, 0.25, 4, base.speed),
      crossfade: num(c, raw, 'crossfade', path, 0, 1, base.crossfade),
      ...folderOf(c, raw, path, now.chaserFolders, existing?.folder)
    }
    const count = flow.nodes.length - 1
    if (count === 0) c.warnings.push(`${path}: the flow has no nodes, so it shows nothing.`)
    plan.chasers.push(flow)
    plan.changes.push(`${what(existing, 'flow', flow.name)} with ${count} node${count === 1 ? '' : 's'}${flow.midi ? `, on note ${flow.midi.note}` : ''}`)
  }

  if (plan.changes.length === 0 && c.errors.length === 0) c.errors.push('The request is empty: it has no groups, effects, scenes or flows.')
  if (c.errors.length > 0) return { ok: false, errors: c.errors }

  // Two things on one note start together. That can be meant, so it is only pointed out.
  const after = applyPlan(now, plan)
  const triggered = [...after.looks, ...after.chasers].filter((t) => t.midi)
  for (const mine of [...plan.looks, ...plan.chasers]) {
    if (!mine.midi) continue
    const others = triggered.filter((t) => t.id !== mine.id && t.midi!.note === mine.midi!.note && (t.midi!.channel === mine.midi!.channel || t.midi!.channel === 0 || mine.midi!.channel === 0))
    if (others.length > 0) c.warnings.push(`“${mine.name}” is on note ${mine.midi.note}, which also starts ${others.map((o) => `“${o.name}”`).join(', ')}.`)
  }
  return { ok: true, plan }
}

function upsert<T extends { id: string }>(before: T[], items: T[]): T[] {
  if (items.length === 0) return before
  const by = new Map(items.map((i) => [i.id, i]))
  const there = new Set(before.map((i) => i.id))
  return [...before.map((i) => by.get(i.id) ?? i), ...items.filter((i) => !there.has(i.id))]
}

/** Puts a checked request into a show: entries with a known id are replaced, the others are added at the end. */
export function applyPlan(now: Show, plan: Plan): Show {
  return { ...now, groups: upsert(now.groups, plan.groups), effects: upsert(now.effects, plan.effects), looks: upsert(now.looks, plan.looks), chasers: upsert(now.chasers, plan.chasers) }
}
