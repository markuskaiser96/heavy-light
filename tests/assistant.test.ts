import { describe, expect, it } from 'vitest'
import { applyPlan, assistantContext, assistantManual, checkRequest, EXAMPLE_REQUEST, extractRequest, REQUEST_FORMAT, requestOf, SHOW_PARTS, type Plan } from '../src/shared/assistant'
import { editBoth, editDraft } from '../src/shared/drafts'
import { EFFECTS } from '../src/shared/effects'
import { START } from '../src/shared/flow'
import { demoShow, emptyShow, normalizeShow } from '../src/shared/show'
import type { Show } from '../src/shared/types'

/** The demo show as it comes out of a file. */
const demo = (): Show => normalizeShow(JSON.parse(JSON.stringify(demoShow())))
const request = (parts: Record<string, unknown>): string => JSON.stringify({ format: REQUEST_FORMAT, version: 1, ...parts })

function planOf(show: Show, text: string): Plan {
  const checked = checkRequest(show, text)
  if (!checked.ok) throw new Error(checked.errors.join('\n'))
  return checked.plan
}

const errorsOf = (show: Show, text: string): string[] => {
  const checked = checkRequest(show, text)
  return checked.ok ? [] : checked.errors
}

describe('description for an AI assistant', () => {
  it('lists every preset with all of its settings', () => {
    const manual = assistantManual()
    for (const effect of EFFECTS) {
      expect(manual).toContain(`\`${effect.id}\` (${effect.name})`)
      for (const p of effect.params) expect(manual).toContain(`\`${p.key}\` (${p.label})`)
    }
  })

  it('names the fields of a request and leaves out what a request cannot set', () => {
    const manual = assistantManual()
    for (const field of ['`layers`', '`targets`', '`mapping`', '`brightness`', '`colour`', '`scatter`', '`sceneId`', '`crossfade`', '`fixtureIds`']) expect(manual).toContain(field)
    expect(manual).not.toContain('`lookId`')
    expect(manual).not.toContain('`x`:')
  })

  it('sorts every part of the show', () => {
    expect(Object.keys(SHOW_PARTS).sort()).toEqual(Object.keys(emptyShow()).sort())
  })

  it('describes the show without network addresses or picture data, and ends with the wish', () => {
    const show = demo()
    const text = assistantContext(show, '  A red wave on the left beams  ')
    expect(text).toContain('"id":"beam-1"')
    expect(text).toContain('"pixels":96')
    expect(text).toContain('"key":"flames"')
    expect(text).toContain('"id":"g-left"')
    expect(text).toContain('Warm wash')
    expect(text).not.toContain('192.168.')
    expect(text).not.toContain(show.images.flames.data.slice(0, 40))
    expect(text.trimEnd().endsWith('A red wave on the left beams')).toBe(true)
  })

  it('carries an example that the program accepts as it is', () => {
    const show = demo()
    expect(assistantManual()).toContain('"id": "beat-flash"')
    const plan = planOf(show, JSON.stringify(EXAMPLE_REQUEST))
    expect(plan.warnings).toEqual([])
    expect(plan.changes).toHaveLength(4)
    const after = applyPlan(show, plan)
    expect(after.effects.at(-1)?.id).toBe('beat-flash')
    expect(after.looks.at(-1)?.layers[1]).toMatchObject({ effect: 'custom:beat-flash', blend: 'add', opacity: 0.8, params: { speed: 1, color: '#ffd9a0' } })
    const flow = after.chasers.at(-1)!
    expect(flow.nodes.map((n) => [n.id, n.lookId])).toEqual([[START, ''], ['a', 'red-floor'], ['b', 'red-with-flash']])
    // Nodes given without a place are laid out from the start to the right.
    expect(flow.nodes[1].x).toBeGreaterThan(flow.nodes[0].x)
    expect(flow.nodes[2].x).toBeGreaterThan(flow.nodes[1].x)
    // What comes out is a show the file format accepts unchanged.
    expect(normalizeShow(JSON.parse(JSON.stringify(after)))).toEqual(after)
  })
})

