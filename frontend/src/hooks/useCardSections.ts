import { useCallback, useState } from 'react'
import type { PanelSectionId } from '../utils/controlsSummary'
import { type SectionsOpen, writeViewPrefs } from '../utils/viewPrefs'

/**
 * Destinations and Forecast open on a first visit, where every analysis
 * starts; Metrics waits collapsed.
 */
const OPEN_ON_ARRIVAL: ReadonlySet<PanelSectionId> = new Set(['destinations', 'forecast'])

/**
 * Which sections of a desk's controls card are open (#825; record 0363). Each
 * opens and collapses on its own heading, and opening one never collapses
 * another (the maintainer, 2026-12-09). With two open the card is about 620
 * px tall and fits a laptop; with all three it scrolls inside itself. A run
 * that finishes shuts the whole card (record 0356) and leaves the sections
 * as they were, so the card reopens as the reader left it.
 *
 * This browser remembers each section the reader has pressed (record 0424),
 * by section rather than as one list, so a section nobody pressed keeps
 * following the default above even if that default changes. `stored` is what
 * it remembered, read once when the app opens.
 *
 * `held` is the section the tutorial's step lights, or Destinations while an
 * area is drawn. It shows open whatever the reader had, and gives theirs back
 * after. A press on it meanwhile does nothing: it could not fold what is
 * held open, and remembering it would fold the section later unasked.
 */
export function useCardSections({ held, stored }: { held: PanelSectionId | null; stored: SectionsOpen | null }) {
  const [pressed, setPressed] = useState<SectionsOpen>(stored ?? {})
  const own = useCallback((id: PanelSectionId) => pressed[id] ?? OPEN_ON_ARRIVAL.has(id), [pressed])
  const toggle = useCallback(
    (id: PanelSectionId) => {
      if (id === held) return
      const next = { ...pressed, [id]: !own(id) }
      setPressed(next)
      writeViewPrefs({ sectionsOpen: next })
    },
    [held, pressed, own],
  )
  const isOpen = useCallback((id: PanelSectionId) => id === held || own(id), [held, own])
  return { isOpen, toggle }
}
