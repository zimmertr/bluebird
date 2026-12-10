import { useCallback, useState } from 'react'
import type { PanelSectionId } from '../utils/controlsSummary'

/** Destinations and Forecast open on arrival, where every analysis starts; Metrics waits collapsed. */
const OPEN_ON_ARRIVAL: ReadonlySet<PanelSectionId> = new Set(['destinations', 'forecast'])

/**
 * Which sections of a desk's controls card are open (#825; record 0363). Each
 * opens and collapses on its own heading, and opening one never collapses
 * another (the maintainer, 2026-12-09). With two open the card is about 620
 * px tall and fits a laptop; with all three it scrolls inside itself. A run
 * that finishes shuts the whole card (record 0356) and leaves the sections
 * as they were, so the card reopens as the reader left it.
 *
 * `held` is the section the tutorial's step lights, which shows open for the
 * length of that step whatever the reader had, and gives theirs back after.
 */
export function useCardSections({ held }: { held: PanelSectionId | null }) {
  const [own, setOwn] = useState<ReadonlySet<PanelSectionId>>(OPEN_ON_ARRIVAL)
  const toggle = useCallback(
    (id: PanelSectionId) =>
      setOwn((was) => {
        const next = new Set(was)
        if (!next.delete(id)) next.add(id)
        return next
      }),
    [],
  )
  const isOpen = useCallback((id: PanelSectionId) => id === held || own.has(id), [held, own])
  return { isOpen, toggle }
}
