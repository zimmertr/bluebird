// Lab only (#1130): the candidates for the sort's mark in a results header.
import type { ReactNode } from 'react'
import { ACCENT, TABLE } from '../styles'
import { useLab } from './state'

function Glyph({ kind, up, size }: { kind: string; up: boolean; size: number }): ReactNode {
  const box = { width: size, height: size, display: 'block' }
  if (kind === 'triangle') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" style={box} aria-hidden="true">
        <polygon points={up ? '12,5 21,19 3,19' : '3,5 21,5 12,19'} />
      </svg>
    )
  }
  if (kind === 'caret') {
    // An arrow with a shaft, drawn like the icon set: a 2px round stroke.
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={box} aria-hidden="true">
        <line x1="12" y1="4" x2="12" y2="20" />
        <polyline points={up ? '5,11 12,4 19,11' : '5,13 12,20 19,13'} />
      </svg>
    )
  }
  if (kind === 'arrow') return <span style={{ fontSize: size + 2, lineHeight: 1, display: 'block' }}>{up ? '↑' : '↓'}</span>
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={box} aria-hidden="true">
      <polyline points={up ? '6 15 12 9 18 15' : '6 9 12 15 18 9'} />
    </svg>
  )
}

/** A header's label with the sort's mark, as the knob says. */
export function SortedLabel({ label, sorted, up, number }: { label: ReactNode; sorted: boolean; up: boolean; number: boolean }): ReactNode {
  const { sortMark, sortSize } = useLab()
  if (sortMark === 'slot') {
    // What `main` drew before #1130: every header holds the arrow's slot,
    // hidden where the sort is not.
    return (
      <span className={`inline-flex${number ? ' flex-row-reverse' : ''}`}>
        {label}
        <span className={`${number ? 'mr-1' : 'ml-1'} ${ACCENT.text} ${sorted ? '' : 'invisible'}`} aria-hidden="true">
          {sorted && !up ? '↓' : '↑'}
        </span>
      </span>
    )
  }
  return (
    <span className={TABLE.sortLabel}>
      {label}
      {sorted && (
        <span
          data-sort-mark
          aria-hidden="true"
          className={`${TABLE.sortMark.base} ${number ? 'right-full' : 'left-full'} ${ACCENT.text}`}
          // The chevron's ink is the middle half of its box, so it is drawn 1px
          // into the label's side (record 0488); a mark that fills its box
          // stands 1px off instead.
          style={{ [number ? 'marginRight' : 'marginLeft']: sortMark === 'chevron' ? -1 : 1 }}
        >
          <Glyph kind={sortMark} up={up} size={sortSize} />
        </span>
      )}
    </span>
  )
}
