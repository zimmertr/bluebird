import type { CSSProperties, ReactNode, Ref } from 'react'
import { IconChevron } from './icons'
import { CARD, CARD_SECTION, TEXT } from '../styles'
import { CARD_FOLD_ATTR, SECTION_HEAD_ATTR } from '../utils/popup/popupChrome'

// The one card (#1067): the controls card at a desk and every card on the map
// are this component, so a change to how a card is laid out is made once. It
// owns the order of the parts and the roles they wear (`CARD`, `CARD_SECTION`
// in `styles.ts`, record 0416), and nothing about what they hold.
// `ControlPanel` hands it the app's name, the three sections and the links,
// `MapCard` a place, its layers and its forecast.

/** One of a card's parts: what stands in it, and what its call site adds to the part's own role. */
interface CardPart {
  children: ReactNode
  className?: string
  style?: CSSProperties
  /** Drawn at nothing and inert while the card is shut, so what it holds keeps its state (`PanelCard`). */
  shut?: boolean
  ref?: Ref<HTMLDivElement>
  /** Attributes the map's modules and stylesheet find the part by. */
  attrs?: Readonly<Record<`data-${string}`, string>>
}

interface CardProps {
  /** The head band. Absent on a phone's Controls sheet, whose own head is its tabs. */
  head?: CardPart
  /** What the card holds, usually `CardSection`s. Absent on a map card with nothing to say of its point, which is its head alone. */
  body?: CardPart
  /** The line on a rule under the body, outside its scroll. `role` replaces the card's own, for a phone's sheet. */
  foot?: CardPart & { role?: string }
  className?: string
  style?: CSSProperties
  attrs?: Readonly<Record<`data-${string}`, string>>
  /** What stands over the card's corner: a map card's resize handle. */
  children?: ReactNode
}

const join = (...classes: (string | false | undefined)[]) => classes.filter(Boolean).join(' ')

function Part({ role, part }: { role?: string; part: CardPart }) {
  const { children, className, style, shut = false, ref, attrs } = part
  return (
    <div ref={ref} inert={shut} {...attrs} className={shut ? 'hidden' : join(role, className)} style={style}>
      {children}
    </div>
  )
}

export default function Card({ head, body, foot, className, style, attrs, children }: CardProps) {
  return (
    <div {...attrs} className={className} style={style}>
      {/* A card with no body is its band alone, its corners all the
          card's, with nothing under it to rule off (TJ, 2026-11-04). */}
      {head && <Part role={body ? CARD.head : CARD.headAlone} part={head} />}
      {body && <Part part={body} />}
      {foot && <Part role={foot.role ?? CARD.foot} part={foot} />}
      {children}
    </div>
  )
}

interface CardSectionProps {
  /** The section's name, which also names its fold for a screen reader. */
  name: string
  /** What it is set to or what it found, after the name and a colon, or null for the name alone. */
  value?: ReactNode
  open: boolean
  /** None on a map card's section that cannot fold, which then draws no mark. */
  onToggle?: () => void
  headingId?: string
  bodyId?: string
  /**
   * A heading that can hold a button of its own, as a map card's does,
   * so it cannot be one button: the fold is the mark, whose press covers the
   * row, and what presses on its own stands over it (`CARD_SECTION.held`).
   */
  beside?: {
    /** The key its fold is found by in the page. */
    foldKey: string
    /** The band's fill. */
    fill: string
    /** A warning's, which takes the amber edge (`CARD_SECTION.warned`). */
    warned?: boolean
    /** A mark before the name: a warning's, a danger level's badge. */
    lead?: ReactNode
    /** The (i) right after the name, which then keeps its own width. */
    info?: ReactNode
  }
  /** The box the body slides in, whose height the caller runs (`useSlide`, `map/sectionSlide.ts`). */
  frame: {
    ref?: Ref<HTMLDivElement>
    className?: string
    style?: CSSProperties
    /** Out of the reading order while it is folded. */
    unread?: boolean
    attrs?: Readonly<Record<`data-${string}`, string>>
    /** Cuts the body while it slides and while it is folded. */
    clip?: string
  }
  children: ReactNode
}

/**
 * One section of a card: its heading on the band, which folds it, and its
 * body under that, mounted while folded too. On the controls card the whole
 * heading is one button; on a map card the fold is a button of its own
 * (`beside`).
 */
export function CardSection({
  name,
  value = null,
  open,
  onToggle,
  headingId,
  bodyId,
  beside,
  frame,
  children,
}: CardSectionProps) {
  const label = (
    <span className={CARD_SECTION.name}>
      {name}
      {value !== null && ':'}
    </span>
  )
  return (
    <>
      {beside ? (
        <div
          {...{ [SECTION_HEAD_ATTR]: '' }}
          className={join(
            CARD_SECTION.held,
            CARD_SECTION.bleed,
            open ? CARD_SECTION.rowOpen : CARD_SECTION.row,
            CARD.narrowBleed,
            beside.warned && CARD_SECTION.warned,
          )}
          style={{ background: beside.fill }}
        >
          {beside.lead}
          <div className={join(open ? CARD_SECTION.readingOpen : CARD_SECTION.reading, beside.info ? 'flex-initial' : 'flex-1')}>
            {label}
            {value !== null && <> <span className={TEXT.caption}>{value}</span></>}
          </div>
          {beside.info}
          {onToggle && (
            <button
              type="button"
              {...{ [CARD_FOLD_ATTR]: beside.foldKey }}
              className={CARD_SECTION.press}
              aria-expanded={open}
              aria-label={name}
              onClick={onToggle}
            >
              <IconChevron up={open} />
            </button>
          )}
        </div>
      ) : (
        <h2 id={headingId} className={CARD_SECTION.bleed}>
          <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={onToggle} className={CARD_SECTION.head}>
            {label}
            {/* The space is the button's name's: a flex row draws none, and
                without it a screen reader runs the two together. */}
            {value !== null && ' '}
            {value}
            <span className={CARD_SECTION.mark}>
              <IconChevron up={open} />
            </span>
          </button>
        </h2>
      )}
      <div
        id={bodyId}
        ref={frame.ref}
        {...frame.attrs}
        aria-hidden={frame.unread || undefined}
        className={frame.className}
        style={frame.style}
      >
        <div className={frame.clip}>
          <div className={CARD_SECTION.body}>{children}</div>
        </div>
      </div>
    </>
  )
}
