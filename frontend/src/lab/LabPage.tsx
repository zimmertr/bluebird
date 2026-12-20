// The combined Summary lab (local only): one of the second lab's layouts with one
// of the first lab's summary designs over it, the real app on the right.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './page.css'
import { COLOURS, type ColourKey, DESIGNS, type Knobs, type Setup, type Theme, setupOf } from './state'
import { LEAD_COLOURS, LEAD_DESIGNS, type LeadColourKey, type LeadKnobs, type LeadSetup, leadSetupOf } from './leadState'

const BASE = '0d074727'
const KEY = 'bluebird-summary-lab-3'
const opts = (...o: [string, string][]) => o
type Row =
  | { key: keyof Knobs; label: string; kind: 'pick'; of: [string, string][] }
  | { key: keyof Knobs; label: string; kind: 'range'; min: number; max: number; step: number; unit: string }
  | { key: keyof Knobs; label: string; kind: 'flag' | 'text' }
const pick = (key: keyof Knobs, label: string, ...of: [string, string][]): Row => ({ key, label, kind: 'pick', of })
const range = (key: keyof Knobs, label: string, min: number, max: number, step = 1, unit = 'px'): Row => ({ key, label, kind: 'range', min, max, step, unit })
const flag = (key: keyof Knobs, label: string): Row => ({ key, label, kind: 'flag' })
type LRow =
  | { key: keyof LeadKnobs; label: string; kind: 'pick'; of: [string, string][] }
  | { key: keyof LeadKnobs; label: string; kind: 'range'; min: number; max: number; step: number; unit: string }
  | { key: keyof LeadKnobs; label: string; kind: 'flag' | 'text' }
const lpick = (key: keyof LeadKnobs, label: string, ...of: [string, string][]): LRow => ({ key, label, kind: 'pick', of })
const lrange = (key: keyof LeadKnobs, label: string, min: number, max: number, step = 1, unit = 'px'): LRow => ({ key, label, kind: 'range', min, max, step, unit })
const lflag = (key: keyof LeadKnobs, label: string): LRow => ({ key, label, kind: 'flag' })

