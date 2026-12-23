import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { setLabSources } from '../lab/state'
import { areaFindsNow, subscribeAreaFinds } from '../utils/areaFinds'
import { discoveryKeys } from '../utils/present'
import { rowSources, type SourceInputs } from '../utils/results/rowSources'

export interface RowSourcesInputs extends Omit<SourceInputs, 'typesKeys' | 'finds'> {
  /** The kinds ticked in the panel, and the unnamed-peaks toggle beside them. */
  destinationTypes: readonly string[]
  includeUnnamedPeaks: boolean
  /** The kinds the report on screen was searched under, or null before any. */
  analyzedTypesKey: string | null
}

/**
 * Every row's sources for the Source column (#1129), as one map by `geoKey`
 * that holds its identity until an input changes: the memoized table takes
 * it as a prop (record 0041), so a fresh map per render would redraw every
 * row. It follows `areaFinds.ts`, where each area's answers are noted as
 * they arrive, so an area joins a row's sources the moment its search
 * answers.
 */
export function useRowSources({
  csvRows,
  places,
  areas,
  areaNames,
  destinationTypes,
  includeUnnamedPeaks,
  analyzedTypesKey,
}: RowSourcesInputs): ReadonlyMap<string, readonly string[]> {
  const finds = useSyncExternalStore(subscribeAreaFinds, areaFindsNow)
  const panelTypesKey = discoveryKeys(undefined, destinationTypes, includeUnnamedPeaks).typesKey
  const out = useMemo(() => {
    const typesKeys = analyzedTypesKey === null ? [panelTypesKey] : [analyzedTypesKey, panelTypesKey]
    return rowSources({ csvRows, places, areas, areaNames, typesKeys, finds })
  }, [csvRows, places, areas, areaNames, analyzedTypesKey, panelTypesKey, finds])
  // Lab only: the chart's naming reads the sources too.
  useEffect(() => setLabSources(out), [out])
  return out
}
