import type { PointerEvent, ReactNode } from 'react'
import Card, { CardSection } from './Card'
import { IconCardGrip, IconDangerLevel, IconExternalLink, IconInfo, IconWarning } from './icons'
import MapCardGrid from './MapCardGrid'
import MapCardScore, { ScoreBreakdown } from './MapCardScore'
import { CardWords, FactsLine, FinePrint, MapCardLink, SectionLine, WidestName } from './MapCardText'
import { SCORE_NOUN } from '../metrics'
import {
  CARD,
  CARD_ACTION,
  CARD_BODY_END,
  CARD_RESIZE,
  CARD_SECTION,
  CARD_TEXT,
  CARD_TITLE_ROW,
  ICON_FRAMED,
  INFO_BUTTON,
  SUMMARY,
  SWATCH_EDGE,
  SWATCH_LEVELS,
  TYPE_DESK,
} from '../styles'
import { dangerSwatch, dangerWarns } from '../utils/avalanche'
import {
  CARD_ACTION_ATTR,
  type CardAction,
  type CardModel,
  type CardModelSection,
  FORECAST_HEADING,
  SCORE_INFO_LABEL,
} from '../utils/destinationCard'
import type { PointSection, SectionLink } from '../utils/pointReadout'
import { coordinateLabel } from '../utils/points'
import {
  CARD_RESIZE_ATTR,
  HEADER_ICON_COLOR,
  LABEL_COLOR,
  POPUP_BODY_ATTR,
  POPUP_MIN_WIDTH_PX,
  SECTION_BAND_COLOR,
  SECTION_BODY_ATTR,
  WARNING_BAND_COLOR,
  WARNING_COLOR,
} from '../utils/popup/popupChrome'

/** What a press on a card does, which is the map's to answer (`map/destinationCards.ts`). */
export interface MapCardHandlers {
  onAction: () => void
  onFold: (key: string) => void
  /** The score's (i), handed its own button, which the popup it opens stands under (record 0366). */
  onScoreInfo: (button: HTMLElement) => void
  onResizeDown: (e: PointerEvent<HTMLElement>) => void
  onHeadDown: (aggregate: string, e: PointerEvent<HTMLElement>) => void
  onEdgeDown: (aggregate: string, e: PointerEvent<HTMLElement>) => void
}

/**
 * What the card's button says, beside the × in its title row (TJ,
 * 2026-11-04): a word, since beside a card's name the object is the place
 * the card is about. The button's name for a screen reader is the whole
 * phrase, which hears the button apart from the title.
 */
const ACTION_WORD: Record<CardAction, string> = { add: 'Add', remove: 'Remove' }
const ACTION_LABEL: Record<CardAction, string> = { add: 'Add to analysis', remove: 'Remove from analysis' }

/** What a ranked card's foot calls the report's time. */
const ANALYZED = 'Analyzed'

/** The glyph the place's name links out by, in the label grey at rest and the accent under a pointer (`map.css`). */
function LinkOut({ link }: { link: SectionLink }) {
  return (
    <a
      data-popup-glyph=""
      href={link.href}
      aria-label={link.label}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex shrink-0"
      style={{ color: HEADER_ICON_COLOR }}
    >
      <IconExternalLink />
    </a>
  )
}

/**
 * A layer's lines with its link out at their right, centred on them (#1120,
 * TJ 2026-12-18). It stood on the heading beside the fold, where a press that
 * missed the glyph folded the section instead. Here a miss does nothing.
 */
function LinkedLines({ link, children }: { link: SectionLink; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="min-w-0 flex-auto">{children}</div>
      <a href={link.href} aria-label={link.label} target="_blank" rel="noopener noreferrer" className={ICON_FRAMED.link}>
        <IconExternalLink />
      </a>
    </div>
  )
}

/**
 * The card every place on the map opens (#832), drawn from what it says
 * (`cardModel` in `utils/destinationCard.ts`) on the one `Card` the controls
 * card wears (#1067): the name, its link and its button, the coordinates and
 * the facts on the head band, a section for each layer with something to say
 * here, the score and the forecast, and when the report was analyzed.
 *
 * The name stays at the reading size and everything under it steps down one:
 * setting both the same made the details compete with the thing they describe,
 * and the step also narrows the widest row. A name keeps one line and ends in
 * an ellipsis where it outruns the card, as the results table's does (TJ,
 * 2026-10-08), and it gives its end up before the button or the link give
 * anything.
 *
 * The band keeps a lane on its right for the × MapLibre stands in the corner
 * (`--popup-close-lane` in `map.css`), and its first row is the ×'s height and
 * at its inset, so the title, the button and the × share a centre line.
 */
