// Fifteen layouts of the whole Summary, each drawn from the report's real rows.
import { type CSSProperties, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { DestinationResult } from '../types'
import type { ResultsSummaryProps } from '../components/ResultsSummary'
import PickWarning from '../components/PickWarning'
import { SCORE_SCALE, cellStyle, colorOnScale, scaleFor, scoreBadgeInk } from '../utils/colors'
import { geoKey } from '../utils/points'
import { dangerSections } from '../utils/results/pickDangers'
import { type LabHour, type LabRow, type SummaryPart, labDays, labFacts, labRows, labSky, paragraphOf } from '../utils/results/resultsSummary'
import { type Axis, useLab, useLead } from './state'
import LabLead from './LabLead'

const PATHS: Record<string, ReactNode> = {
  day: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  top: <path d="M2 20 9 7l4 7 2-3 7 9z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
  moon: <path d="M20 14A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10z" />,
  cloud: <path d="M7 19a5 5 0 0 1-.5-10 6 6 0 0 1 11.3 1.5A4.300 4.300 0 0 1 17.500 19z" />,
  rain: <path d="M7 15a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 18 7.500 3.800 3.800 0 0 1 17.500 15zM8 18l-1 3M13 18l-1 3M18 18l-1 3" />,
  snow: <path d="M7 14a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 18 6.500 3.800 3.800 0 0 1 17.500 14zM7 18h.01M12 18h.01M17 18h.01M9.500 21h.01M14.500 21h.01" />,
  wind: <path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6" />,
  temp: <path d="M14 14V5a2 2 0 0 0-4 0v9a4.500 4.500 0 1 0 4 0z" />,
  problem: <path d="M12 3 2 21h20zM12 10v5M12 18v.5" />,
  freeze: <path d="M12 2v20M4 7l16 10M20 7 4 17M9 4l3 3 3-3M9 20l3-3 3 3" />,
}
const Icon = ({ of }: { of: string }) => (
  <svg viewBox="0 0 24 24" className="s-icon" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[of]}</svg>
)
const weatherIcon = (h: Pick<LabHour, 'precip' | 'snow' | 'sky' | 'lit'>) =>
  (h.precip ?? 0) >= 0.004 ? (h.snow ? 'snow' : 'rain') : h.sky !== null && h.sky >= 2 ? 'cloud' : h.lit ? 'sun' : 'moon'

const round = (v: number) => String(Math.round(v) || 0).replace('-', '\u2212')
const dayKeyOf = (ms: number) => new Date(ms).toDateString()
const weekday = (ms: number) => new Date(ms).toLocaleDateString([], { weekday: 'short' })
const dayLong = (ms: number) => new Date(ms).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
const dayMonth = (ms: number) => new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' })
const hourShort = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric' }).replace(/\s/g, '\u00a0')
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)
const fill = (score: number): CSSProperties => ({ background: colorOnScale(score, SCORE_SCALE), color: scoreBadgeInk(score) })

interface Day { ms: number; key: string; score: number; best: boolean; temp: number | null; wind: number | null; icon: string; hours: LabHour[] }
/** One destination's days: the average daylight hour of each. */
function daysOf(row: LabRow): Day[] {
  const days = new Map<string, LabHour[]>()
  for (const h of row.hours) days.set(dayKeyOf(h.ms), [...(days.get(dayKeyOf(h.ms)) ?? []), h])
  return [...days].flatMap(([key, hours]) => {
    const lit = hours.filter((h) => h.lit && h.score !== null)
    if (lit.length === 0) return []
    const icons = lit.map(weatherIcon)
    return [{
      ms: lit[0].ms, key, hours, best: lit.some((h) => h.best), score: Math.round(avg(lit.map((h) => h.score!))!),
      temp: avg(lit.flatMap((h) => h.temp ?? [])), wind: avg(lit.flatMap((h) => h.wind ?? [])),
      icon: icons.sort((a, b) => icons.filter((x) => x === b).length - icons.filter((x) => x === a).length)[0],
    }]
  })
}
function sentencesOf(lead: readonly SummaryPart[]): SummaryPart[][] {
  const out: SummaryPart[][] = [[]]
  for (const part of lead) {
    const last = out[out.length - 1]
    if (typeof part !== 'string') { last.push(part); continue }
    const before = last[last.length - 1]
    if (/^\s/.test(part) && typeof before === 'string' && before.endsWith('.')) out.push([])
    part.split(/(?<=\.)\s+(?=[A-Z]|$)/).forEach((text, i) => {
      if (i > 0) out.push([])
      if (text.trim() !== '') out[out.length - 1].push(text)
    })
  }
  return out.filter((s) => s.length > 0)
}
const AXES: Record<Axis, { name: string; unit: string; of: (r: LabRow) => number | null }> = {
  temp: { name: 'Temperature', unit: '°F', of: (r) => r.temp },
  wind: { name: 'Wind', unit: 'mph', of: (r) => r.wind },
  elevation: { name: 'Elevation', unit: 'ft', of: (r) => r.elevation },
  freeze: { name: 'Freezing level', unit: 'ft', of: (r) => r.freeze },
  depth: { name: 'Snow on the ground', unit: 'in', of: (r) => r.depth },
  score: { name: 'Bluebird score', unit: '', of: (r) => r.row.score ?? null },
}
const printed = (v: number | null, unit: string) => (v === null ? 'N/A' : `${Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : round(v)}${unit ? `\u00a0${unit}` : ''}`)

