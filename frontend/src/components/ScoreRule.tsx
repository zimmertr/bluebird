import { LINK, SCORE_RULE, SURFACE_DIVIDER, TEXT } from '../styles'
import { DANGEROUS_LOSS, SERIOUS_LOSS } from '../utils/score/factors'
import { scoreMarks } from '../utils/score/scoreMarks'

/** Where the Scoring page is served, which the popup links to. */
export const SCORING_PATH = '/scoring'

/** What a score of 100 means and what costs it points, in the maintainer's words (2026-12-09). */
export const SCORE_RULE_TEXT =
  'A score of 100 is a Bluebird day: clear, calm, dry, mild, and with clean air. If your destination is cloudy, windy, rainy, snowy, smoky, too cold or too hot, points are taken away. The score averages the best stretch of daylight in your forecast window.'

/**
 * What the score cannot see, as a safety line over the card's table, in the
 * maintainer's words (TJ, 2026-12-11; records 0387 and 0394). The Scoring
 * page lists each one in full; the card says it in one line, because a score
 * that reads 95 on the first clear day after a storm is the day avalanche
 * danger is often highest, and a reader who never opens the page must still
 * hear it. `avalanche danger` stays in the line though the app draws the
 * ratings (#1062), because no point is taken for one (record 0468);
 * `snow coverage` leaves it once an activity's score reads it (#1055).
 */
export const SCORE_LIMITS_TEXT =
  'The Bluebird score is based solely on weather. Before entering the backcountry, evaluate avalanche danger, trail conditions and snow coverage.'

/** The three columns of the table, from what costs nothing to what costs everything. */
const HEADS = ['Fine', 'Serious', 'Dangerous'] as const

/**
 * The Bluebird score explained (record 0366): the rule in the maintainer's
 * words, what a serious and a dangerous problem cost, and where each factor
 * turns fine, serious and dangerous. One component for the card's info popup
 * and the Scoring page, and every number in it read from the scoring code
 * (`scoreMarks`, `SERIOUS_LOSS`, `DANGEROUS_LOSS`), so neither can state a
 * number the score does not use. Free of the app's tree, since the page is an
 * entry of its own. `tier` sets the words' size: the page's reading tier, or
 * the card's compact one, the size of every map menu (`SCORE_RULE`). `link`
 * adds the way to the page, which the page itself leaves off.
 */
export default function ScoreRule({ tier = 'page', link = false }: { tier?: 'page' | 'card'; link?: boolean }) {
  const body = SCORE_RULE[tier].body
  return (
    <div className="flex flex-col gap-3">
      <p className={body}>{SCORE_RULE_TEXT}</p>
      <p className={body}>
        A serious problem takes {SERIOUS_LOSS} points from an hour. A dangerous one takes all {DANGEROUS_LOSS}.
      </p>
      {link && <p className={body}>{SCORE_LIMITS_TEXT}</p>}
      <table className={`w-full ${TEXT.caption}`}>
        <thead>
          <tr className={`border-b ${SURFACE_DIVIDER}`}>
            <td />
            {HEADS.map((head) => (
              <th key={head} scope="col" className="px-1 py-1 text-left font-semibold">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scoreMarks().map((mark) => (
            <tr key={mark.label} className={`border-b ${SURFACE_DIVIDER} last:border-b-0`}>
              <th scope="row" className="py-1 pr-2 text-left font-semibold">
                {mark.label}
              </th>
              <td className="px-1 py-1 tabular-nums">{mark.fine}</td>
              <td className="px-1 py-1 tabular-nums">{mark.serious}</td>
              <td className="px-1 py-1 tabular-nums">{mark.dangerous}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {link && (
        // A sentence with its link inside it, the maintainer's words
        // (2026-12-11), so the link wears the in-sentence role, underlined at
        // rest, standing as the card's footer under a rule (record 0394). A
        // new tab, as the footer's pages open, so reading it never costs the
        // reader their report.
        <p className={`border-t ${SURFACE_DIVIDER} pt-2 ${SCORE_RULE.card.footer}`}>
          More on the{' '}
          <a href={SCORING_PATH} target="_blank" rel="noreferrer" className={LINK}>
            Scoring page
          </a>
          .
        </p>
      )}
    </div>
  )
}