export default function MapCard({ model, handlers }: { model: CardModel; handlers: MapCardHandlers }) {
  const { title, link, action, facts, sections, analyzed } = model
  return (
    <Card
      // The desk's sizes on a phone too (record 0459): a card's grid is the
      // results table's numbers in small, and its widths were measured at them.
      className={`${TYPE_DESK} relative ${CARD_TEXT.card}`}
      style={{ minWidth: POPUP_MIN_WIDTH_PX }}
      head={{
        className: 'pt-1.5 pb-2 pl-4 pr-(--popup-close-lane) @max-[412px]:pl-2.5',
        children: (
          <>
            <div className={`${CARD_TITLE_ROW} ${CARD_TEXT.title} flex min-w-0 items-center gap-1.5`}>
              <strong className={`min-w-0 truncate ${CARD_TEXT.bold}`}>{title}</strong>
              <LinkOut link={link} />
              {action && (
                <span className="mr-(--popup-action-clear) ml-auto flex flex-none">
                  <button
                    type="button"
                    {...{ [CARD_ACTION_ATTR]: action }}
                    aria-label={ACTION_LABEL[action]}
                    className={CARD_ACTION[action]}
                    onClick={handlers.onAction}
                  >
                    {ACTION_WORD[action]}
                  </button>
                </span>
              )}
            </div>
            <div className={CARD_TEXT.body} style={{ color: LABEL_COLOR }}>
              {model.model !== null && <div>{model.model}</div>}
              <div className="truncate">
                <MapCardLink href={model.coordsHref}>
                  <span className={CARD_TEXT.value}>{coordinateLabel(model.latitude, model.longitude)}</span>
                </MapCardLink>
              </div>
              {facts.length > 0 && <FactsLine facts={facts} />}
            </div>
          </>
        ),
      }}
      body={
        sections.length > 0
          ? {
              attrs: { [POPUP_BODY_ATTR]: '' },
              // A card with a foot ends on it, the grip standing over the
              // foot's end, so its body keeps no room of its own for the grip.
              className: `${CARD.side} ${CARD.narrow} ${CARD_SECTION.stack} ${CARD_TEXT.body} box-border overflow-x-auto pt-2 ${analyzed === null ? CARD_BODY_END : ''}`,
              children: sections.map((section) => (
                <div key={section.key}>
                  <MapCardSection section={section} onFold={handlers.onFold} map={handlers} />
                </div>
              )),
            }
          : undefined
      }
      foot={analyzed === null ? undefined : { className: CARD.narrow, children: <FinePrint source={ANALYZED} when={analyzed} /> }}
    >
      {/* The handle that sizes the card (TJ, 2026-11-03). Pointer-only, so it
          is hidden from a screen reader and no button: a keyboard reader has
          the body's scroll for what a short card hides. */}
      <span
        {...{ [CARD_RESIZE_ATTR]: '' }}
        data-popup-glyph=""
        aria-hidden="true"
        className={CARD_RESIZE}
        style={{ color: HEADER_ICON_COLOR }}
        onPointerDown={handlers.onResizeDown}
      >
        <IconCardGrip />
      </span>
    </Card>
  )
}

/**
 * One section. A folded one keeps its body in the page at no height, unseen
 * and out of the reading order, so the card is as wide as its widest section
 * folded or open: a card that opened with its forecast folded was the score's
 * width, and its grid opened cut off at the right (the maintainer,
 * 2026-12-11). `map/sectionSlide.ts` slides it between the two.
 *
 * `map` is what only a card on the map can answer. A card in the results'
 * Summary (#956) hands none, so its score has no (i) and leaves out the best
 * window and the hours, which the Summary says over it, and its forecast's
 * columns take no drag and scroll in a card narrower than they are.
 */
