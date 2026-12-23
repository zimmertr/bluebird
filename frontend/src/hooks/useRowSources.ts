import { useMemo, useSyncExternalStore } from 'react'
import { areaFindsVersion, subscribeAreaFinds } from '../utils/areaFinds'
import { discoveryKeys } from '../utils/present'
import { rowSources, type SourceInputs } from '../utils/results/rowSources'

export interface RowSourcesInputs extends Omit<SourceInputs, 'typesKeys'> {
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
  const finds = useSyncExternalStore(subscribeAreaFinds, areaFindsVersion)
  const panelTypesKey = discoveryKeys(undefined, destinationTypes, includeUnnamedPeaks).typesKey
  return useMemo(
    () => {
      const typesKeys = analyzedTypesKey === null ? [panelTypesKey] : [analyzedTypesKey, panelTypesKey]
      return rowSources({ csvRows, places, areas, areaNames, typesKeys })
    },
    // `finds` is the store's version, which moves when an area answers: the
    // join reads the store, so it is a dependency the callback never names.
    [csvRows, places, areas, areaNames, analyzedTypesKey, panelTypesKey, finds],
  )
}
