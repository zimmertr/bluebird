import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IconChevron } from './icons'
import { useScrollShadows } from '../hooks/useScrollShadows'
import { useSlide } from '../hooks/useSlide'
import { CARD_SECTION, CONTROLS_SHEET, MENU_MS } from '../styles'
import { NOTHING_ADDED, type PanelSectionId, controlsPanelId } from '../utils/controlsSummary'
import { keepInView } from '../utils/keepInView'

/** A section in a desk's card: whether it is open, and the press that opens or collapses it. */
export interface SectionFold {
  open: boolean
  onToggle: () => void
}

/** A desk's section scrolls with its card, which draws the shades itself. */
const NO_SCROLLER: { current: HTMLElement | null } = { current: null }

interface PanelSectionProps {
  /** The tutorial's anchor (`tourSteps.ts`), spelled at the call site so the anchors test finds it. */
  'data-tour': PanelSectionId
  /** The section's name. Not `title`, which is a tooltip's attribute and counted as one (`styles.test.ts`). */
  heading: string
  /** A desk's card (record 0363). Absent on a phone, whose sheet shows a section as a tab. */
  fold?: SectionFold
  /** On a phone, whether the section's tab is the one that is up (record 0427). */
  shown?: boolean
  /** On a phone, whether its controls draw at the denser 24px (`CONTROLS_SHEET.dense`, record 0430). */
  dense?: boolean
  /**
   * What the section is set to, in one line, which the card shows while it is
   * collapsed: a phrase, or names that shorten to the first and a count once
   * they no longer fit (`SummaryNames`).
   */
  summary: string | readonly string[]
  /**
   * A command for the whole section on a desk's heading row (`Clear all` on
   * Destinations), shown while the section is open: folded, what it acts on
   * is out of sight. A phone's tab has no heading row to stand it on, so the
   * section draws it where it belongs itself.
   */
  action?: ReactNode
  children: ReactNode
}

/**
 * Names in one line, joined with commas while they fit, and `The Bulger List
 * and 2 more` once they do not (the maintainer, 2026-12-09): the first name
 * is cut with an ellipsis where it must be, and the count stays whole. Fitting
 * is measured on a hidden copy of the whole line, so the line can grow back
 * when a name is removed. None at all reads `None yet`.
 */
function SummaryNames({ names }: { names: readonly string[] }) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const [fits, setFits] = useState(true)
  const whole = names.length === 0 ? NOTHING_ADDED : names.join(', ')
  useLayoutEffect(() => {
    const box = boxRef.current
    const measure = measureRef.current
    if (!box || !measure) return
    const check = () => setFits(measure.offsetWidth <= box.clientWidth)
    check()
    // The card's width is fixed, but the face loads after the first paint and
    // changes every width, so the line is measured again when the box moves.
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(check)
    observer.observe(box)
    return () => observer.disconnect()
  }, [whole])
  return (
    <span ref={boxRef} className={CARD_SECTION.names}>
      <span ref={measureRef} aria-hidden="true" className={CARD_SECTION.measure}>
        {whole}
      </span>
      {fits || names.length < 2 ? (
        <span className={CARD_SECTION.first}>{whole}</span>
      ) : (
        <>
          <span className={CARD_SECTION.first}>{names[0]}</span>
          {/* The space between the two is the name's, which drops one that
              opens an element; the span's own draws it, a flex row drawing
              none between items. */}{' '}
          <span className={CARD_SECTION.more}>{` and ${names.length - 1} more`}</span>
        </>
      )}
    </span>
  )
}

/**
 * One of the controls' three sections. On a phone it is a tab's panel
 * (record 0427): the sheet's tabs carry the names, and each panel scrolls on
 * its own and stays mounted behind the one that is up, so a field keeps what
 * was typed in it and a tab its place. In a desk's card (#825; record 0363)
 * the section has its own heading, a button that opens the section and collapses
 * it again, each on its own, and a collapsed section shows one line saying
 * what it is set to. The controls stay mounted while collapsed, hidden, so a
 * field keeps what was typed in it and a menu its state. The body slides
 * (record 0420), and one opened by a press is kept in view as it grows, since
 * the card scrolls inside itself where the results leave it short.
 */
export default function PanelSection({
  'data-tour': anchor,
  heading,
  fold,
  shown = true,
  dense = false,
  summary,
  action,
  children,
}: PanelSectionProps) {
  const bodyId = useId()
  const headingId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const open = fold?.open ?? true
  const { sliding, press } = useSlide(open, frameRef)
  useLayoutEffect(() => {
    const section = sectionRef.current
    const scroller = section?.parentElement
    if (!open || !sliding || !section || !scroller) return
    return keepInView(scroller, section, section, MENU_MS)
  }, [open, sliding])
  // A tab's own scroll shades, for the browsers whose CSS cannot tell alone.
  useScrollShadows(fold ? NO_SCROLLER : sectionRef)
  if (fold === undefined) {
    return (
      <section
        ref={sectionRef}
        role="tabpanel"
        id={controlsPanelId(anchor)}
        aria-label={heading}
        data-tour={anchor}
        hidden={!shown}
        className={dense ? `${CONTROLS_SHEET.body} ${CONTROLS_SHEET.dense}` : CONTROLS_SHEET.body}
      >
        {children}
      </section>
    )
  }
  return (
    <section data-tour={anchor} aria-labelledby={headingId} ref={sectionRef} className={action ? CARD_SECTION.anchor : undefined}>
      <h2 id={headingId} className={`${CARD_SECTION.bleed} ${CARD_SECTION.peer}`}>
        <button
          type="button"
          aria-expanded={fold.open}
          aria-controls={bodyId}
          onClick={() => {
            press()
            fold.onToggle()
          }}
          className={CARD_SECTION.head}
        >
          {/* Folded, the name ends in a colon before what the section is set
              to, as a marker card's section reads (record 0411). */}
          <span className={CARD_SECTION.name}>
            {heading}
            {!fold.open && ':'}
          </span>
          {/* The space is the button's name's: a flex row draws none, and
              without it a screen reader runs the two together. */}
          {!fold.open && ' '}
          {!fold.open &&
            (typeof summary === 'string' ? (
              <span className={CARD_SECTION.summary}>{summary}</span>
            ) : (
              <SummaryNames names={summary} />
            ))}
          <span className={CARD_SECTION.mark}>
            <IconChevron up={fold.open} />
          </span>
        </button>
      </h2>
      {/* Over the heading row rather than in it: a button cannot hold one. */}
      {fold.open && action && <div className={CARD_SECTION.action}>{action}</div>}
      <div
        id={bodyId}
        ref={frameRef}
        className={[
          CARD_SECTION.frame,
          fold.open ? CARD_SECTION.open : CARD_SECTION.shut,
          sliding ? CARD_SECTION.slide : fold.open ? '' : CARD_SECTION.unseen,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className={!fold.open || sliding ? CARD_SECTION.clip : undefined}>
          <div className={CARD_SECTION.body}>{children}</div>
        </div>
      </div>
    </section>
  )
}
