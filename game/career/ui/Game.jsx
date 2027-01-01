import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  LayoutDashboard, Mail, CalendarDays, Users, Waypoints, Dumbbell, Headset, GraduationCap, ArrowLeftRight, Binoculars, Wallet, Landmark, Trophy, Flag, Briefcase, BookOpen, Settings, ArrowRight, ChevronRight, Menu as MenuIcon, X, Check, Square, TriangleAlert, FastForward,
} from 'lucide-react'
import { resource } from '../../src'
import { advance, finishUserMatch, nextFixture, userFixture } from '../core/advance'
import { simulate, matchInput } from '../core/results'
import { clubFixtures, compName } from '../core/competitions'
import { unread } from '../core/inbox'
import { longDay, dayText, daysBetween } from '../core/util'
import { Live } from '../core/live'
import { save, saveLive } from '../store/saves'
import { onBackup } from '../store/backup'
import { GameContext } from './game-context'
import { Crest } from './parts'
import Dialog from './Dialog'
import Home from './Home'
import Inbox from './Inbox'
import { Schedule, Report } from './Schedule'
import { SquadPage, PlayerCard } from './Squad'
import TacticsPage from './Tactics'
import Training from './Training'
import { StaffPage, Youth, Finances, Board } from './ClubPages'
import { Transfers, Scouting } from './Market'
import { Competitions, ClubCard } from './Competitions'
import { NationPage, Jobs, HistoryPage, SettingsPage, SeasonReview, RealSquads } from './CareerPages'
import { canUpgrade, learnRoles } from '../core/upgrade'
import { assistantTeam, useTeam } from '../core/selection'
import { assistantPlan, usePlan } from '../core/assistant'
import { brief, ensureScout } from '../core/opponent'
import Match from './Match'

const groups = [
  ['Club', [['Home', LayoutDashboard], ['Inbox', Mail], ['Schedule', CalendarDays]]],
  ['First Team', [['Squad', Users, 1], ['Tactics', Waypoints, 1], ['Training', Dumbbell, 1], ['Coaching Staff', Headset, 1], ['Youth Academy', GraduationCap, 1]]],
  ['Recruitment', [['Transfers', ArrowLeftRight, 1], ['Scouting', Binoculars, 1]]],
  ['Boardroom', [['Finances', Wallet, 1], ['Board', Landmark, 1]]],
  ['Football', [['Competitions', Trophy], ['National Team', Flag]]],
  ['Career', [['Jobs', Briefcase], ['History', BookOpen], ['Settings', Settings]]],
]
const pages = {
  Home, Inbox, Schedule, Squad: SquadPage, Tactics: TacticsPage, Training, 'Coaching Staff': StaffPage, 'Youth Academy': Youth, Transfers, Scouting, Finances, Board, Competitions, 'National Team': NationPage, Jobs, History: HistoryPage, Settings: SettingsPage,
}
// Inbox links use short names.
const LINKS = { schedule: 'Schedule', board: 'Board', squad: 'Squad', transfers: 'Transfers', tactics: 'Tactics', training: 'Training', youth: 'Youth Academy', competitions: 'Competitions', nation: 'National Team', jobs: 'Jobs' }
const pause = () => new Promise((ok) => setTimeout(ok, 0))