export default function Layouts(props: ResultsSummaryProps) {
  const { results, field, times, sortBy, sortDesc, byScore, over, emptyReason, fireWarnings, closureWarnings, avalancheRatings, onRemove, onFocusResult, phone: sheet } = props
  const k = useLab()
  const l = useLead()
  const [nowMs] = useState(() => Date.now())
  const root = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setWidth(el.clientWidth)
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const desk = width >= 896
  const inputs = useMemo(() => ({ rows: results, field, times, sortBy, sortDesc, byScore, over, nowMs }), [results, field, times, sortBy, sortDesc, byScore, over, nowMs])
  const { lead, notes } = useMemo(() => paragraphOf(inputs), [inputs])
  const facts = useMemo(() => labFacts(inputs), [inputs])
  const typical = useMemo(() => labDays(inputs), [inputs])
  const all = useMemo(() => labRows(inputs), [inputs])
  const perRow = useMemo(() => new Map(all.map((r) => [r, daysOf(r)])), [all])
  const [at, setAt] = useState(0)
  const [layout, setLayout] = useState(k.layout)
  if (layout !== k.layout) { setLayout(k.layout); setAt(0) }
  const shown = all.slice(0, desk ? k.count : k.countPhone)
  const picked = Math.min(at, Math.max(0, shown.length - 1))
  const sel = shown[picked]
  if (results.length === 0) return <div ref={root} className="S s-empty">{emptyReason}</div>

  // The pieces every layout is built from.
  const warningsOf = (r: LabRow) => dangerSections(geoKey(r.row.latitude, r.row.longitude), { fireWarnings, closureWarnings, avalancheRatings }, nowMs).filter((s) => s.warning)
  const name = (row: DestinationResult) => <span data-key={geoKey(row.latitude, row.longitude)} className="group"><button type="button" className="s-name" onClick={() => onFocusResult(row)}>{row.name}</button></span>
  const height = (r: LabRow) => (k.elevation && r.elevation !== null ? <span className="s-soft s-elev">{Math.round(r.elevation).toLocaleString()} ft</span> : null)
  const score = (r: LabRow, size = k.scoreSize) => {
    if (!k.score || r.value === '') return null
    const n = r.row.score ?? 0
    const metric = scaleFor(sortBy, over !== 'window')
    const raw = r.row[sortBy]
    const own = byScore ? fill(n) : metric && raw != null ? (({ backgroundColor, color }) => ({ background: backgroundColor, color }))(cellStyle(Number(raw), metric)) : {}
    const style = { '--n': `${byScore ? size : Math.min(size, 24)}px` } as CSSProperties
    if (k.scoreStyle === 'ring' && byScore) {
      return (
        <span className="s-ring" style={style}>
          <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" className="s-ring-empty" /><circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray={`${n} 100`} stroke={colorOnScale(n, SCORE_SCALE)} /></svg>
          <b>{r.value}</b>
        </span>
      )
    }
    if (k.scoreStyle === 'plain') return <b className="s-plain" style={style}>{r.value}</b>
    if (k.scoreStyle === 'dot') return <span className="s-dot" style={style}><i style={own} /><b>{r.value}</b></span>
    return <span className="s-badge" style={{ ...style, ...own }}>{r.value}</span>
  }
  const when = (r: LabRow, quiet = false) => (k.window && r.when !== null ? <span className={quiet ? 's-soft' : 's-when'}>{r.when}</span> : null)
  const words = (r: LabRow) => (k.weather || k.ground ? <p className="s-words">{[k.weather && r.weather, k.ground && r.ground].filter(Boolean).join(' ')}</p> : null)
  const warns = (r: LabRow) => {
    const list = k.warnings ? warningsOf(r) : []
    return list.length > 0 ? <span className="s-warns">{list.map((w) => <PickWarning key={w.kind} name={r.row.name} warning={w} alone={false} sheet={sheet} />)}</span> : null
  }
  const metrics = (r: LabRow) => (k.metrics ? (
    <ul className="s-metrics">
      {r.sky !== null && <li><Icon of={r.sky <= 1 ? 'sun' : 'cloud'} />{labSky(r.sky)}</li>}
      {r.temp !== null && <li><Icon of="temp" />{round(r.temp)} °F</li>}
      {r.wind !== null && <li><Icon of="wind" />{round(r.wind)} mph</li>}
      {r.newSnow !== null && r.newSnow >= 0.05 ? <li><Icon of="snow" />{r.newSnow.toFixed(1)} in</li> : r.precip !== null && <li><Icon of="rain" />{r.precip < 0.0005 ? 'Dry' : `${r.precip.toFixed(2)} in/hr`}</li>}
    </ul>
  ) : null)
  const drop = (r: LabRow) => (k.remove ? <button type="button" className="s-btn s-x" aria-label={`Remove ${r.row.name}`} onClick={() => onRemove(r.row)}>×</button> : null)
  const bars = (r: LabRow, tall = 56, always = false) => {
    if (!k.bars && !always) return null
    const days = perRow.get(r) ?? []
    return (
      <div className={`s-bars s-${k.barStyle}`} style={{ '--tall': `${tall}px` } as CSSProperties} aria-hidden="true">
        {days.map((d) => {
          const lit = d.hours.filter((h) => h.lit && h.score !== null)
          return (
            <div key={d.key} style={{ flexGrow: lit.length }}>
              <div className="s-hours">
                {k.barStyle === 'line'
                  ? <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points={lit.map((h, i) => `${(i / Math.max(1, lit.length - 1)) * 100},${100 - h.score!}`).join(' ')} style={{ stroke: colorOnScale(d.score, SCORE_SCALE), opacity: d.best ? 1 : 0.5 }} /></svg>
                  : lit.map((h) => <i key={h.ms} style={{ height: k.barStyle === 'blocks' ? '100%' : `${Math.max(4, h.score!)}%`, background: colorOnScale(h.score!, SCORE_SCALE), opacity: h.best ? 1 : 0.4 }} />)}
              </div>
              <span className={d.best ? 's-on-day' : ''}>{weekday(d.ms)}</span>
            </div>
          )
        })}
      </div>
    )
  }

  // The overall summary, in the words the report already has.
  const word = k.word && k.wordText !== '' ? <><span className={`s-word s-word-${k.wordStyle}`}>{k.wordText}</span>{' '}</> : null
  const problem = facts.facts.find((f) => f.key === 'problem')
  const weatherFact = facts.facts.find((f) => f.key === 'weather')
  const part = (p: SummaryPart, i: number) => (typeof p === 'string' ? <span key={i}>{p}</span> : <span key={i}>{name(p.row)}</span>)
  const first = sentencesOf(lead)
  const brief = facts.row && facts.facts.some((f) => f.key === 'day')
    ? <>{facts.headline}. {name(facts.row)} scores highest at {facts.score}.{problem && ` ${problem.value}${problem.sub ? ` from ${problem.sub}` : ''}.`}</>
    : <>{first.slice(0, 2).map((s, i) => <span key={i}>{i > 0 && ' '}{s.map(part)}</span>)}</>
  const rest = first.filter((s) => !s.some((p) => typeof p === 'string' && /is the best day|varies by destination/.test(p)))
  // The summary is the first lab's design; the story's first page keeps its own words.
  const overall = k.overall === 'none' || lead.length === 0 ? null : (
    <LabLead knobs={l.place === 'side' || l.place === 'card' ? { ...l, place: 'above' } : l} desk={desk} lead={lead} inputs={inputs} name={name} />
  )
  void (
    <div className="s-overall">
      {k.overall === 'headline' ? (
        <><h3>{word}{facts.headline || first[0]?.map(part)}</h3>{rest.length > 0 && <p>{rest.map((s, i) => <span key={i}>{i > 0 && ' '}{s.map(part)}</span>)}</p>}</>
      ) : <p>{word}{k.overall === 'short' ? brief : lead.map(part)}</p>}
    </div>
  )
  const week = (cls = '') => (
    <div className={`s-week ${cls}`}>
      {typical.map((d) => {
        const top = d.score === Math.max(...typical.map((x) => x.score))
        return <div key={d.ms} className={top ? `s-best-${k.bestMark}` : ''}><b style={fill(d.score)}>{d.score}</b><span>{weekday(d.ms)}</span></div>
      })}
    </div>
  )
  const step = (by: number) => setAt(Math.max(0, Math.min(shown.length - 1 + (k.layout === 'story' ? 1 : 0), at + by)))
  const arrows = (text: string, last = shown.length - 1) => (
    <div className="s-pager">
      <button type="button" className="s-btn" aria-label="Previous" disabled={at <= 0} onClick={() => step(-1)}>‹</button>
      <span>{text}</span>
      <button type="button" className="s-btn" aria-label="Next" disabled={at >= last} onClick={() => step(1)}>›</button>
    </div>
  )

  const body = (): ReactNode => {
    switch (k.layout) {
      case 'pick':
        return (
          <div className="s-split">
            <article className="s-box s-main s-hero">
              <header><div><h3>{name(sel.row)}</h3>{when(sel)} {height(sel)} {warns(sel)}</div>{score(sel)}{drop(sel)}</header>
              {bars(sel, desk ? 130 : 64)}
              {metrics(sel)}
              {words(sel)}
            </article>
            <ol className="s-list" aria-label="Next best">
              {shown.map((r, i) => i !== picked && (
                <li key={i} className="s-box"><button type="button" className="s-swap" onClick={() => setAt(i)}><span className="s-rank">{i + 1}</span><span className="s-two"><b>{r.row.name}</b>{when(r, true)}</span>{score(r, 18)}</button></li>
              ))}
            </ol>
          </div>
        )
      case 'days':
        return (
          <ol className="s-days">
            {typical.map((d) => {
              const there = all.flatMap((r) => { const day = perRow.get(r)?.find((x) => x.key === dayKeyOf(d.ms)); return day ? [{ r, day }] : [] }).sort((a, b) => b.day.score - a.day.score)
              const top = d.score === Math.max(...typical.map((x) => x.score))
              const lead = there[0]?.day
              return (
                <li key={d.ms} className={`s-box ${top ? `s-best-${k.bestMark}` : ''}`}>
                  <header><div><h4>{weekday(d.ms)}</h4><span className="s-soft">{dayMonth(d.ms)}</span></div>{k.score && <span className="s-badge" style={{ ...fill(d.score), '--n': '22px' } as CSSProperties}>{d.score}</span>}</header>
                  {k.metrics && lead && <p className="s-day-weather"><Icon of={lead.icon} /> {lead.temp !== null && `${round(lead.temp)} °F`} <Icon of="wind" /> {lead.wind !== null && `${round(lead.wind)} mph`}</p>}
                  <ol>{there.slice(0, k.perDay).map(({ r, day }) => <li key={geoKey(r.row.latitude, r.row.longitude)}>{name(r.row)}<b style={{ color: 'inherit' }}><i className="s-pip" style={{ background: colorOnScale(day.score, SCORE_SCALE) }} />{day.score}</b></li>)}</ol>
                </li>
              )
            })}
          </ol>
        )
      case 'timeline': {
        const hours = all[0].hours.filter((h) => typical.some((d) => dayKeyOf(d.ms) === dayKeyOf(h.ms)))
        const from = hours[0].ms, span = hours[hours.length - 1].ms + 3_600_000 - from
        const x = (ms: number) => ((ms - from) / span) * 100
        return (
          <div className="s-time">
            <div className="s-time-row s-time-head"><span /><div className="s-track">{typical.map((d) => { const s = new Date(d.ms); s.setHours(0, 0, 0, 0); return <span key={d.ms} style={{ left: `${Math.max(0, x(s.getTime()))}%` }}>{weekday(d.ms)} {desk && dayMonth(d.ms)}</span> })}</div><span /></div>
            {shown.map((r) => {
              const best = r.hours.filter((h) => h.best)
              return (
                <div key={geoKey(r.row.latitude, r.row.longitude)} className="s-time-row s-box">
                  <div className="s-time-name">{name(r.row)} {height(r)} {warns(r)}</div>
                  <div className="s-track">
                    {typical.slice(1).map((d) => { const s = new Date(d.ms); s.setHours(0, 0, 0, 0); return <u key={d.ms} style={{ left: `${x(s.getTime())}%` }} /> })}
                    {r.hours.filter((h) => h.lit && h.score !== null && h.ms >= from).map((h) => <i key={h.ms} style={{ left: `${x(h.ms)}%`, width: `${(3_600_000 / span) * 100 + 0.05}%`, height: k.barStyle === 'blocks' ? '100%' : `${Math.max(8, h.score!)}%`, background: colorOnScale(h.score!, SCORE_SCALE), opacity: h.best ? 1 : 0.45 }} />)}
                    {best.length > 0 && <em className={`s-window s-best-${k.bestMark}`} style={{ left: `${x(best[0].ms)}%`, width: `${x(best[best.length - 1].ms + 3_600_000) - x(best[0].ms)}%` }} />}
                  </div>
                  <div className="s-time-end">{score(r, 18)}{desk && when(r, true)}{drop(r)}</div>
                </div>
              )
            })}
          </div>
        )
      }
      case 'grid':
        return (
          <div className="s-scroll"><table className="s-grid">
            <thead><tr><th scope="col"><span className="sr-only">Destination</span></th>{typical.map((d) => <th key={d.ms} scope="col">{weekday(d.ms)}{desk && <span className="s-soft"> {dayMonth(d.ms)}</span>}</th>)}{k.warnings && desk && <th scope="col">Warnings</th>}</tr></thead>
            <tbody>
              <tr className="s-grid-all"><th scope="row">{l.word && l.wordText !== '' ? l.wordText.replace(/:$/, '') : 'Most destinations'}</th>{typical.map((d) => <td key={d.ms}><span style={fill(d.score)} className={d.score === Math.max(...typical.map((t) => t.score)) ? `s-best-${k.bestMark}` : ''}>{d.score}</span></td>)}{k.warnings && desk && <td />}</tr>
              {shown.map((r) => (
                <tr key={geoKey(r.row.latitude, r.row.longitude)}>
                  <th scope="row">{name(r.row)} {height(r)}{drop(r)}</th>
                  {typical.map((d) => { const day = perRow.get(r)?.find((x) => x.key === dayKeyOf(d.ms)); return <td key={d.ms}>{day && <span style={fill(day.score)} className={day.best ? `s-best-${k.bestMark}` : ''}>{day.score}</span>}</td> })}
                  {k.warnings && desk && <td>{warns(r)}</td>}
                </tr>
              ))}
            </tbody>
          </table></div>
        )
      case 'brief':
        return (
          <div className="s-brief">
            {shown.map((r) => (
              <section key={geoKey(r.row.latitude, r.row.longitude)} className="s-box">
                <h4>{score(r, 15)} {name(r.row)} {height(r)}</h4>
                <p>{k.window && r.when !== null && <><b>{r.when}.</b> </>}{[k.weather && r.weather, k.ground && r.ground].filter(Boolean).join(' ')}</p>
                {warns(r)}
              </section>
            ))}
          </div>
        )
      case 'groups': {
        const groups = [['Good', (n: number) => n >= k.goodAt], ['Fair', (n: number) => n < k.goodAt && n >= k.fairAt], ['Poor', (n: number) => n < k.fairAt]] as const
        const why = (r: LabRow) => {
          const cost = r.cost ? (Object.entries(r.cost) as [string, number][]).sort((a, b) => b[1] - a[1])[0] : null
          if (!cost || cost[1] < 5) return 'Nothing against it'
          return { visibility: labSky(r.sky), wind: `Wind at ${printed(r.wind, 'mph')}`, temperature: printed(r.temp, '°F'), precipitation: (r.newSnow ?? 0) > 0 ? 'Snow' : 'Rain', air: `AQI ${printed(r.aqi, '')}` }[cost[0]] ?? ''
        }
        return (
          <div className="s-groups">
            {groups.map(([title, test], g) => {
              const rows = shown.filter((r) => test(r.row.score ?? 0))
              return (
                <section key={title} className="s-box">
                  <header><i className="s-pip" style={{ background: colorOnScale([90, 55, 15][g], SCORE_SCALE) }} /><h4>{title}</h4><span className="s-soft">{rows.length}</span></header>
                  <ul>{rows.map((r) => <li key={geoKey(r.row.latitude, r.row.longitude)}>{score(r, 15)}<span className="s-two">{name(r.row)}<span className="s-soft">{[k.window && r.when, k.weather && why(r)].filter(Boolean).join(', ')}</span></span>{warns(r)}{drop(r)}</li>)}</ul>
                  {rows.length === 0 && <p className="s-soft">None</p>}
                </section>
              )
            })}
          </div>
        )
      }
      case 'compare': {
        const lines: [string, (r: LabRow) => ReactNode, ((r: LabRow) => number | null)?][] = [
          ['Score', (r) => score(r, 18), (r) => r.row.score ?? null],
          ...(k.window ? [['Best window', (r: LabRow) => r.when] as [string, (r: LabRow) => ReactNode]] : []),
          ['Sky', (r) => labSky(r.sky), (r) => (r.sky === null ? null : -r.sky)],
          ['Temperature', (r) => printed(r.temp, '°F'), (r) => (r.temp === null ? null : -Math.abs(r.temp - 60))],
          ['Wind', (r) => printed(r.wind, 'mph'), (r) => (r.wind === null ? null : -r.wind)],
          ['Rain or snow', (r) => ((r.precip ?? 0) < 0.0005 ? 'Dry' : `${r.precip!.toFixed(2)} in/hr`), (r) => (r.precip === null ? null : -r.precip)],
          ...(k.ground ? [['Freezing level', (r: LabRow) => printed(r.freeze, 'ft')], ['Snow on the ground', (r: LabRow) => printed(r.depth, 'in')]] as [string, (r: LabRow) => ReactNode][] : []),
          ...(k.elevation ? [['Elevation', (r: LabRow) => printed(r.elevation, 'ft')] as [string, (r: LabRow) => ReactNode]] : []),
          ...(k.warnings && shown.some((r) => warningsOf(r).length > 0) ? [['Warnings', (r: LabRow) => warns(r) ?? 'None'] as [string, (r: LabRow) => ReactNode]] : []),
        ]
        return (
          <div className="s-scroll"><table className="s-compare">
            <thead><tr><td />{shown.map((r) => <th key={geoKey(r.row.latitude, r.row.longitude)} scope="col">{name(r.row)}{drop(r)}</th>)}</tr></thead>
            <tbody>{lines.map(([title, cell, rank]) => {
              const values = rank ? shown.map(rank) : []
              const top = Math.max(...values.flatMap((v) => v ?? []))
              // Only where they differ: a row of ticks on equal values says nothing.
              const apart = values.some((v) => v !== null && Math.abs(v - top) > 0.5)
              return <tr key={title}><th scope="row">{title}</th>{shown.map((r, i) => <td key={i} className={rank && apart && values[i] !== null && Math.round(values[i]!) === Math.round(top) ? `s-best-${k.bestMark}` : ''}>{cell(r)}</td>)}</tr>
            })}</tbody>
          </table></div>
        )
      }
      case 'skyline': {
        const peaks = shown.filter((r) => r.elevation !== null)
        const high = Math.max(...peaks.map((r) => r.elevation!)) * 1.08, low = Math.min(...peaks.map((r) => r.elevation!)) * 0.55
        const freeze = avg(peaks.flatMap((r) => r.freeze ?? []))
        const y = (ft: number) => Math.max(0, Math.min(100, ((ft - low) / (high - low)) * 100))
        const chosen = peaks[Math.min(at, peaks.length - 1)]
        if (!chosen) return null
        return (
          <div className="s-skyline">
            <div className="s-scene" role="group" aria-label="Destinations by elevation">
              {peaks.map((r, i) => (
                <button key={i} type="button" aria-pressed={r === chosen} aria-label={`${r.row.name}, ${Math.round(r.elevation!).toLocaleString()} ft`} onClick={() => setAt(i)} style={{ '--h': `${y(r.elevation!)}%`, '--hue': colorOnScale(r.row.score ?? 0, SCORE_SCALE) } as CSSProperties}>
                  <span><b>{r.value}</b><em>{r.row.name}</em>{desk && <small>{Math.round(r.elevation!).toLocaleString()} ft</small>}</span>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0 63 20 72 30 84 58 100 100H0L14 64 26 40 38 22z" /><path className="s-cap" d="M50 0 63 20 57 17 52 25 45 16 38 22z" /></svg>
                </button>
              ))}
              {freeze !== null && <div className="s-freeze" style={{ bottom: `calc((100% - 62px) * ${y(freeze) / 100})` }}><span>{freeze < low ? 'Freezing level under all of this, ' : 'Freezing level '}{Math.round(freeze / 100) * 100} ft</span></div>}
            </div>
            <div className="s-detail s-box"><h4>{name(chosen.row)} {height(chosen)}</h4>{score(chosen, 18)}{when(chosen)}{warns(chosen)}{metrics(chosen)}{words(chosen)}</div>
          </div>
        )
      }
      case 'weather': {
        const day = perRow.get(sel)?.find((d) => d.best) ?? perRow.get(sel)?.[0]
        const hours = day?.hours.filter((h) => h.lit || h.best) ?? []
        return (
          <div className="s-app">
            <div className="s-tabs" role="group" aria-label="Destinations">{shown.map((r, i) => <button key={i} type="button" aria-pressed={i === picked} onClick={() => setAt(i)}>{r.row.name} <b>{r.value}</b></button>)}</div>
            <div className="s-app-body">
              <section className="s-now">
                <h3>{name(sel.row)}</h3>
                <div className="s-huge">{sel.temp === null ? '' : `${round(sel.temp)}°`}</div>
                <p>{labSky(sel.sky)}{when(sel) && <><br />{when(sel)}</>}</p>
                <div className="s-inline">{score(sel)}{warns(sel)}</div>
              </section>
              <div className="s-app-side">
                {k.bars && <section className="s-box"><h4>{day ? dayLong(day.ms) : ''}</h4><div className="s-hourly">{hours.map((h) => <div key={h.ms} className={h.best ? 's-in' : ''}><span>{hourShort(h.ms)}</span><Icon of={weatherIcon(h)} /><b>{h.temp === null ? '' : `${round(h.temp)}°`}</b><i style={{ background: colorOnScale(h.score ?? 0, SCORE_SCALE) }} /></div>)}</div></section>}
                <section className="s-box s-daily">{(perRow.get(sel) ?? []).map((d) => <div key={d.key} className={d.best ? `s-best-${k.bestMark}` : ''}><b>{weekday(d.ms)}</b><Icon of={d.icon} /><span>{d.temp === null ? '' : `${round(d.temp)}°`}</span><span className="s-soft">{d.wind === null ? '' : `${round(d.wind)} mph`}</span><em style={fill(d.score)}>{d.score}</em></div>)}</section>
                {(k.metrics || k.weather) && <section>{metrics(sel)}{words(sel)}</section>}
              </div>
            </div>
          </div>
        )
      }
      case 'questions': {
        const warned = all.filter((r) => warningsOf(r).length > 0)
        return (
          <div className="s-questions">
            <section className="s-box s-main"><h3>When should I go?</h3><p className="s-answer">{facts.bestMs === null ? facts.headline : dayLong(facts.bestMs)}</p>{week()}</section>
            <section className="s-box"><h3>Where is best?</h3><ol>{shown.map((r) => <li key={geoKey(r.row.latitude, r.row.longitude)}>{score(r, 18)}<span className="s-two">{name(r.row)}{when(r, true)}</span></li>)}</ol></section>
            <section className="s-box"><h3>What will it be like?</h3><p className="s-answer">{all[0].weather || facts.headline}</p>{metrics(all[0])}</section>
            <section className="s-box"><h3>What should I watch for?</h3>
              <p className="s-answer">{problem ? <span className="s-problem">{problem.value}{problem.sub ? ` from ${problem.sub}` : ''}</span> : 'Nothing most of them share'}</p>
              {k.warnings && <p>{warned.length === 0 ? 'No warnings near any of them.' : `${warned.length} of ${all.length} have a warning nearby.`} {warned[0] && warns(warned[0])}</p>}
            </section>
          </div>
        )
      }
      case 'board':
        return (
          <ol className="s-board">
            {shown.map((r, i) => (
              <li key={geoKey(r.row.latitude, r.row.longitude)} className="s-box">
                <span className="s-rank">{i + 1}</span>
                <div className="s-board-name">{name(r.row)} {height(r)} {warns(r)}</div>
                <div className="s-meter"><i style={{ width: `${byScore ? r.row.score ?? 0 : 100 - (i / Math.max(1, all.length - 1)) * 80}%`, ...fill(r.row.score ?? 0) }}><b>{r.value}</b></i></div>
                <div className="s-board-end">{when(r)}{k.weather && <span className="s-soft">{r.weather}</span>}{metrics(r)}</div>
                {drop(r)}
              </li>
            ))}
          </ol>
        )
      case 'scatter': {
        const ax = AXES[k.xAxis], ay = AXES[k.yAxis]
        const pts = shown.flatMap((r, i) => { const x = ax.of(r), y = ay.of(r); return x === null || y === null ? [] : [{ r, i, x, y }] })
        const range = (v: number[]) => { const lo = Math.min(...v), hi = Math.max(...v), pad = Math.max(1, (hi - lo) * 0.12); return [lo - pad, hi + pad] }
        const [x0, x1] = range(pts.map((p) => p.x)), [y0, y1] = range(pts.map((p) => p.y))
        return (
          <div className="s-split">
            <div className="s-plot s-box">
              <span className="s-ylabel">{ay.name}{ay.unit && `, ${ay.unit}`}</span>
              <div className="s-area">
                {[0.25, 0.5, 0.75].map((t) => <span key={t} className="s-tick" style={{ bottom: `${t * 100}%` }}><small>{printed(y0 + (y1 - y0) * t, '')}</small></span>)}
                {pts.map(({ r, i, x, y }) => <button key={i} type="button" aria-pressed={i === picked} aria-label={`${r.row.name}, ${r.value}`} onClick={() => setAt(i)} style={{ left: `${((x - x0) / (x1 - x0)) * 100}%`, bottom: `${((y - y0) / (y1 - y0)) * 100}%`, ...fill(r.row.score ?? 0) }}>{r.row.score}</button>)}
              </div>
              <div className="s-xlabel"><span>{printed(x0, '')}</span><span>{ax.name}{ax.unit && `, ${ax.unit}`}</span><span>{printed(x1, '')}</span></div>
            </div>
            <article className="s-box s-main s-hero"><header><div><h3>{name(sel.row)}</h3>{when(sel)} {height(sel)} {warns(sel)}</div>{score(sel)}</header>{bars(sel, desk ? 110 : 36)}{metrics(sel)}{words(sel)}</article>
          </div>
        )
      }
      case 'story': {
        const page = Math.min(at, shown.length)
        const r = shown[page - 1]
        return (
          <div className="s-story">
            <div className="s-steps" aria-hidden="true">{Array.from({ length: shown.length + 1 }, (_, i) => <i key={i} className={i <= page ? 's-done' : ''} />)}</div>
            {page === 0 || !r ? (
              <section className="s-story-all"><div><h3>{facts.headline || 'The forecast'}</h3><p>{rest.map((s, i) => <span key={i}>{i > 0 && ' '}{s.map(part)}</span>)}</p></div>{typical.length > 1 && week('s-week-big')}</section>
            ) : (
              <section className="s-story-one"><div>{score(r)}</div><div><h3>{name(r.row)}</h3><p>{when(r)} {height(r)} {warns(r)}</p>{words(r)}{metrics(r)}{bars(r, desk ? 80 : 60)}</div>{drop(r)}</section>
            )}
            {arrows(page === 0 ? 'All destinations' : `${page} of ${shown.length}`, shown.length)}
          </div>
        )
      }
      case 'tiles':
        return (
          <div className="s-tiles">
            <article className="s-box s-main s-t1"><span className="s-soft">Best place</span><h3>{name(all[0].row)}</h3>{score(all[0])}{when(all[0])}{warns(all[0])}{words(all[0])}</article>
            <section className="s-box s-t2"><span className="s-soft">Best day</span><p className="s-answer">{facts.bestMs === null ? 'It varies' : dayLong(facts.bestMs)}</p>{week()}</section>
            <section className="s-box s-t3"><span className="s-soft">Weather there</span><p className="s-answer"><Icon of={(all[0].sky ?? 0) <= 1 ? 'sun' : 'cloud'} /> {weatherFact?.value ?? labSky(all[0].sky)}</p><p className="s-soft">{weatherFact?.sub}</p></section>
            <section className="s-box s-t4"><span className="s-soft">Watch for</span><p className={`s-answer ${problem ? 's-problem' : ''}`}>{problem?.value ?? 'Nothing shared'}</p><p className="s-soft">{problem?.sub}</p></section>
            <section className="s-box s-t5"><span className="s-soft">Next best</span><ol>{all.slice(1, 1 + (desk ? k.count : k.countPhone)).map((r) => <li key={geoKey(r.row.latitude, r.row.longitude)}>{score(r, 15)}<span className="s-two">{name(r.row)}{when(r, true)}</span></li>)}</ol></section>
          </div>
        )
      case 'dials':
        return (
          <ol className="s-dials">
            {shown.map((r) => (
              <li key={geoKey(r.row.latitude, r.row.longitude)} className="s-box">
                <h4>{name(r.row)}</h4>{warns(r)}{height(r)}
                <div className="s-dial">{score(r)}</div>
                {when(r)}
                {r.cost && <dl className="s-losses">{([['Sky', r.cost.visibility, labSky(r.sky)], ['Wind', r.cost.wind, printed(r.wind, 'mph')], ['Cold or heat', r.cost.temperature, printed(r.temp, '°F')], ['Rain or snow', r.cost.precipitation, (r.precip ?? 0) < 0.0005 ? 'Dry' : `${r.precip!.toFixed(2)} in/hr`]] as const).map(([title, cost, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd><i><u style={{ width: `${Math.max(3, 100 - cost)}%`, background: colorOnScale(Math.max(0, 100 - cost), SCORE_SCALE) }} /></i></div>)}</dl>}
                {bars(r, 22)}{metrics(r)}{words(r)}{drop(r)}
              </li>
            ))}
          </ol>
        )
      default:
        return null
    }
  }
  const vars = {
    '--t': `${desk ? k.textDesk : k.textPhone}px`, '--head': k.headScale, '--over': k.overallScale, '--lead': k.leading, '--pad': `${k.pad}px`, '--gap': `${k.gap}px`,
    '--r': `${k.radius}px`, '--w': `${k.line}px`, '--split': `${k.split}fr`, '--rest': `${100 - k.split}fr`, '--count': shown.length,
  } as CSSProperties
  return (
    <div ref={root} data-results-summary="" data-layout={k.layout} className={`S ${desk ? 's-desk' : 's-phone'} s-boxes-${k.boxes} ${k.shadow ? 's-shadow' : ''}`} style={vars}>
      {width > 0 && <>
        {l.place !== 'below' && k.layout !== 'story' && overall}
        <div className="s-body">{body()}</div>
        {l.place === 'below' && k.layout !== 'story' && overall}
        {k.notes && notes.length > 0 && <p className="s-notes">{notes.join(' ')}</p>}
      </>}
    </div>
  )
}
