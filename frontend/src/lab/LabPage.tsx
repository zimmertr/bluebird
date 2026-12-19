// The Summary lab (local only): every setting on the left, the real app at a
// desk's and a phone's size on the right.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './page.css'
import { COLOURS, type ColourKey, DESIGNS, type Knobs, type Setup, type Theme, setupOf } from './state'

const BASE = '0d074727'
const KEY = 'bluebird-summary-lab-2'
const opts = (...o: [string, string][]) => o
type Row =
  | { key: keyof Knobs; label: string; kind: 'pick'; of: [string, string][] }
  | { key: keyof Knobs; label: string; kind: 'range'; min: number; max: number; step: number; unit: string }
  | { key: keyof Knobs; label: string; kind: 'flag' | 'text' }
const pick = (key: keyof Knobs, label: string, ...of: [string, string][]): Row => ({ key, label, kind: 'pick', of })
const range = (key: keyof Knobs, label: string, min: number, max: number, step = 1, unit = 'px'): Row => ({ key, label, kind: 'range', min, max, step, unit })
const flag = (key: keyof Knobs, label: string): Row => ({ key, label, kind: 'flag' })

const AXIS = opts(['temp', 'Temperature'], ['wind', 'Wind'], ['elevation', 'Elevation'], ['freeze', 'Freezing level'], ['depth', 'Snow on the ground'], ['score', 'Bluebird score'])
const GROUPS: [string, Row[]][] = [
  ['This layout', [
    range('count', 'Destinations, desk', 1, 18, 1, ''), range('countPhone', 'Destinations, phone', 1, 18, 1, ''), range('perDay', 'Destinations a day', 1, 8, 1, ''),
    range('split', 'Left half', 30, 75, 1, '%'), pick('xAxis', 'Across', ...AXIS), pick('yAxis', 'Up', ...AXIS),
    range('goodAt', 'Good from', 50, 95, 1, ''), range('fairAt', 'Fair from', 10, 80, 1, ''),
  ]],
  ['Overall summary', [
    pick('overall', 'Says', ...opts(['sentences', 'Full sentences'], ['short', 'Short'], ['headline', 'Headline and the rest'], ['none', 'Nothing'])),
    pick('overallPlace', 'Where', ...opts(['top', 'Above'], ['bottom', 'Below'])),
    flag('word', 'Opening word'), { key: 'wordText', label: 'It says', kind: 'text' }, pick('wordStyle', 'Its style', ...opts(['tag', 'Solid tag'], ['bold', 'Bold'])),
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
const HEX = /^#[0-9a-f]{6}$/i

interface View { design: string; theme: Theme | 'both'; desk: number; phone: string; scenario: string; show: 'both' | 'desk' | 'phone'; days: number; map: boolean }
interface Saved { view: View; setups: Record<string, Setup>; stars: string[] }
const START: Saved = { view: { design: 'pick', theme: 'both', desk: 1380, phone: '488x844', scenario: 'mixed', show: 'both', days: 7, map: false }, setups: {}, stars: [] }
function load(): Saved {
  try {
    const held = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    return held ? { ...START, ...held, view: { ...START.view, ...held.view } } : START
  } catch { return START }
}
const dayOf = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }

type LabWindow = Window & { setLab?: (s: Setup, t: Theme) => void; labSent?: string }
function Frame({ w, h, scale, crop = 0, theme, setup, scenario, days, label }: { w: number; h: number; scale: number; crop?: number; theme: Theme; setup: Setup; scenario: string; days: number; label: string }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [over, setOver] = useState<number | null>(null)
  const send = useCallback(() => {
    const win = ref.current?.contentWindow as LabWindow | null | undefined
    if (!win) return
    const text = theme + JSON.stringify(setup)
    if (win.setLab && win.labSent !== text) { win.setLab(setup, theme); win.labSent = text }
    const pane = win.document.querySelector('[data-tour="summary"]')
    setOver(pane && pane.querySelector('[data-results-summary] li, [data-lab-lead] .s-body') ? pane.scrollHeight - pane.clientHeight : null)
  }, [setup, theme])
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
  const [past, setPast] = useState<Saved['setups'][]>([])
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
  const { view, setups, stars } = saved
  const design = DESIGNS.find((d) => d.id === view.design) ?? DESIGNS[0]
  const preset = setupOf(design.id)
  const setup: Setup = setups[design.id] ?? preset
  // A setting shows only while it does something.
  const live = (key: keyof Knobs) =>
    !(/^(overallPlace|overallScale|word|wordText|wordStyle)$/.test(key) && setup.knobs.overall === 'none') && !(/^word(Text|Style)$/.test(key) && !setup.knobs.word)
  const look = (v: Partial<View>) => setSaved((s) => ({ ...s, view: { ...s.view, ...v } }))
  const change = (next: Setup | null) => {
    setPast((p) => [...p.slice(-60), setups])
    setSaved((s) => { const held = { ...s.setups }; if (next) held[design.id] = next; else delete held[design.id]; return { ...s, setups: held } })
  }
  const knob = (key: keyof Knobs, value: unknown) => change({ ...setup, knobs: { ...setup.knobs, [key]: value } as Knobs })
  const colour = (theme: Theme, key: ColourKey, hex: string) => change({ ...setup, [theme]: { ...setup[theme], [key]: hex } })
  const undo = () => { const last = past[past.length - 1]; if (last) { setPast(past.slice(0, -1)); setSaved((s) => ({ ...s, setups: last })) } }
  const exported = () => JSON.stringify({ lab: 2, base: BASE, design: design.id, name: design.name, starred: stars, ...setup }, null, 1)
  const copy = () => {
    const text = exported()
    setJson(text)
    navigator.clipboard.writeText(text).then(() => setSaid('Copied.'), () => setSaid('Select the text below and copy it.'))
  }
  const bring = () => {
    try {
      const got = JSON.parse(json) as Partial<Setup> & { design?: string }
      const id = DESIGNS.some((d) => d.id === got.design && (got as { lab?: number }).lab === 2) ? got.design! : design.id
      const base = setupOf(id)
      setPast((p) => [...p, setups])
      setSaved((s) => ({ ...s, view: { ...s.view, design: id }, setups: { ...s.setups, [id]: { knobs: { ...base.knobs, ...got.knobs }, dark: { ...base.dark, ...got.dark }, light: { ...base.light, ...got.light } } } }))
      setSaid('Loaded.')
    } catch { setSaid('That is not JSON from this lab.') }
  }
  useEffect(() => {
    const step = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea') || !/^Arrow(Left|Right)$/.test(e.key)) return
      const i = DESIGNS.findIndex((d) => d.id === view.design) + (e.key === 'ArrowRight' ? 1 : -1)
      look({ design: DESIGNS[(i + DESIGNS.length) % DESIGNS.length].id })
    }
    addEventListener('keydown', step)
    return () => removeEventListener('keydown', step)
  })
  const [pw, ph] = view.phone.split('x').map(Number)
  const themes: Theme[] = view.theme === 'both' ? ['dark', 'light'] : [view.theme]
  const deskScale = Math.min(1, room / view.desk)
  const group = (g: string) => COLOURS.filter((c) => c[0] === g)
  const shared = { setup, scenario: view.scenario, days: view.days }
  return (
    <div className="L">
      <aside className="knobs">
        <h1>Summary lab 2</h1>
        <p>Whole layouts, cards included. The weather is made up.</p>
        <div className="row">
          <button type="button" id="export" onClick={copy}>Export JSON</button>
          <button type="button" id="undo" disabled={past.length === 0} onClick={undo}>Undo</button>
          <button type="button" id="reset" disabled={!setups[design.id]} onClick={() => change(null)}>Reset this design</button>
        </div>
        <textarea id="json" aria-label="Settings as JSON" placeholder="Export puts the settings here. Paste some in to load them." value={json} onChange={(e) => setJson(e.target.value)} />
        <div className="row"><button type="button" id="import" disabled={json === ''} onClick={bring}>Load this JSON</button><span role="status">{said}</span></div>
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
        {design.id !== 'now' && <details open>
          <summary>Colours</summary>
          <div className="c head"><span>Click a square for the wheel, or type a hex code</span><span>Dark</span><span>Light</span></div>
          {[...new Set(COLOURS.map((c) => c[0]))].map((g) => (
            <div key={g}>
              <div className="group">{g}</div>
              {group(g).map(([, key, label]) => (
                <div key={key} className={`c ${setup.dark[key] === preset.dark[key] && setup.light[key] === preset.light[key] ? '' : 'changed'}`}>
                  <span>{label}</span>
                  {(['dark', 'light'] as const).map((t) => <Colour key={t} id={`${t}-${key}`} value={setup[t][key]} was={preset[t][key]} onChange={(hex) => colour(t, key, hex)} />)}
                </div>
              ))}
            </div>
          ))}
        </details>}
      </aside>
      <main className="main">
        <div className="rail">
          {DESIGNS.map((d, i) => (
            <button key={d.id} id={`design-${d.id}`} type="button" aria-pressed={d.id === design.id} onClick={() => look({ design: d.id })}>
              <small>{i + 1}</small>{d.name}{stars.includes(d.id) && ' ★'}{setups[d.id] && ' •'}
            </button>
          ))}
        </div>
        <div className="view">
          <span className="what"><b>{design.name}.</b> {design.what}</span>
          <button type="button" id="star" aria-pressed={stars.includes(design.id)} onClick={() => setSaved((s) => ({ ...s, stars: stars.includes(design.id) ? stars.filter((x) => x !== design.id) : [...stars, design.id] }))}>★ Star it</button>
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
