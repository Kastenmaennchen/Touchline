import React, { useState } from 'react'
import { CalendarDays, Trophy, ArrowLeftRight, HeartPulse, Info } from 'lucide-react'
import { useGame } from './game-context'
import { Panel, Crest, Tabs, List, Choice, kits, visible } from './parts'
import { clubFixtures, compShort, compName, roundText } from '../core/competitions'
import { Ball } from '../../icons'
import { dayText, longDay, seasonText } from '../core/util'
import { person } from '../core/nations'
import { nextFixture } from '../core/advance'
import { STAT, stamp } from '../core/match'

export const outcome = (f, id) => {
  if (!f.s) return ''
  const [a, b] = f.h === id ? f.s : [f.s[1], f.s[0]]
  return a > b ? 'W' : a < b ? 'L' : 'D'
}
export const scoreText = (f) => (f.s ? f.s[0] + ' – ' + f.s[1] + (f.pk ? ' (' + f.pk[0] + '–' + f.pk[1] + ' pens)' : f.aet ? ' aet' : '') : f.t)
export function FixtureRow({ f, me, open }) {
  const { w } = useGame(),
    id = me || ([w.me.club, w.me.nation].includes(f.h) ? f.h : f.a),
    home = f.h === id,
    c = w.clubs[home ? f.a : f.h]
  return (
    <button className="fixtureRow" onClick={open}>
      <small>{dayText(f.d)}</small>
      <Crest club={c} />
      <strong>{c.name}</strong>
      <em className="comptag">{compShort(w, f.c)}</em>
      <span className="ground" title={f.n ? 'Neutral venue' : home ? 'Home' : 'Away'}>
        {f.n ? 'N' : home ? 'H' : 'A'}
      </span>
      <b className={f.s ? 'res' + outcome(f, id) : ''}>{f.s ? (home ? f.s[0] + '–' + f.s[1] : f.s[1] + '–' + f.s[0]) : f.t}</b>
    </button>
  )
}
export function Schedule() {
  const { w, report, club } = useGame()
  const jobs = [w.me.club, w.me.nation].filter(Boolean),
    [team, setTeam] = useState(jobs[0] || null),
    [comp, setComp] = useState('all')
  if (!team) return <p className="empty">You have no fixtures while you are between jobs.</p>
  const list = clubFixtures(w, team).filter((f) => comp === 'all' || f.c === comp),
    comps = [...new Set(clubFixtures(w, team).map((f) => f.c))]
  const open = (f) => (f.s ? report(f) : club(f.h === team ? f.a : f.h)),
    ahead = list.filter((f) => !f.s),
    done = list.filter((f) => f.s).reverse()
  const next = nextFixture(w, team)
  return (
    <>
      <div className="pagebar">
        {jobs.length > 1 && <Tabs list={jobs.map((id) => [id, w.clubs[id].name])} value={team} set={setTeam} label="Team" />}
        <Choice label="Competition" value={comp} set={setComp} options={[['all', 'All competitions'], ...comps.map((c) => [c, compName(w, c)])]} />
        <span className="muted">
          {seasonText(w.season)} · {done.length} played · {ahead.length} to play
        </span>
      </div>
      <div className="schedulepage">
        <Panel title="Fixtures" icon={CalendarDays} cls="longlist">
          <div className="mailscroll">
            {ahead.map((f) => (
              <div key={f.id} className={f.id === next?.id ? 'nextup' : ''}>
                <FixtureRow f={f} me={team} open={() => open(f)} />
              </div>
            ))}
            {!ahead.length && <p className="empty">No fixtures left. The next calendar is published in the summer.</p>}
          </div>
        </Panel>
        <Panel title="Results" icon={Trophy} cls="longlist">
          <div className="mailscroll">
            {done.map((f) => (
              <FixtureRow key={f.id} f={f} me={team} open={() => open(f)} />
            ))}
            {!done.length && <p className="empty">No results yet.</p>}
          </div>
        </Panel>
      </div>
    </>
  )
}
const statNames = [['possession', 'Possession', '%'], ['shots', 'Shots'], ['target', 'On target'], ['xg', 'Expected goals'], ['corners', 'Corners'], ['fouls', 'Fouls'], ['passes', 'Passes completed'], ['saves', 'Saves'], ['offsides', 'Offsides'], ['yellow', 'Yellow cards'], ['red', 'Red cards']]
export function StatBars({ stats, n = 11, colors }) {
  return (
    <div className="statrows">
      {statNames.slice(0, n).map(([key, label, unit = '']) => {
        const i = STAT.indexOf(key),
          [a, b] = [stats[0][i], stats[1][i]],
          share = a + b ? (a / (a + b)) * 100 : 50,
          text = (v) => (key === 'xg' ? v.toFixed(2) : v) + unit
        return (
          <div className="stat" key={key}>
            <div>
              <b>{text(a)}</b>
              <span>{label}</span>
              <b>{text(b)}</b>
            </div>
            <div className="bar">
              <i style={{ width: share + '%', background: colors?.[0] }} />
              <i style={{ background: colors?.[1] }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
export function EventIcon({ k }) {
  return k === 'goal' || k === 'g' || k === 'p' || k === 'o' ? <Ball /> : k === 'yellow' ? <i className="yellow" /> : k === 'red' || k === 'r' ? <i className="yellow redcard" /> : k === 'injury' ? <HeartPulse color="#fb707d" /> : k === 'penmiss' ? <i className="missed">×</i> : <ArrowLeftRight className="green" />
}
export const eventText = (e, name) =>
  e.k === 'goal' ? [name(e.a), (e.pen ? 'Penalty' : e.fk ? 'Free kick' : e.head ? 'Header' : 'Goal') + (e.b ? ' • Assist ' + name(e.b) : '')] : e.k === 'sub' ? [name(e.a) + ' on', name(e.b) + ' off' + (e.note ? ' • ' + e.note : '')] : e.k === 'yellow' ? [name(e.a), 'Booked'] : e.k === 'red' ? [name(e.a), e.note || 'Sent off'] : e.k === 'injury' ? [name(e.a), 'Injured'] : e.k === 'penmiss' ? [name(e.a), 'Penalty missed • ' + e.note] : [name(e.a) || '', e.note || '']
export function Report({ f }) {
  const { w, player } = useGame(),
    [tab, setTab] = useState('Summary'),
    r = f.rep,
    h = w.clubs[f.h],
    a = w.clubs[f.a]
  const name = (id) => r?.names?.[id] || person(w, id)?.short || 'Unknown player'
  const quick = (f.e || []).map((e) => ({ k: e[0] === 'r' ? 'red' : 'goal', s: e[1], m: [e[2], e[3]], a: e[4], b: e[5], pen: e[0] === 'p' }))
  const events = r ? r.ev.filter((e) => tab === 'Summary' || e.k !== 'x') : quick
  return (
    <div className="reportbody">
      <div className="reporthead">
        <span>
          <Crest club={h} />
          {h.name}
        </span>
        <div>
          <b>
            {f.s[0]} – {f.s[1]}
          </b>
          <small>{f.pk ? 'Penalties ' + f.pk[0] + ' – ' + f.pk[1] : f.aet ? 'After extra time' : 'Full-time'}</small>
        </div>
        <span>
          <Crest club={a} />
          {a.name}
        </span>
      </div>
      <p className="muted centered">
        {compName(w, f.c)} · {roundText(f)} · {longDay(f.d)}
        {f.att ? ' · Attendance ' + f.att.toLocaleString() : ''}
      </p>
      {f.real && (
        <p className="note">
          <Info />
          This is a real result from the supplied data. Scorers and statistics are not available.
        </p>
      )}
      {r && <Tabs list={['Summary', 'Ratings', 'Shots']} value={tab} set={setTab} label="Report" />}
      {(!r || tab === 'Summary') && (
        <div className={r ? 'reportgrid' : ''}>
          {r && <StatBars stats={r.stats} colors={kits(h, a).map((k) => visible(k[0]))} />}
          <div className="events">
            {events.map((e, i) => {
              const [main, sub] = eventText(e, name)
              return (
                <div className="event" key={i}>
                  <time>{stamp(e.m)}</time>
                  <EventIcon k={e.k} />
                  <div>
                    {main}
                    <small>{sub}</small>
                  </div>
                  <Crest club={e.s ? a : h} />
                </div>
              )
            })}
            {!events.length && !f.real && <p className="empty">No goals or cards.</p>}
          </div>
        </div>
      )}
      {r && tab === 'Ratings' && (
        <div className="reportgrid">
          {[h, a].map((c, side) => (
            <List
              key={c.id}
              min={330}
              id={(x) => x[0]}
              open={([id]) => w.players[id] && player(id)}
              sort={['r', -1]}
              rows={Object.entries(r.lines[side])}
              cols={[
                ['name', c.name, '1.6fr', ([id, l]) => name(id) + (l.start ? '' : ' (sub)')],
                ['g', 'G', '28px', ([, l]) => l.g || '–', ([, l]) => l.g, 'num'],
                ['as', 'A', '28px', ([, l]) => l.as || '–', ([, l]) => l.as, 'num'],
                ['ps', 'Passes', '58px', ([, l]) => l.ps + '/' + l.pt, ([, l]) => l.ps, 'num'],
                ['e', 'Fit', '44px', ([, l]) => l.e + '%', ([, l]) => l.e, 'num'],
                ['r', 'Rating', '52px', ([, l]) => <b className={l.r >= 7.2 ? 'goodtext' : l.r < 6 ? 'lowtext' : ''}>{l.r.toFixed(1)}</b>, ([, l]) => l.r, 'num'],
              ]}
            />
          ))}
        </div>
      )}
      {r && tab === 'Shots' && <ShotMap shots={r.shots} home={h} away={a} name={name} />}
    </div>
  )
}
// Both sides are drawn on one pitch. Circle size shows how good the chance was.
export function ShotMap({ shots, home, away, name, colors }) {
  const [on, focus] = useState(null),
    c = colors || kits(home, away).map((k) => k[0])
  const s = on != null ? shots[on] : null
  return (
    <div className="shotmap">
      <svg viewBox="0 0 105 68" role="img" aria-label={shots.length + ' shots'}>
        <rect x="0" y="0" width="105" height="68" rx="1" fill="#1c4a2f" />
        <g fill="none" stroke="#ffffff73" strokeWidth=".4">
          <rect x=".6" y=".6" width="103.8" height="66.8" />
          <path d="M52.5.6v66.8M.6 13.8h16.5v40.4H.6M104.4 13.8H87.9v40.4h16.5M.6 24.8h5.5v18.4H.6M104.4 24.8h-5.5v18.4h5.5" />
          <circle cx="52.5" cy="34" r="9.15" />
        </g>
        {shots.map((x, i) => {
          const px = (x.s ? 100 - x.x : x.x) * 1.05,
            py = (x.s ? 100 - x.y : x.y) * 0.68
          return (
            <circle key={i} cx={px} cy={py} r={0.9 + Math.sqrt(x.xg) * 2.9} fill={x.o === 'goal' ? c[x.s] : c[x.s] + '66'} stroke={x.o === 'goal' ? '#fff' : '#ffffffa8'} strokeWidth={x.o === 'goal' ? 0.6 : 0.25} tabIndex={0} onFocus={() => focus(i)} onMouseEnter={() => focus(i)} onClick={() => focus(i)}>
              <title>{stamp(x.m) + ' ' + name(x.a) + ', xG ' + x.xg.toFixed(2)}</title>
            </circle>
          )
        })}
      </svg>
      <p className="muted" aria-live="polite">
        {s ? stamp(s.m) + ' ' + name(s.a) + ' (' + (s.s ? away : home).name + ') · ' + { goal: 'Goal', saved: 'Saved', block: 'Blocked', wide: 'Off target', post: 'Hit the post' }[s.o] + ' · xG ' + s.xg.toFixed(2) : 'Select a shot for details. Larger circles were better chances. Outlined solid circles are goals.'}
      </p>
    </div>
  )
}
