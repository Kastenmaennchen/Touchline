import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { BarChart3, Clock3, History, ChartNoAxesCombined, Trophy, MapPin, Users, Radio, Maximize, Minimize, SkipForward, TrendingUp, TrendingDown, ArrowRight, ChevronRight, MessageSquare, Headset, Waypoints, FastForward, Check, TriangleAlert, Target, Wand2, ListVideo, ClipboardList, Binoculars } from 'lucide-react'
import { Header, Pick, Section, Squad, Tactics, face, resource } from '../../src'
import { useGame } from './game-context'
import { Crest, kits as kitsFor, view as viewPlayer, inkOn, rgb, visible, Fact, Inspect, Attributes, level, PhotoCredit, comfort } from './parts'
import Dialog, { useFocus } from './Dialog'
import Pitch from './Pitch'
import { StatBars, EventIcon, eventText, ShotMap, Report } from './Schedule'
import { Standings, zone, euroZone } from './Competitions'
import { Rules } from './ClubPages'
import { userSide } from '../core/results'
import { stamp, TALKS, STAT } from '../core/match'
import { table, compName, isLeague, aggregate, euroTable, roundText } from '../core/competitions'
import { person } from '../core/nations'
import { basePos } from '../core/players'
import { analyse, commentary } from '../core/analyst'
import { talkGiven } from '../core/live'
import { mainScene, watching } from '../core/scenes'
import SetPieces from './SetPieces'
import Freedom, { Explained, QuickChoices } from './Movement'
import { RolePicker, roleClass } from './Roles'
import { PlanNote, useReport } from './Scout'
import { favourites } from '../core/roles'
import { planMatch } from '../core/assistant'
import { reportFor } from '../core/opponent'
import { SceneBadge, SceneList } from './Scenes'
import { Changes } from './BestTeam'
import { LEAGUES, EURO } from '../data/leagues'
import { lookup } from '../../coaching'
import { shapes } from '../../data'

