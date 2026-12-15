import { useMemo } from 'react'
import { type DeckPoint, deckPoints, hasDeck } from '../utils/cloudSea'

export interface CloudDeck {
  /** The deck at the hour drawn, a point for each destination, or null while the layer is off or has none. */
  cloudDeck: readonly DeckPoint[] | null
  /** Whether the report has a cloud reading at all, which its Layers row greys on. */
  cloudOffered: boolean
}

/**
 * What the Cloud deck layer draws (record 0435): the deck every destination of
 * the held field carries, at the hour the forecast player stands on, or the
 * window's middle hour while the player is off. The report's own numbers, so
 * a switch or a scrub asks nothing of Open-Meteo.
 */
export function useCloudDeck(
  show: boolean,
  rows: Parameters<typeof hasDeck>[0],
  playbackIndex: number | null,
  hours: number,
): CloudDeck {
  const cloudOffered = useMemo(() => hasDeck(rows), [rows])
  const hour = playbackIndex ?? Math.floor(hours / 2)
  const cloudDeck = useMemo(
    () => (show && cloudOffered && rows !== null ? deckPoints(rows, hour) : null),
    [show, cloudOffered, rows, hour],
  )
  return useMemo(() => ({ cloudDeck, cloudOffered }), [cloudDeck, cloudOffered])
}
