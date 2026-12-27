import React, { useEffect, useRef, useState } from 'react'

import {
  PanelsTopLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  CloudSun,
  Clock3,
  Flag,
  Heart,
  History,
  MapPin,
  Maximize,
  Minimize,
  Megaphone,
  Pause,
  Play,
  Settings,
  Shirt,
  Trophy,
  Undo2,
  X,
  Waypoints,
  Radio,
  Headset,
  HeartPulse,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import './styles.css'
import {
  profiles,
  shapes,
  settings,
  mentalities,
  defaults,
  standings,
} from './data'
import Stadium, { playAt } from './Stadium'
import Club, { useClub } from './Club'
import './club.css'
import './staff.css'
import { Staff, HalfTime, Instructions, ModeBar, Notes } from './Staff'
import {
  startMinute,
  firstEvents,
  fallback,
  advance,
  lookup,
  matchStats,
} from './coaching'
import { Ball, PitchIcon } from './icons'
import { shield } from './shield'
import { photoOf } from './career/data/photos.js'

const resource = (path) => window.touchlineMedia?.[path] || './' + path
const crest = (team) => (
  <img
    className="crest"
    alt={team === 'arsenal' ? 'Arsenal' : 'Manchester City'}
    src={shield(team)}
  />
)
// "snap" marks a square photograph, shown round.
export function Photo({ p }) {
  // The demo knows its players by number only.
  const free = !p.src && photoOf('player:pl:' + p.id),
    src = (p.photo && p.src && resource(p.src)) || (free && resource(free)),
    [failed, fail] = useState(null)
  return !src || failed === src ? (
    <span className="face initialpic">
      {p.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)}
    </span>
  ) : (
    <img
      className={'face' + (p.snap || free ? ' snap' : '')}
      alt=""
      draggable="false"
      loading={p.snap || free ? 'lazy' : undefined}
      onError={() => fail(src)}
      src={src}
    />
  )
}
const face = (p) => <Photo p={p} />
const fmt = (t) => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
function Rating({ p }) {
  return (
    <span
      className={
        'rating ' +
        (p.rating >= 7.5
          ? 'high'
          : p.rating >= 7
            ? 'good'
            : p.rating === null
              ? 'fresh'
              : 'ok')
      }
    >
      {p.rating?.toFixed(1) || '–'}
    </span>
  )
}
const legs = (p) =>
  p.injured || p.fitness < 65 ? 'low' : p.fitness < 80 ? 'mid' : 'good'
