import { useCallback, useEffect, useState } from 'react'
import type { PanelSectionId } from '../utils/controlsSummary'
import { writeViewPrefs } from '../utils/viewPrefs'

/**
 * Which tab of a phone's Controls sheet is up (record 0427). It opens on the
 * last one the reader used, which this browser remembers (`stored`, read once
 * when the app opens), and on Destinations, where every analysis starts,
 * until one has been pressed. A desk shows the same three sections at once
 * and folds each on its own (`useCardSections`), so the two are remembered
 * apart.
 *
 * `held` is the section the tutorial's step lights. It shows whatever the
 * reader had up, and gives theirs back after, remembering nothing.
 *
 * Drawing an area turns the sheet to Destinations for as long as the page is
 * open: the sheet comes back when the area is done, and the new area's row is
 * what the reader looks for next.
 */
export function useControlsTab({
  held,
  drawing,
  stored,
}: {
  held: PanelSectionId | null
  drawing: boolean
  stored: PanelSectionId | null
}) {
  const [own, setOwn] = useState<PanelSectionId>(stored ?? 'destinations')
  useEffect(() => {
    if (drawing) setOwn('destinations')
  }, [drawing])
  const pick = useCallback((id: PanelSectionId) => {
    setOwn(id)
    writeViewPrefs({ controlsTab: id })
  }, [])
  return { tab: held ?? own, pick }
}
