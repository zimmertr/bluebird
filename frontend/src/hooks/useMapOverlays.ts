import { useCallback, useEffect, useState } from 'react'
import { OPACITY_LAYERS, type OpacityLayer, DEFAULT_LAYER_OPACITY, clampOpacity } from '../utils/layerOpacity'
import type { ShareableState } from '../utils/url/urlState'
import {
  type ViewPrefs,
  avalancheAgreementHolds,
  readAvalancheAgreement,
  writeAvalancheAgreement,
  writeViewPrefs,
} from '../utils/viewPrefs'

/**
 * The map's overlay switches (#121, #246, #446, #550, #799), the forecast
 * player's and the 3D terrain's, and the opacity levels of the layers that have
 * a slider (`utils/layerOpacity.ts`).
 *
 * None of them is a knob: each changes what is drawn over the map and nothing
 * about what was asked for, so no ranking moves and `commitNeeded` does not
 * know they exist. Every switch but the player's rides the URL, so a shared
 * link reproduces the picture. The player's switch and the opacity
 * levels are this browser's habits and live in its storage, never in a link
 * (#864): whether the player is on is the reader's call, and how faded a
 * layer draws is taste, like the theme. Their own hook because the map, the Layers
 * popover, the legend and the timeline all read them and none of them owns
 * them.
 *
 * @param restored The state a shared link restored, or null.
 * @param stored What this browser kept of the player's switch and the levels.
 */
