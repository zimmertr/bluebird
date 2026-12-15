import { useLayoutEffect, type RefObject } from 'react'
import { STICK_ATTR, stickOffsets, type StickKind } from '../utils/tableColumns'

/**
 * Where each stuck column of the results table stands (record 0397): the
 * header cells that carry `STICK_ATTR` and stick at this width are measured,
 * and each one's offset is set on the table as `--stick-{kind}`, which the
 * stuck cells' `left` reads (`TABLE.stickyNameCell`, `TABLE.stickyDesk`).
 * Measured rather than spelled, because the rank's digits and a reader's
 * drag on the Name column both move what stands after them. Measured again
 * whenever a stuck header cell changes size, which crossing the desk's width
 * does too, and whenever `layoutKey` says the columns changed. Before a paint,
 * so a stuck column never draws a frame at the wrong offset.
 */
export function useStickyColumns(tableRef: RefObject<HTMLTableElement | null>, layoutKey: unknown) {
  useLayoutEffect(() => {
    const table = tableRef.current
    if (!table) return
    const heads = [...table.querySelectorAll<HTMLElement>(`thead th[${STICK_ATTR}]`)]
    const measure = () => {
      const stuck = heads
        .filter((th) => getComputedStyle(th).position === 'sticky')
        .map((th) => ({ kind: th.getAttribute(STICK_ATTR) as StickKind, width: th.getBoundingClientRect().width }))
      const at = stickOffsets(stuck)
      for (const [kind, px] of Object.entries(at)) table.style.setProperty(`--stick-${kind}`, `${px}px`)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    for (const th of heads) observer.observe(th)
    return () => observer.disconnect()
  }, [tableRef, layoutKey])
}
