import React, { useMemo, useState } from 'react'
import { CornerUpRight, Flame, FastForward, Swords, Target, Goal, Crosshair, CircleDot, Flag, ArrowLeftRight, Hand, TriangleAlert, Footprints } from 'lucide-react'
import { Ball } from '../../icons'
import { Crest } from './parts'
import { SCENES, WATCH, countScenes, sceneNote, sceneResult, watching } from '../core/scenes'
import { stamp, STAT } from '../core/match'

const ICON = { corner: CornerUpRight, danger: Flame, counter: FastForward, attack: Swords, free: Target, freeNear: Target, pen: Goal, kick: Goal, goal: Goal, shot: Crosshair, offside: Flag, sub: ArrowLeftRight, throw: Hand, foul: TriangleAlert, build: Footprints }
const HOT = new Set(['danger', 'freeNear', 'corner', 'pen', 'shot', 'goal', 'counter', 'kick'])
export const SceneIcon = ({ k }) => {
  if (k === 'goal') return <Ball />
  const I = ICON[k] || CircleDot
  return <I />
}
// What is happening right now, over the pitch. Opens the list of scenes.
export function SceneBadge({ scene, clubs, colour, side, open }) {
  if (!scene) return null
  const note = scene.fast ? 'fast-forward' : scene.s === side ? sceneNote(scene) : ''
  return (
    <button type="button" className={'scene ' + (scene.fast ? 'passing' : HOT.has(scene.k) ? 'hot' : '')} style={{ '--c': colour }} onClick={open} title="Open the list of scenes" aria-label={SCENES[scene.k] + ', ' + clubs[scene.s].name + '. Open the list of scenes'}>
      <SceneIcon k={scene.k} />
      <b>{SCENES[scene.k]}</b>
      <span>
        {clubs[scene.s].name}
        {note && ' · ' + note}
      </span>
    </button>
  )
}
const ROWS = [['attack', 'Attacks'], ['danger', 'Dangerous attacks'], ['counter', 'Counter-attacks'], ['corner', 'Corners'], ['freeNear', 'Free kicks near goal']]
const FILTER = { 'Set pieces': ['corner', 'freeNear', 'pen', 'kick'], Attacks: ['danger', 'counter'], Goals: ['goal'] }
export function SceneList({ live, clubs, colours, prefs, change }) {
  const [filter, pick] = useState('All')
  const n = useMemo(() => countScenes(live.scenes, live.at), [live, live.at]),
    { list } = live.scenes
  const rows = []
  for (let i = 0; i < list.length && list[i].from <= live.at; i++) {
    const x = list[i],
      done = x.to < live.at || live.over
    if (filter === 'All' ? !['corner', 'freeNear', 'danger', 'counter', 'pen', 'goal', 'kick'].includes(x.k) : !FILTER[filter].includes(x.k)) continue
    // The move that led to a goal already says so.
    if (x.k === 'goal' && filter === 'All' && rows.at(-1)?.result === 'Goal') continue
    rows.push({ x, i, result: x.k === 'goal' ? '' : done ? sceneResult(live.scenes, live.beats, i) : 'Now' })
  }
  rows.reverse()
  const on = watching(prefs)
  return (
    <div className="scenes">
      <div className="rivals">
        <Crest club={clubs[0]} />
        {clubs[0].name}
        <span />
        {clubs[1].name}
        <Crest club={clubs[1]} />
      </div>
      <div className="statrows">
        {ROWS.map(([k, label]) => {
          // Corners are counted when they are won, as in the match stats.
          const [a, b] = [0, 1].map((s) => (k === 'corner' ? live.snap.st[s][STAT.indexOf('corners')] : n[s][k]))
          return (
            <div className="stat" key={k}>
              <div>
                <b>{a}</b>
                <span>{label}</span>
                <b>{b}</b>
              </div>
              <div className="bar">
                <i style={{ width: (a + b ? (a / (a + b)) * 100 : 50) + '%', background: colours[0] }} />
                <i style={{ background: colours[1] }} />
              </div>
            </div>
          )
        })}
      </div>
      <h3>Always show in full</h3>
      <div className="setjobs">
        {WATCH.map(([k, label]) => (
          <button key={k} className={'chip ' + (on.includes(k) ? 'on' : '')} aria-pressed={on.includes(k)} onClick={() => change({ ...Object.fromEntries(WATCH.map(([x]) => [x, on.includes(x)])), [k]: !on.includes(k) })}>
            {label}
          </button>
        ))}
      </div>
      <small className="muted">Used in Key moments and Extended. Full match always shows everything.</small>
      <div className="modebar" role="tablist" aria-label="Filter scenes">
        {['All', 'Set pieces', 'Attacks', 'Goals'].map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'chosen' : ''} onClick={() => pick(f)}>
            {f}
          </button>
        ))}
      </div>
      <div className="scenelist">
        {rows.slice(0, 150).map(({ x, i, result }) => (
          <div className={'scenerow ' + (result === 'Goal' || x.k === 'goal' ? 'scored' : '')} key={i}>
            <time>{stamp(live.snaps[x.from].min)}</time>
            <SceneIcon k={x.k} />
            <span>
              {SCENES[x.k]} {sceneNote(x) && <em>{sceneNote(x)}</em>}
              {result && <small>{result}</small>}
            </span>
            <Crest club={clubs[x.s]} />
          </div>
        ))}
        {!rows.length && <p className="muted">Nothing of this kind yet.</p>}
      </div>
    </div>
  )
}
