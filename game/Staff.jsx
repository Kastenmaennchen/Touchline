import React, { useState } from 'react'
import {
  Check,
  HeartPulse,
  Headset,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  ChartNoAxesCombined,
  FastForward,
  ChevronRight,
  MessageSquare,
  ArrowLeftRight,
  Waypoints,
} from 'lucide-react'
import { lookup, formations, matchStats, replacement } from './coaching'
import { settings } from './data'
export function Notes({ current, minute, started = true }) {
  const { squad, setup } = current
  const stats = matchStats(minute),
    tired = squad.slice(0, 11).sort((a, b) => a.fitness - b.fitness)[0]
  const risk =
    minute >= 90
      ? 'Plan recovery for ' +
        tired.short +
        ', who finished at ' +
        tired.fitness +
        '% condition.'
      : tired.injured
        ? tired.short + ' needs treatment. Replace him now.'
        : tired.fitness <= 70
          ? tired.short +
            ' is at ' +
            tired.fitness +
            '% condition. Give him cover or bring on a fresh player.'
          : setup['Defensive line'] === 'High'
            ? 'Haaland has room behind our high line. Drop the defence one step.'
            : 'City are finding their wide players. Keep one full-back on defend.'
  return (
    <div className="feedback">
      <div>
        <TrendingUp />
        <div>
          <h3>What’s working</h3>
          <p>
            {started
              ? 'We have ' +
                stats[0][1] +
                ' possession and ' +
                stats[1][1] +
                ' shots to City’s ' +
                stats[1][2] +
                '. Keep circulating the ball through midfield.'
              : 'We lead the league after eleven games. Our midfield can keep possession under pressure.'}
          </p>
          <p>
            {started
              ? 'Our ' +
                stats[3][1] +
                ' xG is ahead of City’s ' +
                stats[3][2] +
                '. Keep looking for the cutback.'
              : 'Our wingers can attack the space City’s full-backs leave behind.'}
          </p>
        </div>
      </div>
      <div>
        <TrendingDown />
        <div>
          <h3>What needs attention</h3>
          <p>
            {started
              ? 'City have put ' +
                stats[2][2] +
                ' shots on target. Close down Cherki before he can release Haaland.'
              : 'City turn midfield recoveries into through balls. Keep an anchor in front of our centre-backs.'}
          </p>
          <p>{risk}</p>
        </div>
      </div>
    </div>
  )
}
export function Toggle({ title, value, change }) {
  return (
    <button
      className="autoRow"
      role="switch"
      aria-checked={value}
      onClick={() => change(!value)}
    >
      {title}
      <i />
    </button>
  )
}
export function Staff({
  current,
  staff,
  setStaff,
  list,
  minute,
  started,
  skip,
  tactics,
  talk,
}) {
  const { squad, setup } = current
  const next = squad.slice(0, 11).sort((a, b) => a.fitness - b.fitness)[0]
  const cover = replacement(squad.slice(0, 20), setup, squad.indexOf(next))
  const history = list.filter((ev) => ev[3] === 'auto')
  const left = 5 - (current.off?.length || 0)
  return (
    <div className="staffgrid">
      <section className="panel">
        <div className="paneltop">
          <h2>
            <Headset />
            Assistant Manager
          </h2>
          <small>{left} subs left</small>
        </div>
        <div className="staffbody">
          <Toggle
            title="Replace injured players"
            value={staff.injury}
            change={(injury) => setStaff({ ...staff, injury })}
          />
          <Toggle
            title="Replace tired players"
            value={staff.tired}
            change={(tired) => setStaff({ ...staff, tired })}
          />
          <label className="threshold">
            Condition threshold <b>{staff.threshold}%</b>
            <input
              type="range"
              min="50"
              max="80"
              step="5"
              disabled={!staff.tired}
              value={staff.threshold}
              onChange={(e) =>
                setStaff({ ...staff, threshold: +e.target.value })
              }
            />
          </label>
          <small>
            Changes use the matchday bench. Injuries take priority. The
            assistant checks once per match minute for a fit player who can
            cover the position.
          </small>
          <div className="watchlist">
            <HeartPulse />
            <div>
              <b>
                {next.short} · {next.injured ? 'Injured' : next.fitness + '%'}
              </b>
              <small>
                {!left
                  ? 'No changes remaining'
                  : cover
                    ? 'Available cover · ' + cover.short
                    : 'No suitable cover on the bench'}
              </small>
            </div>
          </div>
          {history.map(([stamp, , names, , why]) => (
            <div className="record" key={stamp + names}>
              <ArrowLeftRight />
              <div>
                {stamp} {names}
                <small>{why}</small>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="paneltop">
          <h2>
            <ChartNoAxesCombined />
            Analyst Report
          </h2>
          <small>{started ? minute + '’' : 'Pre-match'}</small>
        </div>
        <Notes {...{ current, minute, started }} />
        {talk && (
          <div className="talkmemory">
            Half-time · {talk.title}
            <small>{talk.reaction}</small>
          </div>
        )}
        <div className="staffactions">
          <button className="control" onClick={tactics}>
            <Waypoints />
            Tactics
          </button>
          {skip && minute < 90 && (
            <button className="primary" onClick={skip}>
              <FastForward />
              {minute < 45
                ? 'Half-time'
                : minute < 51
                  ? 'Skip to 51′'
                  : minute < 60
                    ? 'Skip to 60′'
                    : minute < 75
                      ? 'Skip to 75′'
                      : 'Full-time'}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
const choices = [
  {
    title: 'Encourage',
    line: 'We’re finding space. Keep trusting each other and the chances will come.',
    reaction: 'The team looks more confident.',
    effect: 'Positive',
  },
  {
    title: 'Demand more',
    line: 'We have another gear. Win the second balls and close them down faster.',
    reaction: 'The midfield looks fired up.',
    effect: 'Attacking',
  },
  {
    title: 'Stay composed',
    line: 'Stay patient. Protect the middle and make them chase the ball.',
    reaction: 'The squad looks settled.',
    effect: 'Balanced',
  },
]
export function HalfTime({ current, face, resume }) {
  const [speech, choose] = useState(null)
  return (
    <div className="overlay">
      <div
        className="panel interval"
        role="dialog"
        aria-label="Half-time team talk"
      >
        <div className="paneltop">
          <h2>
            <MessageSquare />
            Half-time team talk
          </h2>
          <strong>
            ARS <b>1 – 1</b> MCI
          </strong>
        </div>
        <div className="talkbody">
          <div className="teamfaces">
            {[8, 7, 6, 9, 10].map((i) => (
              <div key={i}>{face(current.squad[i])}</div>
            ))}
          </div>
          <h2>
            {speech ? speech.reaction : 'What will you tell the players?'}
          </h2>
          {speech ? (
            <div className="reaction">
              <p>“{speech.line}”</p>
              <small>Second-half mentality · {speech.effect}</small>
            </div>
          ) : (
            <div className="speeches">
              {choices.map((c) => (
                <button key={c.title} onClick={() => choose(c)}>
                  <b>{c.title}</b>
                  <span>{c.line}</span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          )}
          <div className="intervalReport">
            <h3>
              <ChartNoAxesCombined />
              Half-time analysis
            </h3>
            <Notes current={current} minute={45} />
          </div>
          {speech ? (
            <button className="primary" onClick={() => resume(speech)}>
              Start second half <ArrowRight />
            </button>
          ) : (
            <button className="bare" onClick={() => resume(null)}>
              Skip talk and keep current mentality <ArrowRight />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
export function ModeBar({
  mode,
  changeMode,
  select,
  tabs = ['Team', 'Shape', 'Roles'],
}) {
  return (
    <div className={'modebar' + (tabs.length > 3 ? ' many' : '')}>
      {tabs.map((t) => (
        <button
          className={mode === t ? 'chosen' : ''}
          key={t}
          onClick={() => {
            changeMode(t)
            select(null)
          }}
        >
          {t}
        </button>
      ))}
    </div>
  )
}
export function Instructions({
  bar,
  movement,
  rolePicker,
  draft,
  update,
  Pick,
  mode,
  changeMode,
  slot,
  setSlot,
  select,
}) {
  const { setup, squad } = draft
  const { pos, role, duty, key, roles, duties } = lookup(setup, slot)
  function set(values) {
    update({ ...draft, setup: { ...setup, ...values } })
  }
  function changeRole(values) {
    set({ roles: { ...setup.roles, [key]: { role, duty, ...values } } })
  }
  return (
    <div className="instructions">
      {bar || <ModeBar {...{ mode, changeMode, select }} />}
      {mode === 'Roles' ? (
        <>
          <div className="field">
            <small>Player · {pos}</small>
            <select
              className="control"
              aria-label="Choose player"
              value={slot}
              onChange={(e) => setSlot(+e.target.value)}
            >
              {squad.slice(0, 11).map((p, i) => (
                <option key={p.id} value={i}>
                  {p.short}
                </option>
              ))}
            </select>
          </div>
          {rolePicker ? (
            rolePicker({
              p: squad[slot],
              slot,
              role,
              setup,
              set,
              choose: (role) => changeRole({ role }),
            })
          ) : (
            <div className="field">
              <small>Role</small>
              <Pick
                options={roles}
                value={role}
                set={(role) => changeRole({ role })}
              />
            </div>
          )}
          <div className="field">
            <small>Duty</small>
            <Pick
              options={duties}
              value={duty}
              set={(duty) => changeRole({ duty })}
            />
          </div>
          <small className="rolehint">
            Choose a player on the pitch to edit their role. Each assignment
            stays with its position in this formation.
          </small>
        </>
      ) : (
        <>
          {Object.entries(mode === 'Team' ? settings : formations).map(
            ([field, options]) => (
              <div className="field" key={field}>
                <small>{field}</small>
                <Pick
                  value={setup[field]}
                  options={options}
                  set={(val) => set({ [field]: val })}
                  up={['Pressing', 'Defensive line'].includes(field)}
                />
              </div>
            ),
          )}
          {mode === 'Team' && movement?.({ setup, squad, set })}
          {mode === 'Shape' && (
            <small className="rolehint">
              Width sets the distance between wide players. Focus shifts your
              attacks. Transition controls movement when possession changes.
            </small>
          )}
        </>
      )}
    </div>
  )
}
