import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IconFold } from './icons'
import { CARD_SECTION, TEXT } from '../styles'
import { NOTHING_ADDED, type PanelSectionId } from '../utils/controlsSummary'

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
   * A control beside the heading's word, the Metrics section's (i) (record
   * 0366). In a desk's card the heading is one button that folds the
   * section, and a button cannot hold another, so it stands over the heading
   * beside the word, with the word's room kept inside the button.
   */
  aside?: ReactNode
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
 * field keeps what was typed in it and a menu its state.
 */
export default function PanelSection({
  'data-tour': anchor,
  heading,
  fold,
  summary,
  aside,
  children,
}: PanelSectionProps) {
  const bodyId = useId()
  const headingId = useId()
  const section = {
    'data-tour': anchor,
    'aria-labelledby': headingId,
  }
  if (fold === undefined) {
    return (
      <section {...section}>
        <div className="mb-2.5 flex items-center gap-2">
          <h2 id={headingId} className={TEXT.section}>
            {heading}
          </h2>
          {aside}
        </div>
        {children}
      </section>
    )
  }
  return (
    <section {...section}>
      <h2 id={headingId} className={aside ? 'grid' : undefined}>
        <button
          type="button"
          aria-expanded={fold.open}
          aria-controls={bodyId}
          onClick={fold.onToggle}
          className={aside ? `${CARD_SECTION.head} col-start-1 row-start-1` : CARD_SECTION.head}
        >
          <span className={TEXT.section}>{heading}</span>
          {/* The aside's room, so the summary starts after it. */}
          {aside && <span aria-hidden="true" className={CARD_SECTION.asideRoom} />}
          {/* The space is the button's name's: a flex row draws none, and
              without it a screen reader runs the two together. */}
          {!fold.open && ' '}
          {!fold.open &&
            (typeof summary === 'string' ? (
              <span className={CARD_SECTION.summary}>{summary}</span>
            ) : (
              <SummaryNames names={summary} />
            ))}
          <IconFold open={fold.open} className={CARD_SECTION.fold} />
        </button>
        {aside && (
          // Over the button in the same grid cell: an unseen copy of the word
          // stands where the button's does, so the aside lands beside it.
          <span className={CARD_SECTION.asideLayer}>
            <span aria-hidden="true" className={`${TEXT.section} invisible`}>
              {heading}
            </span>
            <span className="pointer-events-auto">{aside}</span>
          </span>
        )}
      </h2>
      <div id={bodyId} className={fold.open ? CARD_SECTION.body : 'hidden'}>
        {children}
      </div>
    </section>
  )
}