describe('request from an AI assistant', () => {
  it('reads back the show it was shown without changing anything', () => {
    const show = demo()
    const plan = planOf(show, request(requestOf(show)))
    expect(plan.warnings).toEqual([])
    expect(applyPlan(show, plan)).toEqual(show)
  })

  it('finds the request inside an answer with text around it', () => {
    const answer = `Here is a warm scene for you.\n\n\`\`\`json\n${JSON.stringify({ format: REQUEST_FORMAT, version: 1, scenes: [{ name: 'Amber', layers: [{ effect: 'solid', params: { color: '#ffaa00' } }] }] }, null, 2)}\n\`\`\`\n\nPaste it into HeavyLight {as it is}.`
    expect(extractRequest(answer).format).toBe(REQUEST_FORMAT)
    const plan = planOf(demo(), answer)
    expect(plan.looks[0]).toMatchObject({ name: 'Amber', midi: null, triggerMode: 'hold', fadeOut: 150 })
    expect(plan.looks[0].layers[0]).toMatchObject({ effect: 'solid', params: { color: '#ffaa00' }, targets: [], mapping: 'fixture', blend: 'normal', opacity: 1 })
    expect(plan.looks[0].id).toMatch(/^[a-z0-9]+$/)
  })

  it('says what is wrong with text that holds no request', () => {
    expect(errorsOf(demo(), 'Sure, I can help with that!')[0]).toMatch(/no request/)
    expect(errorsOf(demo(), '```json\n{ "format": "heavylight-request", "scenes": [ }\n```')[0]).toMatch(/JSON is faulty/)
    expect(errorsOf(demo(), '{ "scenes": [] }')[0]).toMatch(/not a HeavyLight request/)
    expect(errorsOf(demo(), request({}))[0]).toMatch(/empty/)
  })

  it('refuses what points at things that do not exist, and names what does', () => {
    const errors = errorsOf(
      demo(),
      request({
        scenes: [
          {
            name: 'Broken',
            layers: [
              { effect: 'laser' },
              { effect: 'custom:nowhere' },
              { effect: 'solid', targets: ['g-left', 'g-middle'], params: { color: 'red' } },
              { effect: 'image', params: { image: 'clouds' } },
              { effect: 'chase', mapping: 'diagonal' }
            ]
          }
        ],
        flows: [{ name: 'Lost', nodes: [{ id: 'a', kind: 'scene', sceneId: 'look-99', beats: 2 }], links: [{ from: 'start', to: 'b' }] }],
        groups: [{ name: 'Ghosts', fixtureIds: ['beam-1', 'beam-77'] }]
      })
    )
    expect(errors.join('\n')).toMatch(/layers\[0\]\.effect: there is no preset "laser"/)
    expect(errors.join('\n')).toMatch(/layers\[1\]\.effect: there is no custom effect with the id "nowhere".*"custom:comet"/)
    expect(errors.join('\n')).toMatch(/layers\[2\]\.targets: there is no fixture or group with the id "g-middle"/)
    expect(errors.join('\n')).toMatch(/layers\[2\]\.params\.color must be a colour/)
    expect(errors.join('\n')).toMatch(/no picture "clouds".*"flames"/)
    expect(errors.join('\n')).toMatch(/layers\[4\]\.mapping must be one of/)
    expect(errors.join('\n')).toMatch(/nodes\[0\]\.sceneId: there is no scene with the id "look-99"/)
    expect(errors.join('\n')).toMatch(/links\[0\]: there is no node "b"/)
    expect(errors.join('\n')).toMatch(/fixtureIds: there is no fixture with the id "beam-77"/)
    expect(errors).toHaveLength(9)
  })

  it('puts right what it can and says so', () => {
    const plan = planOf(
      demo(),
      request({
        effects: [{ id: 'odd', name: 'Odd', brightnes: {}, brightness: { mode: 'curve', drive: { direction: 'pingpong', hz: 99, over: 'time' } } }],
        scenes: [{ name: 'Fast', mood: 'happy', layers: [{ effect: 'strobe', params: { rate: 80, colour: '#ffffff' } }] }]
      })
    )
    expect(plan.looks[0].layers[0].params).toMatchObject({ rate: 25, color: '#ffffff' })
    expect(plan.effects[0].brightness.drive).toMatchObject({ direction: 'forward', hz: 30 })
    expect(plan.warnings).toHaveLength(6)
    expect(plan.warnings.join('\n')).toMatch(/effects\[0\]\.brightnes is not a field/)
    expect(plan.warnings.join('\n')).toMatch(/drive\.direction: "pingpong" cannot be used here; "forward" is used instead/)
    expect(plan.warnings.join('\n')).toMatch(/drive\.hz: 99 cannot be used here; 30 is used instead/)
    expect(plan.warnings.join('\n')).toMatch(/scenes\[0\]\.mood is not a field/)
    expect(plan.warnings.join('\n')).toMatch(/params\.rate: 80 is outside 1 to 25; 25 is used/)
    expect(plan.warnings.join('\n')).toMatch(/params\.colour is not a setting of this effect \(it has "color", "rate", "duty"\)/)
  })

  it('changes an entry with a known id and keeps what the request leaves out', () => {
    const show = demo()
    const before = show.looks.find((l) => l.id === 'look-1')!
    const plan = planOf(show, request({ scenes: [{ id: 'look-1', fadeOut: 2000, midi: { note: 37 } }], flows: [{ id: 'chaser-1', crossfade: 0.25 }], effects: [{ id: 'comet', background: '#100020' }] }))
    expect(plan.changes).toEqual(['Changes the effect “Comet”', 'Changes the scene “Warm wash” with 1 layer, on note 37', 'Changes the flow “Colour walk” with 4 nodes, on note 48'])
    expect(plan.warnings).toEqual(['“Warm wash” is on note 37, which also starts “Blue tide”.'])
    const after = applyPlan(show, plan)
    expect(after.looks).toHaveLength(show.looks.length)
    expect(after.looks[0]).toEqual({ ...before, fadeOut: 2000, midi: { channel: 0, note: 37 } })
    expect(after.chasers[0]).toEqual({ ...show.chasers[0], crossfade: 0.25 })
    expect(after.effects[1]).toEqual({ ...show.effects[1], background: '#100020' })
  })

  it('builds a flow from plain steps and lets layers aim at a group of the same request', () => {
    const show = demo()
    const plan = planOf(
      show,
      request({
        groups: [{ id: 'outer', name: 'Outer', fixtureIds: ['beam-1', 'beam-13'] }],
        scenes: [{ id: 'edges', name: 'Edges', layers: [{ effect: 'solid', targets: ['outer'], pick: { count: 1, beats: 0.5 }, reverse: true }] }],
        flows: [{ name: 'Blink', steps: [{ sceneId: 'edges', beats: 1 }, { sceneId: '', beats: 1 }], loop: true }]
      })
    )
    expect(plan.looks[0].layers[0]).toMatchObject({ targets: ['outer'], pick: { count: 1, beats: 0.5 }, reverse: true })
    const flow = plan.chasers[0]
    expect(flow.nodes.map((n) => n.lookId)).toEqual(['', 'edges', ''])
    expect(flow.links).toEqual([
      { from: START, to: flow.nodes[1].id },
      { from: flow.nodes[1].id, to: flow.nodes[2].id },
      { from: flow.nodes[2].id, to: flow.nodes[1].id }
    ])
  })

  it('goes into the saved show and into open drafts alike, and leaves other drafts alone', () => {
    const saved = demo()
    const drafts = editDraft({ show: saved, saved }, (s) => ({ ...s, looks: s.looks.map((l) => (l.id === 'look-2' ? { ...l, name: 'Draft name' } : l)) }))
    const plan = planOf(drafts.show, JSON.stringify(EXAMPLE_REQUEST))
    const after = editBoth(drafts, (s) => applyPlan(s, plan))
    expect(after.saved.looks.map((l) => l.id)).toContain('red-floor')
    expect(after.show.looks.map((l) => l.id)).toContain('red-floor')
    expect(after.saved.looks.find((l) => l.id === 'look-2')?.name).toBe('Blue tide')
    expect(after.show.looks.find((l) => l.id === 'look-2')?.name).toBe('Draft name')
  })
})
