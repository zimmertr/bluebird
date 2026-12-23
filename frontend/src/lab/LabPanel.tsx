// Lab only: the switcher for PR 1149's three open questions, in a React root
// of its own over the app, so the app's own handlers never see a press on it.
import { useState } from 'react'
import ReactDOM from 'react-dom/client'
import { BUTTON_ACCENT, BUTTON_SECONDARY, SURFACE_CARD, TEXT } from '../styles'
import { AUTO_CHART, AUTO_RUN, FIRST_GROUP, type Group, type Knobs, START, setLab, useLab } from './state'
import './lab.css'

type Options<K extends keyof Knobs> = readonly (readonly [Knobs[K], string])[]
const SORT_MARK: Options<'sortMark'> = [
  ['chevron', 'Chevron (the PR)'],
  ['arrow', 'Text arrow, no slot'],
  ['slot', 'Text arrow in a slot (main)'],
  ['triangle', 'Filled triangle'],
  ['caret', 'Drawn arrow'],
]
const SORT_SIZE: Options<'sortSize'> = [[10, '10px'], [12, '12px']]
const CHART_NAME: Options<'chartName'> = [
  ['type', 'Type (now)'],
  ['source', 'First source'],
  ['both', 'Type and source'],
  ['none', 'Nothing'],
]
const TOUR_SHEET: Options<'tourSheet'> = [
  ['now', 'Capped, centred (the PR)'],
  ['uncapped', 'Full width (main)'],
  ['left', 'Sheet left, card right'],
  ['right', 'Sheet right, card left'],
]
const GROUPS: readonly (readonly [Group, string])[] = [['sort', 'Sort mark'], ['chart', 'Chart names'], ['tour', 'Tour card']]

function Pick<K extends keyof Knobs>({ name, label, options }: { name: K; label: string; options: Options<K> }) {
  const lab = useLab()
  return (
    <div className="lab-row">
      <span className={TEXT.caption}>{label}</span>
      {options.map(([value, text]) => (
        <button
          key={String(value)}
          type="button"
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

function LabPanel() {
  const lab = useLab()
  const [open, setOpen] = useState(true)
  const [group, setGroup] = useState<Group>(FIRST_GROUP)
  const [left, setLeft] = useState(false)
  const [low, setLow] = useState(false)
  const [copied, setCopied] = useState(false)
  const host = document.getElementById('lab-root')
  if (host) {
    host.dataset.at = left ? 'left' : 'right'
    host.dataset.low = low ? '1' : '0'
  }
  const json = JSON.stringify(lab)
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${BUTTON_SECONDARY} lab-opt`}>
        Lab
      </button>
    )
  }
  return (
    <div className={`${SURFACE_CARD} lab-card`}>
      <div className="lab-row">
        {GROUPS.map(([key, text]) => (
          <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)} className={`${group === key ? BUTTON_ACCENT : BUTTON_SECONDARY} lab-opt`}>
            {text}
          </button>
        ))}
      </div>
      {group === 'sort' && (
        <>
          <Pick name="sortMark" label="Mark" options={SORT_MARK} />
          <Pick name="sortSize" label="Size" options={SORT_SIZE} />
        </>
      )}
      {group === 'chart' && <Pick name="chartName" label="Beside a shared name" options={CHART_NAME} />}
      {group === 'tour' && <Pick name="tourSheet" label="A sheet the tutorial holds open" options={TOUR_SHEET} />}
      <div className="lab-row">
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
        <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => setLab(START)}>Reset</button>
        <button
          type="button"
          className={`${BUTTON_SECONDARY} lab-opt`}
          onClick={() => document.querySelector<HTMLButtonElement>('button[aria-label^="Switch to"][aria-label$="theme"]')?.click()}
        >
          Theme
        </button>
        <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => setLeft(!left)}>{left ? 'Move right' : 'Move left'}</button>
        <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => setLow(!low)}>{low ? 'Move up' : 'Move down'}</button>
        <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => setOpen(false)}>Hide</button>
      </div>
      <textarea readOnly value={json} aria-label="The lab's settings as JSON" onFocus={(e) => e.currentTarget.select()} />
    </div>
  )
}

export function mountLab() {
  const host = document.createElement('div')
  host.id = 'lab-root'
  // The app closes a menu on a press outside it, heard on the document: a
  // press on the lab is no such press.
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown']) {
    host.addEventListener(type, (e) => e.stopPropagation())
  }
  document.body.append(host)
  ReactDOM.createRoot(host).render(<LabPanel />)
  if (AUTO_RUN) {
    // Press Analyze once it can run, so the link opens on its report.
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      const run = [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Analyze' && !b.disabled && b.getAttribute('aria-disabled') !== 'true',
      )
      if (run) run.click()
      if (run || tries > 80) clearInterval(timer)
    }, 250)
  }
  if (AUTO_CHART) {
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      const chart = document.querySelector<HTMLButtonElement>('button[aria-label="Show chart only"]')
      const ready = !!document.querySelector('[data-results-table] tbody tr [aria-label^="Hide "]') && chart && !chart.disabled
      if (ready) chart.click()
      if (ready || tries > 120) clearInterval(timer)
    }, 250)
  }
}
