/**
 * The Cloud deck layer on the map (record 0435): a raster of the app's own scheme,
 * `bluebird-cloud://z/x/y`, whose every tile is painted in the browser from
 * the report's cloud deck at one hour (`utils/cloudSea.ts`) against the
 * elevation tile the relief and the slope already read (`map/terrain.ts`).
 *
 * The field it paints is held here rather than in the URL: a new hour or a
 * new report bumps a version on the tile template, which MapLibre reads as a
 * new set of tiles and asks for again. A tile no destination is in reach of
 * is painted empty without asking for its elevation, so the layer fetches
 * only the ground under the field. It stops at zoom 12, the elevation's own
 * coarsest-everywhere zoom, and MapLibre stretches it past that: the deck is
 * interpolated between destinations kilometres apart, so finer ground would
 * sharpen an edge the data does not have.
 *
 * The elevation host has no tile over open ocean, so a 404 reads as sea
 * level, where a marine layer lies as it does in a valley. Any other failure
 * paints nothing: a guess at the ground's height would draw cloud on a summit
 * that stands above it.
 */
import { addProtocol } from 'maplibre-gl'
import type * as maplibregl from 'maplibre-gl'
import { type DeckPoint, cloudRaster, sampleHeights, tileInReach } from '../utils/cloudSea'
import { DEM_MAXZOOM } from '../utils/terrainSources'
import { addLayerAt } from './layerOrder'
import { type DemGrids, isNotFound, tileBitmap } from './slope'
import { MAPTERHORN_ATTRIBUTION } from './terrain'

export const CLOUD_SCHEME = 'bluebird-cloud'
const CLOUD_SOURCE = 'cloud-sea'
export const CLOUD_LAYER = 'cloud-sea'

/** The painted tile's side. Half the elevation's 512, which the deck's kilometres-wide edges never miss. */
const TILE_PX = 256

/** Zoomed out past this a tile covers a whole range and the deck is a smear across it. */
const CLOUD_MINZOOM = 6

let field: readonly DeckPoint[] = []
let served = false

const address = (url: string) => (/(\d+)\/(\d+)\/(\d+)/.exec(url) ?? []).slice(1).map(Number)

/**
 * One tile's pixels at `TILE_PX` a side, or null for one with nothing to
 * paint: out of the field's reach, or over ground whose height did not load.
 */
export async function cloudTile(
  dem: DemGrids,
  points: readonly DeckPoint[],
  z: number,
  x: number,
  y: number,
  abort: AbortController,
): Promise<Uint8ClampedArray<ArrayBuffer> | null> {
  if (points.length === 0 || !tileInReach(points, z, x, y)) return null
  let heights
  try {
    heights = sampleHeights(await dem.getDemTile(z, x, y, abort), TILE_PX)
  } catch (err) {
    if (abort.signal.aborted) throw err
    if (!isNotFound(err)) return null
    heights = { size: TILE_PX, metres: new Float32Array(TILE_PX * TILE_PX) }
  }
  return cloudRaster(points, z, x, y, heights)
}

/** Registers the scheme once, against the elevation tiles' cache. */
function serveCloudTiles(dem: DemGrids): void {
  if (served) return
  served = true
  addProtocol(CLOUD_SCHEME, async (request, abort) => {
    const [z, x, y] = address(request.url)
    const rgba = await cloudTile(dem, field, z, x, y, abort)
    return { data: await (rgba ? tileBitmap(rgba, TILE_PX, TILE_PX) : tileBitmap(new Uint8ClampedArray(4), 1, 1)) }
  })
}

export interface CloudSeaLayer {
  /**
   * The row's opacity level as 0 to 1, over the tile's own, which says whether
   * the ground stands inside the cloud or under it. Held for a layer not yet
   * added.
   */
  opacity(level: number): void
  /** The deck at the hour drawn, or null to take the layer away. */
  update(points: readonly DeckPoint[] | null): void
}

/**
 * Mounts the layer on `map`. `demTiles` is the terrain's one load of the
 * elevation (`TerrainLayers.demTiles`), which the first update waits on.
 */
export function mountCloudSea(map: maplibregl.Map, demTiles: () => Promise<DemGrids>): CloudSeaLayer {
  let version = 0
  let shown = false
  let level = 1

  const template = () => `${CLOUD_SCHEME}://{z}/{x}/{y}?v=${version}`
  function retile() {
    version += 1
    const source = map.getSource(CLOUD_SOURCE) as maplibregl.RasterTileSource | undefined
    source?.setTiles([template()])
  }
  function show() {
    if (map.getSource(CLOUD_SOURCE)) {
      retile()
      return
    }
    map.addSource(CLOUD_SOURCE, {
      type: 'raster',
      tiles: [template()],
      tileSize: 512,
      minzoom: CLOUD_MINZOOM,
      maxzoom: DEM_MAXZOOM,
      attribution: MAPTERHORN_ATTRIBUTION,
    })
    addLayerAt(map, { id: CLOUD_LAYER, type: 'raster', source: CLOUD_SOURCE, paint: { 'raster-opacity': level, 'raster-fade-duration': 0 } })
  }
  function hide() {
    if (map.getLayer(CLOUD_LAYER)) map.removeLayer(CLOUD_LAYER)
    if (map.getSource(CLOUD_SOURCE)) map.removeSource(CLOUD_SOURCE)
  }

  return {
    opacity(next) {
      level = next
      if (map.getLayer(CLOUD_LAYER)) map.setPaintProperty(CLOUD_LAYER, 'raster-opacity', level)
    },
    update(points) {
      field = points ?? []
      shown = points !== null && points.length > 0
      if (!shown) {
        hide()
        return
      }
      void demTiles()
        .then((dem) => {
          serveCloudTiles(dem)
          // Turned off while the elevation loaded.
          if (shown) show()
        })
        // `terrain.ts` says so in the console, and the next hour or the next
        // switch asks again.
        .catch(() => undefined)
    },
  }
}
