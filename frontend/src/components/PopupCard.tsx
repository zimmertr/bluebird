import type { ReactNode } from 'react'
import { CARD_SECTION, ICON_FRAMED, POPUP_CARD, TEXT } from '../styles'
import { IconClose } from './icons'

interface Props {
  /** What the popup is of, on its head band. */
  title: string
  /** What it is set to or found, after the title and a colon: a warning's level. */
  value?: ReactNode
  /** A mark before the title: a warning's, a danger level's badge. */
  lead?: ReactNode
  /** A warning's, whose band takes the amber edge. */
  warned?: boolean
  onClose: () => void
  /** What the body adds to the shell's own padding. */
  bodyClassName?: string
  /** Attributes the stylesheet finds the body by. */
  bodyAttrs?: Readonly<Record<`data-${string}`, string>>
  children: ReactNode
}

/**
 * The one shell of a popup with a heading (record 0485): the marker card's
 * head band, the popup's name and a framed × on it, then what it holds. The
 * score's explanation and a Summary card's warning both stand in it on the
 * one menu's card, so a popup's heading and its way out are drawn once (the
 * maintainer, 2026-12-20: "We should probably use this format across the
 * entire app where possible. And find a way to enforce it."). The linter's
 * `style-popup-shell` check keeps its roles to this file. A phone's sheet
 * has its own heading and Done, so a caller hands a sheet its body alone.
 */
export default function PopupCard({ title, value = null, lead, warned = false, onClose, bodyClassName = '', bodyAttrs, children }: Props) {
  return (
    <div className={POPUP_CARD.card}>
      <div className={`${POPUP_CARD.head} ${warned ? CARD_SECTION.warned : ''}`}>
        {lead}
        <p className={POPUP_CARD.heading}>
          <span className={POPUP_CARD.title}>
            {title}
            {value !== null && ':'}
          </span>
          {value !== null && <> <span className={TEXT.caption}>{value}</span></>}
        </p>
        <button type="button" aria-label="Close" onClick={onClose} className={ICON_FRAMED.button}>
          <IconClose size={ICON_FRAMED.glyph} />
        </button>
      </div>
      <div {...bodyAttrs} className={`${POPUP_CARD.body} ${bodyClassName}`}>
        {children}
      </div>
    </div>
  )
}
