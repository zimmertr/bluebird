/**
 * A desk's results going from one view to another (#956, record 0479): the
 * view pressed is in place at once, and a copy of the one it took the place of
 * fades out over it, `PAGE_MS` long, whichever two they are.
 *
 * A copy, because Split and Table draw the one table and Split and Chart the
 * one chart, so the old view cannot stay on screen as itself. It is inert,
 * hidden from a screen reader, and gone when the fade ends.
 */
import { PAGE_MS, RESULTS_PANE } from '../../styles'
import { prefersReducedMotion } from '../motion'

/**
 * A copy of the view `sheet` holds under its bar, taken before the next is
 * drawn, or null where nothing is to move. A copy still fading from the press
 * before is dropped, and left out of this one.
 */
export function leavingView(sheet: HTMLElement | null): HTMLElement | null {
  if (!sheet || typeof sheet.animate !== 'function' || prefersReducedMotion()) return null
  for (const old of sheet.querySelectorAll(':scope > [data-leaving]')) old.remove()
  const [bar, ...frames] = sheet.children
  const shown = frames.filter((frame) => frame.getBoundingClientRect().height > 0)
  if (!bar || shown.length === 0) return null
  const top = bar.getBoundingClientRect().bottom
  const foot = sheet.getBoundingClientRect().bottom
  const copy = document.createElement('div')
  copy.dataset.leaving = ''
  copy.className = RESULTS_PANE.leaving
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  copy.style.top = `${top - sheet.getBoundingClientRect().top}px`
  copy.style.height = `${foot - top}px`
  // Not in what is kept out of sight: asking where the table behind Summary is
  // scrolled would have the browser lay it out, 100 ms for 154 rows.
  const scrolled = [...sheet.querySelectorAll('[class*="overflow-"]:not([inert], [inert] *)')].filter(
    (box) => box.scrollTop > 0 || box.scrollLeft > 0,
  )
  const places: Place[] = []
  for (const frame of shown) copy.append(copyOf(frame, { top, foot, scrolled, places }))
  placesOf.set(copy, places)
  return copy
}

/** Fades `leaving` out over the view `sheet` now holds, and answers with what drops it early. */
export function fadeView(sheet: HTMLElement, leaving: HTMLElement): () => void {
  sheet.append(leaving)
  // A box can be scrolled only once it is laid out.
  for (const { box, left, top } of placesOf.get(leaving) ?? []) box.scrollTo({ left, top, behavior: 'instant' })
  const drop = () => leaving.remove()
  leaving.animate([{ opacity: 1 }, { opacity: 0 }], { duration: PAGE_MS, easing: 'ease-out', fill: 'forwards' }).onfinish = drop
  return drop
}

/** Where a copied box was scrolled to. */
interface Place {
  box: Element
  left: number
  top: number
}
const placesOf = new WeakMap<HTMLElement, Place[]>()

/** What one copy is taken with: the edges of what is on screen, and the boxes scrolled off their start. */
interface Taking {
  top: number
  foot: number
  scrolled: Element[]
  places: Place[]
}

/**
 * A copy of `node` as it is on screen between `top` and `foot`: without what is
 * kept out of sight behind it, and with a table's rows out of view left as
 * empty room, since copying a thousand of them would hold the press.
 */
function copyOf(node: Element, taking: Taking): Element {
  if (node instanceof HTMLTableElement) return copyTable(node, taking)
  const whole = node.querySelector('[inert], table') === null && !taking.scrolled.some((box) => node.contains(box))
  const copy = node.cloneNode(whole) as Element
  if (whole) return copy
  if (taking.scrolled.includes(node)) taking.places.push({ box: copy, left: node.scrollLeft, top: node.scrollTop })
  for (const child of node.childNodes) {
    if (!(child instanceof Element)) copy.append(child.cloneNode())
    else if (!child.hasAttribute('inert')) copy.append(copyOf(child, taking))
  }
  return copy
}

function copyTable(table: HTMLTableElement, { top, foot }: Taking): Element {
  const copy = table.cloneNode(false) as HTMLTableElement
  // The columns take their widths from every row, so the copy is told them.
  const widths = document.createElement('colgroup')
  const body = table.tBodies[0]
  const measured = [...(body?.rows ?? [])].find((row) => [...row.cells].every((cell) => cell.colSpan === 1))
  for (const cell of measured?.cells ?? []) {
    const col = document.createElement('col')
    col.style.width = `${cell.getBoundingClientRect().width}px`
    widths.append(col)
  }
  if (measured) {
    copy.style.tableLayout = 'fixed'
    copy.style.width = `${table.getBoundingClientRect().width}px`
    copy.append(widths)
  }
  for (const part of table.children) {
    if (part !== body) {
      copy.append(part.cloneNode(true))
      continue
    }
    const rows = [...body.rows]
    const boxes = rows.map((row) => row.getBoundingClientRect())
    const from = Math.max(boxes.findIndex((box) => box.bottom > top), 0)
    const past = boxes.findIndex((box) => box.top >= foot)
    const to = past < 0 ? rows.length : past
    const seen = body.cloneNode(false) as HTMLTableSectionElement
    if (from > 0) {
      // An even count stays even, so the rows in view keep their stripes.
      seen.append(room(boxes[from].top - boxes[0].top))
      if (from % 2 === 0) seen.append(room(0))
    }
    for (const row of rows.slice(from, to)) seen.append(row.cloneNode(true))
    if (to < rows.length) seen.append(room(boxes[rows.length - 1].bottom - boxes[to].top))
    copy.append(seen)
  }
  return copy
}

/** A row of nothing, `px` tall. */
function room(px: number): HTMLTableRowElement {
  const row = document.createElement('tr')
  row.style.height = `${px}px`
  return row
}
