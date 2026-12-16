import { type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect, useRef, useState } from 'react'
import type { MapViewHandle } from '../components/MapView'
import type { GeoPolygon } from '../types'
import { AREA_NAME_MAX, MAX_AREAS } from '../utils/drawGeometry'

export interface DrawModeInputs {
  /** The map, which owns the ring's vertices while the mode is on. */
  mapRef: RefObject<MapViewHandle | null>
  /** Every finished area (`useDestinationInputs`), which Done adds to or edits. */
  areas: GeoPolygon[]
  setAreas: Dispatch<SetStateAction<GeoPolygon[]>>
  /** A new area is being started, which ticks Peaks for the first (`useDestinationInputs`, record 0425). */
  onNewArea: () => void
  /** The names the reader gave the areas, by index (record 0384), which Done writes beside its ring. */
  areaNames: string[]
  setAreaNames: Dispatch<SetStateAction<string[]>>
  isDesktop: boolean
  /** Closes the controls drawer, which on a phone covers the map. */
  closeDrawer: () => void
  /** Opens it again, once the reader is done with the map (PR 1048, task 11). */
  openDrawer: () => void
}

/**
 * Draw mode (#118), for any number of areas up to `MAX_AREAS` (record 0355):
 * whether a click on the map adds a vertex, how many the ring being drawn
 * has, which area it is, and the ways in and out of the mode — Search by
 * area or an area's chip, Done, Cancel, and Enter and Escape for a hand
 * already on the keyboard.
 *
 * The map owns the one editable ring while the mode is on and reports every
 * edit as it happens (`useDestinationInputs.draft`); the finished areas are
 * the app's, drawn beside it, and change only at Done. So Cancel needs no
 * copy of anything: it empties the editable ring, and the areas are as they
 * were.
 */
