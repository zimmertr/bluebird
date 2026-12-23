import type { CSSProperties, PointerEvent } from 'react'
import { MapCardLink } from './MapCardText'
import { IconWarning } from './icons'
import { CARD_TEXT, SR_ONLY, SWATCH_EDGE, SWATCH_LEVELS } from '../styles'
import { AGGREGATE } from '../metrics'
import {
  GRID_AGG_ATTR,
  GRID_COMPACT_INSET_PX,
  GRID_COMPACT_LABEL_GAP_PX,
  GRID_EDGE_ATTR,
  GRID_INSET_PX,
  GRID_LABEL_GAP_PX,
  GRID_LINE_COLOR,
  GRID_RANKED_COLOR,
  INK_COLOR,
  LABEL_COLOR,
  POPUP_TINT_ATTR,
  RULE_COLOR,
} from '../utils/popup/popupChrome'
import type { PopupGrid, PopupGridCell } from '../utils/popup/popupRows'

interface Props {
  grid: PopupGrid
  /** Every band's narrow inset, on a map too narrow for the widest grid at full inset (`compactGrid`). */
  compact: boolean
  /** Each column's width a reader dragged (TJ 2026-10-30). */
  widths: Readonly<Record<string, number>>
  /** A press on a column's head, which carries it (`map/gridHeads.ts`). */
  onHeadDown: (aggregate: string, e: PointerEvent<HTMLElement>) => void
  /** A press on a head's right edge, which sizes its column. */
  onEdgeDown: (aggregate: string, e: PointerEvent<HTMLElement>) => void
}

/** The number's own look: the ranked family's colour, the ranked number's step where its scale gives none, or the label grey. */
function shade(cell: PopupGridCell): CSSProperties {
  if (cell.tint)
    return {
      background: cell.tint.fill,
      '--tint-dark': cell.tint.ink.dark,
      '--tint-light': cell.tint.ink.light,
      color: 'var(--popup-tint)',
    } as CSSProperties
  return cell.ranked ? { background: GRID_RANKED_COLOR, color: INK_COLOR } : { color: LABEL_COLOR }
}

/**
 * The card's measurements as a grid: a row per metric family, a column per
 * aggregate with the window total last, headed once at the top (TJ,
 * 2026-10-08, at every width).
 *
 * A real table, so a screen reader hears each number with its row and column:
 * the family is the row header and the aggregate the column header. A
 * family's label keeps one line: the card is sized to the widest label beside
 * the widest numbers (`RESULT_POPUP_MAX_WIDTH_PX`). A line with one value, a
 * family narrowed to a single column, may break its longer label rather than
 * push the card wider. Numbers never wrap and are right-aligned, so a column
 * lines up on its last digit in tabular figures, the way the table's do.
 *
 * Every number in the family the report ranks by wears the results table's
 * colour for it, a 20% fill of its band and the band's ink (`PopupTint`, TJ
 * 2026-10-16, #740), so the card colours a number the way the table and the
 * marker under it do. The ranked number itself is bold, which is how the card
 * says why its destination stands where it does (TJ, 2026-10-08).
 *
 * Key and value part as a section's line does (TJ, 2026-11-04): every head is
 * the ink at 600, and every value the label grey at 400.
 */
export default function MapCardGrid({ grid, compact, widths, onHeadDown, onEdgeDown }: Props) {
  const inset = `1px ${compact ? GRID_COMPACT_INSET_PX : GRID_INSET_PX}px`
  const labelPad = `1px ${compact ? GRID_COMPACT_LABEL_GAP_PX : GRID_LABEL_GAP_PX}px 1px 0`
  const headRule = `1px solid ${RULE_COLOR}`
  // A one-value line stands across Min, Max and Avg and leaves the Total
  // column empty, so the number cannot read as a window total.
  const hasTotal = grid.columns[grid.columns.length - 1] === AGGREGATE.total
  const lead = Math.max(1, grid.columns.length - (hasTotal ? 1 : 0))
  return (
    <table className="w-full border-separate border-spacing-0">
      {grid.columns.length > 0 && (
        <thead>
          <tr>
            <td style={{ borderBottom: headRule }} />
            {grid.columns.map((c) => (
              <th
                key={c}
                scope="col"
                {...{ [GRID_AGG_ATTR]: c }}
                // The window total is not carried: it is the last column,
                // filled for two families.
                onPointerDown={c === AGGREGATE.total ? undefined : (e) => onHeadDown(c, e)}
                className={`relative select-none text-right align-bottom whitespace-nowrap ${CARD_TEXT.bold} ${c === AGGREGATE.total ? '' : 'cursor-grab'}`}
                style={{
                  padding: inset,
                  borderBottom: headRule,
                  color: INK_COLOR,
                  ...(widths[c] && { width: widths[c], minWidth: widths[c] }),
                }}
              >
                {c}
                {/* The divider is drawn, a 1px line in the card's rule that
                    takes the accent under the pointer (`map.css`), so a
                    reader can see the column sizes. */}
                <span
                  {...{ [GRID_EDGE_ATTR]: '' }}
                  aria-hidden="true"
                  onPointerDown={(e) => onEdgeDown(c, e)}
                  className="absolute top-0.5 bottom-0.5 -right-1 flex w-2 cursor-col-resize touch-none justify-center"
                >
                  <span className="w-px bg-current" />
                </span>
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {grid.rows.map((r, i) => {
          // A hairline under every line but the last, which the card's edge closes.
          const line = i < grid.rows.length - 1 ? { borderBottom: `1px solid ${GRID_LINE_COLOR}` } : {}
          const value = (cell: PopupGridCell | null, key: string, colSpan?: number) => (
            <td
              key={key}
              colSpan={colSpan}
              {...(cell?.tint && { [POPUP_TINT_ATTR]: '' })}
              className="text-right align-bottom whitespace-nowrap"
              // On the cell rather than the number, so a link and its
              // underline, which inherit, take the colour too.
              style={{ padding: inset, ...(cell ? shade(cell) : { color: LABEL_COLOR }), ...line }}
            >
              {cell && <GridNumber cell={cell} />}
            </td>
          )
          return (
            <tr key={r.label}>
              <th
                scope="row"
                className={`text-left align-bottom ${CARD_TEXT.bold} ${r.kind === 'aggregates' ? 'whitespace-nowrap' : ''}`}
                style={{ padding: labelPad, color: INK_COLOR, ...line }}
              >
                {r.label}
              </th>
              {r.kind === 'aggregates' ? (
                r.cells.map((c, at) => value(c, grid.columns[at]))
              ) : (
                <>
                  {value(r.cell, 'value', lead)}
                  {hasTotal && value(null, 'total')}
                </>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function GridNumber({ cell }: { cell: PopupGridCell }) {
  const shown = (
    <span className={cell.ranked ? `${CARD_TEXT.value} ${CARD_TEXT.bold}` : CARD_TEXT.value}>
      {cell.text}
    </span>
  )
  const number = cell.href ? <MapCardLink href={cell.href}>{shown}</MapCardLink> : shown
  if (!cell.warned) return number
  // An unhealthy worst hour of air wears the table's triangle before its
  // number, and says the EPA's category after it for a screen reader, since
  // the triangle stands before a bare number (#1134, record 0489).
  return (
    <>
      <span className={`${SWATCH_LEVELS.badge} mr-1`}>
        <IconWarning edge={SWATCH_EDGE} />
      </span>
      {number}
      <span className={SR_ONLY}> {cell.warned}</span>
    </>
  )
}
