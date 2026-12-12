import { useEffect, useRef } from 'react'

/**
 * Opens the message list the moment a run fails (#803), or a check or the
 * basemap does (#834, keyed on `openingSeq` instead): the card under the
 * Analyze split at a desk, the Messages sheet on a phone (record 0377). A
 * failure shown only as a count reads as no failure at all, so a failure
 * opens the list the count would.
 *
 * Keyed on `failureSeq` (`useAnalysisRun`), which moves once per run that
 * ends in an error or a refusal and never for a cancel. The count it opened
 * on is kept, so a re-render or a new `open` opens nothing, and the count at
 * mount is taken as seen: a list mounted after a failure does not open on it.
 */
export function useOpenOnFailure(failureSeq: number, open: () => void): void {
  const seen = useRef(failureSeq)
  useEffect(() => {
    if (failureSeq === seen.current) return
    seen.current = failureSeq
    open()
  }, [failureSeq, open])
}