export function useDrawMode({
  mapRef,
  areas,
  setAreas,
  onNewArea,
  areaNames,
  setAreaNames,
  isDesktop,
  closeDrawer,
  openDrawer,
}: DrawModeInputs) {
  // The map used to be permanently in draw mode, which is why a pan could move
  // a vertex and why a click could only ever mean "polygon corner". Every
  // session — including one restored from a link with areas in it — starts
  // out of it: the common case is looking at the map, not editing it, and
  // leaving the gesture free is what lets a basemap peak be clickable at all
  // (#119).
  const [drawing, setDrawing] = useState(false)
  // Which area the ring is, by its index in `areas`, or null for a new one.
  // The map hides that area's own shape while it is edited, so the reader sees
  // one outline, the one under their hand.
  const [editing, setEditing] = useState<number | null>(null)
  const [drawPointCount, setDrawPointCount] = useState(0)
  // The name typed for the area under the reader's hand (record 0384), which
  // Done keeps beside its ring and Cancel drops, as it drops the ring's edits.
  const [draftName, setDraftNameState] = useState('')
  const setDraftName = useCallback((name: string) => setDraftNameState(name.slice(0, AREA_NAME_MAX)), [])

  // The areas as they stand, for a Done or an Analyze reached through a
  // callback that would otherwise read the render it was made in.
  const areasRef = useRef(areas)
  areasRef.current = areas
  const namesRef = useRef(areaNames)
  namesRef.current = areaNames
  const draftNameRef = useRef(draftName)
  draftNameRef.current = draftName
  const editingRef = useRef(editing)
  editingRef.current = editing

  // Whether entering the mode shut a phone's Controls sheet, which Done and
  // Cancel then open again (PR 1048, task 11; record 0371): the reader drew
  // from the Destinations section, and the new area's chip is what they look
  // for next. An Analyze that ends the drawing leaves it shut.
  const reopenRef = useRef(false)
  const reopen = useCallback(() => {
    if (!reopenRef.current) return
    reopenRef.current = false
    openDrawer()
  }, [openDrawer])

  const handleDrawUpdate = useCallback((count: number) => {
    setDrawPointCount(count)
  }, [])

  const enter = useCallback(
    (index: number | null, fromMap = false) => {
      setEditing(index)
      setDraftNameState(index === null ? '' : (namesRef.current[index] ?? ''))
      setDrawing(true)
      // On a phone the panel is an off-canvas drawer covering the map,
      // so entering draw mode behind it leaves nothing to draw on. On
      // desktop it is docked beside the map and closing it would be
      // taking away the Done button you are about to need. An area opened
      // from the map was never opened from the sheet, so Done leaves the
      // sheet shut; at a desk it opens the card, which holds Done.
      if (!isDesktop) {
        closeDrawer()
        reopenRef.current = !fromMap
      } else if (fromMap) {
        openDrawer()
      }
    },
    [closeDrawer, isDesktop, openDrawer],
  )

  // Search by area: a new, empty ring. Past the cap there is no new one; the
  // button that calls this is disabled there too.
  const startArea = useCallback(() => {
    if (areasRef.current.length >= MAX_AREAS) return
    mapRef.current?.restoreRing(null)
    onNewArea()
    enter(null)
  }, [enter, mapRef, onNewArea])

  // An area's chip: that area's ring, editable, framed so a shape scrolled off
  // screen is not edited by accident.
  const editArea = useCallback(
    (index: number) => {
      const area = areasRef.current[index]
      if (!area) return
      mapRef.current?.restoreRing(area)
      mapRef.current?.framePolygon()
      enter(index)
    },
    [enter, mapRef],
  )

  // An area's outline or label, clicked on the map (record 0384): the chip's
  // press, from where the reader is looking. Not framed, since the reader is
  // looking at it, and a click while another ring is drawn is a corner of
  // that ring, which the map decides before this is reached.
  const editAreaFromMap = useCallback(
    (index: number) => {
      const area = areasRef.current[index]
      if (!area) return
      mapRef.current?.restoreRing(area)
      enter(index, true)
    },
    [enter, mapRef],
  )

  // Done, and the end of drawing an Analyze makes: a ring of three points or
  // more becomes the new area or replaces the one edited, a shorter one is
  // dropped. Answers the areas as they now stand, for a run starting at once.
  const finishDrawing = useCallback((): GeoPolygon[] => {
    const current = areasRef.current
    if (!drawing) return current
    const ring = mapRef.current?.finishDrawing() ?? null
    const index = editingRef.current
    const next = ring === null ? current : index === null ? [...current, ring] : current.map((a, i) => (i === index ? ring : a))
    if (next !== current) {
      areasRef.current = next
      setAreas(next)
      // The names stand beside the rings by index, one each.
      const name = draftNameRef.current.trim()
      const names = current.map((_, i) => namesRef.current[i] ?? '')
      const nextNames = index === null ? [...names, name] : names.map((n, i) => (i === index ? name : n))
      namesRef.current = nextNames
      setAreaNames(nextNames)
    }
    mapRef.current?.restoreRing(null)
    setEditing(null)
    setDrawing(false)
    return next
  }, [drawing, mapRef, setAreas, setAreaNames])

  // Done, the reader's own: the ring is finished as an Analyze would finish
  // it, and a phone's Controls sheet comes back.
  const doneDrawing = useCallback(() => {
    finishDrawing()
    reopen()
  }, [finishDrawing, reopen])

  const handleCancelDrawing = useCallback(() => {
    mapRef.current?.restoreRing(null)
    setEditing(null)
    setDrawing(false)
    reopen()
  }, [mapRef, reopen])

  // An area's ×. Removing the one being edited leaves the mode too.
  const removeArea = useCallback(
    (index: number) => {
      if (editingRef.current === index) handleCancelDrawing()
      else if (editingRef.current !== null && editingRef.current > index) setEditing(editingRef.current - 1)
      setAreas((now) => now.filter((_, i) => i !== index))
      setAreaNames((now) => now.filter((_, i) => i !== index))
    },
    [handleCancelDrawing, setAreas, setAreaNames],
  )

  // Enter and Escape are Done and Cancel for a hand already on the keyboard.
  // Enter shares Done's 3-point floor, because it means "the ring is
  // finished", which two points cannot be. Escape is what a hand reaches for
  // to back out of a mode, so it backs out the way Cancel does.
  useEffect(() => {
    if (!drawing) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Enter' && e.key !== 'Escape') return
      // Not while the user is in the CSV box or a number field, where Enter
      // and Escape belong to the control they are typing into.
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return
      // Nor when an open menu took the Escape, nor on a button that opens one,
      // whose Enter is its own press: the panel's stay live while drawing.
      if (e.defaultPrevented) return
      if (e.key === 'Escape') handleCancelDrawing()
      else if (drawPointCount >= 3 && !el?.hasAttribute('aria-expanded')) {
        // Cancel takes the keyboard as drawing starts, and must not be pressed
        // by the Enter that says Done.
        e.preventDefault()
        doneDrawing()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawing, drawPointCount, doneDrawing, handleCancelDrawing])

  return {
    drawing,
    editing,
    drawPointCount,
    handleDrawUpdate,
    startArea,
    editArea,
    editAreaFromMap,
    draftName,
    setDraftName,
    removeArea,
    finishDrawing,
    doneDrawing,
    handleCancelDrawing,
  }
}

/** What `useDrawMode` hands its callers; the controls drawer reads it whole. */
export type DrawMode = ReturnType<typeof useDrawMode>
