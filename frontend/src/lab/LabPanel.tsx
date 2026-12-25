// Lab only (#1155): the switcher for the Hazards column, in a React root of
// its own over the app, so the app's own handlers never see a press on it.
import { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { BUTTON_ACCENT, BUTTON_SECONDARY, SURFACE_CARD, TEXT } from '../styles'
import { IN_FRAME, type Knobs, START, setLab, useLab } from './state'
import './lab.css'

type Options<K extends keyof Knobs> = readonly (readonly [Knobs[K], string])[]
const LAYOUT: Options<'layout'> = [
  ['columns', 'Wildfire, Closure and Avalanche danger (now)'],
  ['labels', 'One column, the Summary\u2019s labels'],
  ['text', 'One column, plain words'],
]
const AIR: Options<'air'> = [['in', 'AQI over 150 in the column'], ['out', 'No AQI in the column']]
const FIRE: Options<'fire'> = [['word', 'Wildfire'], ['miles', 'Wildfire and its miles']]
const HEADING: Options<'heading'> = [['Hazards', 'Hazards'], ['Dangers', 'Dangers'], ['Warnings', 'Warnings']]
const PLACE: Options<'place'> = [['end', 'Where Wildfire stands now'], ['lead', 'After Best window']]

function Pick<K extends keyof Knobs>({ name, label, options }: { name: K; label: string; options: Options<K> }) {
  const lab = useLab()
  const off = name !== 'layout' && lab.layout === 'columns'
  return (
    <div className="lab-row">
      <span className={`${TEXT.caption} lab-label`}>{label}</span>
      {options.map(([value, text]) => (
        <button
          key={String(value)}
          type="button"
          disabled={off}
          aria-pressed={lab[name] === value}
          onClick={() => setLab({ [name]: value } as Partial<Knobs>)}
          className={`${lab[name] === value ? BUTTON_ACCENT : BUTTON_SECONDARY} lab-opt`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

// The lab's link names a report: Analyze is pressed once, when it can run.
function useAutoRun() {
  useEffect(() => {
    let done = false
    const timer = setInterval(() => {
      if (done) return
      const run = [...document.querySelectorAll<HTMLButtonElement>('main button')].find(
        (b) => b.textContent?.trim() === 'Analyze' && !b.disabled && b.getAttribute('aria-disabled') !== 'true',
      )
      if (!run || !document.querySelector('.maplibregl-canvas')) return
      done = true
      setTimeout(() => run.click(), 1200)
      clearInterval(timer)
    }, 300)
    return () => clearInterval(timer)
  }, [])
}

function Knobs() {
  return (
    <>
      <Pick name="layout" label="The table's danger columns" options={LAYOUT} />
      <Pick name="air" label="Unhealthy air" options={AIR} />
      <Pick name="fire" label="A wildfire's label" options={FIRE} />
      <Pick name="heading" label="Heading" options={HEADING} />
      <Pick name="place" label="Where it stands" options={PLACE} />
    </>
  )
}

function Panel() {
  const lab = useLab()
  const [open, setOpen] = useState(true)
  const [phone, setPhone] = useState(false)
  const [copied, setCopied] = useState(false)
  useAutoRun()
  const json = JSON.stringify(lab)
  const theme = () => {
    const frame = document.querySelector<HTMLIFrameElement>('#lab-frame')?.contentDocument
    for (const doc of [document, frame]) doc?.querySelector<HTMLButtonElement>('button[aria-label^="Switch to"][aria-label$="theme"]')?.click()
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${BUTTON_SECONDARY} lab-opt lab-reopen`}>
        Lab
      </button>
    )
  }
  return (
    <>
      {phone && (
        <div className="lab-stage">
          <iframe id="lab-frame" title="The app on a phone" src={`/${location.search}`} width={390} height={844} />
        </div>
      )}
      <div className={`${SURFACE_CARD} lab-card`}>
        <p className={TEXT.subheading}>One column for every hazard (#1155)</p>
        <Knobs />
        <div className="lab-row">
          <button type="button" aria-pressed={phone} className={`${phone ? BUTTON_ACCENT : BUTTON_SECONDARY} lab-opt`} onClick={() => setPhone(!phone)}>
            Phone
          </button>
          <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={theme}>Theme</button>
          <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => setLab(START)}>Reset</button>
          <button
            type="button"
            className={`${BUTTON_SECONDARY} lab-opt`}
            onClick={() => {
              void navigator.clipboard?.writeText(json).then(() => setCopied(true), () => setCopied(false))
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? 'Copied' : 'Export JSON'}
          </button>
          <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => setOpen(false)}>Hide</button>
        </div>
        <textarea readOnly value={json} aria-label="The lab's settings as JSON" onFocus={(e) => e.currentTarget.select()} />
      </div>
    </>
  )
}

function FrameRunner() {
  useAutoRun()
  return null
}

export function mountLab() {
  const host = document.createElement('div')
  host.id = 'lab-root'
  document.body.appendChild(host)
  ReactDOM.createRoot(host).render(IN_FRAME ? <FrameRunner /> : <Panel />)
}
