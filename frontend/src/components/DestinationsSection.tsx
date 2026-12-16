import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type ComponentProps, type ReactNode } from 'react'
import { CustomDestination, DiscoveryType, GeoPolygon } from '../types'
import {
  AREA_NAME_FIELD,
  BUTTON_ACCENT,
  BUTTON_SECONDARY,
  CHIP,
  CHOICE_INPUT,
  CHOICE_ROW,
  DESTINATION_ADD,
  DESTINATION_FIELD,
  DESTINATION_PART,
  DESTINATION_ROWS,
  DISABLED,
  ICON_DISMISS,
  KIND_PILL,
  STATUS,
  TEXT,
} from '../styles'
import { takeOrphanedFocus, useTakeOrphanedFocus } from '../hooks/useFocusHandoff'
import { useShiftRange } from '../hooks/useShiftRange'
import type { PresetLists } from '../hooks/usePresetLists'
import { shiftHeld } from '../utils/rangeSelect'
import { parseCustomCsv, unreadLines } from '../utils/customDestinations'
import { PRESET_LISTS, PRESET_REGIONS, presetListById } from '../utils/presetLists'
import { useStarredLists } from '../hooks/useStarredLists'
import { AREA_NAME_MAX, MAX_AREAS, areaLabel } from '../utils/drawGeometry'
import type { Place } from '../utils/geocode'
import { MenuBrowse, MenuButton } from './Menu'
import BrowseList, { type BrowseGroup, type BrowseItem } from './BrowseList'
import CoordinateBox from './CoordinateBox'
import DrawReadout from './DrawReadout'
import { grouped } from '../utils/numbers'
import { IconArea, IconCheck, IconClose, IconCoordinates, IconList, IconPin } from './icons'
import PanelSection, { type SectionFold } from './PanelSection'

// Above this drawn area, an informational note warns that dense regions can
// exceed the destination limit and searches slow down. Advisory only: the hard
// gate is the deployment's published polygon cap, which arrives as maxAreaKm2.
// Sized to where Cascades-density terrain starts brushing the analysis cap
// (~26,000 km² held 1,117 peaks).
const AREA_NOTE_KM2 = 40_000

// The coordinates box's placeholder: the format, then one row that follows
// it, so a reader sees that several rows go in (the maintainer, 2026-10-13). The format is written as a "#" comment
// because parseCustomCsv skips those, so it stays valid input if a paste ever
// lands beneath it.
const COORDINATES_PLACEHOLDER = '# Lat,Lon or Lat,Lon,Name\n46.8529,-121.7604,Mount Rainier'

// What the reader's own coordinates are called: the button that opens their
// box, the name over the box, their row among what is added and the collapsed
// section's summary (TJ, 2026-12-16).
const COORDINATES_LABEL = 'Coordinates'

// The lists as the menu reads them (#848): each under its region, with its
// peak count and the description its info button opens, and the regions A to
// Z under each parent with the states a search also finds them by. Built
// once, since the manifest is the build's.
const LIST_ITEMS: readonly BrowseItem[] = PRESET_LISTS.map((list) => ({
  id: list.id,
  name: list.name,
  description: list.description,
  group: list.region,
  count: list.peaks,
}))
const LIST_GROUPS: readonly BrowseGroup[] = PRESET_REGIONS.map((region) => ({
  name: region.name,
  words: region.places,
  ...(region.parent === null ? {} : { parent: region.parent }),
}))
const LIST_IDS: readonly string[] = PRESET_LISTS.map((list) => list.id)

// What the caption under the box adds while a line of it reads as no row
// (record 0265): the gutter flags those lines and is hidden from a screen
// reader, so the count in words is what tells one.
const unreadTail = (lines: number) => (lines === 0 ? '' : `, ${lines} line${lines === 1 ? '' : 's'} not read`)

