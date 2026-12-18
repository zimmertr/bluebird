import { SWAP_WORDS } from '../styles'

interface Props {
  // Every name the button can show. The widest holds its width, so a press
  // moves nothing beside it.
  words: readonly string[]
  shown: string
  label: string
  onClick: () => void
  className: string
}

/**
 * One button that names the state in force and swaps it on a press, with the
 * ⇄ that says so: the legend's grid style and the player's axis. The caller
 * hands it its box, because a legend's line and a bar's row are different
 * heights.
 */
export default function SwapButton({ words, shown, label, onClick, className }: Props) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={className}>
      <span className={SWAP_WORDS.stack}>
        {words.map((word) => (
          <span
            key={word}
            aria-hidden={word === shown ? undefined : true}
            className={`${SWAP_WORDS.word}${word === shown ? '' : ` ${SWAP_WORDS.hidden}`}`}
          >
            {word}
          </span>
        ))}
      </span>
      <span aria-hidden="true">⇄</span>
    </button>
  )
}
