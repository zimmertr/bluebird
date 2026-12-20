// The score badge's ink and colours, tried in the real app (#956). Local only.
import { useEffect, useMemo, useState } from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import './page.css'

type Ink = 'best' | 'black' | 'white'
type Theme = 'dark' | 'light'
interface Setup { anchors: string[]; ink: Ink }
interface View { preset: string; theme: Theme | 'both'; scenario: string; frames: string[]; lowest: boolean }

const STOPS = [0, 20, 40, 60, 85]
const MAIN = ['#991b1b', '#ef4444', '#f97316', '#eab308', '#22c55e']
const PRESETS: Record<string, { label: string; note: string; setup: Setup }> = {
  main: { label: 'Now (main)', note: 'Each score picks black or white, whichever reads better. Flips at 15.', setup: { anchors: MAIN, ink: 'best' } },
  flat: { label: 'Near-flat reds, black', note: '0 starts at #e23b3b, so black clears 4.5:1 on every score.', setup: { anchors: ['#e23b3b', ...MAIN.slice(1)], ink: 'black' } },
  red700: { label: 'Red-700 reds, black', note: '0 starts at #b91c1c. Black clears 3:1 (large text), not 4.5:1.', setup: { anchors: ['#b91c1c', ...MAIN.slice(1)], ink: 'black' } },
  keep: { label: 'Keep colours, black', note: 'Colours unchanged, black on all. 2.53:1 at 0.', setup: { anchors: MAIN, ink: 'black' } },
  white: { label: 'Keep colours, white', note: 'Colours unchanged, white on all. Fails on yellow and green.', setup: { anchors: MAIN, ink: 'white' } },
}
const FRAMES: Record<string, { label: string; w: number; h: number; view: 'summary' | 'table'; scale: number }> = {
  deskSummary: { label: 'Desk, Summary', w: 1380, h: 900, view: 'summary', scale: 0.5 },
  deskTable: { label: 'Desk, Table', w: 1380, h: 900, view: 'table', scale: 0.5 },
  phone: { label: 'Phone, Summary', w: 412, h: 876, view: 'summary', scale: 0.62 },
}
const KEY = 'score-ink-lab'
const HEX = /^#[0-9a-f]{6}$/i
const START = { setup: PRESETS.main.setup, view: { preset: 'main', theme: 'both', scenario: 'spread', frames: ['deskSummary', 'phone'], lowest: true } as View }

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
function colourAt(score: number, anchors: string[]): number[] {
  const a = [...anchors, anchors[4]].map(rgb)
  const t = [...STOPS, 110]
  for (let i = 1; i < t.length; i++)
    if (score <= t[i]) {
      const f = Math.min(1, (score - t[i - 1]) / (t[i] - t[i - 1]))
      return a[i - 1].map((c, k) => Math.round(c + (a[i][k] - c) * f))
    }
  return a[a.length - 1]
}
const lum = (c: number[]) => {
  const f = (x: number) => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
}
const onBlack = (c: number[]) => (lum(c) + 0.05) / 0.05
const onWhite = (c: number[]) => 1.05 / (lum(c) + 0.05)
function inkFor(score: number, s: Setup): { ink: string; ratio: number } {
  const c = colourAt(score, s.anchors)
  const black = onBlack(c), white = onWhite(c)
  if (s.ink === 'black' || (s.ink === 'best' && black >= white)) return { ink: '#000000', ratio: black }
  return { ink: '#ffffff', ratio: white }
}

function Colour({ label, value, was, onChange }: { label: string; value: string; was: string; onChange: (hex: string) => void }) {
  const [text, setText] = useState(value)
  const [held, setHeld] = useState(value)
  if (held !== value) { setHeld(value); setText(value) }
  return (
    <div className={`c ${value === was ? '' : 'changed'}`}>
      <span>{label}</span>
      <span className="hex">
        <input type="color" aria-label={`${label} colour wheel`} value={value} onChange={(e) => onChange(e.target.value)} />
        <input type="text" aria-label={`${label} hex code`} className={HEX.test(text) ? '' : 'bad'} value={text} spellCheck={false} maxLength={7}
          onChange={(e) => { const t = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setText(t); if (HEX.test(t)) onChange(t.toLowerCase()) }}
          onBlur={() => setText(value)} />
      </span>
      <button type="button" disabled={value === was} onClick={() => onChange(was)}>Reset</button>
    </div>
  )
}

function Frame({ id, theme, setup, scenario, lowest }: { id: string; theme: Theme; setup: Setup; scenario: string; lowest: boolean }) {
  const f = FRAMES[id]
  const ask = JSON.stringify({ ...setup, theme, view: f.view })
  const days = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
  return (
    <figure className="frame">
      <div style={{ width: f.w * f.scale, height: f.h * f.scale }}>
        <iframe key={ask + scenario + lowest} name={`lab|${scenario}|${ask}`} title={f.label} src={`/?list=wa-bakers-dozen&mode=days&d1=${days(0)}&d2=${days(2)}${lowest ? '&rank=score-lowest' : ''}`}
          style={{ width: f.w, height: f.h, transform: `scale(${f.scale})` }} />
      </div>
      <p>{f.label}, {theme}</p>
    </figure>
  )
}

