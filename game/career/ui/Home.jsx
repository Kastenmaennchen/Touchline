import React, { useState } from 'react'
import { Trophy, Mail, CalendarDays, MapPin, Waypoints, ChevronRight, ArrowRight, Landmark, Smile, Wallet, HeartPulse, Info, Zap, Users, Wand2, Binoculars } from 'lucide-react'
import { resource } from '../../src'
import { useGame } from './game-context'
import { Panel, Link, Crest, Mood, Meter } from './parts'
import { MailRow } from './Inbox'
import { FixtureRow } from './Schedule'
import { table, clubFixtures, compName, aggregate, roundText } from '../core/competitions'
import { mood } from '../core/board'
import { dressingRoom } from '../core/people'
import { windowText } from '../core/market'
import { mySquad } from '../core/world'
import { userSheet } from '../core/results'
import { LEAGUES } from '../data/leagues'
import { BestTeam } from './BestTeam'
import { useReport } from './Scout'
import { signed, dayText, longDay, money, plural, daysBetween } from '../core/util'

export function MiniTable({ rows, me, clubs, open }) {
  const at = Math.max(0, rows.findIndex((r) => r.id === me)),
    from = Math.max(0, Math.min(at - 3, rows.length - 6))
  return (
    <>
      <div className="minirow headings">
        <span>Pos</span>
        <span>Club</span>
        <span>P</span>
        <span>GD</span>
        <span>Pts</span>
      </div>
      {rows.slice(from, from + 6).map((r, i) => (
        <button key={r.id} className={'minirow ' + (r.id === me ? 'us' : '')} onClick={() => open(r.id)}>
          <small>{from + i + 1}</small>
          <div>
            <Crest club={clubs[r.id]} />
            {clubs[r.id].name}
          </div>
          <span>{r.p}</span>
          <span>{signed(r.gd)}</span>
          <b>{r.pts}</b>
        </button>
      ))}
    </>
  )
}
function MatchCard() {
  const { w, next, today, go, openMatch, instant, club, busy, show, close } = useGame()
  const f = w.live ? w.fixtures.find((x) => x.id === w.live.id) : today || next,
    scout = useReport(f, !!f && ![f.h, f.a].includes(w.me.club))
  if (!f)
    return (
      <section className="panel matchcard">
        <div className="arena plain">
          <div className="nofixture">
            <CalendarDays />
            <h2>{w.me.club || w.me.nation ? 'No match arranged' : 'You are between jobs'}</h2>
            <p>{w.me.club ? 'Fixtures for the new season are confirmed in the summer. Press Continue to move on.' : w.me.nation ? 'Press Continue to move to the next international window.' : 'Vacancies are listed on the Jobs page. Clubs may also contact you directly.'}</p>
            {!w.me.club && !w.me.nation && (
              <button className="primary" onClick={() => go('Jobs')}>
                See vacancies
                <ArrowRight />
              </button>
            )}
          </div>
        </div>
      </section>
    )
  const h = w.clubs[f.h],
    a = w.clubs[f.a],
    comp = w.comps[f.c],
    national = [f.h, f.a].includes(w.me.nation) && ![f.h, f.a].includes(w.me.club)
  const tactic = national ? w.natTactic : w.tactic,
    photo = f.h === 'club:pl:3' && !f.n,
    ready = !!today || !!w.live
  const first = f.leg === 2 ? aggregate(w, comp.rounds.at(-1).ties[f.tie], 1) : null,
    gone = !national && w.tactic ? userSheet(w, f).missing : []
  return (
    <section className="panel matchcard">
      <div className="arena" style={{ backgroundImage: photo ? 'linear-gradient(180deg,rgba(8,15,32,.65),rgba(10,19,37,.57) 50%,rgba(9,17,33,.88)),url("' + resource('clubs/emirates.jpg') + '")' : 'radial-gradient(ellipse at 0% 45%,' + h.colors[0] + '4d,transparent 52%),radial-gradient(ellipse at 100% 45%,' + a.colors[0] + '4d,transparent 52%),linear-gradient(180deg,#121b2d,#0f1726)' }}>
        <div className="matchday">
          {LEAGUES[f.c]?.badge ? (
            <span className="lion">
              <img src={resource(LEAGUES[f.c].badge)} alt="" />
            </span>
          ) : (
            <Trophy />
          )}
          {compName(w, f.c)} <i /> {roundText(f)}
          {f.leg ? ' · Leg ' + f.leg : ''}
        </div>
        <button className="versus" aria-label={ready ? 'Open match' : h.name + ' against ' + a.name} onClick={ready ? openMatch : () => club(f.h === w.me.club || f.h === w.me.nation ? f.a : f.h)}>
          <span>
            <Crest club={h} />
            {h.name}
          </span>
          <div>
            <small>{w.live ? 'PAUSED' : today ? 'TODAY' : longDay(f.d).slice(0, -5).toUpperCase()}</small>
            <b>{w.live ? 'LIVE' : f.t}</b>
            <small>{w.live ? 'Resume' : today ? 'KICK-OFF' : 'In ' + plural(daysBetween(w.date, f.d), 'day')}</small>
          </div>
          <span>
            <Crest club={a} />
            {a.name}
          </span>
        </button>
        <div className="weather">
          <MapPin />
          {f.n ? 'Neutral venue' : h.stadium}
          {first && (
            <>
              <i /> First leg {first[1]} – {first[0]}
            </>
          )}
        </div>
        {photo && (
          <button
            className="credit"
            aria-label="Stadium photo credit"
            onClick={() =>
              show(
                'Photo credit',
                <p>
                  “Emirates Stadium – East stand Club Level” by{' '}
                  <a href="https://commons.wikimedia.org/wiki/File:Emirates_Stadium_-_East_stand_Club_Level.jpg" target="_blank" rel="noreferrer">
                    Ed g2s
                  </a>
                  ,{' '}
                  <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">
                    CC BY-SA 3.0
                  </a>
                  . Displayed with a dark overlay.
                </p>,
              )
            }
          >
            <Info />
          </button>
        )}
      </div>
      <div className="matchActions">
        <Waypoints />
        {tactic?.setup.Formation}
        <span className="divider" />
        {gone.length ? (
          <span className="cautiontext">{plural(gone.length, 'starter')} unavailable</span>
        ) : (
          <>
            <i className="positive" />
            {tactic?.setup.Mentality}
          </>
        )}
        <span className="actionlinks">
          {today && !w.live && !busy && (
            <Link
              onClick={() =>
                show(
                  'Play this match instantly?',
                  <div>
                    <p>The match is simulated with your saved team and tactics. You will see the full report, but you cannot make changes during the game.</p>
                    <div className="dialogactions">
                      <button className="control" onClick={close}>
                        Cancel
                      </button>
                      <button
                        className="primary"
                        data-first
                        onClick={() => {
                          close()
                          instant()
                        }}
                      >
                        <Zap />
                        Get the result
                      </button>
                    </div>
                  </div>,
                )
              }
            >
              <Zap />
              Instant result
            </Link>
          )}
          {scout && (
            <Link onClick={scout}>
              <Binoculars />
              Scout report
            </Link>
          )}
          {!w.live && tactic && (
            <Link onClick={() => show('Best available XI', <BestTeam comp={f.c} national={national} />)}>
              <Wand2 />
              Best XI
            </Link>
          )}
          <Link onClick={() => go(national ? 'National Team' : 'Tactics')}>
            Edit Tactics
            <ChevronRight />
          </Link>
        </span>
      </div>
    </section>
  )
}
export default function Home() {
  const { w, go, club, report } = useGame()
  const me = w.me.club ? w.clubs[w.me.club] : null
  const [soon] = useState(5)
  const league = me?.league || 'eng-1',
    rows = table(w, league)
  const all = [w.me.club, w.me.nation].filter(Boolean).flatMap((id) => clubFixtures(w, id)).sort((a, b) => (a.d < b.d ? -1 : 1)),
    coming = all.filter((f) => !f.s).slice(0, soon)
  const room = me ? dressingRoom(w) : null,
    hurt = me ? mySquad(w).filter((p) => p.inj) : []
  return (
    <>
      <div className="homegrid">
        <MatchCard />
        <Panel title={compName(w, league)} icon={Trophy} side={<Link onClick={() => go('Competitions', league)}>Full table<ChevronRight /></Link>} cls="miniLeague">
          <MiniTable rows={rows} me={w.me.club} clubs={w.clubs} open={club} />
        </Panel>
        <Panel title="Inbox" icon={Mail} side={<Link onClick={() => go('Inbox')}>View inbox<ChevronRight /></Link>} cls="letters">
          {w.inbox.slice(0, 4).map((m) => (
            <MailRow key={m.id} m={m} open={() => go('Inbox', m.id)} />
          ))}
          {!w.inbox.length && <p className="empty">No messages yet.</p>}
        </Panel>
        <Panel title="Upcoming Fixtures" icon={CalendarDays} side={<Link onClick={() => go('Schedule')}>Schedule<ChevronRight /></Link>} cls="coming">
          {coming.slice(0, 4).map((f) => (
            <FixtureRow key={f.id} f={f} open={() => (f.s ? report(f) : club([w.me.club, w.me.nation].includes(f.h) ? f.a : f.h))} />
          ))}
          {!coming.length && <p className="empty">Nothing in the calendar yet.</p>}
        </Panel>
      </div>
      {me && (
        <div className="homestrip">
          <button className="panel" onClick={() => go('Board')}>
            <Landmark />
            <span>
              <small>Board confidence</small>
              <b>{mood(w.me.board)}</b>
            </span>
            <Meter v={w.me.board} label={Math.round(w.me.board) + '% confidence'} />
          </button>
          <button className="panel" onClick={() => go('Squad', 'Dressing room')}>
            <Smile />
            <span>
              <small>Squad morale</small>
              <b>
                <Mood v={room?.morale || 60} />
              </b>
            </span>
            <Meter v={room?.morale || 60} label="Average morale" />
          </button>
          <button className="panel" onClick={() => go('Transfers')}>
            <Wallet />
            <span>
              <small>Transfer budget · {windowText(w.date)}</small>
              <b>{money(me.tb)}</b>
            </span>
          </button>
          <button className="panel" onClick={() => go('Squad', 'Unavailable')}>
            {hurt.length ? <HeartPulse className="lowtext" /> : <Users />}
            <span>
              <small>{hurt.length ? 'Next back ' + dayText([...hurt].sort((a, b) => (a.inj.until < b.inj.until ? -1 : 1))[0].inj.until) : 'Medical room'}</small>
              <b>{hurt.length ? plural(hurt.length, 'player') + ' injured' : 'Everyone fit'}</b>
            </span>
          </button>
        </div>
      )}
    </>
  )
}
