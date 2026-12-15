/**
 * Which forecast models the picker has selected, and which one of them ranks.
 *
 * The picker holds two facts about one set: every model the chart draws, and
 * the one among them whose numbers ARE the report. The rules that move between
 * those two facts live here rather than in `ModelPicker.tsx`, so the node test
 * project can check every case of them without a page. The picker's own suite
 * then only has to show that each gesture reaches the right rule.
 *
 * Three invariants hold over every function below, and the picker leans on all
 * three: the selected set is never empty, the ranking model is always in it,
 * and `compared` never holds the ranking model. The last one is what lets the
 * chart treat `compared` as the EXTRA lines beside the report's own.
 *
 * Order is editorial throughout. `/api/capabilities` publishes the models in
 * `MODEL_INFO`'s declaration order, which is a ranking for mountain terrain
 * rather than a sort, so the chips read in that order however they were ticked
 * — and so a link written from them means the same thing whoever built it. An
 * id the server did not publish keeps its place at the end rather than being
 * dropped, since a link naming an unknown model is still that reader's link.
 */

import { clamp } from '../numbers'
import type { WindowSource } from '../forecastWindow'

/** The one field these rules read off a published model. */
export interface OrderedModel {
  id: string
}

export interface ModelSelection {
  /** The model whose numbers rank the field. Always selected. */
  ranking: string
  /** Every other selected model, in editorial order. Never holds `ranking`. */
  compared: string[]
}

/** Where a model sits in the published order; unpublished ids sort last. */
function editorialRank(models: readonly OrderedModel[], id: string): number {
  const at = models.findIndex((m) => m.id === id)
  return at < 0 ? Number.MAX_SAFE_INTEGER : at
}

/**
 * Every selected model: the chips, left to right and top to bottom.
 *
 * **The ranking model leads**, then every compared model in editorial order.
 * The picker draws those two parts under headings of their own, so this order
 * is also the reading order, and the roving tabindex that walks the row walks
 * it in the order the eye does. Sorting the ranking model into the editorial
 * run instead put it anywhere from first to last, which is what left the
 * highlight as the only thing saying which model ranked (TJ, 2026-09-14).
 *
 * The ranking model is included, because a chip row that hid it would leave the
 * reader no way to say which model ranks now.
 */
export function selectedIds(
  models: readonly OrderedModel[],
  ranking: string,
  compared: readonly string[],
): string[] {
  const rest = [...new Set(compared)].filter((id) => id !== ranking)
  return [
    ranking,
    ...rest
      .map((id, at) => ({ id, rank: editorialRank(models, id), at }))
      .sort((a, b) => a.rank - b.rank || a.at - b.at)
      .map((entry) => entry.id),
  ]
}

/**
 * The same order, minus the ranking model: what `compare=` carries. Module
 * private, because the two rules below are its only callers and their suites,
 * with the picker's, pin the order it produces.
 */
function orderCompared(
  models: readonly OrderedModel[],
  ranking: string,
  compared: readonly string[],
): string[] {
  return selectedIds(models, ranking, compared).filter((id) => id !== ranking)
}

/**
 * Can this selection give a model up at all?
 *
 * False when one model is selected. The list can never be empty — a report has
 * to come from some model — so the last chip renders no × and its row's box is
 * disabled rather than silently doing nothing.
 */
export function canRemove(ranking: string, compared: readonly string[]): boolean {
  return compared.some((id) => id !== ranking)
}

/**
 * May THIS chip's × act?
 *
 * Not on the ranking chip: the highlight has to land somewhere, so the model
 * in force leaves by its row rather than by a button that would have to decide
 * where the ranking goes without saying so. Not on the only chip either, for
 * the reason above. The slot stays drawn in both cases — an × that came and
 * went would resize two chips every time the highlight moved — so this is what
 * separates a held slot from a control.
 */
export function chipRemovable(
  ranking: string,
  compared: readonly string[],
  id: string,
): boolean {
  return id !== ranking && canRemove(ranking, compared)
}

/**
 * Tick or untick one row, which is also what a chip's × does.
 *
 * Unticking the ranking model is the one case that moves the ranking: it passes
 * to the next chip to the right, wrapping to the first. Since the ranking model
 * leads the chips, that neighbour is the FIRST compared model in editorial
 * order — the one the reader's eye is already on when the highlight has to go
 * somewhere, and the next model the list itself would have offered.
 */
export function toggleSelected(
  models: readonly OrderedModel[],
  ranking: string,
  compared: readonly string[],
  id: string,
): ModelSelection {
  const extras = compared.filter((k) => k !== ranking)
  if (id === ranking) {
    const chips = selectedIds(models, ranking, extras)
    if (chips.length < 2) return { ranking, compared: extras }
    const at = chips.indexOf(id)
    const left = chips.filter((k) => k !== id)
    const next = left[at] ?? left[0]
    return { ranking: next, compared: left.filter((k) => k !== next) }
  }
  if (extras.includes(id)) {
    return { ranking, compared: extras.filter((k) => k !== id) }
  }
  return { ranking, compared: orderCompared(models, ranking, [...extras, id]) }
}

/**
 * Put one selected model in force: what a tap on a chip's label does.
 *
 * The model it replaces stays selected. That is the opposite of what happens
 * when a row picks a new ranking model in a list with no chips — there the
 * reader asked for a different ranking and nothing else — but here the old
 * ranking model is a chip the reader is looking at, and taking it off the chart
 * as a side effect of moving the highlight would remove something they never
 * pointed at.
 */
export function rankWith(
  models: readonly OrderedModel[],
  ranking: string,
  compared: readonly string[],
  id: string,
): ModelSelection {
  if (id === ranking) return { ranking, compared: compared.filter((k) => k !== ranking) }
  const extras = compared.filter((k) => k !== ranking && k !== id)
  return { ranking: id, compared: orderCompared(models, id, [...extras, ranking]) }
}

/** One identity for "no model compared", so a prop built from it holds still. */
const NOT_COMPARED: readonly string[] = []

/**
 * The compared models a window actually puts in play (#803, W3): none on an
 * archive window, the selection as it stands on every other.
 *
 * The archive is asked with no `models=` and answers one reanalysis whatever
 * model is named (record 0027), so every compared model would fetch the same
 * numbers and draw identical lines under different labels, for N times the
 * spend. The picker is disabled on such a window, so the selection stays as
 * the reader left it, in the link too, and comes back into play the moment the
 * window leaves the archive. Record 0236.
 */
export function comparedInPlay(compared: readonly string[], source: WindowSource | null): readonly string[] {
  return source === 'archive' ? NOT_COMPARED : compared
}

/**
 * How many models a run compares beside the ranking one, the `+2` the model
 * picker's closed field and the controls summary both say (TJ, 2026-12-11):
 * none over an archive window, where the comparison is set aside.
 */
export function comparedExtra(ranking: string, compared: readonly string[], source: WindowSource | null): number {
  return comparedInPlay(compared, source).filter((id) => id !== ranking).length
}

/**
 * Which chip holds the keyboard after the one at `removed` goes.
 *
 * The chip that slid into its place, or the last one when it was the tail.
 * Focus has to land somewhere the reader can see: left on the removed chip's
 * button it falls to the body, and the next Delete presses nothing.
 */
export function chipFocusAfterRemoval(removed: number, remaining: number): number {
  if (remaining <= 0) return 0
  return clamp(removed, 0, remaining - 1)
}
