import { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react'
// Namespace import: maplibre-gl v6 is ESM-only and no longer has a default export
import * as maplibregl from 'maplibre-gl'
// v6 resolves its web worker with a runtime-computed `new URL(...)` that Vite
// can't statically bundle, so production builds 404 the worker and silently
// render no tiles. Bundle the worker as its own entry and point maplibre at it.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

maplibregl.setWorkerUrl(maplibreWorkerUrl)
// All maplibre CSS enters through map.css, which wraps the vendor stylesheet
// in layer(base) — see the comment there before "simplifying" this to a direct
// vendor import. Importing it here rather than in index.css is what keeps map
// styling out of the text-page entries.
import '../map.css'
import { GeoPolygon, DestinationResult, SortBy } from '../types'
import { ColDef } from '../utils/tableColumns'
import { Place, type SearchView, boundsAround, boundsForPoints, searchView } from '../utils/geocode'
import { viewBoxOf } from '../utils/viewBox'
import { anyPointInView, framePadding, pointsWithinView } from '../utils/mapFraming'
import { type CameraView, MAX_PITCH, initialCamera } from '../utils/mapView'
import type { ViewBounds } from '../utils/layerCoverage'
import type { PendingDestination } from '../utils/customList'
// The plain-data half of this component, which is where anything testable
// belongs: Vitest has no DOM, so a helper defined here cannot be reached at all
// (#383). The `map-view-wiring` check fails a new one that lands in this file.
import { ringPolygon, ringToPts } from '../utils/drawGeometry'
import { useIsDesktop } from '../hooks/useIsDesktop'
import { createMapController, type MapInputs } from '../map/controller'
import { FALLBACK_STYLE, STYLE } from '../map/basemap'
import { addAttribution, addControls, placeControl, type CornerSlots, type MapControls } from '../map/controls'
import { mountFeatures, type MapFeatures } from '../map/features'
import { watchView } from '../map/viewWatch'
import { watchBasemap } from '../map/basemapWatch'
import { reportMapLoad } from '../utils/runReport'
import { BASEMAP_STYLE_OPTIONS } from '../utils/basemapCredit'
import { createPopupBoard } from '../map/popups'
import { createCentring } from '../map/centring'
import { CAMERA_MS, FIT_PADDING_PX, PLACE_PADDING_PX } from '../map/mapStyles'
import { type BaseOpacity, opacityOf } from '../utils/baseMapOpacity'
import type { DeckPoint } from '../utils/cloudSea'
import type { GridCell, GridSpec, GridStyle } from '../utils/forecastGrid/forecastGrid'
import type { FailingLayer } from '../utils/layerFailures'

/** Where the map stands, enough to put it back (#536). */
/** A rectangle in viewport pixels, the shape `getBoundingClientRect` answers. */
interface ViewportRect {
  top: number
  bottom: number
  left: number
  right: number
}

export interface MapCamera {
  lng: number
  lat: number
  zoom: number
  bearing: number
  pitch: number
}

export interface MapViewHandle {
  /** The camera as it stands, or null before the map exists. */
  getCamera: () => MapCamera | null
  // The view's bounds now and after each settled move, for the Layers menu's
  // coverage test (`useLayerReach`), until the returned function is called.
  // A subscription rather than a value on React state, for the reason the
  // share link's camera is written without state (`map/camera.ts`): a pan
  // would otherwise render every child of the map's parent.
  watchBounds: (onBounds: (bounds: ViewBounds) => void) => () => void
  /** Put the camera back where `getCamera` found it, with no animation. */
  setCamera: (camera: MapCamera) => void
  /** The view a place search prefers (PR 1048), lying flat, or null where there is none to send (`searchView`). */
  getSearchView: () => SearchView | null
  framePolygon: () => void
  /** Ring the marker of the table row the pointer is on, by its place's key, or none (record 0434). */
  hotRow: (key: string | null) => void
  finishDrawing: () => GeoPolygon | null
  // Replace the editable ring outright: null empties it (Cancel, Done, a new
  // area), an area loads it for editing (record 0355).
  restoreRing: (ring: GeoPolygon | null) => void
  // `padBottomPx` frames the place for a sheet that is about to open rather
  // than the one on screen (#696); without it the camera pads for what is
  // there now. `card` opens the place's card on it as the camera flies, Add
  // and all, as a click on its label opens one: a pick in the search bar
  // shows a place, and the card's Add puts it in the analysis (PR 1048).
  flyToPlace: (place: Place, padBottomPx?: number, options?: { card?: boolean }) => void
  fitToPoints: (points: { latitude: number; longitude: number }[]) => void
  // The same fit, made only when none of the points is on screen: a committed
  // report whose rows all stand outside the view (#579). A view that shows
  // one of them is the reader's and does not move.
  frameRowsIfNoneInView: (points: { latitude: number; longitude: number }[]) => void
  // The marker is sent to the centre of the map the reader can see, moved
  // by whatever its popup needs to show the most of itself (`popupFit.ts`):
  // up from under the results sheet, aside from the button column, its
  // title first where the whole card does not fit. `avoid` is what else
  // stands over the map, as viewport rects; `instant` cuts rather than
  // flies. The tutorial's marker step passes both; a click on a table row
  // passes neither (#536).
  focusResult: (result: DestinationResult, options?: { instant?: boolean; avoid?: readonly ViewportRect[] }) => void
  // The same camera move for a destination with no forecast yet, opening the
  // card its dot opens (#832, TJ 2026-10-31), where `focusResult` opens a
  // marker's.
  focusPoint: (at: { latitude: number; longitude: number }) => void
  /** Close every popup and move nothing: the tutorial leaving its marker step (#536), and a committed report (#577). */
  closePopups: () => void
  /** Fit every card standing still again, for the free map as it now stands: a phone's sheet raised under one (record 0392). */
  refitCards: () => void
}

interface Props {
  // Is the map in draw mode? The polygon used to be permanently editable, so
  // every click anywhere added a vertex and there was no gesture left over for
  // anything else — you could not pan near a handle without grabbing it, and a
  // click on a labeled peak could only ever mean "corner of a polygon" (#118).
  // Drawing is now something you enter and leave: while it is on, clicks build
  // the ring and the handles are live; while it is off, the ring is drawn but
  // has no handles to catch a pan, and clicks belong to the basemap features
  // sitting under them (#119).
  drawing: boolean
  // The panel's "Specify by Click" section is hovered: light every feature a
  // click could add, so a destination method with no control in the panel
  // still has somewhere to point. Mirrors the ring the search box gets.
  pointedPois: boolean
  // Every finished area, drawn as its shape and its number (record 0355),
  // and framed on load with the points below, so a link opens on its areas.
  areas: readonly GeoPolygon[]
  // The area the editable ring is, whose own shape is left out while it is
  // edited, or null.
  editingArea: number | null
  // The names the reader gave the areas, by index, which their labels show
  // (record 0384); an area with none is labelled by its number.
  areaNames: readonly string[]
  // An area's outline or label, clicked: open that area for editing.
  onEditArea: (index: number) => void
  // Every point destination restored from the URL (CSV rows and searched
  // places), built once at mount. Like restored areas they are framed on
  // load, so a shared link opens on what it carries, not on the default view.
  restoredPoints: { latitude: number; longitude: number }[]
  // The editable ring, reported at every edit (`useDestinationInputs.draft`).
  onPolygonChange: (polygon: GeoPolygon | null) => void
  // The count alone: the ring's area is derived from the polygon in `App.tsx`,
  // so that a link's ring has one before this component has loaded (#429).
  onDrawUpdate: (count: number) => void
  results: DestinationResult[]
  sortBy: SortBy
  /** The score ranks the field, so the markers wear it and the grid paints nothing (record 0359). */
  byScore: boolean
  // What a popup's Windy links carry, matching the results table's cells: the
  // model every number came from, and the report's own hourly grid, which is
  // what turns a row's series into the HOUR behind a floor or a ceiling.
  modelId: string | null
  times: number[]
  // The results table's own resolved columns (#370). A marker popup shows what
  // the table shows, in the table's order, so it reads this list rather than
  // holding a second one: the point-sample collapse, the ranked family, the
  // Columns picker and the reader's column order all arrive with it — as does
  // the wind datum the header names (#361), baked into the labels upstream.
  popupColumns: readonly ColDef[]
  // Whether the window is one hour, which a popup's colours read as the
  // table's do.
  pointSample: boolean
  // The model name a row falls back to while one model answered every row.
  modelFallbackLabel: string | null
  // When the report was analyzed, which a result card's forecast section
  // says in its fine print (#832); null with no report.
  analyzedAtMs: number | null
  showWildfires: boolean
  // The Forest Service closure orders (#550), one switch per layer: the closed
  // ground, and the closed trails, roads and sites. Read from the pod like
  // the fires, and no more a knob than they are.
  showAreaClosures: boolean
  showTrailClosures: boolean
  // The two overlays #121 adds. Radar is raster tiles fetched straight from
  // IEM; smoke is one national GeoJSON from the pod. Both are live map layers
  // rather than analysis inputs, so neither ever touches `commitNeeded`.
  showRadar: boolean
  showSmoke: boolean
  // The NOHRSC snow analysis (#446), rendered per tile by NOAA and fetched
  // straight from the browser like the radar. An observation layer like the
  // three above it, and no more a knob than they are.
  showSnow: boolean
  /** The cloud deck at the hour drawn, a point for each destination, or null for no layer (record 0435). */
  cloudDeck: readonly DeckPoint[] | null
  // The ground layers (#799): contour lines and shaded relief, both drawn from
  // Mapterhorn's elevation tiles (`map/terrain.ts`), and the aerial imagery,
  // USGS's over the United States and EOX's Sentinel-2 mosaic elsewhere
  // (`terrainSources.ts`). Like every layer above, a picture beside the
  // ranking and never a knob. The imagery is `map/overlays/imagery.ts`'s.
  showContours: boolean
  showRelief: boolean
  // The slope angle shading (#799), painted in the browser from the same
  // elevation tiles as the relief (`map/slope.ts`).
  showSlope: boolean
  showSatellite: boolean
  // The four Base map rows' opacity levels, whole percents (record 0250).
  // One object that changes only when a level does, so the memo holds
  // through every other render.
  baseOpacity: BaseOpacity
  // Whether the map stands the ground up in 3D on the same elevation tiles
  // (#799), which the map's own 3D button shows and asks to change through
  // `onTerrainChange`. A state setter, so stable: the button is made once,
  // with the map, and reads it through the controller.
  showTerrain: boolean
  onTerrainChange: (on: boolean) => void
  // The satellite fire detections (#799), read from the pod's hourly copy of
  // NASA FIRMS for the view like the perimeters, and no more a knob.
  showFireActivity: boolean
  // Which radar frame is on screen, as an index into `radarOffsets()`. Driven
  // by the timeline; ignored entirely while the layer is off.
  radarIndex: number
  // The forecast field's lattice and its sampled cells (#246), or null/empty
  // while the layer is off. Coloured here rather than upstream, off the same
  // `sortBy`/`playbackIndex` pair the markers read, so the field and the marker
  // standing on it can never be showing different hours. `gridCells` grows as
  // the fetch fills in, so this re-renders several times per analysis.
  gridSpec: GridSpec | null
  gridCells: GridCell[]
  // Which of the two drawings the samples get. A display choice over data
  // already held, so switching costs one re-render and nothing upstream.
  gridStyle: GridStyle
  // The forecast hour the markers are colored for, or null to color them by the
  // window aggregate the ranking used. An index into `times`, which is the
  // report's own hourly grid — so a marker under the playhead and the chart's
  // playhead line are reading the same column of the same array.
  playbackIndex: number | null
  // Custom destinations — pasted CSV rows and searched places alike — not (or
  // not yet) in the displayed analysis: awaiting the next Analyze, or ranked
  // below the cutoff. Drawn as neutral blue dots so a point the user named
  // never vanishes. Analyzed ones arrive inside `results`.
  pending: PendingDestination[]
  // Every place the session has registered by name or by clicking the basemap.
  // The POI popup reads it to know whether the feature under the cursor is
  // already a destination, so clicking a peak twice offers the way back out
  // rather than adding it again.
  searchedPlaces: Place[]
  onAddPoi: (place: Place) => void
  /** The pointer came onto a marker, by its place's key, or off every one (record 0434). */
  onMarkerHover: (key: string | null) => void
  onRemovePoi: (latitude: number, longitude: number) => void
  // A ranked marker's card carries the row's remove (#696), so a finger that
  // opened it from a row can take the row out from there.
  onRemoveResult: (row: DestinationResult) => void
  // A result card's aggregate head carried to another: the table's columns
  // move with it, every family's alike (TJ 2026-10-30).
  onMoveAggregate: (from: string, to: string) => void
  // A result card's score info button, pressed (record 0366).
  onScoreInfo: (button: HTMLElement) => void
  // How much of the container's bottom edge the results sheet stands on, which
  // every framing move below has to leave empty (#249). On a phone the map
  // keeps the whole column and the sheet is over it, so a fit measured into the
  // container alone puts its subject under the sheet; 0 on desktop, where the
  // results are docked beside the map and nothing is covered. It is the sheet's
  // RESTING lift, so a drag never re-frames the camera under the reader's hand.
  cameraPadBottomPx: number
  // How far a desk's open controls card reaches in from the map's left edge,
  // which a framing move leaves empty too (record 0363); 0 while the card is
  // shut and on a phone.
  cameraPadLeftPx: number
  // The camera a `?view=` link opened on, or null. Read once, when the map is
  // built: it wins over the opening fit to the ring, the list and the pins,
  // because it is where the person who shared the link was looking.
  restoredView: CameraView | null
  // Where each settled camera goes (`map/camera.ts`). Stable, and it writes the
  // link without rendering anything, so a pan costs no React work.
  onCameraMove: (view: CameraView, readerMove: boolean) => void
  // Whether the basemap style is failing to load (`map/basemapWatch.ts`), for
  // the note below Analyze (#580). A state setter, so stable: the watch is
  // registered once, with the map, and keeps the one it was handed.
  onBasemapFailed: (failed: boolean) => void
  // Whether each pod layer is on and failing (`utils/layerFailures.ts`), for
  // the Analyze button's messages (record 0344). Stable, for the same reason:
  // the layers are mounted once, with the map, and keep the one they were
  // handed.
  onLayerFailing: (layer: FailingLayer, failing: boolean) => void
  // The most positions a ring may carry (`limits.max_polygon_points`): the draw
  // tool places no point past it (#619).
  maxPolygonPoints: number
  // Lowers a phone's results sheet and then does what it is handed, at once
  // where there is no sheet up (`useRowFocus`): a tap that opens a card goes
  // through it, so the card has the map to stand on (TJ, 2026-11-04).
  lowerSheetFirst: (then: () => void) => void
  // The round slot at the right of a phone's search pill, which the locate
  // button stands in (#696), or null at a desk and before the rows mount. A
  // DOM node held in state, so it is one identity for as long as the slot is
  // mounted.
  locateSlot: HTMLElement | null
  // The slot at the right end of a phone's chip row the compass stands in
  // (record 0147); null at a desk and before the rows mount.
  compassSlot: HTMLElement | null
  // The round slot left of a phone's locate button, which the 3D button
  // stands in (#799); null at a desk and before the rows mount.
  terrainSlot: HTMLElement | null
  // A desk's corner, every slot at once (`MapCorner`, record 0174): the
  // compass, the locate button and the zoom pair, and the credit line with
  // the scale at its end. Null on a phone and before the corner mounts, when
  // each control keeps its library corner.
  cornerSlots: CornerSlots | null
}

// A search result frames at least this much map around the hit; features with
// a larger extent (cities, parks, rivers) get their whole bounding box instead.
const SEARCH_VIEW_MILES = 10

// How long a multi-point fit stays re-appliable while the surrounding layout
// settles — long enough to cover the results panel opening in response to the
// same paste, short enough that a later panel drag isn't mistaken for it. The
// padding around the fit, and every camera move's duration, are the map's
// paint decisions and live in `map/mapStyles.ts`.
const REFIT_WINDOW_MS = 1_000

const MapView = forwardRef<MapViewHandle, Props>(
  (
    {
      drawing,
      pointedPois,
      areas,
      editingArea,
      areaNames,
      onEditArea,
      restoredPoints,
      onPolygonChange,
      onDrawUpdate,
      results,
      sortBy,
      byScore,
      modelId,
      times,
      popupColumns,
      pointSample,
      modelFallbackLabel,
      analyzedAtMs,
      showWildfires,
      showAreaClosures,
      showTrailClosures,
      showRadar,
      showSmoke,
      showSnow,
      cloudDeck,
      showSatellite,
      baseOpacity,
      showFireActivity,
      showContours,
      showRelief,
      showSlope,
      showTerrain,
      onTerrainChange,
      radarIndex,
      gridSpec,
      gridCells,
      gridStyle,
      playbackIndex,
      pending,
      searchedPlaces,
      onAddPoi,
      onMarkerHover,
      onRemovePoi,
      onRemoveResult,
      onMoveAggregate,
      onScoreInfo,
      cameraPadBottomPx,
      cameraPadLeftPx,
      restoredView,
      onCameraMove,
      onBasemapFailed,
      onLayerFailing,
      maxPolygonPoints,
      lowerSheetFirst,
      locateSlot,
      compassSlot,
      terrainSlot,
      cornerSlots,
    },
    ref,
  ) => {
    // The same predicate the results sheet uses, so the map's bottom chrome and
    // the thing it is standing clear of change shape at one width.
    const isDesktop = useIsDesktop()
    const containerRef = useRef<HTMLDivElement>(null)
    const mapRef = useRef<maplibregl.Map | null>(null)
    // The library's controls, which stand at the right of a phone's two rows
    // and in a desk's corner (`placeControl`).
    const controlsRef = useRef<MapControls | null>(null)
    // The attribution, which the effect below re-adds at each breakpoint and
    // a desk's corner stands in its credit line.
    const attributionRef = useRef<maplibregl.AttributionControl | null>(null)
    // Gated on the width as well as the corner being there, because the
    // corner goes a render after the width does: its slots are still in hand,
    // detached, in the render that crosses to a phone.
    const corner = isDesktop ? cornerSlots : null
    const loadedRef = useRef(false)
    const ptsRef = useRef<[number, number][]>([])
    // The editable ring as `restoreRing` last set it, for a load that comes
    // after: behind the welcome modal MapLibre can fire `load` late, and an
    // area's chip may load the ring first. Null at mount, since a link opens
    // on finished areas and no ring under edit (record 0355).
    const restoredPolygonRef = useRef<GeoPolygon | null>(null)
    const pendingSearchRef = useRef<Place | null>(null)
    // CSV list pasted before the map finished loading — folded into the load
    // handler's opening frame, mirroring pendingSearchRef.
    const pendingFitPointsRef = useRef<{ latitude: number; longitude: number }[] | null>(null)
    // A fit issued moments ago, held just long enough to survive the layout it
    // triggers. Pasting a CSV also opens the results panel, which shrinks the
    // map *after* these bounds became a camera — so the far edge of the list
    // would end up tucked under the panel. React can't be relied on to order
    // this (the panel opens from a passive effect, which runs after paint), so
    // the resize observer re-applies the fit instead.
    const refitPointsRef = useRef<{ latitude: number; longitude: number }[] | null>(null)
    const refitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    // Every feature on the map, mounted on load (`map/features.ts`). Each owns
    // its sources, layers, handlers and popups, and the effects below only
    // hand them props. The ring's points stay in `ptsRef`, because they exist
    // before the map does.
    const featuresRef = useRef<MapFeatures | null>(null)
    // The props the handlers registered once on map load read at event time:
    // draw mode, the rows and Windy inputs behind a result popup, the fire
    // warnings, the POI inputs, and the sheet's share of the bottom edge for
    // the framing calls inside the mount effect. The rows ride here rather than
    // on the features because a Windy link needs the whole HOURLY SERIES behind
    // a cell, which is not something to encode into a GeoJSON property. The
    // imperative handle re-runs every render and reads the props directly.
    const inputs: MapInputs = {
      drawing,
      results,
      modelId,
      times,
      modelFallbackLabel,
      popupColumns,
      pointSample,
      sortBy,
      byScore,
      analyzedAtMs,
      searchedPlaces,
      onAddPoi,
      onMarkerHover,
      onRemovePoi,
      onRemoveResult,
      onMoveAggregate,
      onScoreInfo,
      cameraPadBottomPx,
      cameraPadLeftPx,
      onCameraMove,
      maxPolygonPoints,
      areas,
      onEditArea,
      onTerrainChange,
      lowerSheetFirst,
    }
    const [controller] = useState(() => createMapController(inputs))
    // Declared before every other effect so it runs first in a commit, and any
    // effect after it that reaches a handler sees this render's values. It runs
    // on every render rather than on a dependency list: the component is
    // memoized, so a render is already a prop change, and the write is one
    // object.
    useEffect(() => {
      controller.update(inputs)
    })

    // Every popup on the map, pinned ones included, so an unmodified click
    // can clear them all (`map/popups.ts`).
    const [popups] = useState(createPopupBoard)
    // A row's centring flight, which the resize observer flies again when the
    // canvas changes size under it (`map/centring.ts`; record 0202).
    const [centring] = useState(createCentring)
    // Flipped once the load handler has added every source/layer. A ref wouldn't
    // re-run the wildfire effect, so this is state — it lets a restored `fires=1`
    // link turn the overlay on as soon as the map is ready.
    const [mapReady, setMapReady] = useState(false)

    // Called by the load handler and nowhere else, so it reads the restored
    // ring as a Clear or a Cancel has left it.
    function frameOpening(map: maplibregl.Map) {
      // One opening frame for everything the session starts with: the
      // restored areas, the restored CSV rows and searched places, and any
      // list pasted while the map was still loading — their union, so a link
      // carrying areas, a CSV and pins shows the whole analysis area.
      // When none of these exist, the default camera stands.
      //
      // A link's own camera wins over all of it but a list pasted while the map
      // was loading: that paste is the reader's own act, where the rest is the
      // app framing what the link carried.
      const corners: [number, number][] = []
      if (!restoredView) {
        for (const area of controller.inputs.areas) {
          const ring = area.coordinates[0] ?? []
          if (ring.length >= 3) for (const [lng, lat] of ring) corners.push([lng, lat])
        }
      }
      const pastedEarly = pendingFitPointsRef.current ?? []
      pendingFitPointsRef.current = null
      const pointBounds = boundsForPoints(
        restoredView ? pastedEarly : [...restoredPoints, ...pastedEarly],
        SEARCH_VIEW_MILES,
      )
      if (pointBounds) corners.push(...pointBounds)
      if (corners.length > 0) {
        const bounds = corners.reduce(
          (b, c) => b.extend(c),
          new maplibregl.LngLatBounds(corners[0], corners[0]),
        )
        // Pull back one zoom level from the tight fit so the whole area
        // clears the viewport with margin — a snug fit can clip vertices
        // behind the controls drawer or browser chrome on small screens.
        const pad = framePadding(FIT_PADDING_PX, controller.inputs.cameraPadBottomPx, controller.inputs.cameraPadLeftPx)
        const camera = map.cameraForBounds(bounds, { padding: pad })
        if (camera?.zoom !== undefined) {
          map.jumpTo({ center: camera.center, zoom: camera.zoom - 1 })
        } else {
          map.fitBounds(bounds, { padding: pad, duration: 0 })
        }
      }
    }

    function fitToPoints(points: { latitude: number; longitude: number }[]) {
      const bounds = boundsForPoints(points, SEARCH_VIEW_MILES)
      if (!bounds) return
      const map = mapRef.current
      if (!map || !loadedRef.current) {
        pendingFitPointsRef.current = points
        return
      }
      refitPointsRef.current = points
      if (refitTimerRef.current) clearTimeout(refitTimerRef.current)
      refitTimerRef.current = setTimeout(() => (refitPointsRef.current = null), REFIT_WINDOW_MS)
      map.fitBounds(bounds, {
        padding: framePadding(FIT_PADDING_PX, cameraPadBottomPx, cameraPadLeftPx),
        duration: CAMERA_MS.fit,
      })
    }

    useImperativeHandle(ref, () => ({
      watchBounds(onBounds) {
        const map = mapRef.current
        return map ? watchView(map, onBounds) : () => {}
      },
      hotRow(key) {
        featuresRef.current?.results.hotRow(key)
      },
      // Bring the drawn ring back into view. Editing a polygon you cannot see
      // is the one gesture the draw/idle split made possible: you finish, pan
      // away to read the results, and then press Edit Polygon with the shape
      // off screen. Only ever pulls the camera *to* the user's own polygon,
      // and does nothing when there is no ring to frame.
      //
      // Two bounds on the move, both there to keep it from reading as a yank.
      // A ring already on screen is left alone entirely: the camera the user
      // parked at answers the question better than any recomputed one, and a
      // jolt that bought nothing is the most jarring kind. And the move never
      // tightens — `maxZoom` at the current zoom still lets a fit pull back for
      // a ring too big to show, while a pan to one merely off screen holds the
      // scale the user was reading at. The zoom change is the disorienting
      // part, not the pan.
      framePolygon() {
        const map = mapRef.current
        const pts = ptsRef.current
        if (!map || !loadedRef.current || pts.length < 3) return
        const canvas = map.getCanvas()
        const framed = pointsWithinView(
          pts.map((p) => map.project(p)),
          canvas.clientWidth,
          // The canvas the reader can see, which on a phone stops at the
          // sheet's top edge: a vertex behind the sheet is off screen as far as
          // this question is concerned, or the move that would reveal it is
          // skipped.
          canvas.clientHeight - cameraPadBottomPx,
          FIT_PADDING_PX,
        )
        if (framed) return
        const bounds = pts.reduce(
          (b, p) => b.extend(p),
          new maplibregl.LngLatBounds(pts[0], pts[0]),
        )
        map.fitBounds(bounds, {
          padding: framePadding(FIT_PADDING_PX, cameraPadBottomPx, cameraPadLeftPx),
          duration: CAMERA_MS.reveal,
          maxZoom: map.getZoom(),
        })
      },
      // Snapshot the current ring as a GeoPolygon. The points stay editable —
      // the user iterates by dragging vertices and clicking Analyze again.
      finishDrawing() {
        const geo = ringPolygon(ptsRef.current)
        if (geo) onPolygonChange(geo)
        return geo
      },
      // Every edit is committed as it happens, so there is no pending ring to
      // drop: undoing one means writing the old ring back through the same
      // three places an edit reaches (the points, the drawn source, App).
      restoreRing(ring) {
        restoredPolygonRef.current = ring
        ptsRef.current = ring ? ringToPts(ring) : []
        featuresRef.current?.drawRing.closePopup()
        onDrawUpdate(ptsRef.current.length)
        onPolygonChange(ring)
        // Null before `load` and after unmount, where the ring is not on the
        // map yet and the load handler hydrates it from `restoredPolygonRef`.
        featuresRef.current?.drawRing.redraw()
      },
      // Frame a place, and with `card` open its card on it. A place added
      // renders declaratively as a pending dot until the next Analyze ranks
      // it. Before the map loads the frame waits for the opening one, and no
      // card opens: there is no map to stand it on yet.
      flyToPlace(place: Place, padBottomPx = cameraPadBottomPx, { card = false } = {}) {
        const map = mapRef.current
        if (!map || !loadedRef.current) {
          pendingSearchRef.current = place
          return
        }
        map.fitBounds(boundsAround(place, SEARCH_VIEW_MILES), {
          padding: framePadding(PLACE_PADDING_PX, padBottomPx, cameraPadLeftPx),
          duration: CAMERA_MS.fit,
        })
        if (card) featuresRef.current?.openPlace(place)
      },
      // Frame a pasted custom CSV list whole. Deferred like a pre-load search
      // when the map isn't ready — the load handler folds the points into its
      // opening frame.
      fitToPoints,
      frameRowsIfNoneInView(points: { latitude: number; longitude: number }[]) {
        const map = mapRef.current
        // Before load there is nothing to compare against; the opening frame
        // covers the report a link opens with.
        if (!map || !loadedRef.current || points.length === 0) return
        const canvas = map.getCanvas()
        const shown = anyPointInView(
          points.map((p) => map.project([p.longitude, p.latitude])),
          canvas.clientWidth,
          // The canvas the reader can see, which on a phone stops at the
          // sheet's top edge, as in `framePolygon`.
          canvas.clientHeight - cameraPadBottomPx,
        )
        if (!shown) fitToPoints(points)
      },
      focusPoint(at: { latitude: number; longitude: number }) {
        const map = mapRef.current
        if (!map || !loadedRef.current) return
        // Through the centring, as `focusResult` below, whose card the dot's
        // rides the flight the same way.
        centring.fly(map, CAMERA_MS.focus, (duration, again) => {
          const cameraPadBottomPx = controller.inputs.cameraPadBottomPx
          const canvas = map.getCanvas()
          const markerAt = { x: canvas.clientWidth / 2, y: (canvas.clientHeight - cameraPadBottomPx) / 2 }
          const results = featuresRef.current?.results
          const placed = again
            ? results?.placeAgain(at, { markerAt })
            : results?.openPending(at, { markerAt, steer: () => centring.reaim() })
          if (!again && !placed) popups.closeAll()
          const { dx, dy } = placed ?? { dx: 0, dy: 0 }
          map.flyTo({
            center: [at.longitude, at.latitude],
            zoom: Math.max(map.getZoom(), 10),
            duration,
            // The offset `focusResult` explains below: a padding handed to flyTo
            // is interpolated onto the transform and stays there.
            offset: [dx, -cameraPadBottomPx / 2 + dy],
          })
        })
      },
      closePopups() {
        popups.closeAll()
      },
      refitCards() {
        featuresRef.current?.results.standingCards()()
      },
      getCamera() {
        const map = mapRef.current
        if (!map) return null
        const c = map.getCenter()
        return { lng: c.lng, lat: c.lat, zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }
      },
      getSearchView() {
        const map = mapRef.current
        return map ? searchView(viewBoxOf(map)) : null
      },
      setCamera(camera: MapCamera) {
        mapRef.current?.jumpTo({
          center: [camera.lng, camera.lat],
          zoom: camera.zoom,
          bearing: camera.bearing,
          pitch: camera.pitch,
        })
      },
      // Center on a result (clicked from its rank in the table) and open the
      // same popup a marker click gives.
      focusResult(result: DestinationResult, { instant = false, avoid = [] } = {}) {
        const map = mapRef.current
        if (!map || !loadedRef.current) return
        // Through the centring, which aims again if the canvas is resized
        // while the flight is in the air: a desk's layout move ends in one
        // (record 0202).
        centring.fly(map, instant ? 0 : CAMERA_MS.focus, (duration, again) => {
          // The pad as it stands now, off the controller: the prop this
          // closure holds can be a render behind a sheet that just collapsed.
          const cameraPadBottomPx = controller.inputs.cameraPadBottomPx
          const canvas = map.getCanvas()
          const results = featuresRef.current?.results
          // The popup opens first, against the point the marker is flying
          // to, and rides the flight; what it asks for joins the offset, so
          // one camera move lands marker and card together. A flight sent
          // again, by a resize or by the card changing size in the air
          // (`steer`), places the card again only while it stands: one closed
          // since, by its own button or by the next report, stays closed, and
          // the marker flies alone.
          const markerAt = { x: canvas.clientWidth / 2, y: (canvas.clientHeight - cameraPadBottomPx) / 2 }
          const placed = again
            ? results?.hasOpenCard(result)
              ? results.placeAgain(result, { markerAt, avoid })
              : undefined
            : results?.openPopup(result, { markerAt, avoid, steer: () => centring.reaim() })
          const { dx, dy } = placed ?? { dx: 0, dy: 0 }
          map.flyTo({
            center: [result.longitude, result.latitude],
            zoom: Math.max(map.getZoom(), 10),
            duration,
            // The one framing call that centres rather than fits, so it
            // clears the sheet with `offset` instead of `padding`: a padding
            // handed to `flyTo` is interpolated onto the transform and STAYS
            // there, and the next `fitBounds` would then count it a second
            // time on top of its own. Half the sheet's height puts the result
            // in the middle of the map the reader can see.
            offset: [dx, -cameraPadBottomPx / 2 + dy],
          })
        })
      },
    }))

    useEffect(() => {
      if (!containerRef.current || mapRef.current) return

      // Keep the canvas in sync with its container, which changes size when
      // the results open or close, where a desk's layout move ends, and when
      // the device rotates. MapLibre observes its container too, and redraws
      // as it resizes, which draws a frame of a flight in the air against the
      // new size (record 0202). Made before the map, so it hears of a resize
      // first (observers are told in the order they were made), and a row's
      // centring is aimed again before that frame is drawn.
      const resizeObserver = new ResizeObserver(() => {
        // Null until the map below is made, and for good if making it failed.
        const map = mapRef.current
        if (!map) return
        // A card standing still keeps the map's centre through the resize,
        // so it is fitted again for the canvas as it now stands.
        const fitAgain = featuresRef.current?.results.standingCards()
        map.resize()
        // A row's centring still in the air flies on to a pixel of the old
        // canvas; aim it at the canvas as it now stands (`map/centring.ts`).
        centring.reaim()
        fitAgain?.()
        // Re-frame a just-issued fit against the size the map actually ended up
        // with. Re-issued with the same easing so it reads as one camera move,
        // not a jump partway through.
        const points = refitPointsRef.current
        if (!points) return
        const bounds = boundsForPoints(points, SEARCH_VIEW_MILES)
        if (bounds) {
          map.fitBounds(bounds, {
            padding: framePadding(FIT_PADDING_PX, controller.inputs.cameraPadBottomPx, controller.inputs.cameraPadLeftPx),
            duration: CAMERA_MS.fit,
          })
        }
      })
      resizeObserver.observe(containerRef.current)

      const opening = initialCamera(restoredView)
      const map = new maplibregl.Map({
        container: containerRef.current,
        center: [opening.lng, opening.lat],
        zoom: opening.zoom,
        // A link's own angle (#864), north-up and flat when it names none.
        bearing: opening.bearing,
        pitch: opening.pitch,
        // The library adds its own attribution unless told not to, and the
        // only way to decide `compact` is to construct the control. The effect
        // below does, at the app's own breakpoint rather than the library's
        // 640px one.
        attributionControl: false,
        // MapLibre's own default (`MAX_PITCH`), which a link's pitch is held
        // to as well.
        maxPitch: MAX_PITCH,
      })
      mapRef.current = map
      // The 3D button's press reads the latest handler at the moment it is
      // pressed, as every handler made once does.
      controlsRef.current = addControls(map, { onTerrainChange: (on) => controller.inputs.onTerrainChange(on) })
      // Before `load`: a style that fails never gets there.
      // The first load is timed from the page's start, which is what a reader
      // waits through before they can draw (record 0339).
      const basemap = watchBasemap(map, {
        style: STYLE,
        fallback: FALLBACK_STYLE,
        onFailed: onBasemapFailed,
        onFirstOutcome: (ok) => reportMapLoad(ok, performance.now()),
      })
      // The style is asked for here and not by the constructor, because the
      // rewrite of the basemap's credit (`utils/basemapCredit.ts`) is an
      // option `setStyle` takes and the constructor does not; the watch above
      // is registered first, so a style that fails is heard.
      map.setStyle(STYLE, BASEMAP_STYLE_OPTIONS)

      // A polygon, custom CSV list or searched places restored from the URL
      // take precedence over the default framing, and a link's own camera over
      // both (`initialCamera`). The default camera is `DEFAULT_CAMERA`, which
      // the geolocation control can refine to the user's location on demand.
      map.on('load', () => {
        loadedRef.current = true
        frameOpening(map)

        // A ring an area's chip loaded before the map did hydrates the points
        // array the draw handlers edit.
        if (restoredPolygonRef.current) {
          ptsRef.current = ringToPts(restoredPolygonRef.current)
          onDrawUpdate(ptsRef.current.length)
        }
        featuresRef.current = mountFeatures(map, {
          controller,
          popups,
          ring: ptsRef,
          onPolygonChange,
          onDrawUpdate,
          linkCamera: restoredView !== null,
          onLayerFailing,
        })

        if (pendingSearchRef.current) {
          map.fitBounds(boundsAround(pendingSearchRef.current, SEARCH_VIEW_MILES), {
            padding: framePadding(PLACE_PADDING_PX, controller.inputs.cameraPadBottomPx, controller.inputs.cameraPadLeftPx),
            duration: CAMERA_MS.fit,
          })
          pendingSearchRef.current = null
        }

        // All sources/layers exist now — let the wildfire effect run (and enable
        // the overlay if a restored `fires=1` link had it on).
        setMapReady(true)
      })

      return () => {
        loadedRef.current = false
        basemap.dispose()
        resizeObserver.disconnect()
        if (refitTimerRef.current) clearTimeout(refitTimerRef.current)
        featuresRef.current?.wildfires.dispose()
        featuresRef.current?.landmarks.dispose()
        featuresRef.current?.areaClosures.dispose()
        featuresRef.current?.trailClosures.dispose()
        featuresRef.current?.fireActivity.dispose()
        featuresRef.current?.smoke.dispose()
        featuresRef.current?.radar.dispose()
        featuresRef.current = null
        map.remove()
        mapRef.current = null
      }
      // Kept: the map is built once and torn down once. Listing the props the
      // setup closes over would remove and rebuild the map whenever a handler
      // identity changed, losing the camera and every layer with it.
    }, []) // eslint-disable-line react-hooks/exhaustive-deps

    // Each control follows its slot: into a phone's rows or a desk's corner
    // while they are up, and back to its library corner when they go. The
    // zoom pair and the scale have a slot in a desk's corner alone.
    // After the map is built, which an effect declared above these has done.
    useEffect(() => {
      const map = mapRef.current
      const controls = controlsRef.current
      if (map && controls) placeControl(map, controls.locate, corner?.locate ?? locateSlot)
    }, [corner, locateSlot])
    useEffect(() => {
      const map = mapRef.current
      const controls = controlsRef.current
      if (!map || !controls) return
      placeControl(map, controls.compass, corner?.compass ?? compassSlot, { first: true })
    }, [corner, compassSlot])
    // Under the compass in a desk's column, and beside the locate button at
    // the end of a phone's search row.
    useEffect(() => {
      const map = mapRef.current
      const controls = controlsRef.current
      if (map && controls) placeControl(map, controls.terrain, corner?.terrain ?? terrainSlot)
    }, [corner, terrainSlot])
    useEffect(() => {
      const map = mapRef.current
      const controls = controlsRef.current
      if (!map || !controls) return
      placeControl(map, controls.zoom, corner?.zoom ?? null)
      placeControl(map, controls.scale, corner?.scale ?? null, { corner: 'bottom-left' })
    }, [corner])

    // The attribution at the sheet's own breakpoint rather than the library's
    // 640px: between the two the map is wide enough for the line but the
    // layout is the phone's, where the band it sits in is the one the results
    // sheet and the forecast player leave. Re-added rather than updated,
    // because `compact` is read once when the control is constructed.
    useEffect(() => {
      const map = mapRef.current
      if (!map) return
      const control = addAttribution(map, !isDesktop)
      attributionRef.current = control
      return () => {
        if (mapRef.current === map) map.removeControl(control)
      }
    }, [isDesktop])
    // Into a desk's credit line. Declared after the effect above, so a width
    // change places the control that effect has just added.
    useEffect(() => {
      const map = mapRef.current
      const control = attributionRef.current
      if (!map || !control) return
      placeControl(map, control, corner?.credit ?? null, { corner: isDesktop ? 'bottom-right' : 'bottom-left' })
    }, [corner, isDesktop])

    // Markers, and the hour they are colored for. `playbackIndex` joins the
    // deps because a scrub is a re-render of the same rows at a different hour:
    // it sets the same source the re-rank path does, which at 1,500 points and
    // two frames a second is cheap, and which is why nothing here reaches for
    // feature-state (the arrows could not read it anyway — see resultFeatures).
    // Rows that arrive before the map loads are drawn when `mapReady` flips.
    useEffect(() => {
      if (mapReady) featuresRef.current?.results.update({ results, sortBy, playbackIndex, byScore })
    }, [results, sortBy, playbackIndex, byScore, mapReady])

    // An open result card follows the report the way the table does: its
    // rank, its ranked mark and its columns (TJ, 2026-10-08). Not on a
    // playback tick, which changes none of a card's numbers. The controller's
    // inputs are this render's by now, because its effect is declared first.
    useEffect(() => {
      if (mapReady) featuresRef.current?.results.refreshPopups()
    }, [results, sortBy, byScore, popupColumns, pointSample, modelId, times, modelFallbackLabel, analyzedAtMs, mapReady])

    // The forecast field and its arrows, on the same contract as the markers
    // above: one redraw per scrub tick, from series the browser already holds.
    // The grid's arrows show on the rule the markers' arrows follow
    // (`windArrowsShowing`), so the two cannot disagree.
    useEffect(() => {
      if (!mapReady) return
      featuresRef.current?.grid.update({
        spec: gridSpec,
        // Under the score the cells arrive scored at the ground's height
        // (`useGridLayer`, record 0370), and each wears its score.
        cells: gridCells,
        style: gridStyle,
        sortBy,
        playbackIndex,
        byScore,
      })
    }, [gridSpec, gridCells, gridStyle, sortBy, playbackIndex, byScore, mapReady])

    // Light every clickable basemap feature while the panel points at them.
    useEffect(() => {
      if (mapReady) featuresRef.current?.pois.setPointed(pointedPois)
    }, [pointedPois, mapReady])

    // Draw mode: show or hide the editing handles, and move the cursor with
    // them. Leaving draw mode also drops any open vertex-delete popup, which
    // offers an edit the map no longer accepts.
    useEffect(() => {
      const map = mapRef.current
      // The rest cursor's rule in `map/features.ts`, read off the prop.
      if (map) map.getCanvas().style.cursor = drawing ? 'crosshair' : ''
      if (mapReady) featuresRef.current?.drawRing.setDrawing(drawing)
    }, [drawing, mapReady])

    // The finished areas and their labels, less the one under edit.
    useEffect(() => {
      if (mapReady) featuresRef.current?.areas.set(areas, editingArea, areaNames)
    }, [areas, editingArea, areaNames, mapReady])

    // Neutral blue dot per custom destination not yet in the displayed analysis.
    useEffect(() => {
      if (mapReady) featuresRef.current?.results.setPending(pending)
    }, [pending, mapReady])

    // The overlay toggles. Each depends on mapReady so a restored link turns
    // its overlay on the moment the load handler has mounted it. Snow is
    // handed its prop before the radar so that, when a link turns both on at
    // once, the field goes in first and the loop lands above it.
    useEffect(() => {
      if (mapReady) featuresRef.current?.wildfires.update({ show: showWildfires })
    }, [showWildfires, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.areaClosures.update({ show: showAreaClosures })
    }, [showAreaClosures, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.trailClosures.update({ show: showTrailClosures })
    }, [showTrailClosures, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.fireActivity.update({ show: showFireActivity })
    }, [showFireActivity, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.smoke.update({ show: showSmoke })
    }, [showSmoke, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.snow.update({ show: showSnow })
    }, [showSnow, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.cloud.update(cloudDeck)
    }, [cloudDeck, mapReady])

    const satelliteOpacity = opacityOf(baseOpacity.satellite)
    useEffect(() => {
      if (mapReady) featuresRef.current?.imagery.update({ show: showSatellite, opacity: satelliteOpacity })
    }, [showSatellite, satelliteOpacity, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.radar.update({ show: showRadar, index: radarIndex })
    }, [showRadar, radarIndex, mapReady])

    // The ground (#799): the relief, the contours and the 3D terrain on one
    // elevation model, which loads the first time any of them is on.
    useEffect(() => {
      if (mapReady) featuresRef.current?.terrain.update({ relief: showRelief, contours: showContours, terrain: showTerrain })
    }, [showRelief, showContours, showTerrain, mapReady])

    useEffect(() => {
      if (mapReady) featuresRef.current?.terrain.updateSlope(showSlope)
    }, [showSlope, mapReady])

    // The three elevation rows' levels, before or after their layers exist:
    // a layer added later is drawn at the level held.
    const reliefOpacity = opacityOf(baseOpacity.relief)
    const contourOpacity = opacityOf(baseOpacity.topo)
    const slopeOpacity = opacityOf(baseOpacity.slope)
    useEffect(() => {
      if (mapReady) {
        featuresRef.current?.terrain.opacity({ relief: reliefOpacity, contours: contourOpacity, slope: slopeOpacity })
      }
    }, [reliefOpacity, contourOpacity, slopeOpacity, mapReady])

    // The 3D button shows the switch, from the moment the map is built.
    useEffect(() => {
      controlsRef.current?.terrain.setPressed(showTerrain)
    }, [showTerrain])

    return <div ref={containerRef} className="absolute inset-0" />
  },
)

MapView.displayName = 'MapView'

// Memoized because App.tsx re-renders on any of its 50-odd pieces of state, and
// most of them cannot change what this component draws. Measured 2026-09-14 on
// a 946-destination analysis: toggling a map overlay, which touches neither the
// ranking nor the rows, cost 311 to 392 ms of synchronous React work, because
// the table and the chart both re-rendered for it. Every function prop this
// takes is wrapped in `useCallback` at the call site or in its hook; a fresh
// identity there puts the whole cost straight back (#337, finding 8).
export default memo(MapView)
