import { beforeEach, describe, expect, it, vi } from 'vitest'

// MapLibre needs a DOM, which node does not have. Hoisted, because `vi.mock`
// runs before the imports.
const { addProtocol } = vi.hoisted(() => ({ addProtocol: vi.fn() }))
vi.mock('maplibre-gl', () => ({ addProtocol }))

import { CLOUD_LAYER, CLOUD_SCHEME, cloudTile, mountCloudSea } from './cloudSea'
import type { DemGrids } from './slope'
import { stubMap } from '../testSupport/stubMap'

const RAINIER = { lon: -121.76, lat: 46.853, baseFt: 2000, topFt: 5000 }
// Zoom 10's tile over Rainier.
const TILE = [10, 165, 360] as const
const flat = (metres: number) => ({ width: 2, height: 2, data: new Float32Array(4).fill(metres) })
const demOf = (answer: () => Promise<ReturnType<typeof flat>>): DemGrids => ({ getDemTile: vi.fn(answer) })
const opaque = (rgba: Uint8ClampedArray | null) => Math.max(0, ...[...(rgba ?? [])].filter((_, i) => i % 4 === 3))

describe('cloudTile', () => {
  it('paints the ground under the field and asks for none out of its reach', async () => {
    const dem = demOf(async () => flat(900))
    expect(opaque(await cloudTile(dem, [RAINIER], ...TILE, new AbortController()))).toBeGreaterThan(0)
    expect(dem.getDemTile).toHaveBeenCalledTimes(1)
    expect(await cloudTile(dem, [RAINIER], 10, 200, 360, new AbortController())).toBeNull()
    expect(await cloudTile(dem, [], ...TILE, new AbortController())).toBeNull()
    expect(dem.getDemTile).toHaveBeenCalledTimes(1)
  })

  // The host has no tile over open ocean.
  it('reads a missing tile as sea level, and any other failure as nothing to paint', async () => {
    const failing = (status: number) =>
      demOf(() => Promise.reject(new Error(`Error: Bad response: ${status} for https://tiles.mapterhorn.com/10/165/360.webp`)))
    expect(opaque(await cloudTile(failing(404), [RAINIER], ...TILE, new AbortController()))).toBeGreaterThan(0)
    expect(await cloudTile(failing(500), [RAINIER], ...TILE, new AbortController())).toBeNull()
  })

  it('stops an abandoned tile', async () => {
    const abort = new AbortController()
    abort.abort()
    await expect(cloudTile(demOf(() => Promise.reject(new Error('aborted'))), [RAINIER], ...TILE, abort)).rejects.toThrow('aborted')
  })
})

describe('mountCloudSea', () => {
  beforeEach(() => {
    addProtocol.mockClear()
  })
  const settle = () => new Promise((resolve) => setTimeout(resolve))

  // Firefox leaves raw pixels unmultiplied unless it is told, and MapLibre then
  // adds a translucent tile's colour to the map whole, which drew the deck
  // white at any opacity (TJ, 2026-12-15).
  it('hands MapLibre tiles whose colour is multiplied by their alpha', async () => {
    const createImageBitmap = vi.fn(async (..._args: unknown[]) => 'bitmap')
    vi.stubGlobal('createImageBitmap', createImageBitmap)
    vi.stubGlobal(
      'ImageData',
      class {
        constructor(
          readonly data: Uint8ClampedArray,
          readonly width: number,
          readonly height: number,
        ) {}
      },
    )
    try {
      // A module of its own, since the scheme is registered once for the page.
      vi.resetModules()
      const fresh = await import('./cloudSea')
      const layer = fresh.mountCloudSea(stubMap({ layers: [] }).map, async () => demOf(async () => flat(900)))
      layer.update([RAINIER])
      await settle()
      const load = addProtocol.mock.calls[0][1] as (r: { url: string }, a: AbortController) => Promise<{ data: unknown }>
      for (const at of ['10/165/360', '10/200/360']) {
        expect(await load({ url: `${CLOUD_SCHEME}://${at}?v=0` }, new AbortController())).toEqual({ data: 'bitmap' })
      }
      expect(createImageBitmap.mock.calls.map((c) => [(c[0] as ImageData).width, c[1]])).toEqual([
        [256, { premultiplyAlpha: 'premultiply' }],
        [1, { premultiplyAlpha: 'premultiply' }],
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('loads no elevation and adds no layer until it is handed a field', async () => {
    const stub = stubMap({ layers: ['forecast-grid-fill'] })
    const demTiles = vi.fn(async () => demOf(async () => flat(900)))
    const layer = mountCloudSea(stub.map, demTiles)
    layer.update(null)
    layer.update([])
    await settle()
    expect(demTiles).not.toHaveBeenCalled()
    expect(stub.stack).toEqual(['forecast-grid-fill'])

    layer.update([RAINIER])
    await settle()
    expect(stub.stack).toEqual([CLOUD_LAYER, 'forecast-grid-fill'])
    expect(addProtocol.mock.calls.map((c) => c[0])).toEqual([CLOUD_SCHEME])
    layer.update(null)
    expect(stub.stack).toEqual(['forecast-grid-fill'])
  })

  // The row's slider (record 0446): held until the layer is there, then paint
  // on the tiles it has.
  it('draws at the level it was last given, before or after it is added', async () => {
    const stub = stubMap({ layers: [] })
    const layer = mountCloudSea(stub.map, async () => demOf(async () => flat(900)))
    layer.opacity(0.5)
    layer.update([RAINIER])
    await settle()
    expect(stub.paint[CLOUD_LAYER]['raster-opacity']).toBe(0.5)
    const source = { ...stub.sources }
    layer.opacity(0.8)
    expect(stub.paint[CLOUD_LAYER]['raster-opacity']).toBe(0.8)
    expect(stub.sources).toEqual(source)
  })

  it('stays off when it is switched off while the elevation loads', async () => {
    const stub = stubMap({ layers: [] })
    const layer = mountCloudSea(stub.map, async () => demOf(async () => flat(900)))
    layer.update([RAINIER])
    layer.update(null)
    await settle()
    expect(stub.stack).toEqual([])
  })
})
