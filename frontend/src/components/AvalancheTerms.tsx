import { LINK } from '../styles'
import { AVALANCHE_ORG, AVALANCHE_ORG_HREF } from '../utils/avalancheOrg'

const AVALANCHE_LINK = (
  <a href={AVALANCHE_ORG_HREF} target="_blank" rel="noopener noreferrer" className={LINK}>
    {AVALANCHE_ORG}
  </a>
)

/**
 * The two paragraphs, in the maintainer's words (TJ, 2026-12-18), which the
 * Terms page repeats under Safety: a notice agreed to once a month needs a
 * place a link can reach. A change to either is a change to what the reader
 * agreed to, so `AVALANCHE_TERMS` in `utils/viewPrefs.ts` moves with it.
 */
export default function AvalancheTerms({ className }: { className: string }) {
  return (
    <>
      <p className={className}>
        Do not use Bluebird Forecast to determine whether or not it is safe to move through avalanche
        terrain. This data is obtained from {AVALANCHE_LINK}. The data can be late, inaccurate, or
        missing. And each forecast covers an entire zone, not a specific slope.
      </p>
      <p className={className}>
        Before every trip, read the full forecast from your local avalanche center at {AVALANCHE_LINK}.
      </p>
    </>
  )
}
