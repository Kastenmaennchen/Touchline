import React from 'react'
import { CalendarRange, PenLine, Check, Dumbbell, ClipboardList, Target } from 'lucide-react'
import { Pick } from '../../src'
import { useGame } from './game-context'
import { Panel, List, Face, Fit, Choice, Meter, starsFor, Stars } from './parts'
import { SESSIONS, FOCUS, staffLevel } from '../core/people'
import { mySquad } from '../core/world'
import { ability } from '../core/players'
import { clubFixtures } from '../core/competitions'
import { addDays, dayText, weekday, plural } from '../core/util'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const loads = ['Light', 'Normal', 'High']
const coach = [[0, 1], [2, 3], [8, 8], [0, 1], [4, 5], [3, 8], [8, 8]]
const effect = ['Restores condition', 'Improves familiarity and preparation', 'Develops passing and technique', 'Develops defenders', 'Develops attackers', 'Better corners and free kicks', 'Builds fitness, but tires players', 'Lifts morale and familiarity', 'Full rest']
export default function Training() {
  const { w, act, show, close, player } = useGame(),
    T = w.training,
    monday = addDays(w.date, -weekday(w.date))
  const matches = clubFixtures(w, w.me.club).filter((f) => f.d >= monday && f.d <= addDays(monday, 6)),
    blocks = T.plan.flat(),
    heavy = blocks.filter((s) => s > 1 && s < 8).length
  const list = mySquad(w),
    tired = list.filter((p) => p.fit < 75 && !p.inj).length,
    fam = w.tactic.fam[w.tactic.setup.Formation] ?? 0.45

  const edit = (d, slot) =>
    show(
      days[d] + ' · ' + (slot ? 'Afternoon' : 'Morning'),
      <div className="sessionlist">
        {SESSIONS.map((s, i) => (
          <button
            key={s}
            onClick={() => {
              act(() => {
                T.plan = T.plan.map((row, x) => (x === d ? row.map((v, y) => (y === slot ? i : v)) : row))
                return { text: 'Session updated' }
              })
              close()
            }}
          >
            <i className={'dot ses' + i} />
            <span>
              {s}
              <small>{effect[i]}</small>
            </span>
            {T.plan[d][slot] === i && <Check />}
          </button>
        ))}
      </div>,
    )
  const note =
    matches.length > 1
      ? 'You have ' + matches.length + ' matches this week. Keep the sessions around them light.'
      : heavy >= 8 || T.load === 2
        ? 'This is a heavy plan. It builds sharpness and development, but raises the risk of injuries.'
        : tired > 4
          ? plural(tired, 'player') + ' are below 75% condition. Consider another recovery session.'
          : T.boost > 0.3
            ? 'Match review is paying off. The team is well prepared for the next opponent.'
            : 'Add a match review before your next game to prepare the team for the opponent.'
  return (
    <div className="trainingpage">
      <section className="panel">
        <div className="paneltop">
          <h2>
            <CalendarRange />
            {dayText(monday)} – {dayText(addDays(monday, 6))}
          </h2>
          <div className="intensity">
            <small>Intensity</small>
            <Pick options={loads} value={loads[T.load]} set={(v) => act(() => ((T.load = loads.indexOf(v)), { text: v + ' intensity set' }))} />
          </div>
        </div>
        <div className="week">
          {days.map((day, d) => {
            const f = matches.find((x) => x.d === addDays(monday, d))
            return (
              <div key={day}>
                <h3 className={addDays(monday, d) === w.date ? 'nowday' : ''}>
                  {day} {+addDays(monday, d).slice(8)}
                </h3>
                {f ? (
                  <div className="session matchsession">
                    <small>Match</small>
                    <span>{w.clubs[f.h === w.me.club ? f.a : f.h].name + (f.h === w.me.club ? ' (H)' : ' (A)')}</span>
                  </div>
                ) : (
                  T.plan[d].map((s, slot) => (
                    <button className={'session ses' + s} key={slot} onClick={() => edit(d, slot)}>
                      <small>
                        {slot ? 'PM' : 'AM'}
                        <PenLine />
                      </small>
                      <span>{SESSIONS[s]}</span>
                    </button>
                  ))
                )}
              </div>
            )
          })}
        </div>
      </section>
      <div className="trainbottom">
        <Panel icon={Dumbbell} title="Weekly Workload">
          <div className="workload">
            {[
              ['Team sessions', heavy],
              ['Recovery & review', blocks.filter((s) => s <= 1).length],
              ['Rest', blocks.filter((s) => s === 8).length],
            ].map(([label, n]) => (
              <div key={label}>
                <span>{label}</span>
                <div>
                  <i style={{ width: (n / 14) * 100 + '%' }} />
                </div>
                <b>{n}</b>
              </div>
            ))}
            <div>
              <span>Familiarity ({w.tactic.setup.Formation})</span>
              <div>
                <i style={{ width: fam * 100 + '%' }} />
              </div>
              <b>{Math.round(fam * 100)}%</b>
            </div>
          </div>
        </Panel>
        <Panel icon={ClipboardList} title="Coach’s Notes">
          <div className="notes">
            <p>{note}</p>
            <p className="muted">
              Coaching quality: attack {staffLevel(w, 'attack')}, defence {staffLevel(w, 'defence')}, fitness {staffLevel(w, 'fitness')}, goalkeeping {staffLevel(w, 'keepers')} out of 20.
            </p>
            <button className="control" onClick={() => act(() => ((T.plan = coach.map((r) => [...r])), (T.load = 1), { text: 'Coach’s plan restored' }))}>
              Restore coach’s plan
            </button>
          </div>
        </Panel>
      </div>
      <Panel icon={Target} title="Individual Training" cls="individual">
        <List
          rows={list}
          open={(p) => player(p.id)}
          sort={['room', -1]}
          min={620}
          cols={[
            ['name', 'Player', 'minmax(170px,1.6fr)', (p) => (<><Face p={p} /><span className="who">{p.name}<small>{p.pos}</small></span></>), (p) => p.name.split(' ').at(-1), 'person'],
            ['fit', 'Condition', '110px', (p) => <Fit p={p} />, (p) => p.fit, '', '54px'],
            ['sharp', 'Sharpness', '90px', (p) => <Meter v={p.sharp} label={'Sharpness ' + Math.round(p.sharp) + '%'} />, (p) => p.sharp, 'opt'],
            ['room', 'Potential', '92px', (p) => <Stars n={starsFor(w, p.pot)} title="Estimated potential" />, (p) => p.pot - ability(p), 'opt'],
            ['focus', 'Focus', '150px', (p) => (<span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><Choice value={T.focus[p.id] || 'Balanced'} options={Object.keys(FOCUS).filter((k) => k !== 'Goalkeeping' || p.pos === 'GK')} set={(v) => act(() => void (T.focus = { ...T.focus, [p.id]: v }))} /></span>), null, '', '126px'],
          ]}
        />
      </Panel>
    </div>
  )
}
