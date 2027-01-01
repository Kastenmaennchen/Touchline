import React, { useState } from 'react'
import { LEAGUES, TOP, NATIONAL_CUP } from '../data/leagues'
import { Flag, Briefcase, BookOpen, Trophy, Award, Download, DoorOpen, Info, Medal, Save, SlidersHorizontal, ArrowRight, Users } from 'lucide-react'
import { useGame } from './game-context'
import { Panel, List, Crest, Tabs, Choice, Face, Fact, Meter, Fit, age, Rated, Link } from './parts'
import { FixtureRow } from './Schedule'
import { Standings } from './Competitions'
import TacticsPage from './Tactics'
import { WATCH, watching } from '../core/scenes'
import { download } from './Menu'
import { compName, clubFixtures, position } from '../core/competitions'
import { canUpgrade, useRealSquads } from '../core/upgrade'
import { keepPoint } from '../store/saves'
import { backupState } from '../store/backup'
import { SNAPSHOT } from '../data/squads'
import { CREDITS } from '../data/badges'
import { pool, person, select, natVacancies, applyNation, leaveNation, groupTable } from '../core/nations'
import { leaveClub, apply, acceptJob, chance, mood } from '../core/board'
import { nextFixture } from '../core/advance'
import { ability, POSITIONS, places } from '../core/players'
import { CONF } from '../data/nations'
import { dayText, longDay, seasonText, ordinal, plural, withThe } from '../core/util'