export function useMapOverlays(
  restored: Partial<ShareableState> | null,
  stored: Pick<ViewPrefs, 'showPlayer' | 'layerOpacity'>,
) {
  // Live, not part of the analyze request. Toggling queries NIFC for the
  // current viewport.
  const [showWildfires, setShowWildfires] = useState(() => restored?.showWildfires ?? false)
  // The Forest Service closure orders (#550), read from the pod's snapshot
  // like the fires. Two switches rather than one because the two layers answer
  // different questions: whether the ground is closed, and whether the trail
  // to it is. A reader planning a route wants the second without the first
  // painting the whole district.
  const [showAreaClosures, setShowAreaClosures] = useState(() => restored?.showAreaClosures ?? false)
  const [showTrailClosures, setShowTrailClosures] = useState(() => restored?.showTrailClosures ?? false)
  // Radar is raster tiles the browser fetches straight from IEM; smoke is one
  // national GeoJSON from the pod.
  const [showRadar, setShowRadar] = useState(() => restored?.showRadar ?? false)
  const [showSmoke, setShowSmoke] = useState(() => restored?.showSmoke ?? false)
  // The avalanche danger ratings (#1062), the one layer with a notice in front
  // of it. `avalancheWanted` is the switch as it was asked for, by a press or
  // by a link, and the layer is on only once this browser has agreed, so a
  // link cannot carry the agreement and nothing is drawn while the notice is
  // up. The agreement is held here as well as in storage, so a browser that
  // refuses storage is asked once a load rather than on every press.
  const [avalancheWanted, setAvalancheWanted] = useState(() => restored?.showAvalanche ?? false)
  const [avalancheAgreedAt, setAvalancheAgreedAt] = useState(() => readAvalancheAgreement(Date.now()))
  const avalancheAgreed = avalancheAgreedAt !== null
  const showAvalanche = avalancheWanted && avalancheAgreed
  const setShowAvalanche = useCallback((on: boolean) => {
    // Checked at the press as well as at the load, since a page can stay open
    // for longer than an agreement lasts.
    if (on) setAvalancheAgreedAt((at) => (avalancheAgreementHolds(at, Date.now()) ? at : null))
    setAvalancheWanted(on)
  }, [])
  const agreeToAvalanche = useCallback(() => {
    const now = Date.now()
    writeAvalancheAgreement(now)
    setAvalancheAgreedAt(now)
  }, [])
  const declineAvalanche = useCallback(() => setAvalancheWanted(false), [])
  // The snow analysis (#446). NOAA renders each tile on request, so like the
  // radar it is the browser that fetches them, and like the radar it draws
  // nothing the ranking ever reads.
  const [showSnow, setShowSnow] = useState(() => restored?.showSnow ?? false)
  // The cloud deck on the ground (record 0435), drawn from the report's own
  // forecasts, so it asks nothing of Open-Meteo; what it fetches is the
  // ground's height, from the terrain's host.
  const [showCloud, setShowCloud] = useState(() => restored?.showCloud ?? false)
  // The forecast grid (#246), with one difference worth naming: this toggle is
  // a spend boundary. Turning it on fetches a lattice of forecasts over the
  // analyzed field, and leaving it on is standing consent for the next
  // analysis to do the same. It still changes nothing about the ranking.
  const [showGrid, setShowGrid] = useState(() => restored?.showGrid ?? false)
  // The terrain and imagery layers (#799): contour lines and shaded relief,
  // both drawn from one elevation model, and the aerial imagery. Unlike the
  // layers above they show the ground rather than a condition on it, and they
  // ask nothing of the pod: the browser fetches every tile itself.
  const [showContours, setShowContours] = useState(() => restored?.showContours ?? false)
  const [showRelief, setShowRelief] = useState(() => restored?.showRelief ?? false)
  // The slope angle shading (#799): each slope's steepness in the avalanche
  // bands, painted in the browser from the relief's own elevation.
  const [showSlope, setShowSlope] = useState(() => restored?.showSlope ?? false)
  const [showSatellite, setShowSatellite] = useState(() => restored?.showSatellite ?? false)
  // The rows' opacity sliders (records 0250 and 0446), 0 to 100, each
  // kept while its row is off so switching it back on brings the level back.
  // Presentation like the switches: no fetch follows a level, and the
  // ranking never reads one. Opened on what this browser kept (#864).
  const [layerOpacity, setLayerOpacityAll] = useState(() => stored.layerOpacity ?? DEFAULT_LAYER_OPACITY)
  // One stable setter for them all, so the menu's rows can share it.
  const setLayerOpacity = useCallback(
    (layer: OpacityLayer, level: number) =>
      setLayerOpacityAll((all) => {
        const next = clampOpacity(level)
        return all[layer] === next ? all : { ...all, [layer]: next }
      }),
    [],
  )
  // The satellite fire detections (#799), read from the pod's hourly copy of
  // NASA FIRMS for the view, the way the fire perimeters are.
  const [showFireActivity, setShowFireActivity] = useState(() => restored?.showFireActivity ?? false)
  // Whether the map stands the ground up in 3D (#799). Kept with the layers
  // because it changes what the map draws and nothing about the report, but it
  // is the map's own button rather than a Layers row: it changes how the whole
  // map is seen, where a row adds one picture to it.
  const [showTerrain, setShowTerrain] = useState(() => restored?.showTerrain ?? false)
  // Whether the forecast player is on the map. `null` means the reader has
  // not decided, and the player is then off on every device (#1079): its bar
  // is a band across the bottom of the map that every marker card has to
  // keep clear of, which on a desk with the results docked under a short map
  // shrank the cards a reader opens to read. A boolean means the reader has
  // decided, and the decision is this browser's: a link that carried it put
  // a desk reader's player on someone else's phone (#864).
  const [showPlayer, setShowPlayer] = useState<boolean | null>(() => stored.showPlayer)
  // Whether the player is on the map: the reader's decision, off until they make one.
  const playerShown = showPlayer ?? false

  // Kept whenever either changes, as the table keeps its columns. A null is
  // dropped from storage rather than stored, and levels all at their start
  // are no answer either, so a browser that never touched a slider keeps none.
  useEffect(() => {
    const moved = OPACITY_LAYERS.some((layer) => layerOpacity[layer] !== DEFAULT_LAYER_OPACITY[layer])
    writeViewPrefs({ showPlayer, layerOpacity: moved ? layerOpacity : null })
  }, [showPlayer, layerOpacity])

  return {
    showWildfires,
    setShowWildfires,
    showAreaClosures,
    setShowAreaClosures,
    showTrailClosures,
    setShowTrailClosures,
    showRadar,
    setShowRadar,
    showSmoke,
    setShowSmoke,
    showAvalanche,
    setShowAvalanche,
    avalancheWanted,
    avalancheAsking: avalancheWanted && !avalancheAgreed,
    agreeToAvalanche,
    declineAvalanche,
    showSnow,
    setShowSnow,
    showCloud,
    setShowCloud,
    showGrid,
    setShowGrid,
    showContours,
    setShowContours,
    showRelief,
    setShowRelief,
    showSlope,
    setShowSlope,
    showSatellite,
    setShowSatellite,
    layerOpacity,
    setLayerOpacity,
    showFireActivity,
    setShowFireActivity,
    showTerrain,
    setShowTerrain,
    showPlayer,
    setShowPlayer,
    playerShown,
  }
}

/** What `useMapOverlays` hands its callers: the Layers popover and the legend read it whole. */
export type MapOverlays = ReturnType<typeof useMapOverlays>