const AXIS = opts(['temp', 'Temperature'], ['wind', 'Wind'], ['elevation', 'Elevation'], ['freeze', 'Freezing level'], ['depth', 'Snow on the ground'], ['score', 'Bluebird score'])
const GROUPS: [string, Row[]][] = [
  ['This layout', [
    range('count', 'Destinations, desk', 1, 18, 1, ''), range('countPhone', 'Destinations, phone', 1, 18, 1, ''), range('perDay', 'Destinations a day', 1, 8, 1, ''),
    range('split', 'Left half', 30, 75, 1, '%'), pick('xAxis', 'Across', ...AXIS), pick('yAxis', 'Up', ...AXIS),
    range('goodAt', 'Good from', 50, 95, 1, ''), range('fairAt', 'Fair from', 10, 80, 1, ''),
  ]],
  ['Summary', [
    pick('overall', 'Summary', ...opts(['sentences', 'Shown'], ['short', 'Shown, short on the story'], ['headline', 'Shown, a headline on the story'], ['none', 'Hidden'])),
  ]],
  ['What it shows', [
    flag('score', 'Score'), flag('window', 'Best window'), flag('bars', 'Hours'), flag('weather', 'Weather'), flag('ground', 'Freezing level and snow'), flag('metrics', 'Numbers with icons'),
    flag('warnings', 'Warnings'), flag('elevation', 'Elevation'), flag('remove', 'Remove button'), flag('notes', 'Air quality note'),
  ]],
  ['How it is drawn', [
    pick('scoreStyle', 'Score as', ...opts(['badge', 'A coloured badge'], ['ring', 'A ring'], ['plain', 'A plain number'], ['dot', 'A dot and a number'])),
    pick('barStyle', 'Hours as', ...opts(['bars', 'Bars'], ['blocks', 'Solid blocks'], ['line', 'A line'])),
    pick('bestMark', 'Mark the best', ...opts(['outline', 'Outline'], ['fill', 'Fill'], ['none', 'No mark'])),
    pick('boxes', 'Boxes', ...opts(['filled', 'Filled'], ['outlined', 'Outlined'], ['none', 'None'])), flag('shadow', 'Shadow'),
  ]],
  ['Sizes', [
    range('textDesk', 'Text, desk', 11, 22), range('textPhone', 'Text, phone', 11, 22), range('headScale', 'Headings, times that', 1, 3.2, 0.05, '×'), range('overallScale', 'Summary, times that', 0.9, 2, 0.05, '×'), range('scoreSize', 'Main score', 14, 120),
    range('leading', 'Line height', 1.1, 1.8, 0.02, ''), range('pad', 'Room inside', 0, 32), range('gap', 'Room between', 0, 32), range('radius', 'Rounded corners', 0, 28), range('line', 'Lines', 0, 5),
  ]],
]
const LEAD_GROUPS: [string, LRow[]][] = [
  ['Layout', [
    lpick('layout', 'Made of', ...opts(['sentence', 'A paragraph'], ['headline', 'Headline and paragraph'], ['lines', 'A line each, with icons'], ['facts', 'Facts'], ['chips', 'Chips in a row'])),
    lpick('place', 'Where', ...opts(['above', 'Above the cards'], ['below', 'Below the cards'], ['side', 'A column beside them'], ['card', 'The first card'])),
    lrange('sideWidth', 'Column width', 220, 520, 10),
    lpick('align', 'Align', ...opts(['left', 'Left'], ['center', 'Centred'])),
    lrange('width', 'Text width at a desk', 40, 100, 5, '%'),
    lrange('phoneLines', 'Phone shows, then More', 0, 5, 1, ' lines'),
  ]],
  ['Words', [
    lpick('wording', 'Wording', ...opts(['full', 'Full sentences'], ['short', 'Short'])),
    lflag('showDay', 'Best day'), lflag('showTop', 'Top destination'), lflag('showOther', 'Weather, averages'), lflag('showProblem', 'Shared problem'),
    lflag('ownLines', 'A line per sentence'), lflag('boldFacts', 'Bold the numbers'), lflag('underline', 'Underline names'),
    lpick('problemMark', 'Mark the problem', ...opts(['none', 'No'], ['icon', 'Warning icon'], ['colour', 'In its colour'])),
  ]],
  ['Opening word', [
    lflag('word', 'Show it'), { key: 'wordText', label: 'It says', kind: 'text' } as LRow,
    lpick('wordStyle', 'Style', ...opts(['tag', 'Solid tag'], ['outline', 'Outlined tag'], ['bold', 'Bold'], ['above', 'Bold, on its own line'])),
  ]],
  ['Text', [
    lrange('sizeDesk', 'Size, desk', 12, 34), lrange('sizePhone', 'Size, phone', 12, 28),
    lrange('headScale', 'Headline, times that', 1, 2.6, 0.05, '×'), lrange('weight', 'Weight', 300, 700, 50, ''), lrange('leading', 'Line height', 1.1, 1.8, 0.02, ''),
  ]],
  ['Box', [
    lrange('padY', 'Room above and below', 0, 40), lrange('padX', 'Room at the sides', 0, 48), lrange('inset', 'Set in from the edges', 0, 32), lrange('radius', 'Rounded corners', 0, 28),
    lrange('line', 'Line', 0, 6), lflag('box', 'Line all round'), lflag('shadow', 'Shadow'), lflag('fade', 'Fade the background'),
  ]],
  ['Extras', [
    lpick('visual', 'Beside the words', ...opts(['none', 'Nothing'], ['score', 'The best score'], ['date', 'A calendar page'], ['weather', 'A weather icon'])),
    lpick('graphic', 'Graphic', ...opts(['none', 'None'], ['week', 'A tile a day'], ['bars', 'A bar a day'], ['spread', 'Every destination on a scale'])),
    lpick('graphicPlace', 'Graphic goes', ...opts(['beside', 'Beside, at a desk'], ['under', 'Under'])),
    lflag('hills', 'Mountains behind'), lflag('factBoxes', 'Boxes round the facts'),
  ]],
  ['Cards', [lrange('cardGap', 'Gap between cards', 0, 24), lrange('cardRadius', 'Card corners', 0, 24)]],
]
const HEX = /^#[0-9a-f]{6}$/i

