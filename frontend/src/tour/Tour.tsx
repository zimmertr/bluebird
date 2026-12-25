import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { IconClose } from '../components/icons'
import {
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  ICON_DISMISS,
  LAYER,
  PROSE,
  TEXT,
  TOUR,
} from '../styles'
import { prefersReducedMotion } from '../utils/motion'
import { clamp } from '../utils/numbers'
import { anchorSelector, cutsOnPhone, type TourStep } from '../utils/tourSteps'
import { scrollParent } from './useTour'
import {
  type Box,
  cardMode,
  clipAbove,
  columnBox,
  cornerRadius,
  DESK_GLIDE,
  type Drawn,
  drawnRadius,
  glide,
  GLIDE_FRAME_MS,
  PHONE_GLIDE,
  placeCard,
  sameBox,
  scrollBlock,
  scrollTopFor,
  sectionBox,
  sheetBetween,
  sheetEdge,
  spotlight,
  spotPad,
  spotRadius,
  tabBox,
  unionBox,
  within,
} from './place'

interface Props {
  steps: readonly TourStep[]
  /** Index into `steps`. */
  index: number
  onNext: () => void
  onPrev: () => void
  onEnd: () => void
  /**
   * The app's phone layout, which cuts to the steps that show the results
   * rather than moving to them (`cutsOnPhone`, #800, record 0498). There the
   * panel jumps to the step's control, the light stands on it at once, and
   * every transition in the app stands down while that step is open
   * (`data-touring="cut"`, read by `index.css`). The panel cards before them
   * glide at the results' own speed (`PHONE_GLIDE`) and slide as at a desk.
   */
  phone?: boolean
}

/** The root's attribute while a tour runs, which hides every scroll shadow (`index.css`). */
const TOURING_ATTR = 'data-touring'

/**
 * How many frames in a row the target must hold still before the overlay
 * stops measuring it every frame (#696). Ten frames, a sixth of a second,
 * outlast the gap between two frames of a drawer's slide or a map's settle.
 */
const SETTLE_FRAMES = 10

const rect = (el: Element | null): Box | null => {
  const r = el?.getBoundingClientRect()
  return r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null
}

/** A section's light (`sectionBox`) before its card cuts it off, or a phone's tab's (`tabBox`). */
function sectionLight(el: HTMLElement): Box {
  const own = rect(el)!
  // A phone's sections are tabs (record 0427): the two behind the one that is
  // up are drawn nowhere, so it stands alone and scrolls itself.
  const drawn = (beside: Element | null) => (beside && beside.getClientRects().length > 0 ? rect(beside) : null)
  const [previous, next] = [drawn(el.previousElementSibling), drawn(el.nextElementSibling)]
  if (previous || next) return sectionBox(own, previous, next, rect(el.parentElement)!)
  return tabBox(own, unionBox([...el.children].map(rect)), parseFloat(getComputedStyle(el).paddingTop) || 0)
}

/** The lit part of a table's column, from its heading `el` down (`columnBox`). */
function columnLight(el: HTMLElement): Box {
  const own = rect(el)!
  const scroller = scrollParent(el)
  const view = rect(scroller)
  const floor = scroller && view ? view.top + scroller.clientTop + scroller.clientHeight : window.innerHeight
  return columnBox(own, rect(el.closest('table')) ?? own, Math.min(floor, window.innerHeight))
}

/**
 * The tutorial overlay (#536): a spotlight over the current step's control
 * and one card that says what it does. It points and never acts: nothing is
 * clicked, fetched or typed on the reader's behalf.
 *
 * Measurement runs three ways, and each exists for a case the others miss.
 * A layout effect after EVERY render measures before the paint, so a render
 * that changed the card's shape (a sheet becoming a box as the window widens)
 * never paints a placement computed from the old shape: that was a card
 * standing below its section for as long as a window drag lasted, because
 * Chrome pauses animation frames during the drag. Resize and scroll
 * listeners cover the moves the page is told about. An animation-frame loop
 * covers the ones it is not: the phone's drawer sliding in for a panel step,
 * and a popup riding a map that is still settling. The loop runs from a step
 * change, a scroll or a resize until the target has stood still for
 * `SETTLE_FRAMES`, or for as long as it has yet to appear, and then stops
 * (#696): it ran every frame for the whole tour, reading every target's box
 * and corners sixty times a second over a page with nothing moving. A pass
 * that measures the same boxes sets nothing.
 *
 * The light and the card move between steps by a glide the same loop runs
 * (`glide` in `place.ts`), from what stood on the screen toward what the
 * step measures in each frame, and at no other time (#786). Not a CSS
 * transition: a target moving under one hands it a new end every frame,
 * which restarts it, so the light would crawl behind a sliding sheet and
 * then jump the rest of the way. Where the tour cuts there is no glide.
 */
