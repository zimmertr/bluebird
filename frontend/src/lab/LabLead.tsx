import { type ReactNode, useMemo, useState } from 'react'
import type { DestinationResult } from '../types'
import { SCORE_SCALE, colorOnScale, scoreBadgeInk, hourlyScale } from '../utils/colors'
import { type LabFact, type SummaryInputs, type SummaryPart, labDays, labFacts, labValues } from '../utils/results/resultsSummary'
import type { LeadKnobs as Knobs } from './leadState'

const ICONS: Record<string, ReactNode> = {
  day: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  top: <path d="M2 20 9 7l4 7 2-3 7 9z" />,
  weather: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
  cloud: <path d="M7 19a5 5 0 0 1-.5-10 6 6 0 0 1 11.3 1.5A4.3 4.3 0 0 1 17.5 19z" />,
  rain: <path d="M7 15a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 7.5 3.8 3.8 0 0 1 17.500 15zM8 18l-1 3M13 18l-1 3M18 18l-1 3" />,
  problem: <path d="M12 3 2 21h20zM12 10v5M12 18v.5" />,
  middle: <path d="M4 12h16M8 7l-4 5 4 5M16 7l4 5-4 5" />,
  last: <path d="M12 4v15M6 13l6 6 6-6" />,
}
const Icon = ({ of, big }: { of: string; big?: boolean }) => (
  <svg viewBox="0 0 24 24" className={big ? 'lab-icon lab-icon-big' : 'lab-icon'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[of]}</svg>
)

