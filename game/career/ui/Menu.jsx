import React, { useMemo, useRef, useState } from 'react'
import { ArrowRight, Play, Plus, Upload, Download, Trash2, History, Info, Shield, Globe, ChevronLeft, FolderClock } from 'lucide-react'
import pack from '../data/england.json'
import { resource } from '../../src'
import Dialog from './Dialog'
import { careerSteps, nowDate } from '../core/advance'
import { premier, championship, leagueOne, leagueTwo, spain, germany, italy, france } from '../data/clubs'
import { NATIONS } from '../data/nations'
import { save, load, remove, toFile, fromFile, isTemporary } from '../store/saves'
import { dayText, longDay, seasonText, daysBetween } from '../core/util'
import { Crest, Choice, Tabs } from './parts'

const leagues = [
  ['eng-1', 'Premier League'], ['eng-2', 'Championship'], ['eng-3', 'League One'], ['eng-4', 'League Two'],
  ['esp-1', 'La Liga'], ['ger-1', 'Bundesliga'], ['ita-1', 'Serie A'], ['fra-1', 'Ligue 1'],
]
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
      <div className="entrybg" style={{ backgroundImage: 'linear-gradient(180deg,#0c1019c4,#0c1019 88%),url("' + resource('clubs/emirates.jpg') + '")' }} />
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
          , CC BY-SA 4.0. Player abilities and club finances are Touchline estimates. Club badges and player photos are from Wikimedia Commons, with credits in Settings and on each player’s profile. Badges are trademarks of their clubs. This is an unofficial fan project, not connected to any club, league or player. Stadium photo by{' '}
          <a href="https://commons.wikimedia.org/wiki/File:Emirates_Stadium_-_East_stand_Club_Level.jpg" target="_blank" rel="noreferrer">
            Ed g2s
          </a>
          ,{' '}
          <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">
            CC BY-SA 3.0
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
function Setup({ back, start }) {
  const [name, setName] = useState(''),
    [nat, setNat] = useState('ENG'),
    [job, setJob] = useState('club'),
    [league, setLeague] = useState('eng-1'),
    [club, setClub] = useState(clubsOf['eng-1'][0].id),
    [nation, setNation] = useState('nat:ENG'),
    [when, setWhen] = useState('fresh'),
    [progress, setProgress] = useState(null),
    [error, setError] = useState('')
  const nations = useMemo(() => [...NATIONS].sort((a, b) => a.name.localeCompare(b.name)), [])
  const wantClub = job !== 'nation',
    wantNation = job !== 'club',
    list = clubsOf[league]
  const now = nowDate(pack)
  async function go() {
    setError('')
    setProgress(0.01)
    try {
      const steps = careerSteps({ pack, seed: crypto.randomUUID().slice(0, 13), club: wantClub ? club : null, nation: wantNation ? nation : null, manager: { name: name.trim() || 'Alex Morgan', nat }, start: when })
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
                ['now', 'Round 12', longDay(now), 'Keeps the 110 real Premier League results from rounds 1–11. Everything else up to this date is simulated, and player match statistics start from zero.'],
              ].map(([key, title, date, text]) => (
                <button key={key} role="radio" aria-checked={when === key} className={when === key ? 'chosen' : ''} onClick={() => setWhen(key)}>
                  <b>{title}</b>
                  <em>{date}</em>
                  <small>{text}</small>
                </button>
              ))}
            </div>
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
                <Choice
                  label="League"
                  value={league}
                  options={leagues}
                  set={(key) => {
                    setLeague(key)
                    setClub(clubsOf[key][0].id)
                  }}
                />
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
