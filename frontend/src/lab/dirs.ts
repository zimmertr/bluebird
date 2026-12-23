// Each ranking's direction, published by `useRankingKnobs` so a Metrics row
// can show and turn its own without the props between them. Lab only.
import { useSyncExternalStore } from 'react'
import type { MetricFamily } from '../metrics'

export type DirRow = MetricFamily | 'score'
export interface Dirs { desc: Record<DirRow, boolean>; set: (row: DirRow, desc: boolean) => void }
let dirs: Dirs | null = null
const listeners = new Set<() => void>()
export function publishDirs(next: Dirs) { dirs = next; listeners.forEach((f) => f()) }
export const useDirs = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => dirs)
