import React, { useState } from 'react'
import { Trophy, CalendarDays, Info, ChevronDown } from 'lucide-react'
import { useGame } from './game-context'
import { List, Crest, Tabs, Choice, Face, Fact, Rated, attributeCols, age, CompBadge } from './parts'
import { scoreText, FixtureRow } from './Schedule'
import { table, euroTable, compName, compFixtures, clubFixtures, aggregate, fixture, position, roundText } from '../core/competitions'
import { groupTable } from '../core/nations'
import { topList } from '../core/season'
import { squad, power, teamValue, myLeague } from '../core/world'
import { wageBill } from '../core/economy'
import { LEAGUES, ACCESS, CUPS, EURO, TOP, NATIONAL_CUP } from '../data/leagues'
import { WORLD_CUPS } from '../data/nations'
import { signed, dayText, longDay, money, ordinal, seasonText } from '../core/util'
import { ability, GROUPS } from '../core/players'

// What each finishing position means
export function zone(w, key, i, size) {
  const L = LEAGUES[key]
  if (!L) return null
  if (L.down && i >= size - L.down) return ['down', 'Relegation']
  const a = ACCESS[key]
  if (a) return i < a[0] ? ['cl', 'Champions League'] : i < a[0] + a[1] ? ['el', 'Europa League'] : i < a[0] + a[1] + a[2] ? ['ecl', 'Conference League'] : null
  if (L.up && i < L.up) return ['cl', 'Promotion']
  if (L.playoff && i >= L.playoff[0] - 1 && i < L.playoff[1]) return ['el', 'Play-offs']
  return null
}
export const euroZone = (i) => (i < 8 ? ['cl', 'Round of 16'] : i < 24 ? ['el', 'Knockout play-offs'] : ['down', 'Eliminated'])
export function Standings({ rows, zoneOf = () => null, highlight, compact = false }) {
  const { w, club } = useGame()
  const zones = [...new Map(rows.map((_, i) => zoneOf(i)).filter(Boolean).map((z) => [z[0], z]))].map((x) => x[1])
  const mine = highlight || [w.me.club, w.me.nation]
  return (
    <>
      <List
        id={(r) => r.id}
        rows={rows}
        open={(r) => club(r.id)}
        min={compact ? 330 : 460}
        mark={(r, i) => (mine.includes(r.id) ? 'us ' : '') + (zoneOf(i) ? 'zone ' + zoneOf(i)[0] : '')}
        cols={[
          ['pos', 'Pos', '38px', (r, i) => <span title={zoneOf(i)?.[1]}>{i + 1}</span>, null, '', '24px'],
          ['club', 'Club', 'minmax(120px,2fr)', (r) => (<><Crest club={w.clubs[r.id]} /><span className="cut">{w.clubs[r.id].name}</span></>), null, '', 'minmax(84px,1fr)'],
          ['p', 'P', '30px', (r) => r.p, null, 'num', '20px'],
          ...(compact ? [] : [['w', 'W', '30px', (r) => r.w, null, 'num', '20px'], ['d', 'D', '30px', (r) => r.d, null, 'num', '20px'], ['l', 'L', '30px', (r) => r.l, null, 'num', '20px'], ['gf', 'GF', '34px', (r) => r.gf, null, 'num opt'], ['ga', 'GA', '34px', (r) => r.ga, null, 'num opt']]),
          ['gd', 'GD', '38px', (r) => signed(r.gd), null, 'num', '30px'],
          ['pts', 'Pts', '38px', (r) => <b>{r.pts}</b>, null, 'num', '28px'],
        ]}
      />
      {zones.length > 0 && !compact && (
        <div className="legend">
          {zones.map(([k, text]) => (
            <span key={k}>
              <i className={k} />
              {text}
            </span>
          ))}
        </div>
      )}
    </>
  )
}
function Rounds({ comp }) {
  const { w, report, club } = useGame(),
    [at, pick] = useState(Math.max(0, comp.rounds.length - 1)),
    R = comp.rounds[Math.min(at, comp.rounds.length - 1)]
  if (!R) return <p className="empty">The draw has not been made yet.{comp.plan?.[0] ? ' The first round is the ' + comp.plan[0].name.toLowerCase() + '.' : ''}</p>
  const later = (comp.plan || []).slice(comp.round + 1)
  const mine = (t) => [t.h, t.a].some((x) => x === w.me.club || x === w.me.nation)
  return (
    <>
      <div className="listbar">
        <Tabs list={comp.rounds.map((r, i) => [i, r.name])} value={at} set={pick} label="Round" />
        <small>{dayText(R.date, true)}</small>
      </div>
      <div className="ties">
        {[...R.ties].sort((a, b) => mine(b) - mine(a)).map((t, i) => {
          const agg = aggregate(w, t),
            played = t.f.some((id) => fixture(w, id)?.s)
          return (
            <article className={'tie ' + (mine(t) ? 'us' : '')} key={i}>
              {[t.h, t.a].map((id, s) => (
                <button key={id} className={t.w === id ? 'won' : t.w ? 'lost' : ''} onClick={() => club(id)}>
                  <Crest club={w.clubs[id]} />
                  <span className="cut">{w.clubs[id].name}</span>
                  <b>{played ? agg[s] : ''}</b>
                </button>
              ))}
              <div className="tielegs">
                {t.f.map((id) => {
                  const f = fixture(w, id)
                  return (
                    <button key={id} className="link" onClick={() => (f.s ? report(f) : club(t.h))}>
                      {f.leg ? 'Leg ' + f.leg + ': ' : ''}
                      {f.s ? scoreText(f) : dayText(f.d) + ', ' + f.t}
                    </button>
                  )
                })}
              </div>
            </article>
          )
        })}
      </div>
      {R.byes?.length > 0 && <p className="muted pad">Straight through to the next round: {R.byes.map((id) => w.clubs[id].name).join(', ')}.</p>}
      {later.length > 0 && <p className="muted pad">Still to come: {later.map((r) => r.name).join(', ')}.</p>}
      {comp.winner && (
        <p className="pad champion">
          <Trophy />
          {w.clubs[comp.winner].name} are the winners.
        </p>
      )}
    </>
  )
}
function FixtureList({ comp }) {
  const { w, report, club } = useGame(),
    all = compFixtures(w, comp.id),
    rounds = [...new Set(all.map((f) => f.r))]
  const now = all.find((f) => !f.s)?.r ?? rounds.at(-1),
    [r, pick] = useState(now)
  if (!all.length) return <p className="empty">Fixtures have not been published yet.</p>
  const list = all.filter((f) => String(f.r) === String(r)),
    days = [...new Set(list.map((f) => f.d))]
  return (
    <>
      <div className="listbar">
        <Choice label="Round" value={r} set={pick} options={rounds.map((x) => [x, roundText({ c: comp.id, r: x })])} />
        <small>
          {list.filter((f) => f.s).length} of {list.length} played
        </small>
      </div>
      <div className="fixturelist">
        {days.map((d) => (
          <section key={d}>
            <h3>{longDay(d)}</h3>
            {list
              .filter((f) => f.d === d)
              .map((f) => (
                <button key={f.id} className={'resultrow ' + ([f.h, f.a].some((x) => x === w.me.club || x === w.me.nation) ? 'us' : '')} onClick={() => (f.s ? report(f) : club(f.h))}>
                  <span>
                    <span className="cut">{w.clubs[f.h].name}</span>
                    <Crest club={w.clubs[f.h]} />
                  </span>
                  <b>{scoreText(f)}</b>
                  <span>
                    <Crest club={w.clubs[f.a]} />
                    <span className="cut">{w.clubs[f.a].name}</span>
                  </span>
                </button>
              ))}
          </section>
        ))}
      </div>
    </>
  )
}
function Leaders({ comp }) {
  const { w, player } = useGame()
  return (
    <div className="twocol pad">
      {[['g', 'Goals'], ['as', 'Assists'], ['cs', 'Clean sheets'], ['r', 'Average rating']].map(([k, title]) => (
        <div className="leaders" key={k}>
          <h3>{title}</h3>
          {topList(w, comp, k, 8).map(({ p, v }, i) => (
            <button className={'personrow ' + (p.club === w.me.club ? 'us' : '')} key={p.id} onClick={() => player(p.id)}>
              <small>{i + 1}</small>
              <Face p={p} />
              <span>
                <b>{p.name}</b>
                <small>{w.clubs[p.club].name}</small>
              </span>
              <b>{k === 'r' ? v.toFixed(2) : v}</b>
            </button>
          ))}
          {!topList(w, comp, k, 1).length && <p className="muted">{k === 'r' ? 'Ratings appear after ten matches.' : 'Nothing recorded yet.'}</p>}
        </div>
      ))}
    </div>
  )
}
function rules(w, comp) {
  const L = LEAGUES[comp.id],
    E = EURO[comp.id]
  if (L) {
    const a = ACCESS[comp.id]
    return [
      L.size + ' clubs play each other home and away, ' + (L.size - 1) * 2 + ' matches each.',
      'Three points for a win and one for a draw. Level clubs are separated by goal difference, then goals scored.',
      a ? 'The top ' + a[0] + ' enter the Champions League. The next ' + a[1] + ' enter the Europa League and the one after that the Conference League. Cup winners can take a place too.' : 'The top ' + L.up + ' are promoted. Places ' + L.playoff.join(' to ') + ' meet in the play-offs for one more place.',
      'The bottom ' + L.down + ' are relegated.',
      ...(TOP.includes(comp.id) ? [] : ['Unless you manage in this league, its matches use a faster goals model, so they have scorers but no full match statistics.']),
      ...(comp.id === 'eng-2' ? ['The play-offs grew to six clubs for 2026/27. The exact pairings of the first round (5th v 8th and 6th v 7th) are our assumption.'] : []),
    ]
  }
  if (E) return ['36 clubs play ' + E.games + ' league-phase matches against different opponents drawn from ' + E.pots + ' pots.', 'The top eight go straight to the round of 16. Places 9 to 24 meet in the knockout play-offs. The rest are out.', 'Knockout ties have two legs, with extra time and penalties when level. The final is a single match.', ...(comp.id === 'uecl' ? ['The 2026/27 field comes from a secondary summary and has not been checked against an official list.'] : [])]
  if (CUPS[comp.id]?.rounds.length === 1) return [comp.id === 'usc' ? 'The winners of last season’s Champions League and Europa League meet once on neutral ground.' : 'Last season’s champions meet the winners of the ' + CUPS[NATIONAL_CUP[CUPS[comp.id].nation]].name + '. If one club won both, the league runners-up take part.', 'A level match goes straight to penalties.']
  if (CUPS[comp.id]) {
    const C = CUPS[comp.id],
      four = C.rounds.length === 2,
      feeds = C.rounds[0].enter?.some((e) => e.startsWith('feed-'))
    return [
      four ? 'Last season’s champions, cup winners and the runners-up of both competitions meet on neutral ground.' : 'Ties are drawn at random before each round.',
      ...(feeds ? ['The field is the top division and the leading clubs of the second one, so the early rounds are left out. The strongest ' + C.rounds[0].byes + ' clubs enter one round later.'] : []),
      (C.straight ? 'Level matches go straight to penalties.' : 'Level matches go to extra time and penalties. There are no replays.') + (C.rounds.some((r) => r.legs) ? ' The semi-finals have two legs.' : ''),
      ...(comp.id === 'lcup' ? ['Clubs in European competitions enter in the third round.'] : []),
      ...(Object.values(NATIONAL_CUP).includes(comp.id) ? ['The winners qualify for the Europa League unless they are already in Europe.'] : []),
    ]
  }
  if (comp.type === 'playoff') return ['Semi-finals have two legs. The final is played once at a neutral ground, and the winner is promoted.']
  if (WORLD_CUPS[comp.id]) return ['A knockout competition for the leading clubs of ' + WORLD_CUPS[comp.id].conf + '. The format is simplified, and results use a faster goals model.']
  return ['International formats are simplified. Groups play home and away in qualifying and once at the finals. Team strengths are Touchline estimates.']
}
export function Competitions() {
  const { w, arg } = useGame()
  const mineLeague = myLeague(w),
    [key, open] = useState(arg && w.comps[arg] ? arg : mineLeague)
  const comp = w.comps[key] || w.comps[mineLeague],
    type = comp.type
  const views = type === 'league' ? ['Table', 'Fixtures', 'Statistics', 'Rules', 'History'] : type === 'euro' ? ['Table', ...(comp.rounds.length ? ['Knockout'] : []), 'Fixtures', 'Rules', 'History'] : type === 'nations' ? [...(comp.groups?.length ? ['Groups'] : []), ...(comp.rounds?.length ? ['Knockout'] : []), 'Fixtures', 'Rules'] : type === 'friendly' ? ['Fixtures'] : ['Knockout', 'Fixtures', 'Rules', 'History']
  const [tab, setTab] = useState(views[0]),
    view = views.includes(tab) ? tab : views[0]
  const order = { league: 0, cup: 1, playoff: 1, euro: 2, world: 3, nations: 4, friendly: 5 },
    label = ['Leagues', 'Domestic cups', 'Europe', 'Other confederations', 'International', 'Other']
  const group = (c) => (c.id === 'usc' ? 2 : order[c.type]),
    home = LEAGUES[mineLeague].nation,
    // The five big leagues first, cups of the manager's own country first
    rank = (c) => (c.type === 'league' ? (TOP.includes(c.id) ? TOP.indexOf(c.id) : 9) : CUPS[c.id]?.nation === home ? 0 : 1)
  const list = Object.values(w.comps).filter((c) => c.type !== 'friendly' && c.id !== 'nat-fri' && c.season === w.season).sort((a, b) => group(a) - group(b) || rank(a) - rank(b))
  const past = [...w.history.seasons].reverse().filter((s) => s.champs[key])
  return (
    <section className="panel listpanel comps">
      <div className="listbar comphead">
        <label className="choice bigselect">
          <CompBadge id={key} />
          <select value={key} aria-label="Competition" onChange={(e) => (open(e.target.value), setTab(''))}>
            {label.map((l, i) => {
              const items = list.filter((c) => group(c) === i)
              return items.length ? (
                <optgroup key={l} label={l}>
                  {items.map((c) => (
                    <option key={c.id} value={c.id}>
                      {compName(w, c.id)}
                    </option>
                  ))}
                </optgroup>
              ) : null
            })}
          </select>
          <ChevronDown />
        </label>
        <Tabs list={views} value={view} set={setTab} label="Competition view" />
      </div>
      {view === 'Table' && (type === 'league' ? <Standings rows={table(w, key)} zoneOf={(i) => zone(w, key, i, comp.teams.length)} /> : <Standings rows={euroTable(w, key)} zoneOf={euroZone} />)}
      {view === 'Groups' && (
        <div className="groupgrid">
          {comp.groups.map((g, i) => (
            <div key={i}>
              <h3>{comp.groups.length > 1 ? 'Group ' + (comp.labels?.[i] || String.fromCharCode(65 + i)) : 'Table'}</h3>
              <Standings compact rows={groupTable(w, key, i)} />
            </div>
          ))}
        </div>
      )}
      {view === 'Knockout' && <Rounds key={key} comp={comp} />}
      {view === 'Fixtures' && <FixtureList key={key} comp={comp} />}
      {view === 'Statistics' && <Leaders comp={key} />}
      {view === 'Rules' && (
        <ul className="rules">
          {rules(w, comp).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {view === 'History' && (
        <List
          rows={past}
          id={(s) => s.y}
          min={320}
          empty="Winners are recorded here at the end of each season. Earlier winners are not part of the supplied data."
          cols={[
            ['y', 'Season', '90px', (s) => seasonText(s.y), null, '', '60px'],
            ['w', 'Winner', '2fr', (s) => (<><Crest club={w.clubs[s.champs[key]]} />{w.clubs[s.champs[key]]?.name}</>)],
          ]}
        />
      )}
    </section>
  )
}
export function ClubCard({ id }) {
  const { w, player, report, club } = useGame(),
    c = w.clubs[id],
    nation = c.group === 'nation'
  const list = [...squad(w, id)].sort((a, b) => ability(b) - ability(a)),
    games = clubFixtures(w, id).filter((f) => f.s).slice(-5).reverse(),
    ahead = clubFixtures(w, id).filter((f) => !f.s).slice(0, 3)
  const [tab, setTab] = useState('Overview'),
    [group, setGroup] = useState('Technical')
  const who = ['name', 'Player', 'minmax(160px,1.6fr)', (p) => (<><Face p={p} /><span className="who">{p.name}<small>{p.pos} · {age(w, p)}</small></span></>), (p) => p.name.split(' ').at(-1), 'person'],
    rated = ['abi', 'Ability', '118px', (p) => <Rated w={w} v={ability(p)} />, (p) => ability(p), '', '42px']
  return (
    <div className="pcard">
      <div className="phead">
        <Crest club={c} cls="large" />
        <div>
          <h2>{c.name}</h2>
          <p>{nation ? c.conf : c.league ? ordinal(position(w, id)) + (/^(Premier|Champ|Bundes)/.test(compName(w, c.league)) ? ' in the ' : ' in ') + compName(w, c.league) : 'Not in a simulated league'}</p>
          <p className="pclub">{id === w.me.nation ? 'Manager: ' + w.me.name : c.coach?.name ? 'Manager: ' + c.coach.name : nation ? 'Estimated strength ' + Math.round(c.strength) : 'No manager at the moment'}</p>
        </div>
      </div>
      <Tabs list={['Overview', ...(list.length ? ['Squad', 'Attributes'] : [])]} value={tab} set={setTab} label="Club" />
      {tab === 'Overview' && (
        <>
          <div className="factrow">
            {!nation && <Fact label="Stadium">{c.stadium}</Fact>}
            {!nation && <Fact label="Capacity">{c.capacity.toLocaleString()}</Fact>}
            {list.length > 0 && <Fact label="Squad value">{money(teamValue(w, id))}</Fact>}
            {list.length > 0 && <Fact label="First-team level">{Math.round(power(w, id))}</Fact>}
            {!nation && <Fact label="Reputation">{Math.round(c.rep)}/100</Fact>}
          </div>
          {c.inc != null && c.league && (
            <div className="factrow">
              <Fact label="Income a year">{money(c.inc)}</Fact>
              <Fact label="Player wages a year">{money(wageBill(w, id) * 52)}</Fact>
              <Fact label="Transfer budget">{money(c.tb)}</Fact>
              <Fact label="Training ground">{c.fac.train}/20</Fact>
              <Fact label="Youth academy">{c.fac.youth}/20</Fact>
              <Fact label="Medical centre">{c.fac.medical}/20</Fact>
            </div>
          )}
          <div className="twocol tight">
            <div>
              <h3>
                <Trophy />
                Recent results
              </h3>
              {games.map((f) => (
                <FixtureRow key={f.id} f={f} me={id} open={() => report(f)} />
              ))}
              {!games.length && <p className="muted">No matches played yet.</p>}
            </div>
            <div>
              <h3>
                <CalendarDays />
                Next matches
              </h3>
              {ahead.map((f) => (
                <FixtureRow key={f.id} f={f} me={id} open={() => club(f.h === id ? f.a : f.h)} />
              ))}
              {!ahead.length && <p className="muted">Nothing arranged.</p>}
            </div>
          </div>
          {!list.length && !nation && (
            <p className="note">
              <Info />
              No squad list is available for this club. Players are generated if you meet in a competition.
            </p>
          )}
        </>
      )}
      {tab === 'Squad' && (
        <List
          rows={list}
          min={420}
          open={(p) => player(p.id)}
          cols={[
            who,
            rated,
            ['ap', 'Apps', '50px', (p) => p.st.ap, (p) => p.st.ap, 'num', '34px'],
            ['g', 'Goals', '50px', (p) => p.st.g, (p) => p.st.g, 'num', '38px'],
          ]}
        />
      )}
      {tab === 'Attributes' && (
        <>
          <Tabs list={Object.keys(GROUPS)} value={group} set={setGroup} label="Attribute group" />
          <List key={group} rows={list} min={group === 'Technical' ? 720 : 560} open={(p) => player(p.id)} cols={[who, rated, ...attributeCols(group)]} />
        </>
      )}
    </div>
  )
}
