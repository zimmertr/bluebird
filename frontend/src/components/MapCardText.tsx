import type { ReactNode } from 'react'
import { CARD_TEXT } from '../styles'
import type { CardFact } from '../utils/destinationCard'
import type { CardText, SectionRow } from '../utils/pointReadout'
import { FINE_COLOR, INK_COLOR, LABEL_COLOR, PENDING_ATTR, RULE_COLOR } from '../utils/popup/popupChrome'

// The small parts every section of a map card is written in: a link, a value
// still on its way, a key and its value, the fine print, and the facts under
// a place's name.

/**
 * A link inside a card's body, in the colour of the text around it (TJ,
 * 2026-10-16, #740): a grid number links in its cell's ink and the
 * coordinates in the facts line's grey, because sky at rest is the accent that
 * says a thing acts, and on every number of a grid it was the card's loudest
 * colour. Its underline is `map.css`'s, on `data-popup-link`: none at rest at
 * a desk, one on hover and keyboard focus, and a thin one at rest in the
 * label grey on a touch screen, the way the results table's links read
 * (`LINK_QUIET`, #786, record 0212).
 */
export function MapCardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a data-popup-link="" href={href} target="_blank" rel="noopener noreferrer" className="text-inherit">
      {children}
    </a>
  )
}

/**
 * A value still on its way, drawn as a bar where the number will stand
 * (#737): the snow card opens the moment it is clicked and NOAA's numbers
 * arrive most of a second later. A bar rather than a word, so the wait adds no
 * copy, in the rule colour so it reads as a blank rather than as data, and
 * still, since a shimmer would move under a reader who has asked for less
 * motion. Hidden from a screen reader, which hears the label alone until the
 * number lands.
 *
 * `ch` is the widest value the bar stands for, in characters, so the card does
 * not widen when the answer lands (TJ, 2026-11-04); with none it is 3.5em, for
 * a bar whose room something else keeps, a name in its widest name's cell.
 */
export function PendingBar({ ch }: { ch: number | null }) {
  return (
    <span
      {...{ [PENDING_ATTR]: '' }}
      aria-hidden="true"
      className={`inline-block h-[0.8em] align-[-0.05em] ${CARD_TEXT.mark}`}
      style={{ width: ch === null ? '3.5em' : `${ch}ch`, background: RULE_COLOR }}
    />
  )
}

export function CardWords({ text }: { text: CardText }) {
  return typeof text === 'string' ? text : <PendingBar ch={text.pendingCh} />
}

/**
 * One "key: value" line in a section: the key semibold in the ink, the value
 * regular in the label's grey (TJ, 2026-11-03, the design lab's mockup 1). The
 * key names what the line is about and the value is what a reader reads off
 * it, so the key leads. Every stat gets its own line. The colon stays outside
 * the key: it is punctuation joining the two halves rather than part of the
 * name. `href` links the value rather than the whole line, which is where the
 * table puts its link too (TJ, 2026-09-14).
 */
export function SectionLine({ row }: { row: SectionRow | string }) {
  if (typeof row === 'string') return <div>{row}</div>
  const shown = (
    <span className={CARD_TEXT.value} style={{ color: LABEL_COLOR }}>
      <CardWords text={row.value} />
    </span>
  )
  return (
    <div>
      <span className={CARD_TEXT.bold} style={{ color: INK_COLOR }}>
        {row.label}
      </span>
      : {row.href ? <MapCardLink href={row.href}>{shown}</MapCardLink> : shown}
    </div>
  )
}

/**
 * The fine print that says whose reading this is and when it was measured,
 * `NEXRAD radar: 10 min ago` (TJ, 2026-11-03), and a ranked card's
 * `Analyzed:` foot. One italic line in the fine ink, which steps it back from
 * the values, with only its name semibold, so the key still stands out (TJ, PR
 * 1048, 2026-12-11; record 0391).
 */
export function FinePrint({ source, href, when }: { source: string; href?: string; when: CardText }) {
  return (
    <span className={CARD_TEXT.fine} style={{ color: FINE_COLOR }}>
      <span className={CARD_TEXT.bold}>{href ? <MapCardLink href={href}>{source}</MapCardLink> : source}:</span>{' '}
      <CardWords text={when} />
    </span>
  )
}

/**
 * A name set as wide as the widest name its card can take (#752). The radar's
 * section renames itself on every frame the forecast player shows, and a card
 * as wide as its name then grew and shrank around its tip, carrying the close
 * button sideways under a reader reaching for it (TJ: "always as wide as
 * max"). Every name stands in one grid cell, so the cell takes the widest
 * one's width in whatever font the card is set in, and all but the shown one
 * are hidden, from a screen reader too.
 */
export function WidestName({ shown, every }: { shown: CardText; every: readonly string[] }) {
  return (
    <span className="inline-grid">
      <span className="[grid-area:1/1]">
        <CardWords text={shown} />
      </span>
      {every
        .filter((name) => name !== shown)
        .map((name) => (
          <span key={name} aria-hidden="true" className="invisible [grid-area:1/1]">
            {name}
          </span>
        ))}
    </span>
  )
}

/** One fact under a place's name. */
function Fact({ fact }: { fact: CardFact }) {
  switch (fact.kind) {
    case 'word':
      return fact.text
    case 'number':
      return <span className={CARD_TEXT.value}>{fact.text}</span>
    case 'pending':
      return <PendingBar ch={fact.ch} />
    case 'slope':
      return (
        <>
          {/* A square of the layer's colour before the number it keys, as a
              legend's swatch keys a band (#832): the yellow band would read
              about 1.1:1 as text on a light card. */}
          {fact.swatch !== null && (
            <span aria-hidden="true" className={CARD_TEXT.swatch} style={{ background: fact.swatch }} />
          )}
          <span className={CARD_TEXT.value}>{fact.angle}</span>
          {fact.toward !== null && ` ${fact.toward}`}
        </>
      )
  }
}

/**
 * The type, the elevation and the slope, on one line parted by space alone
 * (PR 1048, record 0366). The gap is a space widened by padding, so a screen
 * reader hears the facts as words apart and the eye sees them as a row.
 */
export function FactsLine({ facts }: { facts: readonly CardFact[] }) {
  return (
    <div className="truncate">
      {facts.map((fact, i) => (
        <span key={fact.kind === 'pending' ? `pending-${i}` : `${fact.kind}-${i}`}>
          {i > 0 && <span className="px-1"> </span>}
          <Fact fact={fact} />
        </span>
      ))}
    </div>
  )
}