function Condition({ p, percent = false }) {
  if (p.injured)
    return (
      <span className="hurt">
        <HeartPulse />
        Injured
      </span>
    )
  return (
    <span
      className={'condition ' + (p.fitness < 70 ? 'tired' : '')}
      title={p.fitness + '% condition'}
    >
      <Heart size={12} fill="currentColor" />
      {percent ? (
        p.fitness + '%'
      ) : (
        <span className="meter">
          <i style={{ width: p.fitness + '%' }} />
        </span>
      )}
    </span>
  )
}
function Pick({ value, options, set, label, icon, cls = '', up = false }) {
  const [show, toggle] = useState(false),
    ref = useRef()
  useEffect(() => {
    if (!show) return
    const close = (e) => {
      if (!ref.current?.contains(e.target) || e.key === 'Escape') toggle(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', close)
    }
  }, [show])
  return (
    <div ref={ref} className={'pick ' + cls + (up ? ' up' : '')}>
      <button
        className="control"
        aria-expanded={show}
        onClick={() => toggle(!show)}
      >
        {icon}
        {label || value}
        <ChevronDown size={14} />
      </button>
      {show && (
        <div className="popup">
          {options.map((option) => (
            <button
              key={option}
              className={value === option ? 'chosen' : ''}
              onClick={() => {
                set(option)
                toggle(false)
              }}
            >
              {option}
              {option === value && <Check size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
function Header({
  view,
  navigate,
  speed,
  setSpeed,
  paused,
  setPause,
  open,
  openClub,
  finish,
}) {
  const tabs = [
    ['Match Centre', <PitchIcon />],
    ['Tactics', <Waypoints />],
    ['Analysis', <ChartNoAxesCombined />],
    ['League Table', <Trophy />],
  ]
  return (
    <header>
      <div className="logo">
        <img src={resource('mark.svg')} alt="" />
        TOUCHLINE
      </div>
      <nav>
        {tabs.map(([tab, ic]) => (
          <button
            key={tab}
            onClick={() => navigate(tab)}
            className={view === tab ? 'active' : ''}
          >
            {ic}
            {tab}
          </button>
        ))}
      </nav>
      <div className="tools">
        {openClub && (
          <button
            className="control clubmenu"
            aria-label="Club Menu"
            onClick={openClub}
          >
            <PanelsTopLeft />
            <span>Club Menu</span>
          </button>
        )}
        <button
          className="control staffbtn"
          title="Coaching Staff"
          aria-label="Coaching Staff"
          onClick={() => open('Coaching Staff')}
        >
          <Headset />
          <span>Staff</span>
        </button>
        <button
          className="iconbtn"
          aria-label="Match settings"
          onClick={() => open('Match settings')}
        >
          <Settings />
        </button>
        <span className="divider" />
        <Pick
          value={speed}
          options={['0.5×', '1×', '2×', '4×']}
          set={setSpeed}
          cls="speed"
        />
        <button
          className="primary playback"
          aria-label={finish ? 'Finish' : paused ? 'Play match' : 'Pause match'}
          onClick={() => (finish ? finish() : setPause(!paused))}
        >
          {finish ? (
            <Check />
          ) : paused ? (
            <Play fill="currentColor" />
          ) : (
            <Pause fill="currentColor" />
          )}
          <span>{finish ? 'Finish' : paused ? 'Play' : 'Pause'}</span>
        </button>
      </div>
    </header>
  )
}
function Score({ time, paused, goals }) {
  return (
    <section className="scoreboard">
      <div className="league">
        <div className="lion">
          <Trophy />
        </div>
        <div>
          Premier League<small>Matchweek 12</small>
        </div>
      </div>
      <div className="fixture">
        <div className="teamtitle">
          <b>Arsenal</b>
          {crest('arsenal')}
        </div>
        <div className="score">
          <div>
            {goals} <span>–</span> 1
          </div>
          <small className={paused ? 'paused' : ''}>
            <i />
            {fmt(time)}
          </small>
        </div>
        <div className="teamtitle">
          {crest('city')}
          <b>Man City</b>
        </div>
      </div>
      <div className="venue">
        <div>
          <MapPin size={16} /> Emirates Stadium
        </div>
        <small>
          <CloudSun size={16} /> 14°C <span>•</span> Partly cloudy
        </small>
      </div>
    </section>
  )
}
function StatRows({ n = 11, minute }) {
  const stats = matchStats(minute)
  return (
    <div className="statrows">
      {stats.slice(0, n).map(([label, a, b]) => {
        const share = (parseFloat(a) / (parseFloat(a) + parseFloat(b))) * 100
        return (
          <div className="stat" key={label}>
            <div>
              <b>{a}</b>
              <span>{label}</span>
              <b>{b}</b>
            </div>
            <div className="bar">
              <i style={{ width: share + '%' }} />
              <i />
            </div>
          </div>
        )
      })}
    </div>
  )
}
function EventRows({ list, detail = false }) {
  return (
    <div className="events">
      {list.map(([min, team, name, type, note], idx) => (
        <div className="event" key={idx}>
          <time>{min}</time>
          {type === 'injury' ? (
            <HeartPulse color="#fb707d" />
          ) : type === 'auto' ? (
            <Headset color="#61deab" />
          ) : type === 'goal' ? (
            <Ball />
          ) : type === 'yellow' ? (
            <i className="yellow" />
          ) : (
            <ArrowLeftRight className="green" />
          )}
          <div>
            {name}
            {detail && <small>{note}</small>}
          </div>
          {crest(team)}
        </div>
      ))}
    </div>
  )
}
function Section({ title, icon, go, children, cls = '' }) {
  return (
    <div className={'panel ' + cls}>
      <div className="paneltop">
        <h2>
          {icon}
          {title}
        </h2>
        {go && (
          <button className="iconbtn" aria-label={'View ' + title} onClick={go}>
            <ChevronRight />
          </button>
        )}
      </div>
      {children}
    </div>
  )
}
function Squad({ team, setup, edit, tactics, showPlayer, shout, more }) {
  return (
    <section className="squad panel">
      <div className="squadhead">
        <h2>
          <Shirt />
          On the Pitch
        </h2>
        <span className="divider" />
        <Pick
          cls="formation"
          up
          value={setup.Formation}
          options={settings.Formation}
          set={(val) => edit('Formation', val)}
        />
        <div className="actions">
          <Pick
            up
            cls="mentality"
            icon={<i className="positive" />}
            value={setup.Mentality}
            options={mentalities}
            set={(val) => edit('Mentality', val)}
          />
          {more}
          <Pick
            up
            cls="shouts"
            icon={<Megaphone />}
            label="Shouts"
            options={[
              'Encourage',
              'Demand more',
              'Praise',
              'Focus',
              'Calm down',
              'Fire up',
            ]}
            set={shout}
          />
          <button className="primary" onClick={tactics}>
            <ArrowLeftRight />
            Make Changes
          </button>
        </div>
      </div>
      <div className="tiles">
        {team.map((p, i) => (
          <button
            className="tile"
            onClick={() => showPlayer(i)}
            key={p.id}
            disabled={p.empty}
            title={
              p.empty ? p.name : p.name + ' • ' + p.fitness + '% condition'
            }
          >
            <div className="portrait">
              <span className="pos">{shapes[setup.Formation][i][0]}</span>
              {face(p)}
              <Rating p={p} />
            </div>
            <div className="playername">{p.short}</div>
            <Condition p={p} />
          </button>
        ))}
      </div>
    </section>
  )
}
function Modal({ title, close, children }) {
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        className="dialog panel"
        role="dialog"
        aria-modal
        aria-label={title}
      >
        <div className="paneltop">
          <h2>{title}</h2>
          <button className="iconbtn" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
function LineupRow({ p, selected, onClick, draggable, dragProps }) {
  return (
    <button
      className={'lineup ' + (selected ? 'selected' : '')}
      onClick={onClick}
      draggable={draggable}
      {...dragProps}
    >
      {face(p)}
      <span className="benchname">
        {p.short}
        <small>
          {p.places || p.pos} • #{p.num}
          {p.note && ' • ' + p.note}
        </small>
      </span>
      <span className="legs">
        <Condition p={p} percent />
        {p.stamina != null && <small>Stamina {p.stamina}</small>}
      </span>
    </button>
  )
}
function Tactics({
  draft,
  update,
  selected,
  select,
  apply,
  reset,
  back,
  available,
  notify,
  club = false,
  before = false,
  used,
  limit = 5,
  seats = 9,
  mark,
  extra,
  dirty = true,
  inspect,
  suits,
  // The set-piece editor, the movement setting and an extra button in the title bar, all used by careers only
  pieces,
  movement,
  // Roles in the order each player likes them, and a colour for the role on his card
  rolePicker,
  roleMark,
  action,
  note,
}) {
  const { setup, squad } = draft
  const drag = useRef(null)
  const starters = squad.slice(0, 11),
    subs = starters.filter((p) => !available.slice(0, 11).includes(p)),
    out = available.slice(0, 11).filter((p) => !starters.includes(p))
  const subCount = used ?? Math.max(0, 20 - available.length)
  const [mode, changeMode] = useState('Team'),
    [slot, setSlot] = useState(9)
  function swap(i, j) {
    if (i === j) {
      select(null)
      return
    }
    if (!before && i >= 11 && j >= 11) {
      select(j)
      return
    }
    const next = [...squad]
    ;[next[i], next[j]] = [next[j], next[i]]
    const absent = [next[i], next[j]].find(
      (p) => p.out && next.indexOf(p) < (before ? 11 + seats : 11),
    )
    if (absent) {
      notify(absent.short + ' is not available • ' + absent.note)
      select(null)
      return
    }
    if (
      !before &&
      next.slice(0, 11).filter((p) => !available.slice(0, 11).includes(p))
        .length +
        subCount >
        limit
    ) {
      notify(
        limit === 5
          ? 'All five substitutions have been used'
          : 'No substitutions are left',
      )
      return
    }
    select(null)
    update({ ...draft, squad: next })
  }
  function click(i) {
    if (mode === 'Roles' && i < 11) {
      setSlot(i)
      return
    }
    if (mode === 'Roles') changeMode('Team')
    if (selected == null) select(i)
    else swap(selected, i)
  }
  const dragProps = (i) => ({
    onDragStart: (e) => {
      drag.current = i
      e.dataTransfer.setData('text/plain', squad[i].short)
    },
    onDragOver: (e) => e.preventDefault(),
    onDrop: (e) => {
      e.preventDefault()
      if (drag.current != null) swap(drag.current, i)
    },
    onDragEnd: () => {
      drag.current = null
    },
  })
  const bar = pieces ? (
    <ModeBar
      {...{ mode, changeMode, select }}
      tabs={['Team', 'Shape', 'Roles', 'Set pieces']}
    />
  ) : null
  return (
    <section className="tactics panel">
      <div className="paneltop">
        <h2>
          <Waypoints />
          {before ? 'Team Selection' : 'Tactical Changes'}
        </h2>
        {mode !== 'Set pieces' && action}
        <button onClick={back} className="bare">
          <ArrowLeft />
          {club ? 'Club Home' : 'Match Centre'}
        </button>
      </div>
      <div className="tacgrid">
        {mode === 'Set pieces' ? (
          pieces({ draft, update, bar })
        ) : (
          <>
            <Instructions
              {...{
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
              }}
            />
            <div className="boardwrap">
              <div className="board">
                <div className="boardlines">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
                {shapes[setup.Formation].map(([pos, x, y], i) => {
                  const p = squad[i]
                  return (
                    <button
                      key={p.id}
                      aria-label={
                        p.name +
                        (p.empty ? '' : ', ' + p.fitness + '% condition')
                      }
                      aria-pressed={
                        mode === 'Roles' ? slot === i : selected === i
                      }
                      draggable
                      {...dragProps(i)}
                      style={{ left: x + '%', top: y + '%' }}
                      onClick={() => click(i)}
                      className={
                        'pin ' +
                        (mark?.(p, i) || '') +
                        // While a player is selected, every slot shows how well it suits him.
                        (suits &&
                        mode !== 'Roles' &&
                        selected != null &&
                        selected !== i
                          ? ' ' + suits(squad[selected], i)
                          : '') +
                        ((mode === 'Roles' ? slot === i : selected === i)
                          ? ' selected'
                          : '')
                      }
                    >
                      {face(p)}
                      <span>
                        <b>{pos}</b>
                        {p.short}
                      </span>
                      {mode === 'Roles' ? (
                        <small
                          className={
                            'pinrole ' +
                            (roleMark?.(p, i, lookup(setup, i).role) || '')
                          }
                        >
                          {lookup(setup, i).role}
                        </small>
                      ) : (
                        !p.empty && (
                          <small className={'pinrole pinlegs ' + legs(p)}>
                            <Heart fill="currentColor" />
                            {p.injured ? 'Injured' : p.fitness + '%'}
                          </small>
                        )
                      )}
                    </button>
                  )
                })}
              </div>
              {/* Always takes its space, so the board does not move when a player is selected */}
              {inspect && (
                <div className="inspect">
                  {(mode === 'Roles' ? squad[slot] : squad[selected])?.name &&
                  !(mode === 'Roles' ? squad[slot] : squad[selected]).empty
                    ? inspect(
                        mode === 'Roles' ? squad[slot] : squad[selected],
                        mode === 'Roles' ? slot : selected,
                      )
                    : note || (
                        <small>
                          Select a player to see his stamina and key attributes.
                        </small>
                      )}
                </div>
              )}
              <small className="hint">
                {mode === 'Roles'
                  ? 'Select any player to assign a role and duty.'
                  : selected != null
                    ? suits
                      ? 'Swap ' +
                        squad[selected].short +
                        ' with: green suits him, amber he can cover.'
                      : 'Choose a player to swap with ' +
                        squad[selected].short +
                        ' or select again to cancel.'
                    : 'Drag or select two players to swap positions or make a substitution.'}
              </small>
            </div>
            <div className="bench">
              <h3>
                Substitutes{' '}
                <small>
                  {before
                    ? seats + ' matchday slots'
                    : limit - subs.length - subCount + ' left'}
                </small>
              </h3>
              <div className="benchscroll">
                {squad.slice(11).map((p, i) => (
                  <React.Fragment key={p.id}>
                    {before && i === seats && (
                      <h3 className="reserves">Reserves</h3>
                    )}
                    <LineupRow
                      key={p.id}
                      p={p}
                      selected={selected === i + 11}
                      onClick={() => click(i + 11)}
                      draggable
                      dragProps={dragProps(i + 11)}
                    />
                  </React.Fragment>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="tacfooter">
        <button className="bare" onClick={reset}>
          <Undo2 />
          Reset
        </button>
        <span>
          {subs.map((p, i) => out[i]?.short + ' → ' + p.short).join(' • ')}
          {!subs.length && extra}
        </span>
        <button className="control" onClick={back}>
          Cancel
        </button>
        <button className="primary" onClick={apply} disabled={!dirty}>
          <Check />
          Confirm Changes
        </button>
      </div>
    </section>
  )
}
function Analysis({ list, current, minute }) {
  return (
    <section className="analysis">
      <Section title="Match Stats" icon={<BarChart3 />}>
        <div className="rivals">
          {crest('arsenal')}Arsenal
          <span />
          Man City{crest('city')}
        </div>
        <StatRows minute={minute} />
      </Section>
      <Section title="Match Timeline" icon={<History />}>
        <div className="timeline">
          <h3 className="reporttitle">
            <ChartNoAxesCombined />
            Analyst Report
          </h3>
          <Notes current={current} minute={minute} />
          <EventRows list={list} detail />
          <p>
            <Flag size={16} /> Kick-off at Emirates Stadium
          </p>
        </div>
      </Section>
    </section>
  )
}
function Table({ before = false, goals }) {
  const rows = standings(before ? 0 : goals)
  const logos = rows.map((t) => t[4])
  return (
    <Section
      title={before ? 'Premier League' : 'Live League Table'}
      cls="standings"
      icon={<Trophy />}
    >
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              {['Pos', 'Club', 'Played', 'GD', 'Pts'].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, played, pts, gd], i) => (
              <tr className={name === 'Arsenal' ? 'homeclub' : ''} key={name}>
                <td>{i + 1}</td>
                <td>
                  <div>
                    {typeof logos[i] === 'string' ? (
                      crest(logos[i])
                    ) : (
                      <img
                        alt=""
                        className="crest"
                        src={shield(logos[i])}
                      />
                    )}
                    {name}
                  </div>
                </td>
                <td>{played}</td>
                <td>
                  {gd > 0 ? '+' : ''}
                  {gd}
                </td>
                <td>
                  <b>{pts}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}
const initial = { squad: profiles, setup: defaults, off: [] }
const matchday = (c) => ({ ...c, squad: c.squad.slice(0, 20) })
const initialMatch = matchday(initial)
export {
  Rating,
  Condition,
  Pick,
  Header,
  Section,
  Squad,
  Modal,
  LineupRow,
  Tactics,
  face,
  resource,
}
export default function App({ leave = null }) {
  const clock = useRef({ elapsed: 0, play: 0, positions: null })
  const [hub, showHub] = useState(location.hash !== '#match'),
    [started, start] = useState(location.hash === '#match')
  const clubState = useClub()
  const [view, setView] = useState('Match Centre'),
    [modal, open] = useState(''),
    [paused, setPause] = useState(false),
    [speed, setSpeed] = useState('1×')
  const [{ seconds, play }, tick] = useState({ seconds: 0, play: 0 }),
    [expanded, expand] = useState(false),
    [layout, changeLayout] = useState('2D Classic'),
    [labels, setLabels] = useState('In possession')
  const [current, commit] = useState(started ? initialMatch : initial),
    [draft, update] = useState(initial),
    [selected, select] = useState(null),
    [player, show] = useState(0)
  const [notice, setNotice] = useState(''),
    timer = useRef(),
    [list, setList] = useState(firstEvents(profiles))
  const [staff, setStaff] = useState(fallback),
    [talk, setTalk] = useState(null),
    [second, setSecond] = useState(false)
  const lastMinute = useRef(startMinute),
    kickoff = useRef(initial)
  const until = ((second ? 90 : 45) - startMinute) * 60
  const time = startMinute * 60 + Math.min(until, seconds)
  const minute = Math.floor(time / 60),
    goals = minute >= 63 ? 2 : 1,
    interval = minute === 45 && !second,
    finished = minute === 90
  const { setup, squad } = current,
    team = squad.slice(0, 11),
    isMatch = view === 'Match Centre'
  const stopped = paused || !!modal || !isMatch || hub || interval || finished
  function notify(t) {
    clearTimeout(timer.current)
    setNotice(t)
    timer.current = setTimeout(() => setNotice(''), 2700)
  }
  useEffect(() => {
    if (!started || minute <= lastMinute.current) return
    const { updated, entries, alert } = advance(
      current,
      lastMinute.current,
      minute,
      staff,
    )
    lastMinute.current = minute
    commit(updated)
    if (entries.length) setList((previous) => [...entries, ...previous])
    if (alert) notify(alert)
    if (minute === 90) open('Full-time')
  }, [minute, started])
  function jump() {
    const target = [45, 51, 60, 75, 90].find((m) => m > minute)
    if (!target) return
    const value = (target - startMinute) * 60
    clock.current.elapsed = value
    tick({ seconds: value, play: clock.current.play })
    navigate('Match Centre')
  }
  function resume(choice) {
    setTalk(choice)
    setSecond(true)
    setPause(false)
    commit((c) => ({
      ...c,
      setup: { ...c.setup, Mentality: choice?.effect || c.setup.Mentality },
      squad: c.squad.map((p, i) => {
        if (i >= 11 || p.injured) return p
        const fitness = Math.min(100, p.fitness + 3)
        return { ...p, fitness, energy: fitness }
      }),
    }))
    if (choice) notify(choice.reaction)
  }
  function replay() {
    setNotice('')
    lastMinute.current = startMinute
    clock.current = { elapsed: 0, play: 0, positions: null }
    tick({ seconds: 0, play: 0 })
    setSecond(false)
    setTalk(null)
    setPause(false)
    commit(matchday(kickoff.current))
    setList(firstEvents(kickoff.current.squad))
    navigate('Match Centre')
  }
  function navigate(tab, start = null) {
    if (tab === 'Tactics' && view !== 'Tactics') {
      update(current)
      select(start)
    }
    setView(tab)
    expand(false)
    open('')
    window.scrollTo(0, 0)
  }
  function clubPage(page, i = null) {
    if (page === 'Tactics') {
      update(current)
      select(i)
    }
    clubState.go(page)
  }
  function openClub() {
    setNotice('')
    showHub(true)
    if (view === 'Tactics') clubState.go('Tactics')
    else clubPage('Home')
  }
  function enterMatch() {
    setNotice('')
    window.scrollTo(0, 0)
    showHub(false)
    if (!started) {
      kickoff.current = current
      commit(matchday(current))
      setList(firstEvents(current.squad))
    }
    start(true)
    navigate('Match Centre')
  }
  function apply() {
    if (finished) {
      notify('The match has ended')
      return
    }
    if (hub && !started) {
      commit(draft)
      select(null)
      notify('Team selection saved')
      return
    }
    let starters = draft.squad.slice(0, 11)
    const out = team.filter((p) => !starters.includes(p)),
      subs = starters.filter((p) => !team.includes(p))
    if (out.length)
      setList([
        ...subs.map((p, i) => [
          Math.floor(time / 60) + '’',
          'arsenal',
          p.short + ' on',
          'sub',
          out[i].short + ' off',
        ]),
        ...list,
      ])
    commit({
      ...draft,
      off: [...(draft.off || []), ...out.map((p) => p.id)],
      squad: draft.squad.filter((p) => !out.includes(p)),
    })
    if (hub) {
      select(null)
      clubPage('Home')
    } else navigate('Match Centre')
    notify('Tactical changes applied')
  }

  const { carrier, line, index } = playAt(play, team)
  useEffect(() => {
    function key(e) {
      if (hub || interval) return
      if (e.key === 'Escape') {
        if (modal) open('')
        else if (expanded) expand(false)
        else if (!isMatch) navigate('Match Centre')
      }
      if (
        e.code === 'Space' &&
        isMatch &&
        !modal &&
        e.target === document.body
      ) {
        e.preventDefault()
        setPause((v) => !v)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [expanded, modal, isMatch, hub, interval])
  const showPlayer = (i) => {
    show(i)
    open('Player Details')
  }
  const edit = (key, val) => {
    commit({ ...current, setup: { ...setup, [key]: val } })
    notify(key + ' changed to ' + val)
  }
  const p = team[player]
  const staffPage = (
    <Staff
      {...{ current, staff, setStaff, minute, started, list, talk }}
      skip={hub || finished ? null : jump}
      tactics={() => (hub ? clubPage('Tactics') : navigate('Tactics'))}
    />
  )
  if (hub)
    return (
      <>
        <Club
          {...{
            current,
            started,
            clubState,
            time,
            enterMatch,
            notify,
            clubPage,
            resource,
            face,
            Condition,
            Pick,
            Modal,
            leave,
          }}
          goals={goals}
          staff={staffPage}
          table={<Table before={!started} goals={goals} />}
          tactics={
            <Tactics
              {...{ draft, update, selected, select, apply, notify }}
              club
              before={!started}
              reset={() => {
                update(current)
                select(null)
              }}
              available={squad}
              back={() => {
                update(current)
                clubPage('Home')
              }}
            />
          }
        />
        {notice && !interval && !modal && (
          <div className="toast" role="status">
            <Check />
            {notice}
          </div>
        )}
      </>
    )
  return (
    <div
      className={
        'app ' + (expanded ? 'expanded ' : '') + (isMatch ? 'match' : 'other')
      }
    >
      <Header
        {...{
          view,
          openClub,
          navigate,
          speed,
          setSpeed,
          paused: stopped,
          setPause: (v) => {
            if (finished) {
              open('Full-time')
              return
            }
            if (!isMatch) navigate('Match Centre')
            setPause(v)
          },
          open,
        }}
      />
      <Score time={time} goals={goals} paused={stopped} />
      <main>
        {isMatch ? (
          <>
            <div className="matchgrid">
              <section className="watch panel">
                <Stadium
                  team={team}
                  setup={setup}
                  clock={clock}
                  until={until}
                  sync={tick}
                  stopped={stopped}
                  speed={speed}
                  labels={labels}
                  clean={layout === 'Tactical'}
                  onPlayer={showPlayer}
                />
                <div className="commentary">
                  <span className={paused ? 'live paused' : 'live'}>
                    <Radio />
                    {finished ? 'FT' : paused ? 'Paused' : 'Live'}
                  </span>
                  <span className="divider" />
                  <span className="words" key={index}>
                    <b>{carrier}</b> {line}
                  </span>
                  <Pick
                    up
                    cls="camera"
                    value={layout}
                    set={changeLayout}
                    options={['2D Classic', 'Tactical']}
                  />
                  <button
                    className="iconbtn"
                    title={expanded ? 'Exit expanded view' : 'Expand match'}
                    aria-label="Expand match"
                    onClick={() => expand((e) => !e)}
                  >
                    {expanded ? <Minimize /> : <Maximize />}
                  </button>
                </div>
              </section>
              <aside>
                <Section
                  title="Match Stats"
                  icon={<BarChart3 />}
                  go={() => navigate('Analysis')}
                >
                  <StatRows n={6} minute={minute} />
                </Section>
                <Section
                  title="Key Events"
                  icon={<Clock3 />}
                  go={() => open('Key Events')}
                >
                  <EventRows list={list.slice(0, 4)} />
                </Section>
              </aside>
            </div>
            <Squad
              {...{ team, setup, edit, showPlayer }}
              tactics={() => navigate('Tactics')}
              shout={(msg) => notify('Shout sent • ' + msg)}
            />
          </>
        ) : view === 'Tactics' ? (
          <Tactics
            {...{ draft, update, selected, select, apply, notify }}
            reset={() => {
              update(current)
              select(null)
            }}
            available={squad}
            back={() => navigate('Match Centre')}
          />
        ) : view === 'Analysis' ? (
          <Analysis list={list} current={current} minute={minute} />
        ) : (
          <Table goals={goals} />
        )}
      </main>
      {interval && <HalfTime {...{ current, face, resume }} />}
      {modal && (
        <Modal title={modal} close={() => open('')}>
          {modal === 'Coaching Staff' ? (
            staffPage
          ) : modal === 'Full-time' ? (
            <div className="finalReport">
              <h2>Arsenal 2 – 1 Man City</h2>
              <Notes {...{ current, minute }} />
              <button className="primary" onClick={replay}>
                Replay match
              </button>
              <button
                className="control"
                onClick={() => {
                  open('')
                  openClub()
                }}
              >
                Club Menu
              </button>
            </div>
          ) : modal === 'Match settings' ? (
            <div className="preferences">
              {[
                ['Camera', layout, ['2D Classic', 'Tactical'], changeLayout],
                [
                  'Arsenal player names',
                  labels,
                  ['In possession', 'All players', 'Off'],
                  setLabels,
                ],
                ['Match speed', speed, ['0.5×', '1×', '2×', '4×'], setSpeed],
              ].map(([label, value, opts, set]) => (
                <div className="field" key={label}>
                  <small>{label}</small>
                  <Pick value={value} set={set} options={opts} />
                </div>
              ))}
              <button className="primary" onClick={() => open('')}>
                Done
              </button>
            </div>
          ) : modal === 'Key Events' ? (
            <div className="timeline">
              <EventRows list={list} detail />
            </div>
          ) : (
            <div className="bio">
              <div className="profile">
                {face(p)}
                <div>
                  <h2>{p.name}</h2>
                  <small>
                    #{p.num} • {shapes[setup.Formation][player][0]} • Arsenal
                  </small>
                </div>
              </div>
              <div className="details">
                Match rating <Rating p={p} />
                <span className="divider" />
                Condition
                <Condition p={p} percent />
              </div>
              <div className="rolebio">
                <Waypoints />
                {lookup(setup, player).role} · {lookup(setup, player).duty}
              </div>
              <h3>Replace with</h3>
              <div className="replacements">
                {squad.slice(11).map((sub, i) => (
                  <LineupRow
                    key={sub.id}
                    p={sub}
                    onClick={() => {
                      if (20 - squad.length >= 5) {
                        notify('All five substitutions have been used')
                        return
                      }
                      let next = [...squad]
                      next[player] = sub
                      next[i + 11] = p
                      navigate('Tactics')
                      update({ ...current, setup, squad: next })
                    }}
                  />
                ))}
              </div>
              <button
                className="primary"
                onClick={() => navigate('Tactics', player)}
              >
                Open Tactics
                <ArrowRight />
              </button>
            </div>
          )}
        </Modal>
      )}
      {notice && !interval && !modal && (
        <div className="toast" role="status">
          <Check />
          {notice}
        </div>
      )}
    </div>
  )
}
