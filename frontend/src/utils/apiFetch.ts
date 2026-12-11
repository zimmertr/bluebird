import type { DestinationsRequest } from '../types'
import { isAbort } from './abort'

/**
 * The one way the browser asks Bluebird Forecast's own API a question.
 *
 * `fetch` rejects with a `TypeError` before a status is ever read when the pod
 * cannot be reached at all (DNS, offline, CORS), and the browser writes that
 * message itself: "Failed to fetch". Every call site used to carry its own
 * fetch stack and none of them translated that, so a pod nobody can reach
 * surfaced in the banner in Chrome's words rather than in ours, against the
 * rule in docs/STYLES.md that no raw exception message reaches the reader
 * (issue #381). Closing it at the primitive is what keeps the next caller from
 * reintroducing it; the linter's `one-api-door` check fails any file outside
 * this one and openMeteo.ts that reaches for `fetch` at all.
 *
 * Open-Meteo stays on its own stack in utils/openMeteo.ts. It is a different
 * service with a different error taxonomy (a quota, a model domain, a pacer),
 * and the one thing it shares with this file is the shape of the translation.
 */

/**
 * The message an unreachable API carries.
 *
 * No remedy: a network that is down cannot be helped by a suggestion, so the
 * copy states the condition and stops at the standing tail (docs/STYLES.md).
 * The product is "Bluebird Forecast" and is never shortened (#312).
 */
export const API_UNREACHABLE_MESSAGE = 'Bluebird Forecast is offline. Try again later.'

/**
 * The pod could not be reached at all, so no status was ever returned.
 *
 * Named, rather than a bare `Error`, so a caller can tell it from the errors it
 * raises itself about an answer it did get.
 */
export class ApiUnreachable extends Error {
  constructor(message: string = API_UNREACHABLE_MESSAGE) {
    super(message)
    this.name = 'ApiUnreachable'
  }
}

/**
 * How long the pod has to start answering before the request is given up as
 * unreachable (#580). Past Cloudflare's 100 s on purpose: in production the
 * edge answers a pod that is merely slow with its own 524 first, which is a
 * status the caller reads like any other, so this ends only a request that
 * gets no answer at all, such as a connection that dropped without closing or
 * a deployment with no edge in front. The slowest answer the pod gives on
 * purpose stays under it: discovery waits at most on two Overpass mirrors at
 * 25 s each and the 8 s elevation lookup, and a cold overlay on the 60 s
 * refresh deadline in `snapshot.py`.
 */
export const API_DEADLINE_MS = 110_000

/**
 * `fetch`, with an unreachable API translated and everything else untouched.
 *
 * Returns the `Response` whatever its status: a status is an answer, and what
 * a 404 or a 429 means differs per endpoint (a rate-limit flag on the overlays,
 * a refusal body on analyze, a fallback on capabilities), so the caller keeps
 * that judgement.
 *
 * The deadline covers the wait for the response to start, not the body read
 * after it: a body that fails part way would reject in the caller's own parse
 * with the browser's wording, and every answer here is small. It is a timer on
 * a controller of its own rather than `AbortSignal.timeout` composed with the
 * caller's signal, because that composition cannot be undone once the
 * response has started.
 *
 * `deadlineMs` is `API_DEADLINE_MS` unless the caller has a shorter promise
 * to keep: a call the page waits on before it can do anything (capabilities, a
 * ring's discovery) gives up sooner and asks once more (records 0342, 0343).
 */
export async function apiFetch(
  path: string,
  init?: RequestInit,
  deadlineMs: number = API_DEADLINE_MS,
): Promise<Response> {
  const controller = new AbortController()
  const caller = init?.signal ?? null
  const forward = () => controller.abort(caller?.reason)
  if (caller?.aborted) forward()
  else caller?.addEventListener('abort', forward, { once: true })
  const deadline = setTimeout(
    () => controller.abort(new DOMException('No answer from the API.', 'TimeoutError')),
    deadlineMs,
  )
  try {
    return await fetch(path, { ...init, signal: controller.signal })
  } catch (e) {
    // An abort is the user's own doing, so it passes through untranslated, as
    // does the caller's own cancel whatever the error says.
    if (caller?.aborted || isAbort(e)) throw e
    throw new ApiUnreachable()
  } finally {
    clearTimeout(deadline)
  }
}

/**
 * The `Retry-After` an answer carries, in seconds, or null.
 *
 * The overlays read it off a 503 or a 429 so a retry waits as long as the pod
 * asked (#580), and Open-Meteo's 429 reads it the same way. Only the
 * delta-seconds form, which RFC 9110 defines as digits alone: the pod and its
 * rate limiter send nothing else, and a value that is not one (`1.5`, `-5`, an
 * HTTP date) is no wait at all, so each caller falls back to its own.
 * Optional-chained, because a real Response always has headers and the
 * minimal stubs some tests answer with do not.
 */