interface View { design: string; lead: string; theme: Theme | 'both'; desk: number; phone: string; scenario: string; show: 'both' | 'desk' | 'phone'; days: number; map: boolean }
interface Saved { view: View; setups: Record<string, Setup>; leads: Record<string, LeadSetup>; stars: string[] }
const START: Saved = { view: { design: 'now', lead: 'now', theme: 'both', desk: 1380, phone: '488x844', scenario: 'mixed', show: 'both', days: 7, map: false }, setups: {}, leads: {}, stars: [] }
function load(): Saved {
  try {
    const held = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    return held ? { ...START, ...held, view: { ...START.view, ...held.view } } : START
  } catch { return START }
}
const dayOf = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }

type LabWindow = Window & { setLab?: (s: Setup, t: Theme, l: LeadSetup) => void; labSent?: string }
function Frame({ w, h, scale, crop = 0, theme, setup, lead, scenario, days, label }: { w: number; h: number; scale: number; crop?: number; theme: Theme; setup: Setup; lead: LeadSetup; scenario: string; days: number; label: string }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [over, setOver] = useState<number | null>(null)
  const send = useCallback(() => {
    const win = ref.current?.contentWindow as LabWindow | null | undefined
    if (!win) return
    const text = theme + JSON.stringify(setup) + JSON.stringify(lead)
    if (win.setLab && win.labSent !== text) { win.setLab(setup, theme, lead); win.labSent = text }
    const pane = win.document.querySelector('[data-tour="summary"]')
    setOver(pane && pane.querySelector('[data-results-summary] li, [data-layout] .s-body') ? pane.scrollHeight - pane.clientHeight : null)
  }, [setup, lead, theme])
  useEffect(() => { send(); const t = setInterval(send, 300); return () => clearInterval(t) }, [send])
  return (
    <figure className="frame" style={{ margin: 0 }}>
      <div style={{ width: w * scale, height: (h - crop) * scale }}>
        <iframe ref={ref} key={`${scenario}${days}`} name={`lab|${scenario}`} title={label} src={`/?list=wa-bakers-dozen&avalanche=1&mode=days&d1=${dayOf(0)}&d2=${dayOf(days - 1)}`} style={{ width: w, height: h, marginTop: -crop * scale, transform: `scale(${scale})` }} />
      </div>
      <p>{label}, {w} by {h}. {over === null ? 'Loading' : over > 0 ? <span className="over">Scrolls by {over}px</span> : <span className="fits">Fits without scrolling</span>}</p>
    </figure>
  )
}

function Colour({ id, value, was, onChange }: { id: string; value: string; was: string; onChange: (hex: string) => void }) {
  const [text, setText] = useState(value)
  const [held, setHeld] = useState(value)
  if (held !== value) { setHeld(value); setText(value) }
  return (
    <span className="hex" title={value === was ? undefined : `Was ${was}`}>
      <input type="color" id={id} aria-label={`${id} colour wheel`} value={value} onChange={(e) => onChange(e.target.value)} />
      <input type="text" id={`${id}-hex`} aria-label={`${id} hex code`} className={HEX.test(text) ? '' : 'bad'} value={text} spellCheck={false} maxLength={7}
        onChange={(e) => { const t = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setText(t); if (HEX.test(t)) onChange(t.toLowerCase()) }}
        onBlur={() => setText(value)} />
    </span>
  )
}

