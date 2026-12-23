// The lab page: the real app in frames, with the settings beside them. Local
// to the lab branch: none of this ships.
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './page.css'
import { FRAMES, INTRO, KNOBS, PRESETS, TITLE, frameOf, type FrameSpec, type Knob, type Knobs } from './spec'
import { START, type Theme } from './state'

interface View { theme: Theme | 'both'; shown: string[]; scale: number }
interface Saved { knobs: Knobs; view: View }
const KEY = `bluebird_lab_${TITLE}`
const FIRST: Saved = { knobs: START, view: { theme: 'dark', shown: FRAMES.filter((f) => f.first).map((f) => f.id), scale: 100 } }
function load(): Saved {
  try {
    const held = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    return held ? { knobs: { ...START, ...held.knobs }, view: { ...FIRST.view, ...held.view } } : FIRST
  } catch { return FIRST }
}

function Frame({ spec, theme, knobs, scale, turn }: { spec: FrameSpec; theme: Theme; knobs: Knobs; scale: number; turn: number }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const send = useCallback(() => {
    ref.current?.contentWindow?.postMessage({ lab: knobs, theme }, '*')
  }, [knobs, theme])
  useEffect(() => { send(); const t = setInterval(send, 300); return () => clearInterval(t) }, [send])
  const fit = Math.min(1, scale / 100)
  const { origin, steps, src } = frameOf(spec, knobs)
  return (
    <figure className="frame" style={{ margin: 0 }}>
      <div style={{ width: spec.w * fit, height: spec.h * fit }}>
        <iframe ref={ref} key={`${steps}${origin}${turn}`} name={`lab|${steps}`} title={spec.label} src={origin + src} style={{ width: spec.w, height: spec.h, transform: `scale(${fit})` }} />
      </div>
      <p>{spec.label}, {theme}, {spec.w} by {spec.h}{fit < 1 ? `, shown at ${Math.round(fit * 100)}%` : ''}</p>
    </figure>
  )
}

function Field({ knob, value, set, changed }: { knob: Knob; value: Knobs[keyof Knobs]; set: (v: string | number | boolean) => void; changed: boolean }) {
  const id = `k-${knob.key}`
  return (
    <div className={`k ${changed ? 'changed' : ''}`}>
      <label htmlFor={id}>{knob.label}</label>
      {knob.kind === 'select' && (
        <select id={id} className="wide" value={String(value)} onChange={(e) => set(e.target.value)}>
          {knob.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
      {knob.kind === 'range' && (
        <>
          <input id={id} type="range" min={knob.min} max={knob.max} step={knob.step ?? 1} value={Number(value)} onChange={(e) => set(Number(e.target.value))} />
          <span>{String(value)}{knob.unit ?? 'px'}</span>
        </>
      )}
      {knob.kind === 'check' && <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => set(e.target.checked)} />}
      {knob.kind === 'text' && <input id={id} type="text" className="wide" value={String(value)} onChange={(e) => set(e.target.value)} />}
    </div>
  )
}

function LabPage() {
  const [saved, setSaved] = useState(load)
  const [json, setJson] = useState('')
  const [said, setSaid] = useState('')
  const [turn, setTurn] = useState(0)
  const { knobs, view } = saved
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* private mode */ } }, [saved])
  const change = (key: string, v: string | number | boolean) => setSaved((s) => ({ ...s, knobs: { ...s.knobs, [key]: v } }))
  const look = (v: Partial<View>) => setSaved((s) => ({ ...s, view: { ...s.view, ...v } }))
  const groups = useMemo(() => [...new Set(KNOBS.map((k) => k.group))], [])
  const text = JSON.stringify({ lab: TITLE, ...knobs }, null, 2)
  const copy = () => {
    setJson(text)
    navigator.clipboard.writeText(text).then(() => setSaid('Copied.'), () => setSaid('Select the text below and copy it.'))
  }
  const read = () => {
    try {
      const { lab: _lab, ...rest } = JSON.parse(json) as Record<string, unknown>
      setSaved((s) => ({ ...s, knobs: { ...START, ...(rest as Partial<Knobs>) } }))
      setSaid('Loaded.')
    } catch { setSaid('That is not JSON.') }
  }
  const themes: Theme[] = view.theme === 'both' ? ['dark', 'light'] : [view.theme]
  const frames = FRAMES.filter((f) => view.shown.includes(f.id))
  return (
    <div className="L">
      <aside className="knobs">
        <h1>{TITLE}</h1>
        <p>{INTRO}</p>
        {PRESETS.length > 0 && (
          <div className="row" style={{ marginBottom: 10 }}>
            {PRESETS.map((p) => (
              <button key={p.name} type="button" aria-pressed={Object.entries(p.knobs).every(([k, v]) => knobs[k as keyof Knobs] === v)} onClick={() => setSaved((s) => ({ ...s, knobs: { ...s.knobs, ...p.knobs } }))}>{p.name}</button>
            ))}
          </div>
        )}
        <div className="row">
          <button type="button" id="export" onClick={copy}>Export JSON</button>
          <button type="button" onClick={read} disabled={json.trim() === ''}>Load JSON</button>
          <button type="button" onClick={() => setSaved((s) => ({ ...s, knobs: START }))}>Reset</button>
          <span>{said}</span>
        </div>
        <textarea id="json" aria-label="Settings as JSON" placeholder="Export puts the settings here. Paste some in and press Load JSON." value={json} onChange={(e) => setJson(e.target.value)} />
        {groups.filter((g) => KNOBS.some((k) => k.group === g && (k.when?.(knobs) ?? true))).map((g) => (
          <details key={g} open>
            <summary>{g}</summary>
            {KNOBS.filter((k) => k.group === g && (k.when?.(knobs) ?? true)).map((k) => (
              <div key={k.key}>
                <Field knob={k} value={knobs[k.key]} set={(v) => change(k.key, v)} changed={knobs[k.key] !== k.start} />
                {k.note && <p className="note" style={{ color: '#90a1b9', fontSize: 12 }}>{k.note}</p>}
              </div>
            ))}
          </details>
        ))}
      </aside>
      <main className="main" style={{ gridTemplateRows: 'auto minmax(0, 1fr)' }}>
        <div className="view">
          <label>Theme <select value={view.theme} onChange={(e) => look({ theme: e.target.value as View['theme'] })}><option value="both">Both</option><option value="dark">Dark</option><option value="light">Light</option></select></label>
          <label>Frame size <select value={view.scale} onChange={(e) => look({ scale: Number(e.target.value) })}>{[100, 80, 66, 50].map((n) => <option key={n} value={n}>{n}%</option>)}</select></label>
          <span className="row">
            {FRAMES.map((f) => (
              <button key={f.id} type="button" aria-pressed={view.shown.includes(f.id)} onClick={() => look({ shown: view.shown.includes(f.id) ? view.shown.filter((x) => x !== f.id) : [...view.shown, f.id] })}>{f.label}</button>
            ))}
          </span>
          <button type="button" onClick={() => setTurn((n) => n + 1)}>Reload frames</button>
        </div>
        <div className="stage">
          {frames.flatMap((f) => themes.map((t) => <Frame key={`${f.id}-${t}`} spec={f} theme={t} knobs={knobs} scale={view.scale} turn={turn} />))}
        </div>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><LabPage /></StrictMode>)