// What the areas find. Every kind comes back from one discovery call an area,
// so asking for more kinds costs what one would.
const DESTINATION_TYPES: { value: DiscoveryType; label: string }[] = [
  { value: 'peak', label: 'Peaks' },
  { value: 'crag', label: 'Crags' },
  { value: 'lake', label: 'Lakes' },
  { value: 'trailhead', label: 'Trailheads' },
]
const TYPE_ORDER = DESTINATION_TYPES.map((t) => t.value)

export interface DestinationsSectionProps {
  /** Every finished area, in order (`useDestinationInputs`). */
  areas: readonly GeoPolygon[]
  /** The name the reader gave each area, by index, which its chip shows (record 0384). */
  areaNames: readonly string[]
  /** The area open for editing, by index, or null for a new one (`useDrawMode.editing`). */
  editingArea: number | null
  /** The name typed for the area open for editing, and its setter (`useDrawMode`). */
  draftName: string
  onDraftNameChange: (name: string) => void
  /** Each area's size, in the same order, which its chip prints. */
  areaKm2s: readonly number[]
  // Is the map in draw mode? Drawing is entered and left explicitly (#118) so
  // that outside it a click on the map belongs to whatever is under it — a
  // basemap peak, a result marker, or the pan itself.
  drawing: boolean
  drawPointCount: number
  /** Search by area: a new area. */
  onStartArea: () => void
  /** An area's chip: that area, editable. */
  onEditArea: (index: number) => void
  /** An area's ×. */
  onRemoveArea: (index: number) => void
  onFinishDrawing: () => void
  /** Leaves draw mode, the areas as they were. */
  onCancelDrawing: () => void
  // The gate's reading of the area being drawn, handed down rather than
  // derived again here so the section and the gate cannot disagree.
  areaTooLarge: boolean
  /** The size of the area being drawn, or null outside draw mode. */
  draftAreaKm2: number | null
  maxAreaKm2: number
  // Hovering the hint line, and nothing else in the section, glows the map's
  // clickable places: the map is a way in that has no control here, so the
  // cue shows where it is (PR 1048, where the whole section set it off).
  onPointAtMapPois: (on: boolean) => void
  // A press on the empty box of what is added: the keyboard goes to the
  // map's search bar, where a name is typed (record 0451).
  onFocusSearch: () => void
  // A set: the areas can look for several kinds at once, and none checked
  // means they discover nothing.
  destinationTypes: DiscoveryType[]
  setDestinationTypes: (t: DiscoveryType[]) => void
  // Summits OSM knows only by their height, discovered as `Peak 5961`. Off
  // by default, because it roughly triples the candidate count.
  includeUnnamedPeaks: boolean
  setIncludeUnnamedPeaks: (v: boolean) => void
  /** The ready-made lists added (`usePresetLists`). */
  presetLists: Pick<PresetLists, 'ids' | 'add' | 'remove'>
  /** The reader's own coordinates, as typed or pasted. */
  customCsv: string
  setCustomCsv: (s: string) => void
  // How many destinations the box parses to, from the panel's one parse.
  parsedCount: number
  // A paste landed in the box and parsed to at least one destination — App
  // frames the rows on the map. Paste only: typing never moves the camera.
  onCsvPasted: (points: CustomDestination[]) => void
  /** Every place searched by name or picked on the map. */
  places: readonly Place[]
  onRemovePlace: (latitude: number, longitude: number) => void
  /** A place's chip: the camera goes to it. */
  onFramePlace: (place: Place) => void
  // A phone, where the lists menu opens the one menu's sheet (record 0252)
  // and the section is laid out for a finger (record 0428).
  phone?: boolean
  // A desk's card opens and collapses the section under its heading (record 0363).
  fold?: SectionFold
  /** On a phone, whether the section's tab is up (record 0427). */
  shown?: boolean
}

/** What the panel hands down whole; the rest it derives from its messages and limits. */
export type DestinationsInputs = Omit<
  DestinationsSectionProps,
  'areaTooLarge' | 'parsedCount' | 'maxAreaKm2' | 'phone' | 'fold' | 'shown'
>