function Lab() {
  const [saved, setSaved] = useState(load)
  const [past, setPast] = useState<Pick<Saved, 'setups' | 'leads'>[]>([])
  const [json, setJson] = useState('')
  const [said, setSaid] = useState('')
  const stage = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(1000)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* private mode */ } }, [saved])
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const watch = new ResizeObserver(() => setRoom(el.clientWidth - 30))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const { view, setups, leads, stars } = saved
  const design = DESIGNS.find((d) => d.id === view.design) ?? DESIGNS[0]
  const preset = setupOf(design.id)
  const setup: Setup = setups[design.id] ?? preset
  const summary = LEAD_DESIGNS.find((d) => d.id === view.lead) ?? LEAD_DESIGNS[0]
  const leadPreset = leadSetupOf(summary.id)
  const lead: LeadSetup = leads[summary.id] ?? leadPreset
  const pair = `${design.id}+${summary.id}`
  const cards = design.id === 'now'
  const leadLive = (key: keyof LeadKnobs) => cards || !/^(cardGap|cardRadius|sideWidth)$/.test(key)
  // A setting shows only while it does something.
  const live = (key: keyof Knobs) => !/^(overallPlace|overallScale|word|wordText|wordStyle)$/.test(key)
  const look = (v: Partial<View>) => setSaved((s) => ({ ...s, view: { ...s.view, ...v } }))
  const keep = () => setPast((p) => [...p.slice(-60), { setups, leads }])
  const change = (next: Setup | null) => {
    keep()
    setSaved((s) => { const held = { ...s.setups }; if (next) held[design.id] = next; else delete held[design.id]; return { ...s, setups: held } })
  }
  const knob = (key: keyof Knobs, value: unknown) => change({ ...setup, knobs: { ...setup.knobs, [key]: value } as Knobs })
  const colour = (theme: Theme, key: ColourKey, hex: string) => change({ ...setup, [theme]: { ...setup[theme], [key]: hex } })
  const changeLead = (next: LeadSetup | null) => {
    keep()
    setSaved((s) => { const held = { ...s.leads }; if (next) held[summary.id] = next; else delete held[summary.id]; return { ...s, leads: held } })
  }
  const leadKnob = (key: keyof LeadKnobs, value: unknown) => changeLead({ ...lead, knobs: { ...lead.knobs, [key]: value } as LeadKnobs })
  const leadColour = (theme: Theme, key: LeadColourKey, hex: string) => changeLead({ ...lead, [theme]: { ...lead[theme], [key]: hex } })
  const undo = () => { const last = past[past.length - 1]; if (last) { setPast(past.slice(0, -1)); setSaved((s) => ({ ...s, ...last })) } }
  const exported = () => JSON.stringify({ lab: 3, base: BASE, layout: design.id, layoutName: design.name, summary: summary.id, summaryName: summary.name, starred: stars,
    layoutSettings: setup, summarySettings: lead }, null, 1)
  const copy = () => {
    const text = exported()
    setJson(text)
    navigator.clipboard.writeText(text).then(() => setSaid('Copied.'), () => setSaid('Select the text below and copy it.'))
  }
  // Takes this lab's export, or one from either earlier lab: a second-lab export
  // carries "lab": 2 and a layout, a first-lab export no "lab" and a summary design.
  const bring = () => {
    try {
      type Part = { knobs?: object; dark?: object; light?: object }
      const got = JSON.parse(json) as Part & { lab?: number; design?: string; layout?: string; summary?: string; layoutSettings?: Part; summarySettings?: Part; starred?: string[] }
      let layoutId: string | null = null, layoutPart: Part | null = null, leadId: string | null = null, leadPart: Part | null = null
      if (got.lab === 3) { layoutId = got.layout ?? null; layoutPart = got.layoutSettings ?? null; leadId = got.summary ?? null; leadPart = got.summarySettings ?? null }
      else if (got.lab === 2) { layoutId = got.design ?? null; layoutPart = got }
      else if (got.knobs) { leadId = got.design ?? null; leadPart = got }
      else throw new Error('unknown')
      keep()
      setSaved((s) => {
        const next = { ...s, view: { ...s.view }, setups: { ...s.setups }, leads: { ...s.leads } }
        if (layoutPart) {
          const id = DESIGNS.some((d) => d.id === layoutId) ? layoutId! : design.id
          const base = setupOf(id)
          next.view.design = id
          next.setups[id] = { knobs: { ...base.knobs, ...layoutPart.knobs }, dark: { ...base.dark, ...layoutPart.dark }, light: { ...base.light, ...layoutPart.light } }
        }
        if (leadPart) {
          const id = LEAD_DESIGNS.some((d) => d.id === leadId) ? leadId! : summary.id
          const base = leadSetupOf(id)
          next.view.lead = id
          next.leads[id] = { knobs: { ...base.knobs, ...leadPart.knobs }, dark: { ...base.dark, ...leadPart.dark }, light: { ...base.light, ...leadPart.light } }
        }
        return next
      })
      setSaid(got.lab === 3 ? 'Loaded.' : got.lab === 2 ? 'Loaded as the layout.' : 'Loaded as the summary.')
    } catch { setSaid('That is not JSON from these labs.') }
  }
  useEffect(() => {
    // The arrows step through the layouts, and with Shift through the summary designs.
    const step = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea') || !/^Arrow(Left|Right)$/.test(e.key)) return
      const by = e.key === 'ArrowRight' ? 1 : -1
      if (e.shiftKey) { const i = LEAD_DESIGNS.findIndex((d) => d.id === view.lead) + by; look({ lead: LEAD_DESIGNS[(i + LEAD_DESIGNS.length) % LEAD_DESIGNS.length].id }) }
      else { const i = DESIGNS.findIndex((d) => d.id === view.design) + by; look({ design: DESIGNS[(i + DESIGNS.length) % DESIGNS.length].id }) }
    }
    addEventListener('keydown', step)
    return () => removeEventListener('keydown', step)
  })
  const [pw, ph] = view.phone.split('x').map(Number)
  const themes: Theme[] = view.theme === 'both' ? ['dark', 'light'] : [view.theme]
  const deskScale = Math.min(1, room / view.desk)
  const group = (g: string) => COLOURS.filter((c) => c[0] === g)
  const layoutGroups = [...new Set(COLOURS.map((c) => c[0]))].filter((g) => g !== 'Overall summary')
  const leadGroups = [...new Set(LEAD_COLOURS.map((c) => c[0]))].filter((g) => cards || (g !== 'Cards' && g !== 'Buttons and bars'))
  const shared = { setup, lead, scenario: view.scenario, days: view.days }
  return (
    <div className="L">
      <aside className="knobs">
        <h1>Summary lab 3</h1>
        <p>A layout, with a summary design over it. The weather is made up.</p>
        <div className="row">
          <button type="button" id="export" onClick={copy}>Export JSON</button>
          <button type="button" id="undo" disabled={past.length === 0} onClick={undo}>Undo</button>
          <button type="button" id="reset" disabled={!setups[design.id]} onClick={() => change(null)}>Reset the layout</button>
          <button type="button" id="reset-lead" disabled={!leads[summary.id]} onClick={() => changeLead(null)}>Reset the summary</button>
        </div>
        <textarea id="json" aria-label="Settings as JSON" placeholder="Export puts the settings here. Paste some in to load them." value={json} onChange={(e) => setJson(e.target.value)} />
        <div className="row"><button type="button" id="import" disabled={json === ''} onClick={bring}>Load this JSON</button><span role="status">{said}</span></div>
        <h2>Layout: {design.name}</h2>
        {GROUPS.map(([title, every]) => [title, every.filter((r) => design.uses.includes(r.key) && live(r.key))] as const).filter(([, rows]) => rows.length > 0).map(([title, rows], g) => (
          <details key={title} open={g < 3}>
            <summary>{title}</summary>
            {rows.map((r) => {
              const value = setup.knobs[r.key]
              const id = `k-${r.key}`
              return (
                <div key={r.key} className={`k ${value === preset.knobs[r.key] ? '' : 'changed'}`}>
                  <label htmlFor={id}>{r.label}</label>
                  {r.kind === 'pick' ? (
                    <select id={id} className="wide" value={String(value)} onChange={(e) => knob(r.key, e.target.value)}>{r.of.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                  ) : r.kind === 'range' ? (
                    <><input id={id} type="range" min={r.min} max={r.max} step={r.step} value={Number(value)} onChange={(e) => knob(r.key, Number(e.target.value))} /><span>{Number(value)}{r.unit}</span></>
                  ) : r.kind === 'flag' ? (
                    <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => knob(r.key, e.target.checked)} />
                  ) : (
                    <input id={id} type="text" className="wide" value={String(value)} onChange={(e) => knob(r.key, e.target.value)} />
                  )}
                </div>
              )
            })}
          </details>
        ))}
        {!cards && <details>
          <summary>Layout colours</summary>
          <div className="c head"><span>Click a square for the wheel, or type a hex code</span><span>Dark</span><span>Light</span></div>
          {layoutGroups.map((g) => (
            <div key={g}>
              <div className="group">{g}</div>
              {group(g).map(([, key, label]) => (
                <div key={key} className={`c ${setup.dark[key] === preset.dark[key] && setup.light[key] === preset.light[key] ? '' : 'changed'}`}>
                  <span>{label}</span>
                  {(['dark', 'light'] as const).map((t) => <Colour key={t} id={`b-${t}-${key}`} value={setup[t][key]} was={preset[t][key]} onChange={(hex) => colour(t, key, hex)} />)}
                </div>
              ))}
            </div>
          ))}
        </details>}
        <h2>Summary: {summary.name}</h2>
        {setup.knobs.overall === 'none' && <p className="note">The layout hides the summary. Show it under Summary above.</p>}
        {LEAD_GROUPS.map(([title, every]) => [title, every.filter((r) => leadLive(r.key))] as const).filter(([, rows]) => rows.length > 0).map(([title, rows], g) => (
          <details key={title} open={g < 2}>
            <summary>{title}</summary>
            {rows.map((r) => {
              const value = lead.knobs[r.key]
              const id = `l-${r.key}`
              const of = r.kind === 'pick' && r.key === 'place' && !cards ? r.of.filter(([v]) => v === 'above' || v === 'below') : r.kind === 'pick' ? r.of : []
              return (
                <div key={r.key} className={`k ${value === leadPreset.knobs[r.key] ? '' : 'changed'}`}>
                  <label htmlFor={id}>{r.label}</label>
                  {r.kind === 'pick' ? (
                    <select id={id} className="wide" value={String(value)} onChange={(e) => leadKnob(r.key, e.target.value)}>{of.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                  ) : r.kind === 'range' ? (
                    <><input id={id} type="range" min={r.min} max={r.max} step={r.step} value={Number(value)} onChange={(e) => leadKnob(r.key, Number(e.target.value))} /><span>{Number(value)}{r.unit}</span></>
                  ) : r.kind === 'flag' ? (
                    <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => leadKnob(r.key, e.target.checked)} />
                  ) : (
                    <input id={id} type="text" className="wide" value={String(value)} onChange={(e) => leadKnob(r.key, e.target.value)} />
                  )}
                </div>
              )
            })}
          </details>
        ))}
        <details>
          <summary>Summary colours</summary>
          <div className="c head"><span>Click a square for the wheel, or type a hex code</span><span>Dark</span><span>Light</span></div>
          {leadGroups.map((g) => (
            <div key={g}>
              <div className="group">{g}</div>
              {LEAD_COLOURS.filter((c) => c[0] === g).map(([, key, label]) => (
                <div key={key} className={`c ${lead.dark[key] === leadPreset.dark[key] && lead.light[key] === leadPreset.light[key] ? '' : 'changed'}`}>
                  <span>{label}</span>
                  {(['dark', 'light'] as const).map((t) => <Colour key={t} id={`l-${t}-${key}`} value={lead[t][key]} was={leadPreset[t][key]} onChange={(hex) => leadColour(t, key, hex)} />)}
                </div>
              ))}
            </div>
          ))}
        </details>
      </aside>
      <main className="main">
        <div className="rail"><span className="rail-name">Layout</span>
          {DESIGNS.map((d, i) => (
            <button key={d.id} id={`design-${d.id}`} type="button" aria-pressed={d.id === design.id} onClick={() => look({ design: d.id })}>
              <small>{i + 1}</small>{d.name}{stars.some((x) => x.startsWith(`${d.id}+`)) && ' ★'}{setups[d.id] && ' •'}
            </button>
          ))}
        </div>
        <div className="rail"><span className="rail-name">Summary</span>
          {LEAD_DESIGNS.map((d, i) => (
            <button key={d.id} id={`lead-${d.id}`} type="button" aria-pressed={d.id === summary.id} onClick={() => look({ lead: d.id })}>
              <small>{i + 1}</small>{d.name}{stars.some((x) => x.endsWith(`+${d.id}`)) && ' ★'}{leads[d.id] && ' •'}
            </button>
          ))}
        </div>
        <div className="view">
          <span className="what"><b>{design.name}.</b> {design.what} <b>{summary.name}.</b> {summary.what}</span>
          <button type="button" id="star" aria-pressed={stars.includes(pair)} onClick={() => setSaved((s) => ({ ...s, stars: stars.includes(pair) ? stars.filter((x) => x !== pair) : [...stars, pair] }))}>★ Star this pair</button>
          <label>Theme <select id="v-theme" value={view.theme} onChange={(e) => look({ theme: e.target.value as View['theme'] })}><option value="both">Both</option><option value="dark">Dark</option><option value="light">Light</option></select></label>
          <label>Show <select id="v-show" value={view.show} onChange={(e) => look({ show: e.target.value as View['show'] })}><option value="both">Desk and phone</option><option value="desk">Desk</option><option value="phone">Phone</option></select></label>
          <label>Desk <select id="v-desk" value={view.desk} onChange={(e) => look({ desk: Number(e.target.value) })}>{[1024, 1180, 1380, 1728, 2056].map((w) => <option key={w} value={w}>{w}px</option>)}</select></label>
          <label><input id="v-map" type="checkbox" checked={view.map} onChange={(e) => look({ map: e.target.checked })} /> Map</label>
          <label>Phone <select id="v-phone" value={view.phone} onChange={(e) => look({ phone: e.target.value })}><option value="488x844">Yours</option><option value="412x742">412 by 742</option><option value="393x660">393 by 660</option><option value="360x640">360 by 640</option></select></label>
          <label>Forecast <select id="v-scenario" value={view.scenario} onChange={(e) => look({ scenario: e.target.value })}><option value="mixed">One good day</option><option value="good">Good all week</option><option value="poor">Poor all week</option><option value="smoke">Smoke</option></select></label>
          <label>Days <select id="v-days" value={view.days} onChange={(e) => look({ days: Number(e.target.value) })}>{[1, 2, 3, 5, 7].map((n) => <option key={n}>{n}</option>)}</select></label>
        </div>
        <div className="stage" ref={stage}>
          {view.show !== 'phone' && themes.map((t) => <Frame key={`desk-${t}`} {...shared} theme={t} w={view.desk} h={900} crop={view.map ? 0 : 400} scale={deskScale} label={`Desk, ${t}`} />)}
          {view.show !== 'desk' && themes.map((t) => <Frame key={`phone-${t}`} {...shared} theme={t} w={pw} h={ph} scale={1} label={`Phone, ${t}`} />)}
        </div>
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Lab />)