export function retryAfterSeconds(res: Response): number | null {
  const value = res.headers?.get?.('Retry-After') ?? null
  if (value === null || !/^\d+$/.test(value.trim())) return null
  return Number(value.trim())
}

/**
 * The FeatureCollection an overlay route answers with, or the overlay's own
 * failure.
 *
 * Three overlays read their routes the same way, so the shape lives once:
 * `unavailable` for an answer that is not `ok`, `unreadable` for a body that
 * is no FeatureCollection, each the overlay's own approved sentence. A 429 is
 * this client outpacing its own address limit and a 503 a pod that has never
 * fetched from its source; both are marked `rateLimited`, because the next
 * thing to do is wait rather than ask again, and `retryAfterS` is how long the
 * pod asked for, which the overlay waits out (`map/overlays/recovery.ts`).
 */
export async function overlayFeatures<T>(res: Response, unavailable: string, unreadable: string): Promise<T> {
  if (!res.ok) {
    const err = new Error(unavailable) as OverlayFailure
    err.rateLimited = res.status === 429 || res.status === 503
    err.retryAfterS = retryAfterSeconds(res)
    throw err
  }
  const data = await res.json()
  if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new Error(unreadable)
  }
  return data as T
}

/** What a failed overlay fetch throws: the sentence, and whether and how long to wait. */
export type OverlayFailure = Error & { rateLimited?: boolean; retryAfterS?: number | null }

/**
 * `apiFetch` for a caller with nothing to say about a status: any answer that
 * is not `ok` throws, and the body comes back parsed.
 *
 * The HTTP message is deliberately bare rather than a sentence, because no
 * caller of this shows it: both swallow their failure and fall back. A caller
 * that has to *read* a status uses `apiFetch` and keeps its own handling.
 */
export async function apiJson<T>(path: string, init?: RequestInit, deadlineMs?: number): Promise<T> {
  const res = await apiFetch(path, init, deadlineMs)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as T
}

/**
 * `POST /api/destinations`, the SPA's one per-analysis server call.
 *
 * Shared because two modules make it and neither can own it: the polygon
 * discovery runs in utils/analysis/analysisPipeline.ts and the custom-list resolution in
 * utils/analysis/clientAnalyze.ts. The two read the answer differently (one parses a
 * refusal body, the other returns the rows it already holds), so only the
 * request is shared.
 */
export function postDestinations(
  body: DestinationsRequest,
  signal?: AbortSignal,
  deadlineMs?: number,
): Promise<Response> {
  return apiFetch(
    '/api/destinations',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    },
    deadlineMs,
  )
}

/**
 * How long a ring's discovery has to start answering (record 0343). The pod
 * answers it from its places table in well under a second (0.41 s at the
 * 99th percentile over 30 days, 2026-11-25), so this much is a pod or a
 * tunnel that is not answering rather than a slow search. It is the pod's own
 * discovery deadline (`DISCOVERY_DEADLINE_S` in `routes/destinations.py`, 20
 * s, which bounds a search the table cannot answer and Overpass must) plus two
 * seconds for the trip, so the browser never gives up on, and asks again
 * behind, a search the pod is still allowed to finish. With the one retry it
 * holds an Analyze for 44 s at most where 110 s held it before.
 */
export const DISCOVERY_DEADLINE_MS = 22_000

// What the edge answers when the origin did not: a bad or no answer from it
// (502), none at all within its own patience (503, 504), or no tunnel to it
// (Cloudflare's 530). Worth one more try when the body is the edge's own.
const EDGE_RETRY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504, 530])

/**
 * Whether a failure body is the pod's own: every failure it writes carries an
 * `error` object with its `code` and `retryable` (`error_codes.py`), and a
 * page the edge put in its place does not.
 */
export function isOwnError(body: unknown): boolean {
  const error = (body as { error?: { code?: unknown; retryable?: unknown } } | null)?.error
  return typeof error?.code === 'string' && typeof error?.retryable === 'boolean'
}

/**
 * `POST /api/destinations` for a ring an analysis is about to forecast
 * (record 0343): `DISCOVERY_DEADLINE_MS` to start answering, and one more
 * ask, at once, when the first got no answer at all (`ApiUnreachable`, a
 * timeout among them) or the edge answered for an origin that did not. An
 * answer the pod wrote itself is kept whatever its status: it already tried
 * what it could behind it, and a second ask would spend the same again.
 */
export async function discoverDestinations(body: DestinationsRequest, signal?: AbortSignal): Promise<Response> {
  const ask = () => postDestinations(body, signal, DISCOVERY_DEADLINE_MS)
  let res: Response
  try {
    res = await ask()
  } catch (e) {
    if (e instanceof ApiUnreachable) return ask()
    throw e
  }
  if (!EDGE_RETRY_STATUSES.has(res.status)) return res
  if (isOwnError(await res.clone().json().catch(() => null))) return res
  return ask()
}