function Lab() {
  const [state, setState] = useState(() => {
    try { return { ...START, ...(JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}) } as typeof START } catch { return START }
  })
  const { setup, view } = state
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state])
  // The frames reload on a change, so a drag of the wheel settles first.
  const [settled, setSettled] = useState(setup)
  useEffect(() => { const t = setTimeout(() => setSettled(setup), 500); return () => clearTimeout(t) }, [setup])
  const base = PRESETS[view.preset]?.setup ?? PRESETS.main.setup
  const set = (s: Partial<Setup>) => setState((st) => ({ ...st, setup: { ...st.setup, ...s } }))
  const setView = (v: Partial<View>) => setState((st) => ({ ...st, view: { ...st.view, ...v } }))
  const scores = useMemo(() => Array.from({ length: 101 }, (_, i) => i), [])
  const worst = useMemo(() => scores.map((s) => ({ s, ...inkFor(s, setup) })).reduce((a, b) => (b.ratio < a.ratio ? b : a)), [scores, setup])
  const failing = scores.filter((s) => inkFor(s, setup).ratio < 4.5)
  const inks = new Set(scores.map((s) => inkFor(s, setup).ink))
  const themes: Theme[] = view.theme === 'both' ? ['dark', 'light'] : [view.theme]
  const exported = JSON.stringify({ preset: view.preset, anchors: Object.fromEntries(STOPS.map((s, i) => [s, setup.anchors[i]])), ink: setup.ink }, null, 2)
  return (
    <div className="L">
      <aside className="knobs">
        <h1>Score ink lab</h1>
        <p>The score's colours and the number on its badge, in the real app over made-up weather.</p>
        <div className="group">Start from</div>
        <div className="row">
          {Object.entries(PRESETS).map(([id, p]) => (
            <button key={id} type="button" aria-pressed={view.preset === id} onClick={() => setState((st) => ({ ...st, setup: p.setup, view: { ...st.view, preset: id } }))}>{p.label}</button>
          ))}
        </div>
        <p className="note">{PRESETS[view.preset]?.note}</p>
        <div className="group">Number ink</div>
        <div className="row">
          {(['best', 'black', 'white'] as Ink[]).map((ink) => (
            <button key={ink} type="button" aria-pressed={setup.ink === ink} onClick={() => set({ ink })}>{ink === 'best' ? 'Best per score' : ink === 'black' ? 'Black' : 'White'}</button>
          ))}
        </div>
        <div className="group">Score colours</div>
        <div className="c head"><span>At score</span><span>Colour</span><span /></div>
        {STOPS.map((stop, i) => (
          <Colour key={stop} label={String(stop)} value={setup.anchors[i]} was={base.anchors[i]}
            onChange={(hex) => set({ anchors: setup.anchors.map((a, k) => (k === i ? hex : a)) })} />
        ))}
        <div className="group">Contrast</div>
        <p>{inks.size === 1 ? 'One ink on every score.' : 'Black on some scores, white on others.'} Worst: {worst.ratio.toFixed(2)}:1 at {worst.s}.</p>
        <p className={failing.length ? 'over' : 'fits'}>{failing.length ? `Under 4.5:1 on ${failing.length} scores (${failing[0]} to ${failing[failing.length - 1]}).` : 'Every score clears 4.5:1.'}</p>
        <div className="group">Frames</div>
        <div className="row">
          {Object.entries(FRAMES).map(([id, f]) => (
            <button key={id} type="button" aria-pressed={view.frames.includes(id)}
              onClick={() => setView({ frames: view.frames.includes(id) ? view.frames.filter((x) => x !== id) : [...view.frames, id] })}>{f.label}</button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          {(['both', 'dark', 'light'] as const).map((t) => <button key={t} type="button" aria-pressed={view.theme === t} onClick={() => setView({ theme: t })}>{t === 'both' ? 'Both themes' : t}</button>)}
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          {['spread', 'poor', 'mixed', 'good'].map((s) => <button key={s} type="button" aria-pressed={view.scenario === s} onClick={() => setView({ scenario: s })}>{s === 'spread' ? 'Every score' : s}</button>)}
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <button type="button" aria-pressed={view.lowest} onClick={() => setView({ lowest: true })}>Lowest first</button>
          <button type="button" aria-pressed={!view.lowest} onClick={() => setView({ lowest: false })}>Highest first</button>
        </div>
        <div className="group">Export</div>
        <textarea readOnly value={exported} onFocus={(e) => e.target.select()} />
        <button type="button" onClick={() => navigator.clipboard?.writeText(exported)}>Copy JSON</button>
      </aside>
      <main className="main">
        <div className="strip">
          {scores.filter((s) => s % 5 === 0).map((s) => {
            const c = colourAt(s, setup.anchors)
            const { ink, ratio } = inkFor(s, setup)
            return (
              <div key={s} className="badge-cell">
                <span className="badge" style={{ background: `rgb(${c.join(',')})`, color: ink }}>{s}</span>
                <small className={ratio < 4.5 ? 'over' : ''}>{ratio.toFixed(1)}</small>
              </div>
            )
          })}
        </div>
        <div className="stage">
          {view.frames.flatMap((id) => themes.map((t) => <Frame key={id + t} id={id} theme={t} setup={settled} scenario={view.scenario} lowest={view.lowest} />))}
        </div>
      </main>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(<Lab />)
