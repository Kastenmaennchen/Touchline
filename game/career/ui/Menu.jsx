import React, { useMemo, useRef, useState } from 'react'
import { ArrowRight, Play, Plus, Upload, Download, Trash2, History, Info, Shield, Globe, ChevronLeft, FolderClock } from 'lucide-react'
import pack from '../data/england.json'
import { resource } from '../../src'
import Dialog from './Dialog'
import { careerSteps, matchdays } from '../core/advance'
import { premier, championship, leagueOne, leagueTwo, spain, germany, italy, france } from '../data/clubs'
import { NATIONS } from '../data/nations'
import { STADIUMS } from '../data/stadiums'
import { save, load, remove, toFile, fromFile, isTemporary } from '../store/saves'
import { dayText, longDay, seasonText, daysBetween } from '../core/util'
import { Crest, Choice, Tabs, Fact, CompBadge } from './parts'
import { LEAGUES, TOP } from '../data/leagues'
import { financeOf } from '../data/finance'

// The five big leagues, then England's lower divisions
const leagues = [...TOP, 'eng-2', 'eng-3', 'eng-4']
// The game starts in the player's own country where it can tell: his nationality and his league
const HOME = { GB: 'ENG', ES: 'ESP', IT: 'ITA', DE: 'GER', AT: 'AUT', CH: 'SUI', FR: 'FRA', BE: 'BEL', NL: 'NED', PT: 'POR', US: 'USA', BR: 'BRA', AR: 'ARG' }
const homeNation = () => {
  const [language, region] = (navigator.language || 'en-GB').split('-')
  return HOME[(region || { de: 'DE', es: 'ES', it: 'IT', fr: 'FR' }[language] || '').toUpperCase()] || 'ENG'
}
const leagueOf = (nation) => TOP.find((k) => LEAGUES[k].nation === nation) || TOP[0]
const clubsOf = {
  'eng-1': pack.teams.map((t) => ({ ...premier[t.abbr], ...t })),
  'eng-2': championship, 'eng-3': leagueOne, 'eng-4': leagueTwo, 'esp-1': spain, 'ger-1': germany, 'ita-1': italy, 'fra-1': france,
}
export function download(w) {
  const url = URL.createObjectURL(new Blob([toFile(w)], { type: 'application/json' })),
    a = document.createElement('a')
  a.href = url
  a.download = 'touchline-' + w.me.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + w.date + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
// What the board of each club would expect, from its strength against the rest of the league
function outlook(list, c) {
  const at = [...list].sort((a, b) => b.strength - a.strength).indexOf(c) / list.length
  const top = list === clubsOf['eng-2'] || list === clubsOf['eng-3'] || list === clubsOf['eng-4']
  return at < 0.2 ? (top ? 'Promotion favourites' : 'Title contenders') : at < 0.4 ? (top ? 'Play-off places' : 'European places') : at < 0.75 ? 'Mid-table' : 'Fighting relegation'
}

export default function Menu({ rows, error, fail, open, refresh, playDemo, start }) {
  // The last club's ground if there is a picture, otherwise a different one every day
  const grounds = Object.values(STADIUMS),
    ground = STADIUMS[rows?.[0]?.club] || grounds[Math.floor(Date.now() / 864e5) % grounds.length]
  const [setup, showSetup] = useState(false),
    [sure, confirm] = useState(null),
    file = useRef()
  const last = rows?.[0]
  async function bring(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    fail('')
    try {
      const w = fromFile(await f.text())
      if (rows.some((r) => r.id === w.id)) w.id += '-' + Date.now().toString(36)
      await save(w)
      start(w)
    } catch (x) {
      fail(x.message)
    }
  }
  async function out(id) {
    try {
      download(await load(id))
    } catch (x) {
      fail(x.message)
    }
  }
  if (setup) return <Setup back={() => showSetup(false)} start={start} />
  return (
    <div className="entry">
      <div className="entrybg" style={{ backgroundImage: 'linear-gradient(180deg,#0c1019c4,#0c1019 88%),url("' + resource(ground[0]) + '")' }} />
      <div className="entrybody">
        <div className="logo">
          <img src={resource('mark.svg')} alt="" />
          TOUCHLINE
        </div>
        <h1>Your team. Your decisions.</h1>
        {error && (
          <p className="warnbox" role="alert">
            <Info />
            {error}
          </p>
        )}
        <div className="entrycards">
          {last && (
            <button className="panel entrycard main" onClick={() => open(last.id)}>
              <Crest club={{ id: last.club, crest: last.crest, abbr: last.abbr, colors: last.colors }} />
              <span>
                <small>Continue</small>
                <b>{last.clubName}</b>
                <small>
                  {last.name} · {longDay(last.date)}
                </small>
              </span>
              <ArrowRight />
            </button>
          )}
          <button className={'panel entrycard ' + (last ? '' : 'main')} onClick={() => showSetup(true)}>
            <i className="entryicon">
              <Plus />
            </i>
            <span>
              <b>New career</b>
              <small>Choose a club or country and take charge</small>
            </span>
            <ArrowRight />
          </button>
          <button className="panel entrycard" onClick={playDemo}>
            <i className="entryicon alt">
              <Play />
            </i>
            <span>
              <b>Play demo</b>
              <small>Arsenal vs Man City</small>
            </span>
            <ArrowRight />
          </button>
        </div>
        <section className="panel saves">
          <div className="paneltop">
            <h2>
              <History />
              Saved careers
            </h2>
            <button className="link" onClick={() => file.current.click()}>
              <Upload />
              Import a file
            </button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={bring} />
          </div>
          {!rows ? (
            <p className="empty">Loading saved careers…</p>
          ) : !rows.length ? (
            <p className="empty">No careers yet. Start a new one, or import a file you exported earlier.</p>
          ) : (
            rows.map((r) => (
              <div className="saverow" key={r.id}>
                <Crest club={{ id: r.club, crest: r.crest, abbr: r.abbr, colors: r.colors }} />
                <button className="savename" onClick={() => open(r.id)}>
                  <b>{r.name}</b>
                  <small>
                    {r.clubName} · {longDay(r.date)} · Saved {new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </small>
                </button>
                {r.points.map((p) => (
                  <button className="control point" key={p.id} title={'Open the checkpoint from ' + dayText(p.date, true)} onClick={() => open(p.id)}>
                    <FolderClock />
                    {dayText(p.date)}
                  </button>
                ))}
                <button className="iconbtn" aria-label={'Export ' + r.name} title="Export to a file" onClick={() => out(r.id)}>
                  <Download />
                </button>
                <button className="iconbtn" aria-label={'Delete ' + r.name} title="Delete" onClick={() => confirm(r)}>
                  <Trash2 />
                </button>
              </div>
            ))
          )}
          {isTemporary() && (
            <p className="warnbox">
              <Info />
              This browser is blocking storage, so careers will be lost when you close the page. Export your career to keep it.
            </p>
          )}
        </section>
        <p className="fineprint">
          Squad data as of {dayText(pack.snapshot, true)}. Squads outside the Premier League, managers and caps come from{' '}
          <a href="https://en.wikipedia.org/" target="_blank" rel="noreferrer">
            Wikipedia
          </a>
          , CC BY-SA 4.0. Fixtures of the other four big leagues are from openfootball. Club finances follow published figures from Deloitte, Capology, LaLiga, the DFL and Calcio e Finanza, completed with estimates. Player abilities are Touchline estimates. Club badges and player photos are from Wikimedia Commons, with credits in Settings and on each player’s profile. Badges are trademarks of their clubs. This is an unofficial fan project, not connected to any club, league or player. Stadium photo by{' '}
          <a href={ground[5]} target="_blank" rel="noreferrer">
            {ground[2]}
          </a>
          ,{' '}
          <a href={ground[4]} target="_blank" rel="noreferrer">
            {ground[3]}
          </a>
          , darkened.
        </p>
      </div>
      {sure && (
        <Dialog title="Delete this career?" close={() => confirm(null)}>
          <div className="clubdetail">
            <p>
              {sure.name} at {sure.clubName}, {dayText(sure.date, true)}. The career and its checkpoints will be removed from this browser. This cannot be undone.
            </p>
            <div className="dialogactions">
              <button className="control" onClick={() => confirm(null)}>
                Keep it
              </button>
              <button
                className="primary danger"
                onClick={async () => {
                  await remove(sure.id)
                  confirm(null)
                  refresh()
                }}
              >
                Delete career
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
// What the manager can expect to find at a club
function ClubFacts({ c }) {
  const f = c && financeOf(c.id)
  if (!f) return null
  const m = (v) => '€' + (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)) + 'm'
  return (
    <div className="factrow clubfacts" aria-live="polite">
      <Fact label="Transfer budget">{m(f.spend)}</Fact>
      <Fact label="Player wages a year">{m(f.wages)}</Fact>
      <Fact label="Training ground">{f.fac.train}/20</Fact>
      <Fact label="Youth academy">{f.fac.youth}/20</Fact>
      <Fact label="Owners">{f.owner}</Fact>
    </div>
  )
}
function Setup({ back, start }) {
  const [name, setName] = useState(''),
    [nat, setNat] = useState(homeNation),
    [job, setJob] = useState('club'),
    [league, setLeague] = useState(() => leagueOf(homeNation())),
    [club, setClub] = useState(() => clubsOf[leagueOf(homeNation())][0].id),
    [nation, setNation] = useState(() => 'nat:' + homeNation()),
    [when, setWhen] = useState('fresh'),
    [matchday, setMatchday] = useState(10),
    [progress, setProgress] = useState(null),
    [error, setError] = useState('')
  const nations = useMemo(() => [...NATIONS].sort((a, b) => a.name.localeCompare(b.name)), [])
  const wantClub = job !== 'nation',
    wantNation = job !== 'club',
    list = clubsOf[league]
  // A country's calendar follows its own league where that is one of the big five.
  const base = wantClub ? league : leagueOf(nation.slice(4)),
    days = useMemo(() => matchdays(pack, base), [base]),
    from = days[Math.min(matchday, days.length) - 1]
  async function go() {
    setError('')
    setProgress(0.01)
    try {
      const steps = careerSteps({ pack, seed: crypto.randomUUID().slice(0, 13), club: wantClub ? club : null, nation: wantNation ? nation : null, manager: { name: name.trim() || 'Alex Morgan', nat }, from: when === 'matchday' ? { c: base, r: from.r } : null, budget: 40 })
      let r = steps.next()
      await new Promise((ok) => setTimeout(ok, 60))
      while (!r.done) {
        const t = performance.now()
        while (!r.done && performance.now() - t < 40) r = steps.next()
        if (!r.done && r.value.date) setProgress(0.15 + 0.85 * (daysBetween('2026-07-01', r.value.date) / daysBetween('2026-07-01', r.value.target)))
        await new Promise((ok) => setTimeout(ok, 0))
      }
      const w = r.value
      await save(w)
      start(w)
    } catch (e) {
      console.error(e)
      setProgress(null)
      setError('The career could not be created. ' + e.message)
    }
  }
  return (
    <div className="entry">
      <div className="entrybody setup">
        <div className="logo">
          <img src={resource('mark.svg')} alt="" />
          TOUCHLINE
        </div>
        <button className="bare backlink" onClick={back} disabled={progress != null}>
          <ChevronLeft />
          Main menu
        </button>
        <h1>New career</h1>
        <div className="setupgrid">
          <section className="panel setupbox">
            <h2>Manager</h2>
            <label className="textfield">
              Name
              <input value={name} maxLength={32} placeholder="Alex Morgan" onChange={(e) => setName(e.target.value)} />
            </label>
            <Choice label="Nationality" value={nat} set={setNat} options={nations.map((n) => [n.code, n.name])} />
            <h2>Start date</h2>
            <div className="bigchoice" role="radiogroup" aria-label="Start date">
              {[
                ['fresh', 'Pre-season', longDay('2026-07-01'), 'A clean ' + seasonText(2026) + ' season. Every competition starts from zero.'],
                ['matchday', 'During the season', longDay(from.start), 'Pick a matchday. Every match before it is simulated, with tables, cups, statistics and injuries.'],
              ].map(([key, title, date, text]) => (
                <button key={key} role="radio" aria-checked={when === key} className={when === key ? 'chosen' : ''} onClick={() => setWhen(key)}>
                  <b>{title}</b>
                  <em>{date}</em>
                  <small>{text}</small>
                </button>
              ))}
            </div>
            {when === 'matchday' && (
              <Choice
                label={wantClub ? 'Start at' : LEAGUES[base].name}
                value={from.r}
                set={(r) => setMatchday(+r)}
                options={days.map((d) => [d.r, 'Matchday ' + d.r + ' · ' + dayText(d.first)])}
              />
            )}
          </section>
          <section className="panel setupbox">
            <h2>Job</h2>
            <Tabs
              label="Job"
              value={job}
              set={setJob}
              list={[
                ['club', 'Club'],
                ['nation', 'Country'],
                ['both', 'Both'],
              ]}
            />
            {wantClub && (
              <>
                <div className="leaguepick" role="radiogroup" aria-label="League">
                  {leagues.map((key) => (
                    <button
                      key={key}
                      role="radio"
                      aria-checked={league === key}
                      className={(TOP.includes(key) ? 'top' : '') + (league === key ? ' chosen' : '')}
                      onClick={() => {
                        setLeague(key)
                        setClub(clubsOf[key][0].id)
                      }}
                    >
                      {TOP.includes(key) && <CompBadge id={key} />}
                      {LEAGUES[key].name}
                    </button>
                  ))}
                </div>
                <div className="clubpick" role="radiogroup" aria-label="Club">
                  {list.map((c) => (
                    <button key={c.id} role="radio" aria-checked={club === c.id} className={club === c.id ? 'chosen' : ''} onClick={() => setClub(c.id)} title={c.name + ' · ' + c.stadium}>
                      <Crest club={c} />
                      <span>
                        {c.name}
                        <small>{outlook(list, c)}</small>
                      </span>
                    </button>
                  ))}
                </div>
                <ClubFacts c={list.find((c) => c.id === club)} />
              </>
            )}
            {wantNation && (
              <>
                <Choice label="Country" value={nation} set={setNation} options={nations.map((n) => [n.id, n.name + ' (' + n.conf + ')'])} />
                <p className="note">
                  <Globe />
                  Squads are based on the latest real call-ups. Small countries that are short of players are topped up with generated names.
                </p>
              </>
            )}
          </section>
        </div>
        {error && (
          <p className="warnbox" role="alert">
            <Info />
            {error}
          </p>
        )}
        <div className="setupfoot">
          <p>
            <Shield />
            Squad data as of {dayText(pack.snapshot, true)}. Abilities are Touchline estimates.
          </p>
          <button className="primary big" onClick={go} disabled={progress != null}>
            {progress == null ? (
              <>
                Start career
                <ArrowRight />
              </>
            ) : (
              'Building your world… ' + Math.round(progress * 100) + '%'
            )}
          </button>
        </div>
        {progress != null && (
          <div className="loadbar" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin="0" aria-valuemax="100">
            <i style={{ width: progress * 100 + '%' }} />
          </div>
        )}
      </div>
    </div>
  )
}