export function MapCardSection({
  section,
  onFold,
  map,
}: {
  section: CardModelSection
  /** None for a section that stands open and cannot fold: a warning in the Summary's menu. */
  onFold?: (key: string) => void
  map?: Omit<MapCardHandlers, 'onFold'>
}) {
  const { key, open } = section
  const shared = {
    open,
    onToggle: onFold && (() => onFold(key)),
    frame: {
      attrs: { [SECTION_BODY_ATTR]: key } as Record<`data-${string}`, string>,
      unread: !open,
      className: open ? undefined : 'invisible h-0 overflow-hidden',
    },
  }
  const band = { foldKey: key, fill: SECTION_BAND_COLOR }
  switch (section.kind) {
    case 'layer':
      return <LayerSection section={section.section} shared={shared} foldKey={key} />
    case 'score':
      return (
        <CardSection
          {...shared}
          name={SCORE_NOUN}
          // Folded, the score after the colon, which the open body shows in
          // full (record 0417).
          value={open ? null : section.score}
          beside={{
            ...band,
            // The button's box pulls back over the row's gap, so its glyph
            // stands a space's width after the name (record 0387).
            info: map && (
              <button
                type="button"
                data-popup-glyph=""
                aria-label={SCORE_INFO_LABEL}
                className={`${INFO_BUTTON} ${CARD_SECTION.over} mr-auto -ml-1.5`}
                style={{ color: HEADER_ICON_COLOR }}
                onClick={(e) => map.onScoreInfo(e.currentTarget)}
              >
                <IconInfo size="control" />
              </button>
            ),
          }}
        >
          {map ? (
            <MapCardScore score={section.score} when={section.when} days={section.days} losses={section.losses} />
          ) : (
            <ScoreBreakdown score={section.score} losses={section.losses} />
          )}
        </CardSection>
      )
    case 'forecast':
      return (
        <CardSection {...shared} name={FORECAST_HEADING} value={section.model} beside={band}>
          <div className={map ? undefined : SUMMARY.grid}>
            <MapCardGrid
              grid={section.grid}
              compact={section.compact}
              widths={section.widths}
              onHeadDown={map?.onHeadDown}
              onEdgeDown={map?.onEdgeDown}
            />
          </div>
        </CardSection>
      )
  }
}

/** The mark before a layer's word: the danger level's badge, any other warning's triangle, or none. */
export function SectionMark({ section }: { section: PointSection }) {
  if (section.danger === undefined) {
    if (!section.warning) return null
    return (
      <span className={SWATCH_LEVELS.badgeAlone}>
        <IconWarning edge={SWATCH_EDGE} />
      </span>
    )
  }
  const { backgroundColor, color } = dangerSwatch(section.danger)
  return (
    <span className={SWATCH_LEVELS.badgeAlone}>
      <IconDangerLevel
        level={section.danger}
        warns={dangerWarns(section.danger)}
        fill={backgroundColor}
        ink={color}
        edge={SWATCH_EDGE}
      />
    </span>
  )
}

/**
 * What a layer says at the point (#737, #832), opening on the layer's name and
 * its reading, `Rain radar: Moderate precipitation`, so a reader knows which
 * layer said it (TJ, 2026-11-03), the order's type in the warning amber under
 * a closure's name, its values under that, and where and when it was measured
 * in the fine print at its foot, with the page the thing has linked at the
 * right of them all. A warning lays the amber over the band and opens on the
 * mark the results table's columns do, in a box of its own width, so a name
 * cut short never moves it; the avalanche danger stands its level's badge
 * there instead, the table's own for it.
 */
function LayerSection({
  section,
  shared,
  foldKey,
}: {
  section: PointSection
  shared: Pick<Parameters<typeof CardSection>[0], 'open' | 'onToggle' | 'frame'>
  foldKey: string
}) {
  const lines = (
    <>
      {section.warn !== undefined && (
        // One line, cut with an ellipsis (TJ, 2026-10-08): a closure order's
        // name wrapped most cards onto a second line.
        <div>
          <span className={`block truncate ${CARD_TEXT.bold}`} style={{ color: WARNING_COLOR }}>
            {section.warn}
          </span>
        </div>
      )}
      {section.rows.map((row, i) => (
        <SectionLine key={typeof row === 'string' ? i : row.label} row={row} />
      ))}
      {section.when !== undefined && (
        <div>
          <FinePrint source={section.source} href={section.sourceHref} when={section.when} />
        </div>
      )}
    </>
  )
  return (
    <CardSection
      {...shared}
      name={section.layer}
      value={section.titles ? <WidestName shown={section.title} every={section.titles} /> : <CardWords text={section.title} />}
      beside={{
        foldKey,
        fill: section.warning ? WARNING_BAND_COLOR : SECTION_BAND_COLOR,
        lead: <SectionMark section={section} />,
      }}
    >
      {section.link ? <LinkedLines link={section.link}>{lines}</LinkedLines> : lines}
    </CardSection>
  )
}