export function NationPage() {
  const { w, go, arg } = useGame(),
    [tab, setTab] = useState(arg === 'Tactics' ? arg : 'Overview')
  if (!w.me.nation)
    return (
      <section className="panel letter">
        <h2>You do not manage a country</h2>
        <p>You can take charge of a national team alongside a club job. Vacancies change every three months.</p>
        <button className="primary" onClick={() => go('Jobs', 'Countries')}>
          See national team jobs
          <ArrowRight />
        </button>
      </section>
    )
  return (
    <>
      <div className="pagebar">
        <Tabs list={['Overview', 'Squad selection', 'Tactics']} value={tab} set={setTab} label="National team" />
      </div>
      {tab === 'Overview' && <NationHome />}
      {tab === 'Squad selection' && <CallUps />}
      {tab === 'Tactics' && (
        <div className="nationtactics">
          <TacticsPage national />
        </div>
      )}
    </>
  )
}
function NationHome() {
  const { w, report, club, go } = useGame(),
    id = w.me.nation,
    c = w.clubs[id],
    games = clubFixtures(w, id)
  const comps = Object.values(w.comps).filter((x) => x.type === 'nations' && x.groups?.some((g) => g.includes(id)) && x.season === w.season)
  return (
    <div className="twocol">
      <div className="stack">
        <Panel title={c.name} icon={Flag}>
          <div className="factrow pad">
            <Fact label="Confederation">{CONF[c.conf]}</Fact>
            <Fact label="Estimated strength">{Math.round(c.strength)}</Fact>
            <Fact label="Association’s view">{mood(w.me.natBoard)}</Fact>
          </div>
          <div className="pad">
            <Meter v={w.me.natBoard} label="Confidence" />
          </div>
        </Panel>
        {comps.map((x) => {
          const g = x.groups.findIndex((y) => y.includes(id))
          return (
            <Panel key={x.id} title={x.name} icon={Trophy} side={<Link onClick={() => go('Competitions', x.id)}>Open</Link>}>
              <Standings compact rows={groupTable(w, x.id, g)} />
            </Panel>
          )
        })}
      </div>
      <Panel title="Matches" icon={Flag} cls="longlist">
        <div className="mailscroll">
          {games.map((f) => (
            <FixtureRow key={f.id} f={f} me={id} open={() => (f.s ? report(f) : club(f.h === id ? f.a : f.h))} />
          ))}
          {!games.length && <p className="empty">No matches this season.</p>}
        </div>
      </Panel>
    </div>
  )
}
function CallUps() {
  const { w, act, player } = useGame(),
    list = pool(w, w.me.nation),
    st = w.nations[w.me.nation],
    locked = !!st.sq
  const picked = w.natSquad || [],
    next = nextFixture(w, w.me.nation),
    count = (pos) => picked.filter((id) => person(w, id)?.pos === pos).length
  const toggle = (p) =>
    act(() => {
      if (locked) return { ok: false, text: 'The squad is already together. You can change it after these matches.' }
      if (picked.includes(p.id)) {
        w.natSquad = picked.filter((x) => x !== p.id)
        return { text: p.short + ' left out.' }
      }
      if (picked.length >= 26) return { ok: false, text: 'You can call up 26 players at most.' }
      if (p.inj) return { ok: false, text: p.short + ' is injured.' }
      w.natSquad = [...picked, p.id]
      return { text: p.short + ' called up.' }
    })
  return (
    <section className="panel listpanel">
      <div className="listbar">
        <span>
          <b>{picked.length}</b> of 26 selected · {count('GK')} goalkeepers
        </span>
        <button className="control" disabled={locked} onClick={() => act(() => ((w.natSquad = select(w, w.me.nation).map((p) => p.id)), { text: 'Your assistant has picked a squad.' }))}>
          Assistant’s pick
        </button>
      </div>
      <div className="sourced">
        {next ? 'Next match ' + longDay(next.d) + '. ' : ''}
        {locked ? 'The squad is on duty.' : 'Players join up four days before the match.'}
        <span>Nationality is not verified eligibility</span>
      </div>
      {(picked.length < 18 || count('GK') < 2) && <p className="warnbox">Select at least 18 players, including two goalkeepers. Gaps are filled by your assistant.</p>}
      <List
        rows={list}
        sort={['abi', -1]}
        open={(p) => player(p.id)}
        min={680}
        cols={[
          [
            'in',
            'In',
            '46px',
            (p) => (
              <button className={'callbox ' + (picked.includes(p.id) ? 'on' : '')} role="checkbox" aria-checked={picked.includes(p.id)} aria-label={'Select ' + p.name} onClick={(e) => (e.stopPropagation(), toggle(p))}>
                {picked.includes(p.id) ? '✓' : ''}
              </button>
            ),
            (p) => (picked.includes(p.id) ? 0 : 1),
            '',
            '28px',
          ],
          ['name', 'Player', 'minmax(170px,1.6fr)', (p) => (<><Face p={p} /><span className="who">{p.name}<small>{places(p).join(' / ')} · {age(w, p)}</small></span></>), (p) => p.name.split(' ').at(-1), 'person'],
          ['pos', 'Pos', '50px', (p) => p.pos, (p) => POSITIONS.indexOf(p.pos), 'opt'],
          ['club', 'Club', 'minmax(110px,1fr)', (p) => (p.club ? (<><Crest club={w.clubs[p.club]} />{w.clubs[p.club].name}</>) : p.at || 'Generated'), (p) => w.clubs[p.club]?.name || p.at || '', 'opt'],
          ['abi', 'Ability', '118px', (p) => <Rated w={w} v={ability(p)} />, (p) => ability(p), '', '42px'],
          ['fit', 'Condition', '110px', (p) => (p.inj ? <span className="cautiontext">Injured</span> : <Fit p={p} />), (p) => p.fit, '', '54px'],
          ['caps', 'Caps', '50px', (p) => (p.caps?.[0] || 0) + (p.int?.ap || 0) || '–', (p) => (p.caps?.[0] || 0) + (p.int?.ap || 0), 'num opt'],
        ]}
      />
    </section>
  )
}
export function Jobs() {
  const { w, act, arg, go, club, show, close } = useGame(),
    [tab, setTab] = useState(arg || 'Clubs')
  const jobs = [...(w.jobs || [])].sort((a, b) => w.clubs[b.club].rep - w.clubs[a.club].rep),
    nations = natVacancies(w)
  const resign = () =>
    show(
      'Resign from ' + w.clubs[w.me.club].name + '?',
      <div>
        <p>You leave straight away without compensation. Your reputation stays the same, and you can apply for other jobs.</p>
        <div className="dialogactions">
          <button className="control" onClick={close} data-first>
            Stay
          </button>
          <button className="primary danger" onClick={() => (close(), act(() => (leaveClub(w, 'Resigned'), { text: 'You have resigned.' })), go('Home'))}>
            Resign
          </button>
        </div>
      </div>,
    )
  return (
    <div className="twocol wide-left">
      <section className="panel listpanel">
        <div className="listbar">
          <Tabs list={['Clubs', 'Countries']} value={tab} set={setTab} label="Vacancies" />
        </div>
        {tab === 'Clubs' && (
          <List
            rows={jobs}
            id={(j) => j.club}
            open={(j) => club(j.club)}
            min={560}
            empty="No clubs are looking for a manager at the moment. Vacancies usually appear once the season is under way."
            cols={[
              ['c', 'Club', '1.6fr', (j) => (<><Crest club={w.clubs[j.club]} /><span className="who">{w.clubs[j.club].name}<small>{ordinal(position(w, j.club))} · {compName(w, w.clubs[j.club].league)}</small></span></>), null, 'person'],
              ['d', 'Since', '70px', (j) => dayText(j.d), null, 'opt'],
              ['x', 'Chance', '70px', (j) => (j.open ? 'Offered' : chance(w, w.clubs[j.club]) + '%'), null, 'num', '52px'],
              [
                'a',
                '',
                '110px',
                (j) => (
                  <button className={j.open ? 'primary' : 'control'} disabled={j.tried && !j.open} onClick={(e) => (e.stopPropagation(), j.open ? act(() => acceptJob(w, j.club)).ok && go('Home') : act(() => apply(w, j.club)))}>
                    {j.open ? 'Accept' : j.tried ? 'Declined' : 'Apply'}
                  </button>
                ),
                null,
                '',
                '82px',
              ],
            ]}
          />
        )}
        {tab === 'Countries' && (
          <List
            rows={nations}
            open={(v) => club(v.id)}
            min={460}
            empty="No countries are looking for a manager this quarter."
            cols={[
              ['c', 'Country', '1.6fr', (v) => (<><Crest club={w.clubs[v.id]} />{w.clubs[v.id].name}</>)],
              ['s', 'Strength', '80px', (v) => Math.round(w.nations[v.id].s), null, 'num', '52px'],
              ['x', 'Chance', '70px', (v) => v.chance + '%', null, 'num', '48px'],
              [
                'a',
                '',
                '110px',
                (v) => (
                  <button className="control" onClick={(e) => (e.stopPropagation(), act(() => applyNation(w, v)))}>
                    Apply
                  </button>
                ),
                null,
                '',
                '82px',
              ],
            ]}
          />
        )}
      </section>
      <Panel title="Your position" icon={Briefcase}>
        <div className="pad formstack">
          <div className="factrow">
            <Fact label="Reputation">{Math.round(w.me.rep)}/100</Fact>
            <Fact label="Club">{w.me.club ? w.clubs[w.me.club].name : 'None'}</Fact>
            <Fact label="Country">{w.me.nation ? w.clubs[w.me.nation].name : 'None'}</Fact>
            {w.me.con && <Fact label="Contract until">{dayText(w.me.con.end, true)}</Fact>}
          </div>
          <Meter v={w.me.rep} label="Reputation" />
          <p className="muted">Winning more often than expected raises your reputation, which opens bigger jobs.</p>
          <div className="chips">
            {w.me.club && (
              <button className="control dangertext" onClick={resign}>
                Resign from club
              </button>
            )}
            {w.me.nation && (
              <button className="control dangertext" onClick={() => act(() => (leaveNation(w, 'Resigned'), { text: 'You have left the national team.' }))}>
                Leave national team
              </button>
            )}
          </div>
        </div>
      </Panel>
    </div>
  )
}
export function HistoryPage() {
  const { w, show } = useGame(),
    t = w.me.total,
    seasons = [...w.history.seasons].reverse(),
    R = w.history.records
  return (
    <div className="twocol wide-left">
      <div className="stack">
        <Panel title="Seasons" icon={BookOpen}>
          <List
            rows={seasons}
            id={(s) => s.y}
            min={520}
            open={(s) => show('Season review', <SeasonReview year={s.y} />, 'wide')}
            empty="Finished seasons are listed here."
            cols={[
              ['y', 'Season', '80px', (s) => seasonText(s.y), null, '', '54px'],
              ['c', 'Your club', '1.4fr', (s) => (s.me ? (<><Crest club={w.clubs[s.me.club]} />{w.clubs[s.me.club].name}</>) : '—')],
              ['p', 'Finish', '64px', (s) => (s.me?.pos ? ordinal(s.me.pos) : '—'), null, '', '38px'],
              ['r', 'W-D-L', '84px', (s) => (s.me ? s.me.w + '-' + s.me.d + '-' + s.me.l : '—'), null, 'num opt'],
              ['ch', 'Champions', '1.2fr', (s) => (<><Crest club={w.clubs[s.champs[s.league]] || w.clubs[s.table[0][0]]} />{w.clubs[s.table[0][0]].name}</>)],
            ]}
          />
        </Panel>
        <Panel title="International and world club honours" icon={Trophy}>
          <List
            rows={[...(w.history.world || [])].reverse()}
            id={(x) => x.y + x.name}
            min={320}
            limit={12}
            empty="No tournaments have finished yet."
            cols={[
              ['y', 'Year', '64px', (x) => x.y, null, '', '36px'],
              ['n', 'Competition', '1.4fr', (x) => x.name],
              ['w', 'Winner', '1.2fr', (x) => (<><Crest club={w.clubs[x.winner]} />{w.clubs[x.winner]?.name}</>)],
            ]}
          />
        </Panel>
      </div>
      <div className="stack">
        <Panel title={w.me.name} icon={Medal}>
          <div className="factrow pad">
            <Fact label="Matches">{t.p}</Fact>
            <Fact label="Won">{t.w}</Fact>
            <Fact label="Drawn">{t.d}</Fact>
            <Fact label="Lost">{t.l}</Fact>
            <Fact label="Goals">
              {t.gf}–{t.ga}
            </Fact>
            <Fact label="Win rate">{t.p ? Math.round((t.w / t.p) * 100) + '%' : '—'}</Fact>
          </div>
          {w.me.honours.map((h) => (
            <div className="objective" key={h.y + h.title}>
              <span>
                <b>{h.title}</b>
                <small>{h.name}</small>
              </span>
              <em>{h.y}</em>
            </div>
          ))}
          {!w.me.honours.length && <p className="empty">Trophies you win appear here.</p>}
        </Panel>
        {w.me.jobs.length > 0 && (
          <Panel title="Previous jobs" icon={Briefcase}>
            {[...w.me.jobs].reverse().map((j) => (
              <div className="objective" key={j.club + j.to}>
                <span>
                  <b>{j.name}</b>
                  <small>
                    {dayText(j.from, true)} – {dayText(j.to, true)}
                  </small>
                </span>
                <em>{j.why}</em>
              </div>
            ))}
          </Panel>
        )}
        <Panel title="Records in this career" icon={Award}>
          {[['points', 'Most points in a season'], ['goals', 'Most goals by a club'], ['scorer', 'Most goals by a player'], ['assists', 'Most assists by a player']].map(([k, label]) => (
            <div className="objective" key={k}>
              <span>
                <b>{label}</b>
                <small>{R[k] ? R[k].text + ', ' + seasonText(R[k].y) : 'Not set yet'}</small>
              </span>
              <em>{R[k]?.v ?? '—'}</em>
            </div>
          ))}
          <p className="note pad">
            <Info />
            Records from before this career are not included in the supplied data.
          </p>
        </Panel>
      </div>
    </div>
  )
}
export function SeasonReview({ year }) {
  const { w } = useGame(),
    s = w.history.seasons.find((x) => x.y === year)
  if (!s) return null
  const rows = s.table.map(([id, p, win, d, l, gf, ga, pts]) => ({ id, p, w: win, d, l, gf, ga, gd: gf - ga, pts }))
  const awards = [['goals', 'Top scorer', ' goals'], ['assists', 'Most assists', ' assists'], ['keeper', 'Clean sheets', ''], ['player', 'Player of the season', ' average rating']]
  const moved = Object.entries(s.moves || {}).filter(([, [from, to]]) => from === s.league || to === s.league)
  return (
    <div className="review">
      {s.me && (
        <p className="lead">
          {w.clubs[s.me.club].name} finished <b>{ordinal(s.me.pos)}</b> in {withThe(s.names[s.league] || compName(w, s.league))}. You won {s.me.w}, drew {s.me.d} and lost {s.me.l} of {plural(s.me.p, 'match', 'matches')}.
        </p>
      )}
      <div className="factrow">
        {Object.entries(s.champs)
          .filter(([k]) => [...TOP, s.league, NATIONAL_CUP[LEAGUES[s.league]?.nation], ...(LEAGUES[s.league]?.nation === 'ENG' ? ['lcup'] : []), 'ucl', 'uel', 'uecl'].includes(k))
          .map(([k, id]) => (
            <Fact key={k} label={s.names[k]}>
              {w.clubs[id]?.name}
            </Fact>
          ))}
      </div>
      <div className="factrow">
        {awards.map(([k, label, unit]) => (
          <Fact key={k} label={label}>
            {s.top[k] ? s.top[k].name + ' (' + s.top[k].v + unit + ')' : '—'}
          </Fact>
        ))}
      </div>
      {moved.length > 0 && (
        <p className="muted">
          Promoted: {moved.filter(([, [, to]]) => to === s.league).map(([id]) => w.clubs[id].name).join(', ') || '—'}. Relegated: {moved.filter(([, [from]]) => from === s.league).map(([id]) => w.clubs[id].name).join(', ') || '—'}.
        </p>
      )}
      <Standings rows={rows} highlight={[s.me?.club]} />
    </div>
  )
}
// Pictures under a Creative Commons licence have to name their author, licence and source.
function PictureCredits() {
  return (
    <div className="formstack credits">
      <p>Player photos are cropped versions of files on Wikimedia Commons. The photographer and licence are at the bottom of each player’s profile.</p>
      <p>Club badges are small versions of files on Wikimedia Commons. They belong to the clubs. These need a credit:</p>
      <ul>
        {CREDITS.map(([club, by, licence, terms, page]) => (
          <li key={club}>
            <a href={page} target="_blank" rel="noreferrer">
              {club}
            </a>
            : {by},{' '}
            <a href={terms} target="_blank" rel="noreferrer">
              {licence}
            </a>
            , resized.
          </li>
        ))}
      </ul>
      <p className="muted">The badges themselves are trademarks of their clubs.</p>
    </div>
  )
}
export function RealSquads() {
  const { w, act, close, setTrouble } = useGame()
  return (
    <div className="formstack">
      <p>Generated players at other clubs are removed and the real squads of December 2026 take their place, with their real managers. Your own squad, results, tables and budget stay as they are.</p>
      <p className="muted">Season statistics of the removed players are lost. A checkpoint of the career as it is now is kept in the main menu.</p>
      <div className="dialogactions">
        <button className="control" data-first onClick={() => (act(() => void (w.data.asked = 1)), close())}>
          Not now
        </button>
        <button
          className="primary"
          onClick={() => {
            close()
            // Nothing changes unless the current state is safely stored first.
            keepPoint(w)
              .then(() => act(() => useRealSquads(w)))
              .catch((e) => setTrouble('The squads were not changed because no checkpoint could be stored: ' + (e.message || e.name)))
          }}
        >
          Use real squads
        </button>
      </div>
    </div>
  )
}
export function SettingsPage() {
  const { w, act, prefs, store, saved, leave, setTrouble, notify, show } = useGame()
  const set = (k) => (v) => act(() => void (prefs[k] = v)),
    files = backupState()
  return (
    <div className="twocol">
      <Panel title="Match and calendar" icon={SlidersHorizontal}>
        <div className="pad formstack">
          <Choice label="Match detail" value={prefs.detail} set={set('detail')} options={['Key moments', 'Extended', 'Full match']} />
          {WATCH.map(([k, label]) => (
            <Choice key={k} label={label + ' in highlights'} value={watching(prefs).includes(k) ? 'Always show' : 'Only big chances'} set={(v) => act(() => void (prefs.scenes = { ...Object.fromEntries(WATCH.map(([x]) => [x, watching(prefs).includes(x)])), [k]: v === 'Always show' }))} options={['Always show', 'Only big chances']} />
          ))}
          <Choice label="Match speed" value={prefs.speed} set={set('speed')} options={['0.5×', '1×', '2×', '4×']} />
          <Choice label="Player names on the pitch" value={prefs.labels} set={set('labels')} options={['In possession', 'All players', 'Off']} />
          <Choice label="Pitch view" value={prefs.camera} set={set('camera')} options={['2D Classic', 'Tactical']} />
          <Choice label="Pitch motion" value={prefs.motion} set={set('motion')} options={[['Full', 'Full'], ['Reduced', 'Reduced, players move once per event']]} />
          <Choice label="Reports on the next opponent" value={prefs.reports || 'Stop the calendar'} set={set('reports')} options={['Stop the calendar', 'Send to the inbox']} />
          <Choice label="Continue stops for" value={prefs.stops} set={set('stops')} options={['Important messages', 'Every message']} />
        </div>
      </Panel>
      <div className="stack">
        <Panel title="This career" icon={Save}>
          <div className="pad formstack">
            <div className="factrow">
              <Fact label="Manager">{w.me.name}</Fact>
              <Fact label="Date">{longDay(w.date)}</Fact>
              <Fact label="Last saved">{saved ? new Date(saved).toLocaleTimeString([], { timeStyle: 'short' }) : 'When this career was opened'}</Fact>
              {files.folder && <Fact label="Last backup file">{files.at ? new Date(files.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'With the next save'}</Fact>}
            </div>
            <p className="muted">Your career is saved automatically in this browser. Two older checkpoints are kept and can be opened from the main menu.{files.folder && ' It is also saved as a file in ' + files.folder + ' on this computer. Open the files under Backups in the main menu.'}</p>
            <div className="chips">
              <button className="control" onClick={() => store().then(() => notify('Career saved'))}>
                <Save />
                Save now
              </button>
              <button
                className="control"
                onClick={() => {
                  try {
                    download(w)
                  } catch (e) {
                    setTrouble('The file could not be created: ' + e.message)
                  }
                }}
              >
                <Download />
                Export to a file
              </button>
              <button className="control" onClick={() => store().then(leave)}>
                <DoorOpen />
                Save and exit
              </button>
            </div>
          </div>
        </Panel>
        <Panel title="Data" icon={Info}>
          <div className="pad formstack">
            <p>
              Squad data as of {dayText(w.data.snapshot, true)}. {w.start === 'now' ? 'This career keeps the 110 real Premier League results from rounds 1–11.' : w.from ? 'This career started before matchday ' + w.from.r + ' of the ' + LEAGUES[w.from.c].name + '. Every match before it was simulated.' : 'This career started with a clean 2026/27 season.'}
            </p>
            <p className="muted">{w.data.note} Other squads, managers, birth dates and caps come from Wikipedia ({dayText(SNAPSHOT, true)}, CC BY-SA 4.0). Academy players, backroom staff and club finances are fictional.</p>
            <button className="link" onClick={() => show('Picture credits', <PictureCredits />)}>
              Picture credits
            </button>
            {canUpgrade(w) && (
              <>
                <h3>Real squads for this career</h3>
                <p className="muted">This career began with generated players at other clubs. You can replace them with the real squads. Your own players, results and tables stay as they are.</p>
                <button className="control" onClick={() => show('Use real squads?', <RealSquads />)}>
                  <Users />
                  Use real squads
                </button>
              </>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}