// On a match day the morning is processed first, so the header goes straight to the match.
const settle = (w) => {
  if (w.phase === 0 && userFixture(w)) advance(w)
  return w
}
export default function Game({ world, leave }) {
  const [w] = useState(() => settle(world))
  const [rev, bump] = useReducer((x) => x + 1, 0),
    [{ page, arg }, turn] = useState({ page: 'Home', arg: null }),
    [dialogs, setDialogs] = useState([]),
    [drawer, drawOut] = useState(false),
    [toast, setToast] = useState(null),
    [busy, setBusy] = useState(null),
    [match, setMatch] = useState(null),
    [trouble, setTrouble] = useState(''),
    [saved, setSaved] = useState(null),
    [files, setFiles] = useState({ at: null, error: '' })
  const timer = useRef(),
    saving = useRef(),
    stop = useRef(false),
    point = useRef(null),
    working = useRef(false),
    alive = useRef(true)
  const prefs = (w.prefs = w.prefs || { speed: '1×', detail: 'Key moments', labels: 'In possession', camera: '2D Classic', stops: 'Important messages', motion: 'Full' })

  function notify(text, good = true) {
    clearTimeout(timer.current)
    setToast({ text, good })
    timer.current = setTimeout(() => setToast(null), 3200)
  }
  // Autosave. The first save of a session and the first of each month also keep the previous state as a checkpoint.
  function store() {
    clearTimeout(saving.current)
    saving.current = null
    const month = w.date.slice(0, 7),
      checkpoint = point.current !== month
    point.current = month
    return save(w, { checkpoint })
      .then(() => {
        if (!alive.current) return
        setSaved(Date.now())
        setTrouble('')
      })
      .catch((e) => {
        console.error(e)
        if (alive.current) setTrouble('Your career could not be saved (' + (e.message || e.name) + '). Export it from Settings to keep your progress.')
      })
  }
  // Where the game also writes backup files, a failed one is reported. The career itself is still saved in the browser.
  useEffect(() => onBackup(({ at, error }) => setFiles({ at, error })), [])
  const warning = trouble || (files.error && 'The backup file was not written: ' + files.error + '. Your career is still saved in this browser.')
  const storeSoon = () => {
    clearTimeout(saving.current)
    saving.current = setTimeout(store, 700)
  }
  // Older careers learn which players can fill several positions.
  useEffect(() => {
    const learned = learnRoles(w),
      hired = ensureScout(w),
      mails = w.nextMail
    // The scout also reports when a career from before his time is opened on the day before a match.
    if (!w.live) brief(w)
    if (learned || hired || w.nextMail > mails) act(() => {})
  }, [])
  // Careers from before the real squads are offered them once. Nothing changes without the player's answer.
  useEffect(() => {
    if (canUpgrade(w) && !w.data.asked && !w.live) show('Use real squads?', <RealSquads />)
  }, [])
  useEffect(() => {
    alive.current = true
    const flush = () => saving.current && store()
    const hide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', hide)
    return () => {
      alive.current = false
      stop.current = true
      document.removeEventListener('visibilitychange', hide)
      flush()
      clearTimeout(timer.current)
    }
  }, [])
  // Every change to the career goes through here, so the screen and the save always follow.
  function act(fn) {
    if (working.current) return { ok: false, text: '' }
    const r = fn(w)
    if (r?.text) notify(r.text, r.ok !== false)
    bump()
    storeSoon()
    return r || { ok: true }
  }
  function go(to, value = null) {
    turn({ page: LINKS[to] || to, arg: value })
    setDialogs([])
    drawOut(false)
    window.scrollTo(0, 0)
  }
  const show = (title, body, cls) => setDialogs((d) => [...d, { title, body, cls }]),
    close = () => setDialogs((d) => d.slice(0, -1))

  const today = w.phase === 1 ? userFixture(w) : null
  const next = useMemo(() => {
    const a = w.me.club ? nextFixture(w) : null,
      b = w.me.nation ? nextFixture(w, w.me.nation) : null
    return a && b ? (a.d <= b.d ? a : b) : a || b
  }, [rev, w.date])

  // Moves the calendar in short slices so the interface keeps responding.
  async function run(days = Infinity) {
    if (working.current) return
    working.current = true
    stop.current = false
    const from = w.date,
      max = Math.min(days, w.me.club || w.me.nation ? 40 : 7)
    let result = null
    setBusy({ from, date: w.date })
    try {
      while (!result && !stop.current) {
        const t = performance.now(),
          first = w.nextMail
        while (performance.now() - t < 26 && !result) {
          const r = advance(w, 26)
          if (r.stop) result = r
          else if (r.busy) break
          else if (daysBetween(from, w.date) >= max) result = { stop: 'day' }
          else if (prefs.stops === 'Every message' && w.nextMail > first) result = { stop: 'mail', id: w.inbox[0].id }
        }
        setBusy({ from, date: w.date })
        await pause()
      }
    } catch (e) {
      console.error(e)
      setTrouble('The calendar stopped because of an error: ' + e.message + '. Your last save is safe.')
      working.current = false
      setBusy(null)
      return
    }
    if (result?.stop !== 'season') settle(w)
    working.current = false
    if (!alive.current) return
    setBusy(null)
    bump()
    store()
    if (result?.stop === 'mail') go('Inbox', result.id)
    if (result?.stop === 'match') go('Home')
    if (result?.stop === 'season') {
      go('Home')
      show('Season review', <SeasonReview year={result.season} />, 'wide')
    }
  }
  function openMatch() {
    const f = w.live ? w.fixtures.find((x) => x.id === w.live.id) : today
    if (!f) return
    const live = w.live ? new Live(w.live.input, w.live.log, w.live.at) : new Live(matchInput(w, f))
    if (!w.live) {
      w.live = { id: f.id, input: live.input, log: [], at: 0 }
      // Replaces any record of the same fixture left by a later version of this career.
      saveLive(w).catch(() => {})
      store()
    }
    window.scrollTo(0, 0)
    setDialogs([])
    setMatch({ f, live })
  }
  // Before kick-off the assistant can still pick the team. The match is then set up again with the new players.
  function repick(plan) {
    const { f, live } = match
    if (live.at || live.log.length || f.s) return null
    const national = f.h !== w.me.club && f.a !== w.me.club,
      r = plan ? assistantPlan(w, { national, f }) : assistantTeam(w, { national, comp: f.c })
    if (plan) usePlan(w, r, national)
    else useTeam(w, r, national)
    const next = new Live(matchInput(w, f))
    w.live = { id: f.id, input: next.input, log: [], at: 0 }
    saveLive(w).catch(() => {})
    store()
    setMatch({ f, live: next })
    return r
  }
  function instant() {
    if (!today) return
    const f = today
    finishUserMatch(w, f, simulate(w, f))
    bump()
    run(1).then(() => show(w.clubs[f.h].name + ' vs ' + w.clubs[f.a].name, <Report f={f} />, 'wide'))
  }
  const game = { w, rev, act, go, show, close, notify, arg, prefs, today, next, busy, openMatch, instant, run, store, storeSoon, leave, saved, setTrouble, player: (id) => show('Player', <PlayerCard id={id} />, 'wide playercard'), club: (id) => (id === w.me.club ? go('Squad') : show('Club', <ClubCard id={id} />, 'wide')), report: (f) => show(w.clubs[f.h].name + ' vs ' + w.clubs[f.a].name, <Report f={f} />, 'wide') }

  if (match)
    return (
      <GameContext.Provider value={game}>
        <Match
          {...match}
          keep={(live) => {
            if (!w.live) return
            Object.assign(w.live, { log: live.log, at: live.at })
          }}
          repick={repick}
          quick={() => saveLive(w).catch(() => {})}
          finish={(live) => {
            if (!match.f.s) {
              finishUserMatch(w, match.f, live.report)
              bump()
              store()
            }
          }}
          exit={() => {
            const over = !!match.f.s
            setMatch(null)
            go('Home')
            if (over) run(1)
            else store()
          }}
        />
        {dialogs.map((d, i) => (
          <Dialog key={i} title={d.title} close={close} cls={d.cls}>
            <div className="clubdetail">{d.body}</div>
          </Dialog>
        ))}
        {warning && <Trouble text={warning} />}
      </GameContext.Provider>
    )
  const me = w.clubs[w.me.club || w.me.nation],
    Page = pages[page] || Home
  const blocked = !w.me.club && groups.flatMap((g) => g[1]).find((x) => x[0] === page)?.[2]
  const form = me ? clubFixtures(w, me.id).filter((f) => f.s && f.c !== 'fri').slice(-5) : []
  const n = unread(w)
  return (
    <GameContext.Provider value={game}>
      <div className={'club career ' + (drawer ? 'drawn' : '')}>
        {drawer && <button className="veil" aria-label="Close menu" onClick={() => drawOut(false)} />}
        <div className="side">
          <div className="logo">
            <img src={resource('mark.svg')} alt="" />
            TOUCHLINE
            <button className="iconbtn hideMenu" aria-label="Close menu" onClick={() => drawOut(false)}>
              <X />
            </button>
          </div>
          <div className="identity">
            {me ? <Crest club={me} /> : <Briefcase />}
            <div>
              {me ? me.name : w.me.name}
              <small>{w.me.club ? (me.league ? compName(w, me.league) : 'No league') : w.me.nation ? 'National team' : 'Between jobs'}</small>
            </div>
          </div>
          {groups.map(([title, items]) => {
            const list = items.filter((x) => !x[2] || w.me.club)
            return list.length ? (
              <div role="navigation" key={title} className="menuGroup" aria-label={title}>
                <small>{title}</small>
                {list.map(([name, Icon]) => (
                  <button key={name} aria-current={page === name ? 'page' : undefined} className={page === name ? 'active' : ''} onClick={() => go(name)}>
                    <Icon />
                    {name}
                    {name === 'Inbox' && n > 0 && <b aria-label={n + ' unread'}>{n > 99 ? '99+' : n}</b>}
                  </button>
                ))}
              </div>
            ) : null
          })}
          {form.length > 0 && (
            <button className="formblock" onClick={() => go('Schedule')}>
              <small>
                Recent form <ChevronRight />
              </small>
              <span>
                {form.map((f) => {
                  const [a, b] = f.h === me.id ? f.s : [f.s[1], f.s[0]],
                    r = a > b ? 'W' : a < b ? 'L' : 'D'
                  return (
                    <b key={f.id} className={r}>
                      {r}
                    </b>
                  )
                })}
              </span>
            </button>
          )}
        </div>
        <div className="clubbody">
          <div className="clubhead">
            <button className="iconbtn showMenu" aria-label="Open menu" onClick={() => drawOut(true)}>
              <MenuIcon />
            </button>
            <h1>{page === 'Home' ? (w.me.club ? 'Club Overview' : 'Overview') : page}</h1>
            <div className="today" aria-live="off">
              <CalendarDays />
              {longDay(busy?.date || w.date)}
            </div>
            {busy ? (
              <button className="primary advancing" onClick={() => (stop.current = true)}>
                <Square />
                Stop
              </button>
            ) : w.live || today ? (
              <button className="primary" onClick={openMatch}>
                {w.live ? 'Return to Match' : 'Go to Match'}
                <ArrowRight />
              </button>
            ) : (
              <>
                <button className="iconbtn daystep" title="Advance one day" aria-label="Advance one day" onClick={() => run(1)}>
                  <FastForward />
                </button>
                <button className="primary" onClick={() => run()}>
                  Continue
                  {next && <small>{dayText(next.d)}</small>}
                  <ArrowRight />
                </button>
              </>
            )}
          </div>
          {warning && <Trouble text={warning} />}
          <div className={'clubcontent sub' + page.replaceAll(' ', '') + (busy ? ' waiting' : '')} key={page} aria-busy={!!busy}>
            {blocked ? <p className="empty">You are not in charge of a club at the moment. Look at the Jobs page for vacancies.</p> : <Page />}
          </div>
        </div>
        {dialogs.map((d, i) => (
          <Dialog key={i} title={d.title} close={close} cls={d.cls}>
            <div className="clubdetail">{d.body}</div>
          </Dialog>
        ))}
        {toast && (
          <div className={'toast ' + (toast.good ? '' : 'bad')} role="status">
            {toast.good ? <Check /> : <TriangleAlert />}
            {toast.text}
          </div>
        )}
      </div>
    </GameContext.Provider>
  )
}
const Trouble = ({ text }) => (
  <p className="warnbox" role="alert">
    <TriangleAlert />
    {text}
  </p>
)
