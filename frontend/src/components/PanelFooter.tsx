import type { MouseEvent, ReactNode } from 'react'
import { TUTORIAL_PATH } from '../utils/tourSteps'
import { CARD, LINK, LINK_INERT, TEXT } from '../styles'
import { SCORING_PATH } from './ScoreRule'

interface Props {
  /** Open the guided tutorial (#536). */
  onTutorial: () => void
  /** The tour cannot start now (a draw or a run is under way), so the link is inert. */
  tutorialWaits?: boolean
  // A phone, where the footer is the last thing in the Controls sheet's
  // scrolling body, under the rule the sheet's stack draws between sections.
  phone?: boolean
  /** A phone's theme button, at the row's end; a desk's stands in the card's head (record 0416). */
  theme?: ReactNode
}

/**
 * The panel's footer: the four document links, and on a phone the theme
 * menu at the row's end. Analyze and its messages stand on the map at either
 * width (`AnalyzeSplit`, record 0377), so the panel ends in the pages a
 * reader may want beside it. At a desk it is the card's foot (`CARD.foot`,
 * record 0416), as a map card's is, and the theme stands in the card's head
 * where a map card's × does.
 */
export default function PanelFooter({ onTutorial, tutorialWaits = false, phone = false, theme }: Props) {
  // A plain click starts the tour over this page; a modified click or a
  // middle click is the browser's, and opens the path like any link. While
  // the tour waits the link answers no click at all, the new-tab ones
  // included, since the page it would open starts the tour the same way.
  function startTour(e: MouseEvent<HTMLAnchorElement>) {
    if (tutorialWaits) {
      e.preventDefault()
      return
    }
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onTutorial()
  }

  return (
    <div className={`flex items-center gap-3 ${phone ? '' : CARD.foot}`}>
      {/* Each label goes to its own page. The privacy copy used to open a
          dialog here, which meant it had no URL and the Terms link next to it
          pointed at the privacy page anyway. The pages open in a new tab so
          reading one never costs you a drawn polygon and its results.
          Scoring joined them with the score (record 0366), and since then the
          four stand apart on space alone, with no dot between them. */}
      <p className={`${TEXT.caption} flex flex-1 flex-wrap justify-center gap-x-4`}>
        {/* A real link to the tour's path, so it can be copied or opened in
            a new tab like the two beside it; a plain click starts the tour
            over this page instead of reloading it, and the tour writes the
            same path to the address bar (#536). */}
        <a
          href={TUTORIAL_PATH}
          onClick={startTour}
          aria-disabled={tutorialWaits || undefined}
          className={`${LINK} ${LINK_INERT}`}
        >
          Tutorial
        </a>
        <a href={SCORING_PATH} target="_blank" rel="noreferrer" className={LINK}>
          Scoring
        </a>
        <a href="/privacy" target="_blank" rel="noreferrer" className={LINK}>
          Privacy
        </a>
        <a href="/terms" target="_blank" rel="noreferrer" className={LINK}>
          Terms
        </a>
      </p>
      {theme}
    </div>
  )
}