export default function Tour({ steps, index, onNext, onPrev, onEnd, phone = false }: Props) {
  const step = steps[index]
  // Whether this step arrives by a cut: a phone's steps from Results on (#800).
  const cut = phone && cutsOnPhone(step)
  // A phone's panel cards move at the results' own speed (`PHONE_GLIDE`).
  const motion = phone ? PHONE_GLIDE : DESK_GLIDE
  const cardRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const textId = useId()
  const [target, setTarget] = useState<Box | null>(null)
  // The radius the target's corners are drawn at (`cornerRadius`), which
  // decides the light's pad and its corners.
  const [targetRadius, setTargetRadius] = useState(0)
  // The target's own box and the top of a framed surface standing below it,
  // where the step opened one there (a phone's Layers sheet): the band a
  // sheet-mode card stands in, between the two, rather than over either.
  const [opened, setOpened] = useState<{ own: Box; floor: number } | null>(null)
  // What the card keeps off besides the light (`keepClear`, #850): the four
  // chart panels under the Panels card's picker row.
  const [clear, setClear] = useState<Box | null>(null)
  const [cardSize, setCardSize] = useState({ width: 320, height: 160 })
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight })
  // The move to this step: what stood on the screen when the step changed,
  // and how many milliseconds of the glide from there have run. Set during
  // the render that sees the new index, so no frame draws the new step's
  // place before the glide starts from the old one.
  const [move, setMove] = useState<{ index: number; from: Drawn | null; elapsed: number }>({
    index,
    from: null,
    elapsed: Infinity,
  })
  const moveRef = useRef(move)
  moveRef.current = move
  // What the last commit drew, which the next step's glide starts from.
  const shown = useRef<Drawn | null>(null)
  // Where the card last stood, kept for the frames a step's target has yet
  // to appear in (a popup on its way), so the card holds still rather than
  // falling back to an unplaced box.
  const lastAt = useRef<{ top: number; left: number } | null>(null)
  // Where a sheet-mode card last stood, kept for the same frames.
  const sheetPlace = useRef<{ role: string; top: number | null }>({ role: TOUR.sheet, top: null })

  const measure = useCallback(() => {
    const boxOf = (anchor: string): Box | null => {
      const el = document.querySelector<HTMLElement>(anchorSelector(anchor))
      if (el && step.spot === 'section' && el.parentElement) return within(sectionLight(el), rect(el.parentElement)!)
      if (el && step.spot === 'column') return columnLight(el)
      return rect(el)
    }
    const anchors = [step.anchor, ...(step.frames ?? [])]
    const whole = unionBox(anchors.map(boxOf))
    const corners = anchors.flatMap((anchor) => {
      const el = document.querySelector(anchorSelector(anchor))
      if (!el) return []
      const c = getComputedStyle(el)
      return [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius]
    })
    const radius = cornerRadius(corners)
    // A target that runs under another surface is lit only where it shows;
    // the pad is kept out of that surface too.
    const over = step.under ? rect(document.querySelector(anchorSelector(step.under))) : null
    const box = whole && over ? clipAbove(whole, over.top - spotPad(step.spot, radius)) : whole
    setTarget((prev) => (sameBox(prev, box) ? prev : box))
    setTargetRadius(radius)
    const own = boxOf(step.anchor)
    const floors = (step.frames ?? [])
      .map(boxOf)
      .filter((b): b is Box => b !== null && own !== null && b.top >= own.top + own.height)
      .map((b) => b.top)
    const next = own && floors.length > 0 ? { own, floor: Math.min(...floors) } : null
    setOpened((prev) =>
      prev && next && sameBox(prev.own, next.own) && prev.floor === next.floor ? prev : next,
    )
    const keep = step.keepClear ? boxOf(step.keepClear) : null
    setClear((prev) => (sameBox(prev, keep) ? prev : keep))
    const card = cardRef.current?.getBoundingClientRect()
    if (card) {
      setCardSize((prev) =>
        prev.width === card.width && prev.height === card.height
          ? prev
          : { width: card.width, height: card.height },
      )
    }
    setViewport((prev) =>
      prev.width === window.innerWidth && prev.height === window.innerHeight
        ? prev
        : { width: window.innerWidth, height: window.innerHeight },
    )
    return box
  }, [step.anchor, step.frames, step.spot, step.under, step.keepClear])

  // Before every paint: a render that changed a shape is placed by the new
  // shape, not the old one. Converges because a pass that changes nothing
  // sets nothing.
  useLayoutEffect(() => {
    measure()
  })

  // Bring the control into the panel's view, then follow it: on the events
  // the page is told about, and once a frame for the moves it is not. The
  // panel's own scroller is the one box moved, and only by what the target
  // needs (`scrollTopFor`): `scrollIntoView` scrolls every ancestor that
  // can, and the app's root can whenever a positioned descendant stretches
  // its overflow, so each step pushed a 101-row report's page further up
  // and the end of the tour left it there (2026-10-06).
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(anchorSelector(step.anchor))
    const scroller = scrollParent(el)
    if (el && scroller) {
      const top = scrollTopFor(
        scrollBlock(step.spot),
        step.spot === 'section' ? sectionLight(el) : rect(el)!,
        rect(scroller)!,
        scroller.scrollTop,
      )
      if (top !== scroller.scrollTop) {
        scroller.scrollTo({ top, behavior: cut || prefersReducedMotion() ? 'instant' : 'smooth' })
      }
    }
    // Followed a frame at a time until it settles, and woken again by any
    // scroll or resize; a target still on its way keeps the loop going.
    // The glide runs on the frames its target is there for, a frame's share
    // at most each (`GLIDE_FRAME_MS`), and the loop runs until it ends.
    let frame = 0
    let still = 0
    let last: Box | null = null
    let then: number | null = null
    const follow = (now: number) => {
      // The frame a target first appears in is drawn with the light on it:
      // a marker's card opens between two of the app's frames (`useTour`),
      // and a light measured there and left for React to schedule stood on
      // the last step's place for a frame after the card had changed (#800).
      const box = last === null ? flushSync(measure) : measure()
      still = box !== null && sameBox(box, last) ? still + 1 : 0
      last = box
      const { from, elapsed } = moveRef.current
      const gliding = from !== null && elapsed < motion.ms
      if (gliding && box !== null && then !== null) {
        const ms = clamp(now - then, 0, GLIDE_FRAME_MS)
        setMove((m) => (m.index === index ? { ...m, elapsed: Math.min(motion.ms, m.elapsed + ms) } : m))
      }
      then = box === null ? null : now
      frame = box !== null && still >= SETTLE_FRAMES && !gliding ? 0 : requestAnimationFrame(follow)
    }
    const wake = () => {
      measure()
      still = 0
      if (frame === 0) frame = requestAnimationFrame(follow)
    }
    frame = requestAnimationFrame(follow)
    window.addEventListener('resize', wake)
    document.addEventListener('scroll', wake, true)
    return () => {
      window.removeEventListener('resize', wake)
      document.removeEventListener('scroll', wake, true)
      cancelAnimationFrame(frame)
    }
  }, [step.anchor, step.spot, measure, index, cut, motion])

  // Focus lands on Next at every step, so Enter walks the tour and a screen
  // reader hears the new card.
  useEffect(() => {
    // `preventScroll`, because a focus call scrolls every scrollable ancestor
    // to the focused element the way `scrollIntoView` does.
    nextRef.current?.focus({ preventScroll: true })
  }, [index])

  // Tab cycles inside the card; Escape ends it; the arrow keys step either
  // way, and Backspace and Delete step back, because a Mac keyboard labels
  // its one key Delete and a reader who tried it expected a step back (TJ,
  // 2026-09-29). Enter and Space on a focused button are the button's own,
  // or Previous would step back and then forward.
  // The scroll shadows stand down while the tour runs (#696): a shade is a
  // sticky strip over the scroller's own content, so the spotlight's hole
  // showed it lying across the top of the section it lit (the Forecast step,
  // on a phone's Controls sheet). The hole lights what is there, and a shade
  // that says "more above" says nothing a reader being shown one control can
  // use. One attribute on the root, which `index.css` reads, and which also
  // stands every transition down where the tour cuts.
  // Before paint, so a step that cuts has every transition off in the commit
  // that opens what it shows, and one that moves has them back.
  useLayoutEffect(() => {
    document.documentElement.setAttribute(TOURING_ATTR, cut ? 'cut' : '')
  }, [cut])
  useEffect(() => () => document.documentElement.removeAttribute(TOURING_ATTR), [])

  const handlers = useRef({ onNext, onPrev, onEnd })
  handlers.current = { onNext, onPrev, onEnd }
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const card = cardRef.current
      if (e.key === 'Escape') {
        e.stopPropagation()
        handlers.current.onEnd()
        return
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        handlers.current.onNext()
        return
      }
      if (e.key === 'ArrowLeft' || e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        handlers.current.onPrev()
        return
      }
      if (e.key === 'Enter' || e.key === ' ') {
        const active = document.activeElement
        if (active?.tagName === 'BUTTON' && card?.contains(active)) return
        e.preventDefault()
        handlers.current.onNext()
        return
      }
      if (e.key !== 'Tab' || !card) return
      const focusables = card.querySelectorAll<HTMLElement>('button:not([disabled])')
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus({ preventScroll: true })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const pad = spotPad(step.spot, targetRadius)
  const light = target ? spotlight(target, pad) : null
  const sheet = cardMode(viewport.width) === 'sheet'
  if (light && !sheet) lastAt.current = placeCard(unionBox([light, clear]) ?? light, cardSize, viewport)
  // A new step glides from what is on the screen, or stands at once where
  // the tour cuts or the reader asked for less motion.
  if (move.index !== index) {
    setMove({ index, from: cut || prefersReducedMotion() ? null : shown.current, elapsed: 0 })
  }
  const glided = glide(
    move.from,
    { light, radius: drawnRadius(spotRadius(targetRadius, pad), light), card: sheet ? null : lastAt.current },
    move.elapsed,
    motion,
  )
  // A step whose target has yet to appear (the results mounting under the
  // Results card, a marker's card opening) keeps the last frame's light and
  // card, so the two change once, when it is there (#800). Dropping the light
  // dimmed the whole screen and stood the card at the foot for those frames,
  // after which both jumped again.
  const holding = glided.light === null && shown.current !== null && shown.current.light !== null
  const drawn = holding ? shown.current! : glided
  const at = drawn.card
  // Between the target and the surface it opened below it, where the band
  // holds the card; along an edge otherwise.
  const betweenTop =
    sheet && opened ? sheetBetween(spotlight(opened.own, pad), opened.floor, cardSize.height) : null
  const sheetRole =
    betweenTop !== null || sheetEdge(light, cardSize.height, viewport.height) === 'top' ? TOUR.sheetTop : TOUR.sheet
  if (!holding) sheetPlace.current = { role: sheetRole, top: betweenTop }
  const sheetAt = sheetPlace.current
  const last = index === steps.length - 1
  // With no target yet, the dim still covers the screen: a spotlight of no
  // size at the centre is a dim with no hole in it.
  const hole = drawn.light ?? { top: viewport.height / 2, left: viewport.width / 2, width: 0, height: 0 }
  useLayoutEffect(() => {
    shown.current = drawn
  })

  return (
    <div className={`fixed inset-0 ${LAYER.modal} overflow-hidden`}>
      <div
        className={TOUR.spotlight}
        style={{
          top: hole.top,
          left: hole.left,
          width: hole.width,
          height: hole.height,
          // Measured off the target rather than a role, since the light
          // follows whatever it frames: the target's radius plus the pad.
          borderRadius: drawn.radius,
        }}
        aria-hidden="true"
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        tabIndex={-1}
        data-tour-card=""
        className={sheet ? sheetAt.role : TOUR.card}
        style={at ? { top: at.top, left: at.left } : sheetAt.top !== null ? { top: sheetAt.top } : undefined}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className={PROSE.heading}>{step.title}</h2>
          <button type="button" onClick={onEnd} aria-label="End tutorial" className={ICON_DISMISS.button}>
            <IconClose size={ICON_DISMISS.glyph} />
          </button>
        </div>
        <p id={textId} className={PROSE.body}>{step.text}</p>
        <div className="flex items-center justify-between gap-2">
          <span className={TEXT.caption}>{`${index + 1} of ${steps.length}`}</span>
          <div className="flex gap-2">
            {index > 0 && (
              <button type="button" onClick={onPrev} className={BUTTON_SECONDARY}>
                Previous
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={last ? onEnd : onNext}
              className={BUTTON_ACCENT}
            >
              {last ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