/**
 * The panel's first section (record 0355): the three ways to add
 * destinations that need a button, `List`, `Area` and `Coordinates` (TJ,
 * 2026-12-11), then what they opened, then everything added. The search by
 * name is the map's bar (PR 1048), and a place pressed on the map adds its
 * chip too, so while nothing is added one line says both, and hovering it
 * glows the map's places.
 *
 * `Area` and `Coordinates` each open a part of the section under their own
 * name, in the buttons' order, and a second press closes it (record 0451).
 * Area's holds the press that starts drawing, Done, Cancel, the area's name
 * and the kinds the areas look for; Coordinates' holds the box. Closing one
 * hides it and changes nothing that was set in it.
 *
 * Everything added stands under `Added`, first under the buttons, the
 * coordinates as one thing among the rest, each with its ×: an area's opens it
 * for editing, a place's goes to it and the coordinates' opens their box.
 *
 * On a phone (records 0428 and 0449) the parts stand in the same order, the
 * kinds as pills a finger can hit over the same checkboxes and each thing
 * added on a row of its own, and the ready-made lists fill the rest of the
 * tab under `Lists` in place of a List button, each ticked to add it.
 */
export default function DestinationsSection({
  areas,
  areaNames,
  editingArea,
  draftName,
  onDraftNameChange,
  areaKm2s,
  drawing,
  drawPointCount,
  onStartArea,
  onEditArea,
  onRemoveArea,
  onFinishDrawing,
  onCancelDrawing,
  areaTooLarge,
  draftAreaKm2,
  maxAreaKm2,
  onPointAtMapPois,
  onFocusSearch,
  destinationTypes,
  setDestinationTypes,
  includeUnnamedPeaks,
  setIncludeUnnamedPeaks,
  presetLists,
  customCsv,
  setCustomCsv,
  parsedCount,
  onCsvPasted,
  places,
  onRemovePlace,
  onFramePlace,
  phone = false,
  fold,
  shown,
}: DestinationsSectionProps) {
  // Distinguishes a paste from typed input, so only a paste frames the map.
  const csvPasteRef = useRef(false)
  const csvBlank = customCsv.trim() === ''
  // What the two buttons opened. Each starts open over what a share link
  // brought, so nothing it set is out of sight.
  const [areaOpen, setAreaOpen] = useState(areas.length > 0)
  const [coordinatesOpen, setCoordinatesOpen] = useState(!csvBlank)
  // An area opened for editing from its chip or the map opens the part, and
  // Done leaves it open.
  if (drawing && !areaOpen) setAreaOpen(true)
  // The first area ticks Peaks as it is started (record 0425). Opening the
  // part does it already, so the line Peaks brings with it is there before
  // the drawing starts.
  const toggleArea = () => {
    if (!areaOpen && areas.length === 0 && destinationTypes.length === 0) setDestinationTypes(['peak'])
    setAreaOpen(!areaOpen)
  }
  // Draw greys under the press that starts an area and Cancel comes alive, and
  // the other way about as it ends, so each hands the other the keyboard (#576).
  const drawRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  useTakeOrphanedFocus(cancelRef, drawing)
  useTakeOrphanedFocus(drawRef, !drawing, true)
  const csvBoxRef = useRef<HTMLTextAreaElement>(null)
  const addRowRef = useRef<HTMLDivElement>(null)
  const { starred, toggleStar } = useStarredLists(LIST_IDS)
  const unread = csvBlank ? 0 : unreadLines(customCsv).filter(Boolean).length

  // Opening the coordinates shows the box and leaves the keyboard where it
  // is, as Area shows its part without drawing: on a phone a focused box
  // raises the keyboard over the part the reader just opened (record 0451).
  // Their chip goes as the box opens in its place, so the keyboard it held
  // goes to the Coordinates button, which closes the box again.
  const openCoordinates = () => setCoordinatesOpen(true)
  const coordinatesRef = useRef<HTMLButtonElement>(null)
  useTakeOrphanedFocus(coordinatesRef, coordinatesOpen, true)

  const chipCount = areas.length + presetLists.ids.length + places.length + (csvBlank ? 0 : 1)
  const nothingAdded = chipCount === 0
  // The one row the box holds, which its chip shows in place of a count.
  const onlyRow = parsedCount === 1 ? parseCustomCsv(customCsv)[0] : undefined
  // The empty box's hint stands until something is added or the reader's
  // coordinates open in the box.
  const showHint = nothingAdded && !coordinatesOpen
  // The hint line goes with the first chip, perhaps under the pointer, which
  // would leave the map's places glowing with nothing hovered.
  useEffect(() => {
    if (!showHint) onPointAtMapPois(false)
  }, [showHint, onPointAtMapPois])
  // A chip's × removes the chip it stands in, which would park the keyboard
  // on the body; the first control left in the add row takes it (#576).
  useLayoutEffect(() => {
    for (const button of addRowRef.current?.querySelectorAll('button') ?? []) takeOrphanedFocus(button)
  }, [chipCount])

  const peaksOn = destinationTypes.includes('peak')
  // Shift reaches every kind between this box and the last one pressed, as in
  // every checkbox group in the app (record 0209, #801).
  const pressType = useShiftRange(true)

  // A chip is its glyph, its name, and for a list or an area its count or
  // size in the quieter ink (`CHIP.count`), with no mark between them (PR
  // 1048). The space is the words', so the press's name holds both.
  const chip = (
    key: string,
    glyph: ReactNode,
    label: string,
    quiet: string | null,
    onPress: (() => void) | null,
    onRemove: () => void,
    // What the × is named for, where the label carries a mark of its own.
    removes = label,
  ) => {
    const face = (
      <>
        {glyph}
        {label}
        {quiet !== null && (
          <>
            {' '}
            <span className={CHIP.count}>{quiet}</span>
          </>
        )}
      </>
    )
    if (phone) {
      const words = (
        <>
          {glyph}
          <span className={DESTINATION_ROWS.name}>{label}</span>{' '}
          {quiet !== null && <span className={DESTINATION_ROWS.quiet}>{quiet}</span>}
        </>
      )
      return (
        <div key={key} className={DESTINATION_ROWS.row}>
          {onPress ? (
            <button type="button" onClick={onPress} className={DESTINATION_ROWS.press}>
              {words}
            </button>
          ) : (
            <span className={DESTINATION_ROWS.face}>{words}</span>
          )}
          <button type="button" aria-label={`Remove ${removes}`} onClick={onRemove} className={`${ICON_DISMISS.button} ${CHIP.remove}`}>
            <IconClose size={ICON_DISMISS.glyph} />
          </button>
        </div>
      )
    }
    return (
      <span key={key} className={CHIP.rest}>
        {onPress ? (
          <button type="button" onClick={onPress} className={CHIP.label}>
            {face}
          </button>
        ) : (
          <span className={DESTINATION_FIELD.text}>{face}</span>
        )}
        <button type="button" aria-label={`Remove ${removes}`} onClick={onRemove} className={`${ICON_DISMISS.button} ${CHIP.remove}`}>
          <IconClose size={ICON_DISMISS.glyph} />
        </button>
      </span>
    )
  }
  const glyph = (Icon: typeof IconList) =>
    phone ? (
      <Icon size="inline" className={DESTINATION_ROWS.glyph} />
    ) : (
      <Icon size="chip" className={DESTINATION_FIELD.glyph} />
    )

  const chips = [
    ...presetLists.ids.map((id) => {
      const list = presetListById(id)
      return chip(`list:${id}`, glyph(IconList), list?.name ?? id, list ? String(list.peaks) : null, null, () =>
        presetLists.remove(id),
      )
    }),
    ...areas.map((_, i) =>
      chip(
        `area:${i}`,
        glyph(IconArea),
        areaLabel(areaNames, i),
        `~${grouped(Math.round(areaKm2s[i] ?? 0))} km²`,
        drawing ? null : () => onEditArea(i),
        () => onRemoveArea(i),
      ),
    ),
    ...places.map((place) =>
      chip(`place:${place.lat},${place.lon}`, glyph(IconPin), place.label, null, () => onFramePlace(place), () =>
        onRemovePlace(place.lat, place.lon),
      ),
    ),
    // The reader's own rows as one thing while their box is shut, so a
    // closed box still says it is part of the analysis; open, the box stands
    // in the chip's place (record 0451). One row reads as that row, its name
    // or its pair, and more as their count after a colon, since a hundred
    // pasted rows cannot be a hundred chips (TJ, 2026-12-16).
    ...(csvBlank || coordinatesOpen
      ? []
      : [
          onlyRow
            ? chip('coordinates', glyph(IconCoordinates), onlyRow.name, null, openCoordinates, () => setCustomCsv(''))
            : chip(
                'coordinates',
                glyph(IconCoordinates),
                `${COORDINATES_LABEL}:`,
                grouped(parsedCount),
                openCoordinates,
                () => setCustomCsv(''),
                COORDINATES_LABEL,
              ),
        ]),
  ]

  // Every chip's ×, at once. Areas go from the last, so each index still
  // names the area it did; every removal is a functional update, so the
  // batch lands whole in one render.
  const clearAll = () => {
    presetLists.ids.forEach((id) => presetLists.remove(id))
    if (!csvBlank) setCustomCsv('')
    for (let i = areas.length - 1; i >= 0; i--) onRemoveArea(i)
    places.forEach((place) => onRemovePlace(place.lat, place.lon))
  }

  // The ready-made lists, behind a desk's button and in place on a phone.
  const lists = { label: 'Search by list', items: LIST_ITEMS, groups: LIST_GROUPS, starred, onToggleStar: toggleStar }

  const ways = (
    <div ref={addRowRef} className={phone ? DESTINATION_ADD.pair : DESTINATION_ADD.row}>
      {/* Each named by what it does, its word on the face (TJ,
          2026-12-11): the name holds the face's word (WCAG 2.5.3). */}
      {!phone && (
        <MenuBrowse
          {...lists}
          onChange={presetLists.add}
          widthRef={addRowRef}
          face={
            <>
              <IconList />
              List
            </>
          }
        />
      )}
      {/* Each opens its part of the section and closes it again, lit while
          it is open. */}
      <MenuButton
        shape="tile"
        open={areaOpen}
        chevron={false}
        aria-label="Search by area"
        // While an area is drawn its Done and Cancel are in the part.
        disabled={drawing}
        onClick={toggleArea}
      >
        <IconArea />
        Area
      </MenuButton>
      <MenuButton
        ref={coordinatesRef}
        shape="tile"
        open={coordinatesOpen}
        chevron={false}
        onClick={() => (coordinatesOpen ? setCoordinatesOpen(false) : openCoordinates())}
      >
        <IconCoordinates />
        {COORDINATES_LABEL}
      </MenuButton>
    </div>
  )

  // A part of the section under its own name, with its command beside it.
  const part = (name: string, command: ReactNode, body: ReactNode) => (
    <div className={DESTINATION_PART.block}>
      <div className={DESTINATION_PART.head}>
        <h3 className={TEXT.subheading}>{name}</h3>
        {command}
      </div>
      {body}
    </div>
  )

  // The reader's coordinates, inside the Added box under everything else
  // added (TJ, 2026-12-16: "I really liked the previous custom coordinates
  // design where it appended to the added box"), with nothing over them but
  // the rule: the gutter and the format line say what the box is, and Added's
  // Clear all and the chip's × empty it.
  const coordinatesBlock = coordinatesOpen && (
    <div className={phone ? DESTINATION_ROWS.coords : DESTINATION_FIELD.coords}>
      <CoordinateBox
        inset
        ref={csvBoxRef}
        aria-label="Custom destination coordinates, one per line as latitude, longitude, optional name"
        value={customCsv}
        onKeyDown={() => (csvPasteRef.current = false)}
        onPaste={() => (csvPasteRef.current = true)}
        onChange={(e) => {
          const wasPaste = csvPasteRef.current
          csvPasteRef.current = false
          setCustomCsv(e.target.value)
          if (wasPaste) {
            const points = parseCustomCsv(e.target.value)
            if (points.length > 0) onCsvPasted(points)
          }
        }}
        placeholder={COORDINATES_PLACEHOLDER}
      />
    </div>
  )
  // What the parse made of the rows, under the box rather than in it.
  const coordinatesCaption = coordinatesOpen && !csvBlank && (
    <p className={`${TEXT.helper} mt-1.5`}>
      {parsedCount} destination{parsedCount !== 1 ? 's' : ''} parsed{unreadTail(unread)}
    </p>
  )

  const onKind = (value: DiscoveryType) => (e: ChangeEvent<HTMLInputElement>) => {
    const reached = new Set(pressType(TYPE_ORDER, value, shiftHeld(e)))
    setDestinationTypes(
      e.target.checked
        ? [...destinationTypes, ...TYPE_ORDER.filter((t) => reached.has(t) && !destinationTypes.includes(t))]
        : destinationTypes.filter((t) => !reached.has(t)),
    )
  }
  const kind = (label: string, box: ComponentProps<'input'>) => (
    <label key={label} className={phone ? KIND_PILL.pill : CHOICE_ROW}>
      <input type="checkbox" className={phone ? KIND_PILL.input : CHOICE_INPUT} {...box} />
      {phone && <IconCheck size="chip" className={KIND_PILL.mark} />}
      <span>{label}</span>
    </label>
  )
  // The ring's count and, once it closes, its size, in the place a part keeps
  // its command, so they come and go without moving anything. Past the cap the
  // size says so, and says it alone.
  const readout = drawing && !phone && (
    <div className={`${TEXT.caption} flex flex-wrap items-baseline justify-end gap-x-2 whitespace-nowrap`}>
      {!areaTooLarge && <DrawReadout drawPointCount={drawPointCount} whole />}
      {draftAreaKm2 !== null && (
        <p className={areaTooLarge ? STATUS.error : undefined}>
          ~{grouped(Math.round(draftAreaKm2))} km²
          {areaTooLarge && ` (max ${grouped(maxAreaKm2)} km²)`}
        </p>
      )}
    </div>
  )
  // The three commands of an area and its name stand from the moment the part
  // opens, the ones that do nothing yet greyed, so drawing moves nothing (TJ,
  // 2026-12-16). A phone draws on the map with the sheet shut, where the draw
  // bar holds the name, Done and Cancel (`MapDrawBar`), so its part holds the
  // press that starts and no more.
  const draw = (
    <button
      ref={drawRef}
      type="button"
      onClick={onStartArea}
      disabled={drawing || areas.length >= MAX_AREAS}
      className={`${BUTTON_SECONDARY} ${DISABLED} ${phone ? 'mb-2 w-full' : ''}`}
    >
      Draw on the map
    </button>
  )
  const areaPart =
    areaOpen &&
    part(
      'Area',
      readout,
      <>
        {phone ? (
          draw
        ) : (
          <>
            <div className={DESTINATION_ADD.draw}>
              {draw}
              <button
                type="button"
                onClick={onFinishDrawing}
                disabled={!drawing || drawPointCount < 3}
                className={`${BUTTON_ACCENT} ${DISABLED}`}
              >
                Done
              </button>
              <button
                ref={cancelRef}
                type="button"
                onClick={onCancelDrawing}
                disabled={!drawing}
                className={`${BUTTON_SECONDARY} ${DISABLED}`}
              >
                Cancel
              </button>
            </div>
            {/* The area's name (record 0384), its number until it has one;
                Enter in it is Done, as Enter on the map is. */}
            <input
              type="text"
              aria-label="Area name"
              placeholder={`Area ${(editingArea ?? areas.length) + 1}`}
              value={drawing ? draftName : ''}
              disabled={!drawing}
              maxLength={AREA_NAME_MAX}
              onChange={(e) => onDraftNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && drawPointCount >= 3) {
                  e.preventDefault()
                  onFinishDrawing()
                }
              }}
              className={`${AREA_NAME_FIELD} ${DISABLED} my-2`}
            />
          </>
        )}
        <div className={phone ? KIND_PILL.row : 'flex flex-wrap items-center gap-x-3 gap-y-1.5'}>
          {DESTINATION_TYPES.map(({ value, label }) =>
            kind(label, {
              name: 'destination_types',
              value,
              checked: destinationTypes.includes(value),
              onChange: onKind(value),
            }),
          )}
        </div>
        {/* Under Peaks, on an elbow from it, since it widens that search and
            no other (TJ, 2026-12-16). Shown only while Peaks is ticked, when
            there is a peak search for it to widen (#687). Unticking Peaks
            hides it and keeps its value. */}
        {peaksOn && (
          <div className={phone ? DESTINATION_PART.sub.phone : DESTINATION_PART.sub.desk}>
            <span aria-hidden="true" className={phone ? DESTINATION_PART.elbow.phone : DESTINATION_PART.elbow.desk} />
            {kind('Unnamed peaks', {
              checked: includeUnnamedPeaks,
              onChange: (e) => setIncludeUnnamedPeaks(e.target.checked),
            })}
          </div>
        )}
        {draftAreaKm2 !== null && draftAreaKm2 > AREA_NOTE_KM2 && !areaTooLarge && (
          <p className={`${TEXT.caption} ${STATUS.warn} mt-2`}>Large polygon areas may be slow and hit limits.</p>
        )}
      </>,
    )

  // What is added, first under the buttons (TJ, 2026-12-16): it is what a run
  // ranks, and over the parts it holds still while they open and close. It is
  // one box from the start: empty, it says where the rest comes from in the
  // placeholder ink, and a press puts the keyboard in the map's search bar;
  // the reader's coordinates open in it under the chips (record 0451). The
  // search is the map's bar and a place is pressed on the map, neither of
  // which has a control here; hovering the empty box, and only it, glows the
  // places the map can add (PR 1048).
  const addedPart = part(
    'Added',
    chipCount > 1 && (
      <button type="button" onClick={clearAll} className={DESTINATION_PART.clear}>
        Clear all
      </button>
    ),
    showHint ? (
      <button
        type="button"
        className={phone ? DESTINATION_ROWS.empty : DESTINATION_FIELD.empty}
        onClick={onFocusSearch}
        onMouseEnter={() => onPointAtMapPois(true)}
        onMouseLeave={() => onPointAtMapPois(false)}
      >
        Add by list, area, coordinates, search, or select from the map.
      </button>
    ) : phone ? (
      <>
        <div className={DESTINATION_ROWS.box}>
          {chips}
          {coordinatesBlock}
        </div>
        {coordinatesCaption}
      </>
    ) : (
      <>
        <div className={DESTINATION_FIELD.frame}>
          {chips.length > 0 && <div className={DESTINATION_FIELD.chips}>{chips}</div>}
          {coordinatesBlock}
        </div>
        {coordinatesCaption}
      </>
    ),
  )

  return (
    <PanelSection
      data-tour="destinations"
      heading="Destinations"
      fold={fold}
      shown={shown}
      // The names of what is added, in the chips' order: each list, each area,
      // each place and the reader's own coordinates (PR 1048).
      summary={[
        ...presetLists.ids.map((id) => presetListById(id)?.name ?? id),
        ...areas.map((_, i) => areaLabel(areaNames, i)),
        ...places.map((place) => place.label),
        ...(csvBlank ? [] : [onlyRow?.name ?? COORDINATES_LABEL]),
      ]}
    >
      {ways}
      {addedPart}
      {areaPart}
      {phone && (
        <BrowseList
          {...lists}
          heading="Lists"
          ticked={{
            ids: presetLists.ids,
            onChange: (ids, on) => ids.forEach((id) => (on ? presetLists.add(id) : presetLists.remove(id))),
          }}
        />
      )}
    </PanelSection>
  )
}
