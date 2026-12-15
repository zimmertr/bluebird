import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IconChevron } from './icons'
import { useSlide } from '../hooks/useSlide'
import { CARD_SECTION, MENU_MS, SECTION_HEAD_ROW, TEXT } from '../styles'
import { NOTHING_ADDED, type PanelSectionId } from '../utils/controlsSummary'
import { keepInView } from '../utils/keepInView'

/** A section in a desk's card: whether it is open, and the press that opens or collapses it. */
export interface SectionFold {
  open: boolean
  onToggle: () => void
}

interface PanelSectionProps {
  /** The tutorial's anchor (`tourSteps.ts`), spelled at the call site so the anchors test finds it. */
  'data-tour': PanelSectionId
  /** The section's name. Not `title`, which is a tooltip's attribute and counted as one (`styles.test.ts`). */
  heading: string
  /** A desk's card (record 0363). Absent on a phone, whose sheet shows every section whole. */
  fold?: SectionFold
  /**
   * What the section is set to, in one line, which the card shows while it is
   * collapsed: a phrase, or names that shorten to the first and a count once
   * they no longer fit (`SummaryNames`).
   */
  summary: string | readonly string[]
  /**
   * A command for the whole section on its heading row (`Clear all` on
   * Destinations), shown while the section is open: folded, what it acts on
   * is out of sight.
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
 * One of the controls' three sections under its heading. On a phone that is
 * the heading and the controls, as it always was. In a desk's card (#825;
 * record 0363) the heading is a button that opens the section and collapses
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
  summary,
  action,
  children,
}: PanelSectionProps) {
  const bodyId = useId()
  const headingId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  // Only a press scrolls the card: the tutorial opens a section too, and
  // moves the card to it itself.
  const pressed = useRef(false)
  const open = fold?.open ?? true
  const sliding = useSlide(open, frameRef)
  useLayoutEffect(() => {
    const section = sectionRef.current
    const scroller = section?.parentElement
    if (!pressed.current || !open || !section || !scroller) return
    pressed.current = false
    return keepInView(scroller, section, section, MENU_MS)
  }, [open])
  const section = {
    'data-tour': anchor,
    'aria-labelledby': headingId,
  }
  if (fold === undefined) {
    return (
      <section {...section}>
        {action ? (
          <div className={SECTION_HEAD_ROW}>
            <h2 id={headingId} className={TEXT.section}>
              {heading}
            </h2>
            {action}
          </div>
        ) : (
          <h2 id={headingId} className={`${TEXT.section} mb-2.5`}>
            {heading}
          </h2>
        )}
        {children}
      </section>
    )
  }
  return (
    <section {...section} ref={sectionRef} className={action ? CARD_SECTION.anchor : undefined}>
      <h2 id={headingId} className={`${CARD_SECTION.bleed} ${CARD_SECTION.peer}`}>
        <button
          type="button"
          aria-expanded={fold.open}
          aria-controls={bodyId}
          onClick={() => {
            pressed.current = !fold.open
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
        className={`${CARD_SECTION.frame} ${fold.open ? CARD_SECTION.open : CARD_SECTION.shut} ${
          !fold.open && !sliding ? CARD_SECTION.unseen : ''
        }`}
      >
        <div className={!fold.open || sliding ? CARD_SECTION.clip : undefined}>
          <div className={CARD_SECTION.body}>{children}</div>
        </div>
      </div>
    </section>
  )
}