const SHOUTS = { Encourage: 'Encourage', 'Demand more': 'Demand more', Praise: 'Praise', Focus: 'Stay composed', 'Calm down': 'Stay composed', 'Fire up': 'Show passion' }
const reaction = (v) => (v > 1.5 ? 'The players are fired up.' : v > 0.6 ? 'The players responded well.' : v > -0.1 ? 'The players listened, but nothing much changed.' : 'The message did not land. Some players look unsettled.')
function Scoreboard({ w, f, snap, clock, stopped, first, kits }) {
  const h = w.clubs[f.h],
    a = w.clubs[f.a],
    badge = LEAGUES[f.c]?.badge
  return (
    <section className="scoreboard" aria-label="Score" style={{ '--home': rgb(kits[0][0]), '--away': rgb(kits[1][0]) }}>
      <div className="league">
        <div className="lion">{badge ? <img src={resource(badge)} alt="" /> : <Trophy />}</div>
        <div>
          {compName(w, f.c)}
          <small>
            {roundText(f)}
            {f.leg ? ' · Leg ' + f.leg : ''}
          </small>
        </div>
      </div>
      <div className="fixture">
        <div className="teamtitle">
          <b>{h.name}</b>
          <Crest club={h} />
        </div>
        <div className="score">
          <div aria-live="polite">
            {snap.score[0]} <span>–</span> {snap.score[1]}
          </div>
          <small className={stopped ? 'paused' : ''}>
            <i />
            <span ref={clock} />
          </small>
          {(first || snap.pens) && <em className="tally">{snap.pens ? 'Penalties ' + snap.pens.s.join(' – ') : 'Aggregate ' + (snap.score[0] + first[1]) + ' – ' + (snap.score[1] + first[0])}</em>}
        </div>
        <div className="teamtitle">
          <Crest club={a} />
          <b>{a.name}</b>
        </div>
      </div>
      <div className="venue">
        <div>
          <MapPin size={16} /> {f.n ? 'Neutral venue' : h.stadium}
        </div>
        <small>
          <Users size={16} /> {f.n ? 'Final venue not confirmed' : 'Capacity ' + h.capacity.toLocaleString()}
        </small>
      </div>
    </section>
  )
}
function Events({ list, name, clubs, detail = false }) {
  return (
    <div className="events">
      {list.map((e, i) => {
        const [main, sub] = eventText(e, name)
        return (
          <div className="event" key={i}>
            <time>{stamp(e.m)}</time>
            <EventIcon k={e.k} />
            <div>
              {main}
              {detail && <small>{sub + (e.by === 'assistant' ? ' • Made by your assistant' : '')}</small>}
            </div>
            <Crest club={clubs[e.s]} />
          </div>
        )
      })}
      {!list.length && <p className="muted pad">Nothing to report yet.</p>}
    </div>
  )
}
function Notes({ notes, act }) {
  const Item = ({ n }) => (
    <p>
      {n.text}
      {n.act && act && (
        <button className="link inline" onClick={() => act(n.act)}>
          {n.act.label}
          <ChevronRight />
        </button>
      )}
    </p>
  )
  return (
    <div className="feedback">
      <div>
        <TrendingUp />
        <div>
          <h3>What’s working</h3>
          {notes.good.map((n) => (
            <Item key={n.text} n={n} />
          ))}
        </div>
      </div>
      <div>
        <TrendingDown />
        <div>
          <h3>What needs attention</h3>
          {notes.bad.map((n) => (
            <Item key={n.text} n={n} />
          ))}
        </div>
      </div>
    </div>
  )
}
export default function Match({ f, live, keep, quick, finish, exit, repick }) {
  const { w, prefs, storeSoon, trouble } = useGame()
  const [, bump] = useReducer((x) => x + 1, 0),
    [version, renew] = useReducer((x) => x + 1, 0),
    [view, setView] = useState('Match Centre'),
    [modal, open] = useState(live.at < 1 && !f.s ? 'Team news' : live.over ? 'Full-time' : ''),
    [paused, setPause] = useState(false),
    [resumed, resume] = useState(-1),
    [expanded, expand] = useState(false),
    [draft, update] = useState(null),
    [base, setBase] = useState([]),
    [selected, select] = useState(null),
    [advice, advise] = useState(null),
    [told, tell] = useState(null), // Defending or Movement, whichever was used last, is explained under the pitch
    [who, focus] = useState(null),
    [notice, setNotice] = useState(null),
    [words, say] = useState(() => (live.at ? commentary(live, live.at, names(live), {}) : ['', 'The teams are ready.'])),
    [flash, setFlash] = useState(null),
    [scene, setScene] = useState(() => mainScene(live.scenes, live.at, live.at)),
    [picked, setPicked] = useState(null)
  live.watch = watching(prefs)
  const clock = useRef(),
    timer = useRef(),
    saved = useRef(0),
    lastEvent = useRef(live.events().length)
  const side = userSide(w, f),
    clubs = [w.clubs[f.h], w.clubs[f.a]],
    short = clubs.map((c) => c.name),
    named = useMemo(() => names(live), [live]),
    name = (id) => named[id] || person(w, id)?.short || 'Unknown player'
  const kits = useMemo(() => kitsFor(clubs[0], clubs[1]), [f.id]),
    theme = useMemo(() => {
      const [h] = kits,
        dark = '#141923'
      return { boards: [h[0], h[0], dark, dark, h[0], h[0]], ink: [inkOn(h[0]), inkOn(h[0]), '#fffe', '#fffe', inkOn(h[0]), inkOn(h[0])], labels: [clubs[0].name.toUpperCase(), 'TOUCHLINE', compName(w, f.c).toUpperCase()], shirts: [h[0], h[0], h[0], h[1], h[1], '#22232a', '#15181d', '#303543', '#c9ced8', h[0]] }
    }, [kits])
  const bars = kits.map((k) => visible(k[0]))
  const snap = live.snap,
    over = live.over,
    interval = snap.pause && resumed !== live.at && !over,
    isMatch = view === 'Match Centre',
    stopped = paused || !!modal || !isMatch || interval || over
  // Orders take effect from the next beat, or at the next stoppage with a substitution. Until then the manager
  // still sees what he has already asked for, so that a second change never undoes the first.
  const asked = over ? null : live.log.filter((c) => c.k === 'team' && c.side === side && (c.n > live.at || snap.queued[side])).at(-1),
    plan = asked?.setup || snap.setup[side],
    setup = asked && !asked.subs ? asked.setup : snap.setup[side],
    max = snap.p > 2 ? 6 : 5
  const quiet = prefs.motion === 'Reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches

  function notify(text, good = true) {
    clearTimeout(timer.current)
    setNotice({ text, good })
    timer.current = setTimeout(() => setNotice(null), 3200)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  // Called when a passage of play reaches the screen
  function onBeat(to, frame) {
    keep(live)
    say(commentary(live, to, named, short))
    const list = live.events(),
      fresh = list.slice(lastEvent.current)
    lastEvent.current = list.length
    for (const e of fresh) {
      if (e.k === 'goal') {
        setFlash({ s: e.s, text: name(e.a), at: stamp(e.m) })
        setTimeout(() => setFlash(null), 2600 / parseFloat(prefs.speed))
      }
      if (e.k === 'red') notify(name(e.a) + ' has been sent off', e.s !== side)
      if (e.s === side && e.k === 'injury') {
        const auto = live.snap.on[side] && setupRules(live, side, w, f).injury
        notify(name(e.a) + ' is injured' + (auto ? '. Your assistant is preparing a change.' : '. Make a change.'), false)
        if (!auto) setPause(true)
      }
      if (e.s === side && e.k === 'sub' && e.by === 'assistant') notify('Assistant: ' + name(e.a) + ' on for ' + name(e.b))
      if (e.k === 'shift' && e.s !== side) notify(short[1 - side] + ' switch to ' + e.note.toLowerCase())
    }
    // The position is small, so it is stored every few seconds. The full career is stored at key points.
    if (Date.now() - saved.current > 4000 || frame.hold > 1) {
      saved.current = Date.now()
      quick()
    }
    if (live.over) {
      finish(live)
      open('Full-time')
    }
    bump()
  }
  function onFrame(frame) {
    if (!frame.skip) say(commentary(live, frame.to, named, short, false))
    // In a fast-forward the most important scene of the minutes passing by is named, and marked as such.
    setScene({ ...mainScene(live.scenes, live.at + 1, frame.to), fast: frame.skip })
  }
  function jump(to) {
    if (over) return
    live.at = Math.max(live.at + 1, Math.min(to, live.beats.length - 1))
    lastEvent.current = live.events().length
    keep(live)
    quick()
    say(commentary(live, live.at, named, short))
    setScene(mainScene(live.scenes, live.at, live.at))
    if (live.over) {
      finish(live)
      open('Full-time')
    }
    renew()
  }
  const nextStop = () => {
    for (let i = live.at + 1; i < live.beats.length; i++) if (live.snaps[i].pause) return i
    return live.beats.length - 1
  }
  // Every order is logged with the moment it was given. The rest of the match is replayed from there.
  function order(cmd) {
    if (over) {
      notify('The match has ended', false)
      return
    }
    live.order({ ...cmd, side, ...(cmd.k === 'team' ? { newest: true } : {}) })
    keep(live)
    quick()
    storeSoon()
    renew()
  }
  const rules = setupRules(live, side, w, f)
  const edit = (key, val) => {
    order({ k: 'team', setup: { ...plan, [key]: val } })
    notify(key + ' changed to ' + val)
  }
  function applyNote(a) {
    if (a.open) return navigate('Tactics')
    edit(a.key, a.value)
  }
  function shout(msg) {
    const last = live.log.filter((c) => c.k === 'shout').at(-1)
    if (last && snap.t - live.snaps[Math.min(last.n, live.snaps.length - 1)].t < 480 && snap.p === live.snaps[Math.min(last.n, live.snaps.length - 1)].p) return notify('Give your last shout time to sink in', false)
    order({ k: 'shout', tone: SHOUTS[msg] })
    const v = live.snaps[Math.min(live.at + 1, live.snaps.length - 1)].react[side]
    notify(msg + ' • ' + reaction((v || 0) * 2))
  }
  // --- Team views -------------------------------------------------------------------------------------------------
  const card = (p, slot) => {
    if (!p) return { id: 'gap' + slot, name: 'Sent off', short: 'No player', num: '–', pos: '', fitness: 0, rating: null, empty: true }
    const full = person(w, p.id) || {}
    return { ...viewPlayer(w, { ...full, id: p.id, name: full.name || name(p.id), short: name(p.id), fit: p.e ?? full.fit, inj: null, ban: null, away: null, loan: null, num: named.num?.[p.id] ?? full.num, pos: full.pos }), rating: p.r, injured: p.hurt, fitness: Math.round(p.e ?? full.fit), out: false }
  }
  const team = snap.on[side].map(card),
    bench = snap.bench[side].map((id) => card({ id, r: null, e: live.input[side ? 'away' : 'home'].bench.find((p) => p.id === id)?.fit ?? 100 }))
  function navigate(tab, start = null) {
    if (tab === 'Tactics') {
      // One fixed list, because the board compares player objects to find the changes.
      const squad = [...team, ...bench]
      setBase(squad)
      update({ setup: JSON.parse(JSON.stringify(plan)), squad })
      select(start)
      tell(null)
      advise(null)
    }
    setView(tab)
    expand(false)
    open('')
    window.scrollTo(0, 0)
  }
  // What the movement setting depends on: condition as it is on the pitch now, and the opponents who are really playing
  const moves = () => ({
    setup: draft.setup,
    xi: draft.squad.slice(0, 11).map((p) => (p.empty || !person(w, p.id) ? null : { ...person(w, p.id), fit: p.fitness })),
    fam: live.input[side ? 'away' : 'home'].familiarity ?? 0.8,
    rival: { name: short[1 - side], xi: snap.on[1 - side].map((p) => (p ? person(w, p.id) : null)), bases: shapes[snap.setup[1 - side].Formation].map(([pos]) => basePos(pos)) },
  })
  // The assistant's advice for the eleven on the board, from the score, their condition now and the scout's report
  function ask() {
    const { setup, xi, fam } = moves(),
      me = clubs[side].id
    const r = planMatch({ w, players: xi.filter(Boolean), xi, setup, formation: setup.Formation, fams: { [setup.Formation]: fam }, report: reportFor(w, f, me), home: side === 0 && !f.n, state: { diff: snap.score[side] - snap.score[1 - side], min: snap.min[0] } })
    update({ ...draft, setup: JSON.parse(JSON.stringify(r.setup)) })
    select(null)
    advise(r)
    notify(r.reasons.some((x) => x.value !== x.was) ? 'Your assistant’s advice is on the board. Confirm to use it.' : 'Your assistant would keep these tactics')
  }
  function apply() {
    const now = team.map((p) => p.id),
      next = draft.squad.slice(0, 11),
      on = next.filter((p) => !now.includes(p.id)),
      off = team.filter((p) => !p.empty && !next.some((x) => x.id === p.id))
    if (on.length !== off.length) return notify('A player who was sent off cannot be replaced. Take someone off first.', false)
    const windows = snap.p > 2 ? 4 : 3
    if (on.length && !snap.pause && snap.windows[side] >= windows) return notify('You have used all ' + windows + ' substitution windows. You can still make changes at the interval.', false)
    order({ k: 'team', setup: draft.setup, order: next.map((p) => (p.empty ? null : p.id)), ...(on.length ? { subs: on.map((p, i) => [off[i].id, p.id, null]) } : {}) })
    navigate('Match Centre')
    notify(on.length && !snap.pause ? 'The changes will be made when play stops' : 'Tactical changes applied')
  }
  useEffect(() => {
    function key(e) {
      if (modal || interval || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.key === 'Escape') {
        if (expanded) expand(false)
        else if (!isMatch) navigate('Match Centre')
      }
      if (e.code === 'Space' && isMatch && e.target === document.body) {
        e.preventDefault()
        setPause((v) => !v)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const events = [...live.events()].reverse(),
    shown = events.filter((e) => e.k !== 'shift'),
    notes = useMemo(() => analyse(live, side, named), [live.at, version])
  const comp = w.comps[f.c],
    first = f.leg === 2 ? aggregate(w, comp.rounds.at(-1).ties[f.tie], 1) : null
  const mine = who && snap.on[side].findIndex((p) => p?.id === who.id)
  return (
    <div className={'app career ' + (expanded ? 'expanded ' : '') + (isMatch ? 'match' : 'other')}>
      <Header
        {...{ view, navigate, open }}
        finish={over ? exit : null}
        speed={prefs.speed}
        setSpeed={(v) => {
          prefs.speed = v
          bump()
        }}
        paused={stopped}
        setPause={(v) => {
          if (over) return open('Full-time')
          if (!isMatch) navigate('Match Centre')
          setPause(v)
        }}
      />
      <Scoreboard {...{ w, f, snap, clock, stopped, first, kits }} />
      <main>
        {isMatch ? (
          <>
            <div className="matchgrid">
              <section className="watch panel">
                <Pitch
                  {...{ live, kits, theme, stopped, onBeat, onFrame, clock, side, version }}
                  resumed={resumed === live.at}
                  speed={parseFloat(prefs.speed)}
                  detail={prefs.detail}
                  labels={prefs.labels}
                  clean={prefs.camera === 'Tactical'}
                  still={quiet}
                  scene={over ? null : scene}
                  onPlayer={(id, s) => (focus({ id, s }), open('Player'))}
                />
                <SceneBadge scene={over ? null : scene} clubs={clubs} side={side} colour={bars[scene?.s || 0]} open={() => open('Scenes')} />
                {flash && (
                  <div className="goalflash" style={{ '--c': kits[flash.s][0], '--i': inkOn(kits[flash.s][0]) }} role="status">
                    <b>GOAL</b>
                    <span>
                      {flash.text} {flash.at}
                    </span>
                  </div>
                )}
                <div className="commentary">
                  <span className={paused || over ? 'live paused' : 'live'}>
                    <Radio />
                    {over ? 'FT' : paused ? 'Paused' : 'Live'}
                  </span>
                  <span className="divider" />
                  <span className="words">
                    <b>{words[0]}</b> {words[1]}
                  </span>
                  <Pick
                    up
                    cls="camera"
                    value={prefs.detail}
                    set={(v) => {
                      prefs.detail = v
                      bump()
                    }}
                    options={['Key moments', 'Extended', 'Full match']}
                  />
                  <button className="iconbtn" title="Skip to the next key moment" aria-label="Skip to the next key moment" disabled={over || interval} onClick={() => jump(Math.min((live.nextHighlight(live.at, 2)?.[0] ?? 1e9) - 1, (live.nextWatched(live.at + 1)?.from ?? 1e9) - 1, nextStop()))}>
                    <SkipForward />
                  </button>
                  <button className="iconbtn" title="Scenes" aria-label="Scenes" onClick={() => open('Scenes')}>
                    <ListVideo />
                  </button>
                  <button className="iconbtn" title={expanded ? 'Exit expanded view' : 'Expand match'} aria-label="Expand match" onClick={() => expand((e) => !e)}>
                    {expanded ? <Minimize /> : <Maximize />}
                  </button>
                </div>
              </section>
              <aside>
                <Section title="Match Stats" icon={<BarChart3 />} go={() => navigate('Analysis')}>
                  <StatBars stats={shareOf(snap.st)} n={6} colors={bars} />
                </Section>
                <Section title="Key Events" icon={<Clock3 />} go={() => open('Key Events')}>
                  <Events list={shown.slice(0, 4)} name={name} clubs={clubs} />
                </Section>
              </aside>
            </div>
            <Squad {...{ team, setup, edit }} showPlayer={(i) => (focus({ id: team[i].id, s: side }), open('Player'))} tactics={() => navigate('Tactics')} shout={shout} more={<QuickChoices {...{ setup, edit }} />} />
          </>
        ) : view === 'Tactics' ? (
          <Tactics
            {...{ draft, update, selected, select, apply }}
            notify={(t) => notify(t, false)}
            used={snap.used[side]}
            limit={max}
            available={base}
            reset={() => {
              update({ setup: JSON.parse(JSON.stringify(plan)), squad: base })
              select(null)
            }}
            back={() => navigate('Match Centre')}
            pieces={(props) => <SetPieces {...props} get={(p) => person(w, p.id)} />}
            movement={({ set }) => (
              <Freedom
                {...moves()}
                set={(v, topic) => {
                  set(v)
                  select(null)
                  advise(null)
                  tell(topic)
                }}
              />
            )}
            note={advice ? <PlanNote r={advice} /> : told && <Explained topic={told} {...moves()} />}
            rolePicker={({ p, slot, role, setup, set, choose }) => (person(w, p.id) ? <RolePicker p={person(w, p.id)} slot={shapes[setup.Formation][slot][0]} role={role} set={choose} everybody={() => set({ roles: favourites(draft.squad.slice(0, 11).map((q) => person(w, q.id)), setup) })} /> : null)}
            roleMark={(p, i, role) => roleClass(person(w, p.id), shapes[draft.setup.Formation][i][0], role)}
            action={
              <button className="control bestbutton" onClick={ask} title="Your assistant picks roles and instructions for the players on the pitch">
                <ClipboardList />
                Pick tactics
              </button>
            }
            suits={(p, i) => (person(w, p.id) ? 'for-' + comfort(person(w, p.id), shapes[draft.setup.Formation][i][0]) : '')}
            inspect={(p, i) => <Inspect p={person(w, p.id)} slot={i < 11 ? shapes[draft.setup.Formation][i][0] : null} open={() => (focus({ id: p.id, s: side }), open('Player'))} />}
            extra={snap.queued[side] ? 'A change is waiting for the next stoppage.' : (snap.p > 2 ? 4 : 3) - snap.windows[side] + ' substitution windows left'}
          />
        ) : view === 'Analysis' ? (
          <section className="analysis">
            <Section title="Match Stats" icon={<BarChart3 />}>
              <div className="rivals">
                <Crest club={clubs[0]} />
                {clubs[0].name}
                <span />
                {clubs[1].name}
                <Crest club={clubs[1]} />
              </div>
              <StatBars stats={shareOf(snap.st)} colors={bars} />
              <h3 className="reporttitle">
                <Target />
                Shots
              </h3>
              <ShotMap shots={live.shots()} home={clubs[0]} away={clubs[1]} name={name} colors={kits.map((k) => k[0])} />
            </Section>
            <Section title="Match Timeline" icon={<History />}>
              <div className="timeline">
                <h3 className="reporttitle">
                  <ChartNoAxesCombined />
                  Analyst Report
                </h3>
                <Notes notes={notes} act={over ? null : applyNote} />
                <Events list={events.map((e) => (e.k === 'shift' ? { ...e, k: 'shift', note: short[e.s] + ' switch to ' + e.note.toLowerCase() } : e))} name={name} clubs={clubs} detail />
              </div>
            </Section>
          </section>
        ) : (
          <LiveTable {...{ w, f, snap }} />
        )}
      </main>
      {interval && isMatch && !modal && (
        <Interval
          {...{ snap, clubs, side, notes, team, live }}
          talked={talkGiven(live, side)}
          talk={(tone) => order({ k: 'talk', tone })}
          tactics={() => navigate('Tactics')}
          go={() => {
            resume(live.at)
            setPause(false)
            storeSoon()
          }}
        />
      )}
      {modal && (
        <Dialog title={modal === 'Player' ? 'Player Details' : modal} close={modal === 'Full-time' ? () => open('') : () => open('')} cls={['Coaching Staff', 'Team news', 'Player'].includes(modal) ? 'wide' : ''}>
          {modal === 'Team news' ? (
            <TeamNews {...{ live, clubs, side, setup: snap.setup }} start={() => open('')} tactics={() => navigate('Tactics')} picked={picked} best={!live.at && !live.log.length && !f.s && repick ? (plan) => setPicked(repick(plan)) : null} f={f} />
          ) : modal === 'Scenes' ? (
            <SceneList
              {...{ live, clubs, prefs }}
              colours={bars}
              change={(scenes) => {
                prefs.scenes = scenes
                bump()
                storeSoon()
              }}
            />
          ) : modal === 'Coaching Staff' ? (
            <div className="staffgrid">
              <section className="panel">
                <div className="paneltop">
                  <h2>
                    <Headset />
                    Assistant Manager
                  </h2>
                  <small>{max - snap.used[side]} subs left</small>
                </div>
                <div className="staffbody">
                  <Rules rules={rules} set={(staff) => order({ k: 'staff', staff })} />
                  {events
                    .filter((e) => e.by === 'assistant' && e.s === side)
                    .map((e, i) => (
                      <div className="record" key={i}>
                        <Check />
                        <div>
                          {stamp(e.m)} {name(e.a)} on for {name(e.b)}
                          <small>{e.note}</small>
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
                  <small>{stamp(snap.min)}</small>
                </div>
                <Notes notes={notes} act={over ? null : applyNote} />
                <div className="staffactions">
                  <button className="control" onClick={() => navigate('Tactics')}>
                    <Waypoints />
                    Tactics
                  </button>
                  {!over && !interval && (
                    <button className="primary" onClick={() => (open(''), jump(nextStop()))}>
                      <FastForward />
                      Skip to {snap.p === 1 ? 'half-time' : 'the end'}
                    </button>
                  )}
                </div>
              </section>
            </div>
          ) : modal === 'Full-time' ? (
            <Final {...{ w, f, live, clubs, side, name, notes }} exit={exit} analysis={() => navigate('Analysis')} />
          ) : modal === 'Match settings' ? (
            <div className="preferences">
              <button className="control" onClick={() => open('Scenes')}>
                <ListVideo />
                Scenes to show in full
              </button>
              {[
                ['Match detail', 'detail', ['Key moments', 'Extended', 'Full match']],
                ['Match speed', 'speed', ['0.5×', '1×', '2×', '4×']],
                ['Camera', 'camera', ['2D Classic', 'Tactical']],
                ['Player names', 'labels', ['In possession', 'All players', 'Off']],
                ['Pitch motion', 'motion', ['Full', 'Reduced']],
              ].map(([label, key, opts]) => (
                <div className="field" key={key}>
                  <small>{label}</small>
                  <Pick
                    value={prefs[key]}
                    set={(v) => {
                      prefs[key] = v
                      bump()
                      storeSoon()
                    }}
                    options={opts}
                  />
                </div>
              ))}
              <button className="primary" onClick={() => open('')}>
                Done
              </button>
            </div>
          ) : modal === 'Key Events' ? (
            <div className="timeline">
              <Events list={shown} name={name} clubs={clubs} detail />
            </div>
          ) : (
            who && (
              <div className="bio">
                <div className="profile">
                  {face(card(snap.on.flat().find((p) => p?.id === who.id) || { id: who.id, r: null, e: 100 }))}
                  <div>
                    <h2>{person(w, who.id)?.name || name(who.id)}</h2>
                    <small>
                      #{live.people[who.id]?.num} • {live.people[who.id]?.pos} • {clubs[who.s].name}
                    </small>
                  </div>
                </div>
                <PlayerLine p={snap.on[who.s].find((p) => p?.id === who.id)} full={person(w, who.id)} bench={snap.bench[who.s].includes(who.id)} />
                {who.s === side && mine >= 0 && (
                  <>
                    <div className="rolebio">
                      <Waypoints />
                      {shapes[setup.Formation][mine][0]} · {lookup(setup, mine).role} · {lookup(setup, mine).duty}
                    </div>
                    {!over && (
                      <button className="primary" onClick={() => navigate('Tactics', mine)}>
                        Change or replace
                        <ArrowRight />
                      </button>
                    )}
                  </>
                )}
                {person(w, who.id) && <Attributes p={person(w, who.id)} />}
                <PhotoCredit id={who.id} />
              </div>
            )
          )}
        </Dialog>
      )}
      {notice && !interval && (
        <div className={'toast ' + (notice.good ? '' : 'bad')} role="status">
          {notice.good ? <Check /> : <TriangleAlert />}
          {notice.text}
        </div>
      )}
      {trouble}
    </div>
  )
}
const names = (live) => Object.fromEntries(Object.entries(live.people).map(([id, p]) => [id, p.short]))
const setupRules = (live, side, w, f) => live.log.filter((c) => c.k === 'staff' && c.n <= live.at + 1).at(-1)?.staff || live.input[side ? 'away' : 'home'].staff || { injury: true, tired: true, threshold: 65 }
// Possession is stored in seconds and shown as a share.
export const shareOf = (st) => {
  const t = st[0][0] + st[1][0] || 1,
    a = st[0][0] + st[1][0] ? Math.round((st[0][0] / t) * 100) : 50
  return st.map((x, i) => x.map((v, k) => (k === 0 ? (i ? 100 - a : a) : v)))
}
function PlayerLine({ p, full, bench }) {
  if (!p) return <p className="muted">{bench ? 'He is on the bench.' : 'He is no longer on the pitch.'}</p>
  return (
    <div className="factrow">
      <Fact label="Rating">{p.r.toFixed(1)}</Fact>
      {full && <Fact label="Ability">{level(full)}</Fact>}
      <Fact label="Condition">{p.e}%</Fact>
      <Fact label="Goals">{p.g}</Fact>
      <Fact label="Booked">{p.y ? 'Yes' : 'No'}</Fact>
    </div>
  )
}
function TeamNews({ live, clubs, side, start, tactics, best, picked, f }) {
  const scout = useReport(f, clubs[side].id.startsWith('nat:'))
  const input = [live.input.home, live.input.away],
    fresh = new Set((picked?.changes || []).map((c) => c.in.id))
  return (
    <div className="teamnews">
      <div className="twocol tight">
        {input.map((t, s) => (
          <div key={s}>
            <h3>
              <Crest club={clubs[s]} />
              {clubs[s].name}
            </h3>
            <small>
              {t.setup.Formation} · {s === side ? t.setup.Mentality : 'Expected to be ' + t.setup.Mentality.toLowerCase()}
              {{ Free: s === side ? ' · Free movement' : ' and to roam', Strict: s === side ? ' · Strict shape' : ' and to keep their shape' }[t.setup.Movement] || ''}
              {{ 'Man to man': ' · Man-to-man marking', 'Hybrid press': ' · Hybrid press' }[t.setup.Defending] || ''}
            </small>
            <ol className="sheet">
              {t.xi.map((p, i) => (
                <li key={p.id} className={s === side && fresh.has(p.id) ? 'new' : ''}>
                  <b>{p.num}</b>
                  {p.name}
                  <small>{shapes[t.setup.Formation][i][0]}</small>
                </li>
              ))}
            </ol>
            <p className="muted">Bench: {t.bench.map((p) => p.name).join(', ')}</p>
          </div>
        ))}
      </div>
      {picked && <Changes list={picked.changes} max={4} />}
      {picked?.reasons && <PlanNote r={picked} />}
      <div className="dialogactions">
        {scout && (
          <button className="control" onClick={scout}>
            <Binoculars />
            Scout report
          </button>
        )}
        {best && (
          <>
            <button className="control" onClick={() => best(true)}>
              <ClipboardList />
              Pick tactics
            </button>
            <button className="control" onClick={() => best(false)}>
              <Wand2 />
              Pick best XI
            </button>
          </>
        )}
        <button className="control" onClick={tactics}>
          <Waypoints />
          Change tactics
        </button>
        <button className="primary" data-first onClick={start}>
          Kick off
          <ArrowRight />
        </button>
      </div>
    </div>
  )
}
function Interval({ snap, clubs, side, notes, team, talked, talk, tactics, go }) {
  const half = snap.p === 1,
    title = half ? 'Half-time team talk' : snap.p === 2 ? 'Extra time' : 'Extra-time break'
  const box = useRef()
  useFocus(box, null, !!talked)
  return (
    <div className="overlay">
      <div className="panel interval" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <div className="paneltop">
          <h2>
            <MessageSquare />
            {title}
          </h2>
          <strong>
            {clubs[0].abbr}{' '}
            <b>
              {snap.score[0]} – {snap.score[1]}
            </b>{' '}
            {clubs[1].abbr}
          </strong>
        </div>
        <div className="talkbody">
          <div className="teamfaces">
            {team
              .filter((p) => !p.empty)
              .slice(-5)
              .map((p) => (
                <div key={p.id}>{face(p)}</div>
              ))}
          </div>
          <h2>{talked ? reaction(talked.v) : 'What will you tell the players?'}</h2>
          {talked ? (
            <div className="reaction">
              <p>“{TALKS[talked.tone].line}”</p>
              <small>{talked.tone}</small>
            </div>
          ) : (
            <div className="speeches">
              {Object.entries(TALKS).map(([k, t]) => (
                <button key={k} onClick={() => talk(k)}>
                  <b>{k}</b>
                  <span>{half ? t.line : t.line.replace('forty-five', 'thirty')}</span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          )}
          <div className="intervalReport">
            <h3>
              <ChartNoAxesCombined />
              {half ? 'Half-time analysis' : 'Analysis'}
            </h3>
            <Notes notes={notes} />
          </div>
          <div className="dialogactions">
            <button className="control" onClick={tactics}>
              <Waypoints />
              Make changes
            </button>
            <button className={talked ? 'primary' : 'control'} data-first={talked ? '' : undefined} onClick={go}>
              {talked ? '' : 'Skip talk and '}
              {talked ? (half ? 'Start second half' : 'Start the next period') : half ? 'start second half' : 'play on'} <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
function Final({ w, f, live, clubs, side, name, notes, exit, analysis }) {
  const r = live.report,
    best = r.lines.flatMap((l, s) => Object.entries(l).map(([id, x]) => ({ id, s, ...x }))).sort((a, b) => b.r - a.r)[0]
  const xg = r.stats.map((s) => s[STAT.indexOf('xg')])
  return (
    <div className="finalReport">
      <h2>
        {clubs[0].name} {r.score[0]} – {r.score[1]} {clubs[1].name}
      </h2>
      {r.pens && (
        <p>
          {clubs[r.winner].name} win {Math.max(...r.pens)}–{Math.min(...r.pens)} on penalties.
        </p>
      )}
      <p className="muted">
        Player of the match: {name(best.id)} ({clubs[best.s].name}), {best.r.toFixed(1)} · Expected goals {xg[0].toFixed(2)} – {xg[1].toFixed(2)}
      </p>
      <Notes notes={{ good: notes.good, bad: notes.bad }} />
      <div className="dialogactions">
        <button className="control" onClick={analysis}>
          Match analysis
        </button>
        <button className="primary" onClick={exit} data-first>
          Finish
          <ArrowRight />
        </button>
      </div>
    </div>
  )
}
// The table includes the score on screen until the result is posted.
function LiveTable({ w, f, snap }) {
  const { go } = useGame()
  const league = isLeague(f.c),
    euro = EURO[f.c] && f.tie == null
  if (!league && !euro)
    return (
      <Section title={compName(w, f.c)} icon={<Trophy />} cls="standings">
        <div className="pad">
          <p>
            {f.r}. {f.tie != null ? 'The winner goes through to the next round.' : 'Group and tournament tables are on the Competitions page.'}
          </p>
          <Report f={{ ...f, s: snap.score, rep: null, e: [] }} />
        </div>
      </Section>
    )
  const rows = (league ? table(w, f.c) : euroTable(w, f.c)).map((r) => ({ ...r }))
  if (!f.s)
    [f.h, f.a].forEach((id, s) => {
      const r = rows.find((x) => x.id === id),
        [a, b] = s ? [snap.score[1], snap.score[0]] : snap.score
      r.p++
      r.gf += a
      r.ga += b
      r.gd += a - b
      r[a > b ? 'w' : a < b ? 'l' : 'd']++
      r.pts += a > b ? 3 : a === b ? 1 : 0
    })
  rows.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || (w.clubs[a.id].name < w.clubs[b.id].name ? -1 : 1))
  return (
    <Section title={f.s ? compName(w, f.c) : 'Live League Table'} icon={<Trophy />} cls="standings">
      <Standings rows={rows} zoneOf={(i) => (league ? zone(w, f.c, i, rows.length) : euroZone(i))} />
    </Section>
  )
}
