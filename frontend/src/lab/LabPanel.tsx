// Lab only: the switcher for PR 1149's three open questions, in a React root
// of its own over the app, so the app's own handlers never see a press on it.
import { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { BUTTON_ACCENT, BUTTON_SECONDARY, SURFACE_CARD, TEXT } from '../styles'
import { AUTO_CHART, AUTO_RUN, FIRST_GROUP, type Group, INNER, type Knobs, STAGE, START, setLab, useLab } from './state'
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
  ['now', 'Centred, 480px wide (the PR)'],
  ['uncapped', 'Full width (main)'],
  ['left', 'Panel at the left, card beside it'],
  ['right', 'Panel at the right, card beside it'],
]
const SCREENS = [[960, 386], [844, 390], [820, 1180]] as const
const GROUPS: readonly (readonly [Group, string])[] = [['sort', 'Sort mark'], ['chart', 'Chart names'], ['tour', 'Tour card']]

function Pick<K extends keyof Knobs>({ name, label, options }: { name: K; label: string; options: Options<K> }) {
  const lab = useLab()
  return (
    <div className="lab-row lab-pick">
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
  const [shown, setShown] = useState(false)
  const host = document.getElementById('lab-root')
  // While the tutorial runs, the panel takes the corner that covers least of
  // the card, the light and an open sheet, which move with every step.
  useEffect(() => {
    const timer = setInterval(() => {
      const el = document.getElementById('lab-root')
      const card = document.querySelector('[data-tour-card]')
      if (!el || !card) return
      const light = card.previousElementSibling
      const sheets = [...document.querySelectorAll<HTMLElement>('[data-lab-sheet]')].filter((e) => !e.inert)
      const boxes = [card, light, ...sheets].flatMap((e) => (e ? [e.getBoundingClientRect()] : []))
      const { width, height } = el.getBoundingClientRect()
      const covered = (x: number, y: number) =>
        boxes.reduce((sum, b) => sum + Math.max(0, Math.min(x + width, b.right) - Math.max(x, b.left)) * Math.max(0, Math.min(y + height, b.bottom) - Math.max(y, b.top)), 0)
      let best = { left: false, low: false, area: Infinity }
      for (const atLeft of [false, true]) {
        for (const atLow of [false, true]) {
          const area = covered(atLeft ? 8 : innerWidth - width - 8, atLow ? innerHeight - height - 8 : 8)
          if (area < best.area) best = { left: atLeft, low: atLow, area }
        }
      }
      setLeft(best.left)
      setLow(best.low)
    }, 300)
    return () => clearInterval(timer)
  }, [])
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
      {group === 'tour' && <Pick name="tourSheet" label="The panel the tutorial holds open" options={TOUR_SHEET} />}
      <div className="lab-row">
        <button
          type="button"
          className={`${BUTTON_SECONDARY} lab-opt`}
          onClick={() => {
            // The text stays on show too, for a browser that refuses the clipboard.
            setShown(true)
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
        <button type="button" className={`${BUTTON_SECONDARY} lab-opt lab-move`} onClick={() => setLeft(!left)}>{left ? 'Move right' : 'Move left'}</button>
        <button type="button" className={`${BUTTON_SECONDARY} lab-opt lab-move`} onClick={() => setLow(!low)}>{low ? 'Move up' : 'Move down'}</button>
        <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => setOpen(false)}>Hide</button>
      </div>
      <textarea className={shown ? 'lab-shown' : undefined} readOnly value={json} aria-label="The lab's settings as JSON" onFocus={(e) => e.currentTarget.select()} />
    </div>
  )
}

// `?lab=tour` in its own tab: the tutorial runs in a frame the size of a
// phone held sideways, so the question shows at a desk with no device
// toolbar, and the knobs stand outside the frame where they cover nothing.
function TourStage() {
  const lab = useLab()
  const [screen, setScreen] = useState(0)
  const [width, height] = SCREENS[screen]
  const json = JSON.stringify(lab)
  const [copied, setCopied] = useState(false)
  const inner = () => document.querySelector<HTMLIFrameElement>('#lab-frame')?.contentDocument
  const press = (word: string) =>
    [...(inner()?.querySelectorAll<HTMLButtonElement>('[data-tour-card] button') ?? [])].find((b) => b.textContent?.trim() === word)?.click()
  const theme = () => {
    for (const doc of [document, inner()]) {
      doc?.querySelector<HTMLButtonElement>('button[aria-label^="Switch to"][aria-label$="theme"]')?.click()
    }
  }
  return (
    <div className="lab-stage">
      <div className="lab-stage-bar">
        <p className={TEXT.subheading}>
          The tutorial on a phone held sideways. Its cards for Destinations, Forecast, Metrics, Messages and Layers each open a panel from the bottom of the
          screen and then stand over it. Pick where that panel stands, and press Next to see each card.
        </p>
        <Pick name="tourSheet" label="The panel the tutorial holds open" options={TOUR_SHEET} />
        <div className="lab-row">
          <span className={TEXT.caption}>Screen</span>
          {SCREENS.map(([w, h], i) => (
            <button key={w} type="button" aria-pressed={screen === i} onClick={() => setScreen(i)} className={`${screen === i ? BUTTON_ACCENT : BUTTON_SECONDARY} lab-opt`}>
              {w} x {h}
            </button>
          ))}
          <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => press('Back')}>Back</button>
          <button type="button" className={`${BUTTON_SECONDARY} lab-opt`} onClick={() => press('Next')}>Next</button>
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
          <code className={TEXT.caption}>{json}</code>
        </div>
      </div>
      <div className="lab-stage-room">
        <iframe id="lab-frame" title="The tutorial on a phone" src="/tutorial?lab=inner" width={width} height={height} />
      </div>
    </div>
  )
}

export function mountLab() {
  // Inside the stage's frame the knobs are the stage's: no panel of its own.
  if (INNER) return
  const host = document.createElement('div')
  host.id = STAGE ? 'lab-stage-root' : 'lab-root'
  // The app closes a menu on a press outside it, heard on the document: a
  // press on the lab is no such press.
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown']) {
    host.addEventListener(type, (e) => e.stopPropagation())
  }
  document.body.append(host)
  ReactDOM.createRoot(host).render(STAGE ? <TourStage /> : <LabPanel />)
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