/** The paragraph's parts, a sentence each. */
function sentencesOf(lead: readonly SummaryPart[]): SummaryPart[][] {
  const out: SummaryPart[][] = [[]]
  for (const part of lead) {
    if (typeof part !== 'string') { out[out.length - 1].push(part); continue }
    // The space between two sentences can be a part of its own.
    const last = out[out.length - 1].slice(-1)[0]
    if (/^\s/.test(part) && typeof last === 'string' && last.endsWith('.')) out.push([])
    part.split(/(?<=\.)\s+(?=[A-Z]|$)/).forEach((text, i) => {
      if (i > 0) out.push([])
      if (text.trim() !== '') out[out.length - 1].push(text)
    })
  }
  return out.filter((s) => s.length > 0)
}
type Kind = 'day' | 'top' | 'other' | 'problem'
const kindOf = (s: SummaryPart[]): Kind => {
  const text = s.map((p) => (typeof p === 'string' ? p : '')).join('')
  if (/^However|of them ha(ve|d) /.test(text)) return 'problem'
  if (s.some((p) => typeof p !== 'string')) return 'top'
  return /best day|forecast look/.test(text) ? 'day' : 'other'
}
// The numbers, days and hours a reader scans for.
const FACTS = /((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, \w+ \d+|\d+\s(?:AM|PM) to \d+\s(?:AM|PM)|\u2212?[\d.,]+ to \u2212?[\d.,]+(?: °F| mph| in\/hr)?|(?<=at |is )\u2212?[\d.,]+\d(?: °F| mph| in| ft)?)/

interface Props {
  knobs: Knobs
  desk: boolean
  lead: SummaryPart[]
  inputs: SummaryInputs
  name: (row: DestinationResult) => ReactNode
}

export default function LabLead({ knobs: k, desk, lead, inputs, name }: Props) {
  const [open, setOpen] = useState(false)
  const facts = useMemo(() => labFacts(inputs), [inputs])
  const days = useMemo(() => labDays(inputs), [inputs])
  const values = useMemo(() => labValues(inputs), [inputs])
  const bold = (text: string) =>
    k.boldFacts ? text.split(FACTS).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t)) : text
  const shows = { day: k.showDay, top: k.showTop, other: k.showOther, weather: k.showOther, middle: k.showOther, last: k.showOther, problem: k.showProblem }
  const picked = facts.facts.filter((f) => shows[f.key])

  const full = sentencesOf(lead).map((s) => {
    const kind = kindOf(s)
    return { kind, body: s.map((p, i) => (typeof p === 'string' ? <span key={i}>{bold(p)}</span> : <span key={i}>{name(p.row)}</span>)) as ReactNode }
  })
  const short = picked.map((f: LabFact): { kind: string; body: ReactNode } => {
    if (f.key === 'day') return { kind: 'day', body: bold(`${facts.headline}${f.value === 'Every day' || f.value === 'It varies' ? '' : ` ${f.sub}`}.`) }
    if (f.key === 'top') return { kind: 'top', body: <>{f.row && name(f.row)} {bold(inputs.byScore ? `scores highest at ${f.sub.split(',')[0]}.` : `has the ${f.label.charAt(0).toLowerCase()}${f.label.slice(1)} at ${f.sub}.`)}</> }
    if (f.key === 'weather') return { kind: 'other', body: `${f.value} ${f.sub}`.trim() + '.' }
    if (f.key === 'problem') return { kind: 'problem', body: bold(`${f.value}${f.sub ? ` from ${f.sub}` : ''}.`) }
    return { kind: 'other', body: bold(`${f.label}: ${f.value}${f.sub.startsWith('across') ? '' : `, ${f.sub}`}.`) }
  })
  const lines = (k.wording === 'short' ? short : full).filter((s) => shows[s.kind as Kind])
  // A headline has just said the day, so the sentence under it does not say it again.
  const under = k.layout === 'headline' && facts.facts.some((f) => f.key === 'day') ? lines.filter((s) => s.kind !== 'day') : lines

  const word = k.word && k.wordText !== '' ? <span className={`lab-word lab-word-${k.wordStyle}`}>{k.wordText}</span> : null
  const mark = (kind: string) => (kind === 'problem' && k.problemMark !== 'none' ? (k.problemMark === 'icon' ? ' lab-problem-icon' : ' lab-problem') : '')
  const weatherIcon = facts.wet ? 'rain' : facts.sky === null || facts.sky <= 1 ? 'weather' : 'cloud'
  const iconOf = (kind: string) => (kind === 'other' || kind === 'weather' ? weatherIcon : kind)

  const run = (items: { kind: string; body: ReactNode }[]) =>
    items.map(({ kind, body }, i) => (
      <span key={i} className={`${k.ownLines ? 'lab-own' : ''}${mark(kind)}`}>
        {i > 0 && !k.ownLines && ' '}
        {mark(kind) === ' lab-problem-icon' && <Icon of="problem" />}
        {body}
      </span>
    ))
  const clamp = !desk && k.phoneLines > 0 && !open
  const text =
    k.layout === 'facts' ? (
      <dl className={`lab-facts ${k.factBoxes ? 'lab-boxes' : ''}`}>
        {picked.map((f) => (
          <div key={f.key}>
            <dt>{f.label}</dt>
            <dd className={`lab-value${mark(f.key)}`}>{mark(f.key) === ' lab-problem-icon' && <Icon of="problem" />}{f.row ? name(f.row) : f.value}</dd>
            {f.sub !== '' && <dd className="lab-sub">{f.sub}</dd>}
          </div>
        ))}
      </dl>
    ) : k.layout === 'chips' ? (
      <p className="lab-chips">
        {word}
        {picked.map((f) => (
          <span key={f.key} className={mark(f.key)}>
            {f.key === 'problem' ? mark(f.key) === ' lab-problem-icon' && <Icon of="problem" /> : <Icon of={iconOf(f.key)} />}
            {f.row ? name(f.row) : f.key === 'day' ? f.value : `${f.value} ${f.key === 'problem' ? '' : f.sub}`}
            {f.row && f.sub.split(',')[0] !== '' && ` ${f.sub.split(',')[0]}`}
            {f.key === 'problem' && f.sub}
          </span>
        ))}
      </p>
    ) : k.layout === 'lines' ? (
      <ul className="lab-lines">
        {lines.map(({ kind, body }, i) => (
          <li key={i} className={mark(kind)}><Icon of={iconOf(kind)} /><span>{body}</span></li>
        ))}
      </ul>
    ) : (
      <>
        {k.layout === 'headline' && <p className="lab-headline">{word && k.wordStyle !== 'above' && <>{word} </>}{facts.headline || full[0]?.body}</p>}
        <p className={`lab-run ${clamp ? 'lab-clamp' : ''}`} style={clamp ? { WebkitLineClamp: k.phoneLines } : undefined}>
          {k.layout === 'sentence' && word && k.wordStyle !== 'above' && <>{word} </>}
          {run(under)}
        </p>
        {!desk && k.phoneLines > 0 && (
          <button type="button" className="lab-more" onClick={() => setOpen(!open)}>{open ? 'Less' : 'More'}</button>
        )}
      </>
    )

  const best = facts.bestMs === null ? null : new Date(facts.bestMs)
  const score = facts.row?.score ?? null
  const visual =
    k.visual === 'score' && facts.score !== '' ? (
      <div className="lab-score" style={inputs.byScore && score !== null ? { background: colorOnScale(score, SCORE_SCALE), color: scoreBadgeInk(score) } : undefined}>{facts.score}</div>
    ) : k.visual === 'date' && best ? (
      <div className="lab-date"><span>{best.toLocaleDateString([], { month: 'short' })}</span><b>{best.getDate()}</b><i>{best.toLocaleDateString([], { weekday: 'short' })}</i></div>
    ) : k.visual === 'weather' ? (
      <Icon of={weatherIcon} big />
    ) : null

  const bestDay = days.reduce((a, d) => (d.score > a ? d.score : a), -1)
  const low = Math.min(...values.map((v) => v.value)), high = Math.max(...values.map((v) => v.value))
  const [from, to] = inputs.byScore ? [0, 100] : [low, high === low ? low + 1 : high]
  const at = (v: number) => ((v - from) / (to - from)) * 100
  const scale = inputs.byScore ? SCORE_SCALE : hourlyScale(inputs.sortBy)
  const graphic =
    k.graphic === 'spread' && values.length > 1 && scale ? (
      <div className="lab-spread">
        <div className="lab-axis">
          {values.slice().reverse().map(({ row, value }, i) => (
            <span key={i} title={row.name} style={{ left: `${at(value)}%`, background: colorOnScale(value, scale) }} className={row === facts.row ? 'lab-best' : ''} />
          ))}
          {facts.row && <em style={at(values[0].value) > 60 ? { right: `${100 - at(values[0].value)}%` } : { left: `${at(values[0].value)}%` }}>{facts.row.name} {facts.score}</em>}
        </div>
        <div className="lab-ends"><span>{inputs.byScore ? 0 : Math.round(low * 10) / 10}</span><span>{inputs.byScore ? 100 : Math.round(high * 10) / 10}</span></div>
      </div>
    ) : (k.graphic === 'week' || k.graphic === 'bars') && days.length > 1 ? (
      <div className={k.graphic === 'week' ? 'lab-week' : 'lab-daybars'}>
        {days.map(({ ms, score: day }) => (
          <div key={ms}>
            {k.graphic === 'bars' && <div className="lab-track"><i style={{ height: `${Math.max(4, day)}%`, background: colorOnScale(day, SCORE_SCALE) }} /></div>}
            {k.graphic === 'week' && <b className={day === bestDay ? 'lab-best' : ''} style={{ background: colorOnScale(day, SCORE_SCALE), color: scoreBadgeInk(day) }}>{day}</b>}
            <span className={day === bestDay ? 'lab-best-name' : ''}>{new Date(ms).toLocaleDateString([], { weekday: 'short' })}</span>
          </div>
        ))}
      </div>
    ) : null

  return (
    <div className={`lab-outer lab-at-${k.place}`} data-lab-lead="">
      <div
        className={`lab-lead lab-${k.align} ${k.box ? 'lab-box' : ''} ${k.shadow ? 'lab-shadow' : ''} ${k.fade ? 'lab-fade' : ''} ${k.underline ? 'lab-underline' : ''} ${graphic && k.graphicPlace === 'beside' && desk && k.place !== 'side' && k.place !== 'card' ? 'lab-beside' : ''}`}
        style={{
          '--size': `${desk ? k.sizeDesk : k.sizePhone}px`, '--weight': k.weight, '--leading': k.leading, '--head': k.headScale,
          '--pad-y': `${k.padY}px`, '--pad-x': `${k.padX}px`, '--measure': `${desk ? k.width : 100}%`, '--inset': `${k.inset}px`, '--radius': `${k.radius}px`, '--line': `${k.line}px`,
        } as React.CSSProperties}
      >
        {k.hills && (
          <svg className="lab-hills" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
            <path className="lab-far" d="M0 92 90 62 170 80 290 28 360 58 430 40 540 84 660 46 760 72 880 18 960 52 1040 34 1200 78V120H0z" />
            <path className="lab-near" d="M0 108 120 86 230 102 340 70 450 98 600 80 720 104 830 66 930 92 1060 74 1200 100V120H0z" />
          </svg>
        )}
        <div className="lab-main">
          {visual}
          <div className="lab-text">
            {word && (k.wordStyle === 'above' || k.layout === 'facts' || k.layout === 'lines') && <p className="lab-word-row">{word}</p>}
            {text}
          </div>
        </div>
        {graphic}
      </div>
    </div>
  )
}
