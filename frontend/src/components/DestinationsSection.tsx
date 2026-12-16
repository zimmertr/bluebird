import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type ComponentProps } from 'react'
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
  DESTINATION_ROWS,
  DISABLED,
  ICON_DISMISS,
  KIND_PILL,
  STATUS,
  TEXT,
} from '../styles'
import { takeOrphanedFocus } from '../hooks/useFocusHandoff'
import { useShiftRange } from '../hooks/useShiftRange'
import type { PresetLists } from '../hooks/usePresetLists'
import { shiftHeld } from '../utils/rangeSelect'
import { parseCustomCsv, unreadLines } from '../utils/customDestinations'
import { PRESET_LISTS, PRESET_REGIONS, presetListById } from '../utils/presetLists'
import { useStarredLists } from '../hooks/useStarredLists'
import { AREA_NAME_MAX, MAX_AREAS, areaLabel } from '../utils/drawGeometry'
import type { Place } from '../utils/geocode'
import { MenuBrowse, type BrowseGroup, type BrowseItem } from './Menu'
import CoordinateBox from './CoordinateBox'
import { ringUsable } from '../utils/analysis/analyzeGate'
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
// it, two lines for a box two rows tall so a reader sees that several rows go
// in (the maintainer, 2026-10-13). The format is written as a "#" comment
// because parseCustomCsv skips those, so it stays valid input if a paste ever
// lands beneath it.
const COORDINATES_PLACEHOLDER = '# Lat,Lon or Lat,Lon,Name\n46.8529,-121.7604,Mount Rainier'

