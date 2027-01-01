import React, { useState } from 'react'
import { Search, Star, FileSignature, MessageSquare, Binoculars, Tag, ArrowRightLeft, UserMinus, Crown, Users, Info, Banknote, Smile } from 'lucide-react'
import { useGame } from './game-context'
import { potentialOf, Tabs, List, Face, Crest, Fit, Mood, Status, Stars, starsFor, average, age, contractText, status, Choice, nationName, Fact, Panel, Meter, level, Rated, Attributes, attributeCols, PhotoCredit } from './parts'
import { mySquad, owned, squad } from '../core/world'
import { GROUPS, ability, valueOf, POSITIONS, places } from '../core/players'
import { PLAYING, squadRole, minuteShare, CHATS, canChat, chat, FOCUS, dressingRoom, word } from '../core/people'
import { seen, asking, demands, interest, renew, release, contractEnd, assign, verdict, windowOf, windowText } from '../core/market'
import { wageBill } from '../core/economy'
import { person } from '../core/nations'
import { money, fromEuros, EURO, dayText, daysBetween, seasonText, plural } from '../core/util'
import { Offer } from './Market'

const posOrder = (p) => POSITIONS.indexOf(p.pos)
export function SquadPage() {
  const { w, arg, player } = useGame()
  const [tab, setTab] = useState(arg || 'Squad'),
    [query, search] = useState(''),
    [mode, setMode] = useState('Fitness'),
    [group, setGroup] = useState('Technical')
  const all = tab === 'On loan' ? owned(w, w.me.club).filter((p) => p.loan) : mySquad(w)
  const list = all.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()) && (tab !== 'Unavailable' || status(w, p)))
  const place = (p) => (w.tactic.xi.includes(p.id) ? 0 : w.tactic.bench.includes(p.id) ? 1 : 2)
  const base = [
    ['num', '#', '36px', (p) => <small>{p.num || '–'}</small>, (p) => p.num, 'opt'],
    ['name', 'Player', 'minmax(170px,2fr)', (p) => (<><Face p={p} /><span className="who">{p.name}<small>{places(p).join(' / ')} · {age(w, p)}</small></span></>), (p) => p.name.split(' ').at(-1), 'person'],
    ['pos', 'Pos', '50px', (p) => p.pos, posOrder, 'opt'],
    ['abi', 'Ability', '118px', (p) => <Rated w={w} v={ability(p)} />, (p) => ability(p), '', '38px'],
  ]
  const sets = {
    Attributes: attributeCols(group),
    Fitness: [
      ['fit', 'Condition', '110px', (p) => <Fit p={p} />, (p) => p.fit, '', '50px'],
      ['mor', 'Morale', '84px', (p) => <Mood v={p.mor} />, (p) => p.mor, '', '38px'],
      ['sel', 'Selection', '104px', (p) => (status(w, p) ? <Status w={w} p={p} /> : <span className={place(p) === 0 ? 'goodtext' : 'muted'}>{['Starting XI', 'Bench', 'Reserve'][place(p)]}</span>), (p) => place(p), '', '52px'],
    ],
    Statistics: [
      ['ap', 'Apps', '54px', (p) => p.st.ap || '–', (p) => p.st.ap, 'num', '32px'],
      ['g', 'Goals', '54px', (p) => p.st.g || '–', (p) => p.st.g, 'num', '36px'],
      ['as', 'Assists', '58px', (p) => p.st.as || '–', (p) => p.st.as, 'num', '40px'],
      ['cards', 'Cards', '54px', (p) => p.st.y + p.st.r || '–', (p) => p.st.y + p.st.r * 3, 'num opt'],
      ['rt', 'Rating', '60px', (p) => average(p.st), (p) => (p.st.rn ? p.st.rt / p.st.rn : 0), 'num', '40px'],
    ],
    Contracts: [
      ['role', 'Role', '116px', (p) => PLAYING[squadRole(w, p)], (p) => squadRole(w, p), 'opt'],
      ['wage', 'Wage', '72px', (p) => money(p.con?.w || 0), (p) => p.con?.w, 'num', '44px'],
      ['end', 'Contract', '116px', (p) => <span className={p.con && daysBetween(w.date, p.con.end) < 365 ? 'cautiontext' : ''}>{contractText(w, p)}</span>, (p) => p.con?.end, '', '56px'],
      ['val', 'Value', '72px', (p) => money(valueOf(p, w.date)), (p) => valueOf(p, w.date), 'num', '50px'],
    ],
  }
  return (
    <>
      <div className="pagebar">
        <Tabs list={['Squad', 'Unavailable', 'On loan', 'Dressing room']} value={tab} set={setTab} label="Squad view" />
      </div>
      {tab === 'Dressing room' ? (
        <Dressing />
      ) : (
        <section className="panel listpanel">
          <div className="listbar">
            <Tabs list={['Fitness', 'Attributes', 'Statistics', 'Contracts']} value={mode} set={setMode} label="Columns" />
            <label>
              <Search />
              <input placeholder="Find player" aria-label="Find player" value={query} onChange={(e) => search(e.target.value)} />
            </label>
          </div>
          <div className="sourced">
            {plural(list.length, 'player')} · Average age {(list.reduce((a, p) => a + age(w, p), 0) / (list.length || 1)).toFixed(1)}
            <span>
              Abilities are estimates{w.statsFrom && ' · Player statistics start on ' + dayText(w.statsFrom, true)}
            </span>
          </div>
          {mode === 'Attributes' && (
            <div className="listbar subbar">
              <Tabs list={Object.keys(GROUPS)} value={group} set={setGroup} label="Attribute group" />
              <small>Out of 20. Select a player for the full profile.</small>
            </div>
          )}
          <List key={mode + group} cols={[...base, ...sets[mode]]} rows={list} open={(p) => player(p.id)} sort={['pos', 1]} min={mode === 'Contracts' ? 700 : 640} empty={tab === 'Unavailable' ? 'Everyone is available.' : tab === 'On loan' ? 'You have no players out on loan.' : 'No players match your search.'} />
        </section>
      )}
    </>
  )
}
function Dressing() {
  const { w, player } = useGame(),
    room = dressingRoom(w)
  if (!room) return <p className="empty">The squad is empty.</p>
  const Row = ({ p }) => (
    <button className="personrow" onClick={() => player(p.id)}>
      <Face p={p} />
      <span>
        <b>{p.name}</b>
        <small>
          {PLAYING[squadRole(w, p)]} · {p.pos}
        </small>
      </span>
      <span className="relation">
        <small>Relationship</small>
        <Meter v={p.rel} label={'Relationship ' + Math.round(p.rel) + '%'} />
      </span>
      <Mood v={p.mor} />
    </button>
  )
  return (
    <div className="twocol">
      <Panel title="Team leaders" icon={Crown}>
        {room.leaders.map((p) => (
          <Row key={p.id} p={p} />
        ))}
        <h3 className="subhead">Influential players</h3>
        {room.influential.map((p) => (
          <Row key={p.id} p={p} />
        ))}
      </Panel>
      <div className="stack">
        <Panel title="Atmosphere" icon={Smile}>
          <div className="factrow pad">
            <Fact label="Morale">{word(room.morale)}</Fact>
            <Fact label="Support for you">{room.support >= 60 ? 'Strong' : room.support >= 45 ? 'Steady' : 'Weak'}</Fact>
            <Fact label="Unhappy players">{room.unhappy.length}</Fact>
          </div>
          <p className="note pad">
            <Info />
            Leaders set the tone. Their mood spreads through the squad each week, and strong leaders make team talks work better.
          </p>
        </Panel>
        <Panel title="Unhappy players" icon={Users}>
          {room.unhappy.map((p) => (
            <Row key={p.id} p={p} />
          ))}
          {!room.unhappy.length && <p className="empty">Nobody is unhappy at the moment.</p>}
        </Panel>
      </div>
    </div>
  )
}
export function PlayerCard({ id }) {
  const { w, act, go, close, show } = useGame(),
    p = person(w, id),
    [tab, setTab] = useState('Profile')
  if (!p) return <p className="empty">This player is no longer in the game.</p>
  const my = w.me.club && p.club === w.me.club,
    here = squad(w, w.me.club || '').includes(p),
    c = w.clubs[p.loan ? p.loan.to : p.club],
    s = w.me.club ? seen(w, p) : { k: 60, mid: level(p), pot: [Math.max(level(p), Math.round(p.pot) - 5), Math.max(level(p), Math.min(99, Math.round(p.pot) + 5))] }
  const short = w.market.short.includes(p.id)
  return (
    <div className="pcard">
      <div className="phead">
        <Face p={p} />
        <div>
          <h2>{p.name}</h2>
          <p>
            {places(p).join(' / ')} · Age {age(w, p)}
            {p.flags?.includes('birth') ? ' (estimated)' : ''} · {nationName(p.nat)}
            {p.h ? ' · ' + (p.h / 100).toFixed(2) + ' m' : ''}
          </p>
          <p className="pclub">
            {c ? <Crest club={c} /> : null}
            {c?.name || p.at || 'Free agent'}
            {p.loan && <small>on loan from {w.clubs[p.club].name}</small>}
            <Status w={w} p={p} />
            {p.flags?.includes('generated') && <span className="flag gen">Generated player</span>}
          </p>
        </div>
        <div className="pstars">
          <small>Ability</small>
          <Rated w={w} v={ability(p)} />
          <small>Potential</small>
          <span className="rated" title={'Estimated potential ' + (s.pot[0] === s.pot[1] ? s.pot[0] : s.pot.join('–'))}>
            <b>{s.pot[0] === s.pot[1] ? s.pot[0] : s.pot.join('–')}</b>
            <Stars n={starsFor(w, potentialOf(s))} title={'Estimated potential ' + s.pot.join('–')} />
          </span>
        </div>
      </div>
      <Tabs list={['Profile', ...(my ? ['Contract', 'Manage'] : w.me.club ? ['Recruit'] : []), 'History']} value={tab} set={setTab} label="Player" />
      {tab === 'Profile' && (
        <>
          <Attributes p={p} />
          <div className="factrow">
            <Fact label="Season">
              {p.st.ap} apps, {p.st.g} goals
            </Fact>
            <Fact label="Average rating">{average(p.st)}</Fact>
            <Fact label="Value">{p.club ? money(valueOf(p, w.date)) : '—'}</Fact>
            {here && <Fact label="Condition">{Math.round(p.fit)}%</Fact>}
            {here && <Fact label="Match sharpness">{Math.round(p.sharp)}%</Fact>}
            {here && <Fact label="Morale">{word(p.mor)}</Fact>}
          </div>
          {here && p.tr?.length > 1 && <Trend list={p.tr} />}
          <p className="note">
            <Info />
            Attributes run from 1 to 20. The brighter names matter most for a {p.pos}. All values are Touchline estimates{s.k >= 96 ? '.' : ', and a scout report narrows the potential.'}
          </p>
          <PhotoCredit id={p.id} />
        </>
      )}
      {tab === 'Contract' && <Contract p={p} />}
      {tab === 'Manage' && (
        <div className="manage">
          <section>
            <h3>
              <MessageSquare />
              Talk to {p.short}
            </h3>
            <p className="muted">
              Morale is {word(p.mor).toLowerCase()} and your relationship is {p.rel >= 60 ? 'good' : p.rel >= 42 ? 'steady' : 'strained'}.{minuteShare(p) != null && ' He has played ' + Math.round(minuteShare(p) * 100) + '% of recent minutes as a ' + PLAYING[squadRole(w, p)].toLowerCase() + '.'}
            </p>
            <div className="chips">
              {Object.entries(CHATS).map(([k, text]) => (
                <button key={k} className="control" disabled={!canChat(w, p)} onClick={() => act(() => chat(w, p.id, k))}>
                  {text}
                </button>
              ))}
            </div>
            {!canChat(w, p) && <small>You can speak to him again {dayText(new Date(Date.parse(p.chat) + 14 * 864e5).toISOString().slice(0, 10))}.</small>}
          </section>
          {here && (
            <section>
              <h3>Individual training</h3>
              <Choice label="Focus" value={w.training.focus[p.id] || 'Balanced'} options={Object.keys(FOCUS).filter((k) => (p.pos === 'GK' ? true : k !== 'Goalkeeping'))} set={(v) => act(() => ((w.training.focus = { ...w.training.focus, [p.id]: v }), { text: p.short + ' will work on ' + v.toLowerCase() + '.' }))} />
            </section>
          )}
          <section>
            <h3>
              <ArrowRightLeft />
              Availability
            </h3>
            <div className="chips">
              <button className={'control ' + (p.listed ? 'chosen' : '')} aria-pressed={!!p.listed} onClick={() => act(() => ((p.listed = p.listed ? undefined : 1), { text: p.listed ? p.short + ' is on the transfer list. Clubs can bid at a lower price.' : p.short + ' is off the transfer list.' }))}>
                <Tag />
                {p.listed ? 'Transfer listed' : 'Transfer list'}
              </button>
              <button className={'control ' + (p.loanList ? 'chosen' : '')} aria-pressed={!!p.loanList} disabled={!!p.loan} onClick={() => act(() => ((p.loanList = p.loanList ? undefined : 1), { text: p.loanList ? p.short + ' is available for loan.' : p.short + ' is no longer available for loan.' }))}>
                <ArrowRightLeft />
                {p.loanList ? 'Loan listed' : 'Loan list'}
              </button>
              <button
                className="control dangertext"
                disabled={!!p.loan}
                onClick={() =>
                  show(
                    'Release ' + p.name + '?',
                    <Release p={p} />,
                  )
                }
              >
                <UserMinus />
                Release
              </button>
            </div>
            <small>
              {windowOf(w.date) ? 'The transfer window is open. ' : 'The transfer window is closed. '}
              {windowText(w.date)}.
            </small>
          </section>
          {here && (
            <button className="primary" onClick={() => (close(), go('Tactics', p.id))}>
              Select in Tactics
            </button>
          )}
        </div>
      )}
      {tab === 'Recruit' && (
        <div className="manage">
          {s.k >= 78 && <p>{verdict(w, p)}</p>}
          <div className="factrow">
            <Fact label="Asking price">{p.club ? '~' + money(asking(w, p)) : 'Free'}</Fact>
            <Fact label="Wage demand">~{money(demands(w, p, w.me.club).w)} a week</Fact>
            <Fact label="Interest in joining">{interestText(interest(w, p, w.me.club))}</Fact>
            <Fact label="Contract">{contractText(w, p)}</Fact>
          </div>
          <div className="chips">
            <button className={'control ' + (short ? 'chosen' : '')} aria-pressed={short} onClick={() => act(() => ((w.market.short = short ? w.market.short.filter((x) => x !== p.id) : [p.id, ...w.market.short]), { text: short ? 'Removed from your shortlist.' : 'Added to your shortlist.' }))}>
              <Star />
              {short ? 'On shortlist' : 'Shortlist'}
            </button>
            <button className="control" disabled={s.k >= 95} onClick={() => act(() => assign(w, { p: p.id }))}>
              <Binoculars />
              Scout player
            </button>
          </div>
          <Offer id={p.id} />
        </div>
      )}
      {tab === 'History' && <Career p={p} />}
    </div>
  )
}
export const interestText = (v) => (v >= 72 ? 'Very keen' : v >= 52 ? 'Interested' : v >= 38 ? 'Open to it' : v >= 28 ? 'Needs convincing' : 'Not interested')
function Trend({ list }) {
  const lo = Math.min(...list) - 0.3,
    hi = Math.max(...list) + 0.3,
    pts = list.map((v, i) => [(i / (list.length - 1)) * 300, 44 - ((v - lo) / (hi - lo)) * 40])
  const d = list.at(-1) - list[0]
  return (
    <div className="trend">
      <small>
        Ability over the last {list.length} months <b className={d > 0.05 ? 'goodtext' : d < -0.05 ? 'cautiontext' : ''}>{(d > 0 ? '+' : '') + d.toFixed(1)}</b>
      </small>
      <svg viewBox="-3 0 306 48" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={pts.map((x) => x.join()).join(' ')} fill="none" stroke="#5493ff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  )
}
function Release({ p }) {
  const { w, act, close } = useGame(),
    cost = Math.round(p.con.w * Math.max(0, daysBetween(w.date, p.con.end) / 7) * 0.6)
  return (
    <div>
      <p>
        Ending his contract early costs about {money(cost)}. He becomes a free agent straight away. This cannot be undone.
      </p>
      <div className="dialogactions">
        <button className="control" onClick={close} data-first>
          Keep him
        </button>
        <button
          className="primary danger"
          onClick={() => {
            act(() => (release(w, p), { text: p.name + ' has left the club.' }))
            close()
            close()
          }}
        >
          Release player
        </button>
      </div>
    </div>
  )
}
// Wage, length and role are shared by renewals and transfers.
export function TermsForm({ p, d, submit, label, bonus = false, room }) {
  const { w } = useGame()
  // Starts at his demand, rounded up to an even amount
  const [wage, setWage] = useState(() => { const even = d.w > 20000 ? 500 : 10; return Math.ceil((d.w * EURO) / even) * even }),
    [years, setYears] = useState(Math.min(5, d.years)),
    [role, setRole] = useState(d.role),
    [fee, setFee] = useState(0)
  return (
    <div className="terms">
      <label className="textfield">
        Weekly wage (€)
        <input type="number" min="250" step={d.w > 20000 ? 1000 : 50} value={wage} onChange={(e) => setWage(e.target.value)} />
        <small>
          He expects about {money(d.w)}. {room != null && 'Room in the wage budget: ' + money(Math.max(0, room)) + '.'}
        </small>
      </label>
      <Choice label="Length" value={years} set={(v) => setYears(+v)} options={[1, 2, 3, 4, 5].map((y) => [y, plural(y, 'year') + ' (to ' + contractEnd(w, y).slice(0, 4) + ')'])} />
      <Choice label="Role" value={role} set={(v) => setRole(+v)} options={PLAYING.map((t, i) => [i, t])} />
      {bonus && (
        <label className="textfield">
          Signing bonus (€)
          <input type="number" min="0" step="10000" value={fee} onChange={(e) => setFee(e.target.value)} />
        </label>
      )}
      <button className="primary" disabled={!(wage > 0)} onClick={() => submit({ wage: fromEuros(+wage, d.w), years, role, bonus: fromEuros(+fee) || 0 })}>
        <FileSignature />
        {label}
      </button>
    </div>
  )
}
function Contract({ p }) {
  const { w, act } = useGame(),
    d = demands(w, p, w.me.club),
    [reply, setReply] = useState(null)
  const locked = p.talks && p.talks > w.date
  return (
    <div className="manage">
      <div className="factrow">
        <Fact label="Wage">{money(p.con.w)} a week</Fact>
        <Fact label="Ends">{dayText(p.con.end, true)}</Fact>
        <Fact label="Agreed role">{PLAYING[squadRole(w, p)]}</Fact>
        <Fact label="Value">{money(valueOf(p, w.date))}</Fact>
      </div>
      <h3>
        <Banknote />
        Offer a new contract
      </h3>
      {locked ? <p>He will not discuss a new deal until {dayText(p.talks, true)}.</p> : <TermsForm key={p.con.end + p.con.w} p={p} d={d} room={w.clubs[w.me.club].wb * 1.05 - wageBill(w, w.me.club) + p.con.w} label="Offer contract" submit={(o) => setReply(act(() => renew(w, p.id, o)))} />}
      {reply && (
        <p className={reply.ok ? 'goodtext' : 'cautiontext'} role="status">
          {reply.text}
        </p>
      )}
    </div>
  )
}
function Career({ p }) {
  const { w } = useGame()
  const now = p.club ? [[w.season, p.loan ? p.loan.to : p.club, p.st.ap, p.st.g, p.st.as, p.st.rn ? p.st.rt / p.st.rn : null, 1]] : []
  const rows = [...now, ...[...(p.hist || [])].reverse()].map((r, i) => ({ id: i, r }))
  return (
    <>
      <List
        min={420}
        rows={rows}
        empty="No seasons recorded yet."
        cols={[
          ['y', 'Season', '80px', ({ r }) => seasonText(r[0]), null, '', '54px'],
          ['c', 'Club', '1.6fr', ({ r }) => (<>{w.clubs[r[1]] && <Crest club={w.clubs[r[1]]} />}{w.clubs[r[1]]?.name || '—'}</>), null, 'plain'],
          ['ap', 'Apps', '50px', ({ r }) => r[2], null, 'num', '32px'],
          ['g', 'Goals', '50px', ({ r }) => r[3], null, 'num', '36px'],
          ['as', 'Assists', '56px', ({ r }) => r[4], null, 'num', '42px'],
          ['rt', 'Rating', '56px', ({ r }) => (r[5] ? (+r[5]).toFixed(2) : '—'), null, 'num', '40px'],
        ]}
      />
      {(p.int?.ap > 0 || p.caps) && (
        <p className="muted">
          {nationName(p.nat)}: {p.caps ? plural(p.caps[0], 'cap') + ' and ' + plural(p.caps[1], 'goal') + ' before this career' : ''}
          {p.caps && p.int?.ap > 0 ? ', then ' : ''}
          {p.int?.ap > 0 ? plural(p.int.ap, 'cap') + ' and ' + plural(p.int.g, 'goal') + ' since' : ''}.
        </p>
      )}
      <p className="note">
        <Info />
        Club seasons before this career began are not included.
      </p>
    </>
  )
}
