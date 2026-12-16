import { useMemo } from 'react'
import { type DeckPoint, deckPoints, hasDeck } from '../utils/cloudSea'

export interface CloudDeck {
  /** The deck at the hour drawn, a point for each destination, or null while the layer is off or has none. */
  cloudDeck: readonly DeckPoint[] | null
  /**
   * Whether the Layers row may be ticked: over a report with a cloud reading,
   * and before any, when a tick stands for the report to come (record 0441).
   */
  cloudOffered: boolean
}

/**
 * What the Cloud deck layer draws (record 0435): the deck every destination of
 * the held field carries, at the hour the forecast player stands on, or the
 * window's first hour, where the player starts, while it is off. The report's
 * own numbers, so a switch or a scrub asks nothing of Open-Meteo.
 */
export function useCloudDeck(
  show: boolean,
  rows: Parameters<typeof hasDeck>[0],
  playbackIndex: number | null,
): CloudDeck {
  const read = useMemo(() => hasDeck(rows), [rows])
  const hour = playbackIndex ?? 0
  const cloudDeck = useMemo(() => (show && read && rows !== null ? deckPoints(rows, hour) : null), [show, read, rows, hour])
  // A run's field is empty until its first rows land, which is still before.
  const cloudOffered = read || rows === null || rows.length === 0
  return useMemo(() => ({ cloudDeck, cloudOffered }), [cloudDeck, cloudOffered])
}