// The coordinates box's name, over it in the field's frame, in the collapsed
// section's summary and on its ×.
const CUSTOM_LABEL = 'Custom coordinates'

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
  /** How many areas a run would search (`AnalyzeGateInputs.areaCount`). */
  areaCount: number
  /** The size of the area being drawn, or null outside draw mode. */
  draftAreaKm2: number | null
  maxAreaKm2: number
  // Hovering the hint line, and nothing else in the section, glows the map's
  // clickable places: the map is a way in that has no control here, so the
  // cue shows where it is (PR 1048, where the whole section set it off).
  onPointAtMapPois: (on: boolean) => void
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
 * 2026-12-11), then everything added as chips in one box, in the order added,
 * with the reader's own coordinates under them in the same box. The search by name is the
 * map's bar (PR 1048), and a place pressed on the map adds its chip too, so
 * while nothing is added one line says both, and hovering it glows the map's
 * places. Every chip has its ×; an area's chip opens it for editing and a
 * place's goes to it. The kinds the areas look for stand under them once
 * there is an area.
 *
 * On a phone (records 0428 and 0442) the tab has the room to show each way to
 * add as a field under its own name, the coordinates box included, so nothing
 * has to be opened to see what can go in. The kinds stand under the area's,
 * as pills a finger can hit over the same checkboxes, then each thing added on
 * a row of its own, then the box, which takes the height left.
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
  areaCount,
  draftAreaKm2,
  maxAreaKm2,
  onPointAtMapPois,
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
  // The box stands only while the reader asked for it or it holds rows: most
  // readers add a ready-made list and never need it.
  const [customOpen, setCustomOpen] = useState(false)
  const csvBlank = customCsv.trim() === ''
  // A phone's box always stands, so there it counts as added once it holds rows.
  const boxShown = !csvBlank || (customOpen && !phone)
  const csvBoxRef = useRef<HTMLTextAreaElement>(null)
  const addRowRef = useRef<HTMLDivElement>(null)
  const { starred, toggleStar } = useStarredLists(LIST_IDS)
  const listId = useId()
  const areaId = useId()
  const unread = csvBlank ? 0 : unreadLines(customCsv).filter(Boolean).length

  // Coordinates is the one add that moves the keyboard: the reader just
  // asked to type. The box mounts in the commit the press causes, so the
  // keyboard moves once it is drawn; a box already open takes it at once.
  const focusBoxRef = useRef(false)
  const openCoordinates = () => {
    if (csvBoxRef.current) return csvBoxRef.current.focus()
    setCustomOpen(true)
    focusBoxRef.current = true
  }
  const closeCoordinates = () => {
    setCustomCsv('')
    setCustomOpen(false)
  }
  useLayoutEffect(() => {
    if (!focusBoxRef.current || !csvBoxRef.current) return
    focusBoxRef.current = false
    csvBoxRef.current.focus()
  })

  const chipCount = areas.length + presetLists.ids.length + places.length + (boxShown ? 1 : 0)
  const nothingAdded = chipCount === 0
  // The hint line goes with the first chip, perhaps under the pointer, which
  // would leave the map's places glowing with nothing hovered.
  useEffect(() => {
    if (!nothingAdded) onPointAtMapPois(false)
  }, [nothingAdded, onPointAtMapPois])
  // A chip's × removes the chip it stands in, which would park the keyboard
  // on the body; the first control left in the add row takes it (#576).
  useLayoutEffect(() => {
    for (const button of addRowRef.current?.querySelectorAll('button') ?? []) takeOrphanedFocus(button)
  }, [chipCount])

  const peaksOn = destinationTypes.includes('peak')
  // Shift reaches every kind between this box and the last one pressed, as in
  // every checkbox group in the app (record 0209, #801).
  const pressType = useShiftRange(true)
  // The kinds are live only over areas a search can use, and grey while one
  // is past the cap. Greyed keeps the ticks.
  const typesLive = ringUsable(areaCount, areaTooLarge)
  const kindsShown = areas.length > 0 || drawing

  // A chip is its glyph, its name, and for a list or an area its count or
  // size in the quieter ink (`CHIP.count`), with no mark between them (PR
  // 1048). The space is the words', so the press's name holds both.
  const chip = (
    key: string,
    glyph: React.ReactNode,
    label: string,
    quiet: string | null,
    onPress: (() => void) | null,
    onRemove: () => void,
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
          <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className={`${ICON_DISMISS.button} ${CHIP.remove}`}>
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
        <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className={`${ICON_DISMISS.button} ${CHIP.remove}`}>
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
  ]

  // Every chip's ×, at once. Areas go from the last, so each index still
  // names the area it did; every removal is a functional update, so the
  // batch lands whole in one render.
  const clearAll = () => {
    presetLists.ids.forEach((id) => presetLists.remove(id))
    if (boxShown) closeCoordinates()
    for (let i = areas.length - 1; i >= 0; i--) onRemoveArea(i)
    places.forEach((place) => onRemovePlace(place.lat, place.lon))
  }

  // The lists' menu, behind a desk's tile or a phone's field (record 0442).
  const lists = {
    label: 'Search by list',
    value: '',
    items: LIST_ITEMS,
    groups: LIST_GROUPS,
    onChange: presetLists.add,
    starred,
    onToggleStar: toggleStar,
    widthRef: addRowRef,
  }

  // The parts, which a desk and a phone stand in an order of their own.
  const ways = drawing ? (
    <div>
      {/* The ring's count and, once it closes, its area, on one line
          where both fit (#687), and the area note under them. */}
      <div className={`${TEXT.caption} space-y-0.5 mb-2`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <DrawReadout drawPointCount={drawPointCount} whole />
          {draftAreaKm2 !== null && (
            <p className={`${areaTooLarge ? STATUS.error : TEXT.caption} whitespace-nowrap`}>
              ~{grouped(Math.round(draftAreaKm2))} km²
              {areaTooLarge && ` (max ${grouped(maxAreaKm2)} km²)`}
            </p>
          )}
        </div>
        {draftAreaKm2 !== null && draftAreaKm2 > AREA_NOTE_KM2 && !areaTooLarge && (
          <p className={STATUS.warn}>Large polygon areas may be slow and hit limits.</p>
        )}
      </div>
      {/* The area's name (record 0384), its number until it has one;
          Enter in it is Done, as Enter on the map is. */}
      <input
        type="text"
        aria-label="Area name"
        placeholder={`Area ${(editingArea ?? areas.length) + 1}`}
        value={draftName}
        maxLength={AREA_NAME_MAX}
        onChange={(e) => onDraftNameChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && drawPointCount >= 3) {
            e.preventDefault()
            onFinishDrawing()
          }
        }}
        className={`${AREA_NAME_FIELD} mb-2`}
      />
      <div className={DESTINATION_ADD.pair}>
        <button
          onClick={onFinishDrawing}
          disabled={drawPointCount < 3}
          className={`${BUTTON_ACCENT} ${DISABLED}`}
        >
          Done
        </button>
        {/* Mounts in Search by area's place, so it takes the keyboard
            that button's press left behind. */}
        <button ref={takeOrphanedFocus} onClick={onCancelDrawing} className={BUTTON_SECONDARY}>
          Cancel
        </button>
      </div>
    </div>
  ) : phone ? (
    <div ref={addRowRef} className={DESTINATION_ROWS.fields}>
      <div>
        <p id={listId} className={DESTINATION_ROWS.label}>
          List
        </p>
        <MenuBrowse {...lists} placeholder="Select a list" labelledBy={listId} sheet className={DESTINATION_ROWS.list} />
      </div>
      <div>
        <p id={areaId} className={DESTINATION_ROWS.label}>
          Area
        </p>
        <button
          type="button"
          id={`${areaId}-draw`}
          aria-labelledby={`${areaId} ${areaId}-draw`}
          onClick={onStartArea}
          disabled={areas.length >= MAX_AREAS}
          className={`${DESTINATION_ADD.tile} w-full`}
        >
          <IconArea />
          Draw on the map
        </button>
      </div>
    </div>
  ) : (
    <div ref={addRowRef} className={DESTINATION_ADD.row}>
      {/* Each named by what it does, its word on the face (TJ,
          2026-12-11): the name holds the face's word (WCAG 2.5.3). */}
      <MenuBrowse
        {...lists}
        placeholder="Search by list"
        className=""
        face={
          <>
            <IconList />
            List
          </>
        }
      />
      <button
        type="button"
        aria-label="Search by area"
        onClick={onStartArea}
        disabled={areas.length >= MAX_AREAS}
        className={DESTINATION_ADD.tile}
      >
        <IconArea />
        Area
      </button>
      <button type="button" onClick={openCoordinates} className={DESTINATION_ADD.tile}>
        <IconCoordinates />
        Coordinates
      </button>
    </div>
  )

  // Production's line (PR 1048), standing in the chips' place until there is
  // one: the search is the map's bar and a place is pressed on the map,
  // neither of which has a control here. Hovering it, and only it, glows the
  // places the map can add.
  const hint = nothingAdded && (
    <p
      className={TEXT.helper}
      onMouseEnter={() => onPointAtMapPois(true)}
      onMouseLeave={() => onPointAtMapPois(false)}
    >
      Search by name, or select a destination from the map.
    </p>
  )

  const coordinates = (
    <CoordinateBox
      embedded={!phone}
      ref={csvBoxRef}
      aria-label="Custom destination coordinates, one per line as latitude, longitude, optional name"
      value={customCsv}
      onKeyDown={() => (csvPasteRef.current = false)}
      onPaste={() => (csvPasteRef.current = true)}
      onChange={(e) => {
        const wasPaste = csvPasteRef.current
        csvPasteRef.current = false
        setCustomOpen(true)
        setCustomCsv(e.target.value)
        if (wasPaste) {
          const points = parseCustomCsv(e.target.value)
          if (points.length > 0) onCsvPasted(points)
        }
      }}
      placeholder={COORDINATES_PLACEHOLDER}
      rows={2}
    />
  )
  const removeCoordinates = (
    <button
      type="button"
      aria-label={`Remove ${CUSTOM_LABEL}`}
      onClick={closeCoordinates}
      className={ICON_DISMISS.button}
    >
      <IconClose size={ICON_DISMISS.glyph} />
    </button>
  )

  // The reader's own coordinates under what is added, in the same box, named
  // with their × over them (TJ, 2026-12-11).
  const editor = boxShown && (
    <div
      className={
        chips.length > 0 ? `${DESTINATION_FIELD.editor} ${DESTINATION_FIELD.editorAfterChips}` : DESTINATION_FIELD.editor
      }
    >
      <div className={DESTINATION_FIELD.editorHead}>
        {CUSTOM_LABEL}
        {removeCoordinates}
      </div>
      {coordinates}
    </div>
  )

  const parsed = boxShown && !csvBlank && (
    <p className={TEXT.helper}>
      {parsedCount} destination{parsedCount !== 1 ? 's' : ''} parsed{unreadTail(unread)}
    </p>
  )

  const clear = chipCount > 1 && (
    <button type="button" onClick={clearAll} className={DESTINATION_FIELD.clear}>
      Clear all
    </button>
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
      <input type="checkbox" disabled={!typesLive} className={phone ? KIND_PILL.input : CHOICE_INPUT} {...box} />
      {phone && <IconCheck size="chip" className={KIND_PILL.mark} />}
      <span>{label}</span>
    </label>
  )
  const kinds = kindsShown && (
    <div className={phone ? DESTINATION_ROWS.block : 'mt-3'}>
      <p className={`${TEXT.subheading} ${phone ? 'mb-2' : 'mb-1.5'}`}>Find in areas</p>
      <div className={phone ? KIND_PILL.row : 'flex flex-wrap items-center gap-x-3 gap-y-1.5'}>
        {DESTINATION_TYPES.map(({ value, label }) =>
          kind(label, {
            name: 'destination_types',
            value,
            checked: destinationTypes.includes(value),
            onChange: onKind(value),
          }),
        )}
        {/* Shown only while Peaks is ticked, because then there is a peak
            search for it to widen (#687). Unticking Peaks hides it and keeps
            its value. */}
        {peaksOn &&
          kind('Unnamed peaks', {
            checked: includeUnnamedPeaks,
            onChange: (e) => setIncludeUnnamedPeaks(e.target.checked),
          })}
      </div>
    </div>
  )

  return (
    <PanelSection
      data-tour="destinations"
      heading="Destinations"
      fold={fold}
      shown={shown}
      action={clear || undefined}
      // The names of what is added, in the chips' order: each list, the
      // reader's own coordinates, each area and each place (PR 1048).
      summary={[
        ...presetLists.ids.map((id) => presetListById(id)?.name ?? id),
        ...(boxShown ? [CUSTOM_LABEL] : []),
        ...areas.map((_, i) => areaLabel(areaNames, i)),
        ...places.map((place) => place.label),
      ]}
    >
      {phone ? (
        <>
          <div className="flex-shrink-0">{ways}</div>
          {kinds}
          {chips.length > 0 && (
            <div className={DESTINATION_ROWS.block}>
              <div className={DESTINATION_ROWS.head}>
                <h3 className={TEXT.subheading}>Added</h3>
                {clear}
              </div>
              <div className={DESTINATION_ROWS.box}>{chips}</div>
            </div>
          )}
          <div className={DESTINATION_ROWS.coordinates}>
            <div className={DESTINATION_ROWS.head}>
              <p className={TEXT.subheading}>{CUSTOM_LABEL}</p>
              {!csvBlank && removeCoordinates}
            </div>
            {coordinates}
          </div>
          {(parsed || hint) && <div className={DESTINATION_ROWS.note}>{parsed || hint}</div>}
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {ways}
            {hint}
            {/* Everything added, in the order added, in the embedded box,
                which stands only once there is something in it (TJ,
                2026-12-09). */}
            {!nothingAdded && (
              <div className={boxShown ? DESTINATION_FIELD.frameEditing : DESTINATION_FIELD.frame}>
                {chips.length > 0 && <div className={DESTINATION_FIELD.chips}>{chips}</div>}
                {editor}
              </div>
            )}
            {parsed}
          </div>
          {kinds}
        </>
      )}
    </PanelSection>
  )
}
