// Trips style-one-card: a head, a foot and a section heading laid out beside
// Card rather than handed to it.
import { CARD, CARD_SECTION } from '../../../../src/styles'
export const Probe = () => (
  <div>
    <div className={CARD.head} />
    <button className={CARD_SECTION.press} />
    <div className={CARD.foot} />
  </div>
)
