import React, { useMemo, useState } from 'react'
import { Wallet, Search, Star, Binoculars, Info, Send, Clock3, Check } from 'lucide-react'
import { useGame } from './game-context'
import { potentialOf, Tabs, List, Face, Crest, Stars, starsFor, Rated, age, Choice, contractText, Panel, Fact, Meter } from './parts'
import { TermsForm } from './Squad'
import { placeBid, reviseBid, agreeTerms, asking, demands, interest, seen, windowOf, windowText, REGIONS, assign, scoutSlots } from '../core/market'
import { wageBill } from '../core/economy'
import { money, millions, fromEuros, EURO, dayText, daysBetween, plural, clamp } from '../core/util'
import { POSITIONS, ability, places, plays } from '../core/players'
import { staffLevel } from '../core/people'
import { LEAGUES } from '../data/leagues'

const stageText = { club: 'Waiting for a reply', counter: 'Counter-offer', terms: 'Agree terms', done: 'Completed', rejected: 'Rejected', ended: 'Closed' }
const active = (b) => ['club', 'counter', 'terms'].includes(b.stage)
export function Offer({ id }) {
  const { w, act, go } = useGame(),
    p = w.players[id],
    c = w.clubs[w.me.club]
  const ask = p.club ? asking(w, p) : 0,
    bid = w.market.bids.find((b) => b.p === id && active(b))
  const [type, setType] = useState('buy'),
    [fee, setFee] = useState(millions(ask)),
    [split, setSplit] = useState('1'),
    [reply, setReply] = useState(null)
  if (bid)
    return (
      <div className="offer">
        <p>
          <b>{stageText[bid.stage]}.</b> {bid.note}
        </p>
        <Negotiate b={bid} />
      </div>
    )
  if (p.loan) return <p className="note"><Info />He is on loan and cannot move again until {dayText(p.loan.until, true)}.</p>
  const send = () => setReply(act(() => placeBid(w, id, p.club ? { type, fee: type === 'buy' ? fromEuros(fee * 1e6, c.tb, ask) : 0, split: +split } : { type: 'buy', fee: 0 })))
  return (
    <div className="offer">
      {p.club ? (
        <>
          <Tabs list={[['buy', 'Buy'], ['loan', 'Loan']]} value={type} set={setType} label="Type of offer" />
          {type === 'buy' ? (
            <label>
              Offer in € millions
              <input type="number" step="0.1" min="0" value={fee} onChange={(e) => setFee(e.target.value)} />
            </label>
          ) : (
            <Choice label="Wages you pay" value={split} set={setSplit} options={[['1', '100%'], ['0.75', '75%'], ['0.5', '50%'], ['0.25', '25%']]} />
          )}
          <small>
            Transfer budget {money(c.tb)} · Wage room {money(Math.max(0, c.wb * 1.05 - wageBill(w, c.id)))} a week
          </small>
        </>
      ) : (
        <p>He is a free agent, so there is no transfer fee.</p>
      )}
      <button className="primary" disabled={!windowOf(w.date) || (type === 'buy' && p.club && !(fee > 0))} onClick={send}>
        <Send />
        {p.club ? 'Submit offer' : 'Open talks'}
      </button>
      {!windowOf(w.date) && <small>The transfer window is closed. {windowText(w.date)}.</small>}
      {reply && !reply.ok && (
        <p className="cautiontext" role="status">
          {reply.text}
        </p>
      )}
      {reply?.ok && (
        <button className="link" onClick={() => go('Transfers', 'Offers')}>
          See your offers
        </button>
      )}
    </div>
  )
}
function Negotiate({ b }) {
  const { w, act } = useGame(),
    p = w.players[b.p],
    c = w.clubs[w.me.club]
  const [fee, setFee] = useState(millions(b.ask || b.fee)),
    [reply, setReply] = useState(null)
  if (!p) return null
  const room = c.wb * 1.05 - wageBill(w, c.id)
  return (
    <div className="offer">
      {b.stage === 'counter' && b.type === 'buy' && (
        <>
          <label>
            Improved offer in € millions
            <input type="number" step="0.1" min="0" value={fee} onChange={(e) => setFee(e.target.value)} />
          </label>
          <button className="primary" onClick={() => setReply(act(() => reviseBid(w, b.id, fromEuros(fee * 1e6, c.tb, b.ask))))}>
            Send improved offer
          </button>
        </>
      )}
      {b.stage === 'counter' && b.type === 'loan' && (
        <button className="primary" onClick={() => act(() => (Object.assign(b, { split: 0.5, stage: 'club', due: w.date, rounds: (b.rounds || 0) + 1, note: 'New loan terms sent.' }), { text: 'Offered to pay half of his wages.' }))}>
          Offer 50% of his wages
        </button>
      )}
      {b.stage === 'terms' && b.type === 'loan' && (
        <button className="primary" onClick={() => setReply(act(() => agreeTerms(w, b.id, { role: 2 })))}>
          <Check />
          Complete the loan ({money(p.con.w * b.split)} a week)
        </button>
      )}
      {b.stage === 'terms' && b.type !== 'loan' && <TermsForm p={p} d={demands(w, p, c.id)} room={room} bonus label="Offer contract" submit={(o) => setReply(act(() => agreeTerms(w, b.id, o)))} />}
      {active(b) && (
        <button className="bare" onClick={() => act(() => (Object.assign(b, { stage: 'ended', note: 'You withdrew the offer.' }), { text: 'Offer withdrawn.' }))}>
          Withdraw offer
        </button>
      )}
      {reply && (
        <p className={reply.ok ? 'goodtext' : 'cautiontext'} role="status">
          {reply.text}
        </p>
      )}
    </div>
  )
}
export const playerCols = (w) => [
  ['name', 'Player', 'minmax(170px,1.7fr)', (p) => (<><Face p={p} /><span className="who">{p.name}<small>{places(p).join(' / ')} · {age(w, p)}</small></span></>), (p) => p.name.split(' ').at(-1), 'person'],
  ['club', 'Club', 'minmax(110px,1fr)', (p) => (p.club ? (<><Crest club={w.clubs[p.club]} />{w.clubs[p.club].name}</>) : 'Free agent'), (p) => w.clubs[p.club]?.name || '', 'opt'],
  ['abi', 'Ability', '118px', (p) => <Rated w={w} v={ability(p)} />, (p) => ability(p), '', '50px'],
  ['pot', 'Potential', '92px', (p) => <Stars n={starsFor(w, potentialOf(seen(w, p)))} title={'Estimated potential ' + seen(w, p).pot.join('–')} />, (p) => potentialOf(seen(w, p)), 'opt'],
  ['price', 'Price', '72px', (p) => (p.club ? money(asking(w, p)) : 'Free'), (p) => (p.club ? asking(w, p) : 0), 'num', '48px'],
  ['wage', 'Wage', '64px', (p) => money(demands(w, p, w.me.club).w), (p) => demands(w, p, w.me.club).w, 'num opt'],
]
const starCol = (w, act) => [
  'star',
  '',
  '36px',
  (p) => {
    const on = w.market.short.includes(p.id)
    return (
      <button className="iconbtn starbtn" aria-pressed={on} aria-label={(on ? 'Remove from shortlist: ' : 'Shortlist ') + p.name} onClick={(e) => (e.stopPropagation(), act(() => void (w.market.short = on ? w.market.short.filter((x) => x !== p.id) : [p.id, ...w.market.short])))}>
        <Star fill={on ? '#ffbf57' : 'none'} />
      </button>
    )
  },
]
export function Transfers() {
  const { w, arg, act, player, club } = useGame(),
    c = w.clubs[w.me.club]
  const [tab, setTab] = useState(arg || (w.market.bids.some(active) ? 'Offers' : 'Search')),
    [q, search] = useState({ text: '', pos: '', age: '45', price: 'budget', where: 'Anywhere', realistic: 'yes' })
  const bids = w.market.bids,
    open = bids.filter(active).length
  const found = useMemo(() => {
    if (tab !== 'Search') return []
    // Best current level first, with credit for room to grow and less for players near the end of their careers
    const fits = (p) => {
      const s = seen(w, p)
      return s.mid + (potentialOf(s) - s.mid) * 0.35 - Math.max(0, age(w, p) - 29) * 1.1
    }
    const code = REGIONS[q.where],
      text = q.text.trim().toLowerCase(),
      cap = q.price === 'budget' ? c.tb : q.price === 'any' ? Infinity : +q.price
    const list = Object.values(w.players)
      .filter((p) => p.club !== c.id && (!text || p.name.toLowerCase().includes(text)) && (!q.pos || plays(p, q.pos)) && age(w, p) <= +q.age && (!code || (code === 'FREE' ? !p.club : w.clubs[p.club]?.nation === code)))
      .map((p) => [p, fits(p)])
      .sort((a, b) => b[1] - a[1])
    // Prices are worked out from the top of the list until there is enough to show.
    const out = []
    for (const [p] of list) {
      if (out.length >= 200) break
      if (text || ((q.realistic === 'no' || interest(w, p, c.id) > 34) && (p.club ? asking(w, p) : 0) <= cap)) out.push(p)
    }
    return out
  }, [tab, q, w.date, c.tb])
  const short = w.market.short.map((id) => w.players[id]).filter((p) => p && p.club !== c.id)
  const set = (k) => (v) => search({ ...q, [k]: v })
  return (
    <section className="panel listpanel">
      <div className="listbar">
        <Tabs list={['Search', ['Shortlist', 'Shortlist (' + short.length + ')'], ['Offers', 'Offers' + (open ? ' (' + open + ')' : '')], 'Activity']} value={tab} set={setTab} label="Transfers" />
        <span className="budget">
          <Wallet />
          Available budget <b>{money(c.tb)}</b>
        </span>
      </div>
      <div className="sourced">
        {windowOf(w.date) ? windowOf(w.date) + ' transfer window open' : 'Transfer window closed'} · {windowText(w.date)}
        <span>
          Wages {money(wageBill(w, c.id))} of {money(c.wb)} a week
        </span>
      </div>
      {tab === 'Search' && (
        <>
          <div className="filters">
            <label className="searchbox">
              <Search />
              <input placeholder="Find by name" aria-label="Find by name" value={q.text} onChange={(e) => set('text')(e.target.value)} />
            </label>
            <Choice label="Position" value={q.pos} set={set('pos')} options={[['', 'Any'], ...POSITIONS]} />
            <Choice label="Age" value={q.age} set={set('age')} options={[['45', 'Any'], ['19', 'Under 20'], ['21', 'Under 22'], ['23', 'Under 24'], ['27', 'Under 28'], ['30', 'Under 31']]} />
            <Choice label="Price" value={q.price} set={set('price')} options={[['budget', 'Within budget'], ['any', 'Any'], ...[5, 20, 50].map((n) => [String(Math.round((n * 1e6) / EURO)), 'Up to €' + n + 'm'])]} />
            <Choice label="Based in" value={q.where} set={set('where')} options={Object.keys(REGIONS)} />
            <Choice label="Show" value={q.realistic} set={set('realistic')} options={[['yes', 'Would consider us'], ['no', 'Everyone']]} />
          </div>
          <List key={JSON.stringify(q)} cols={[starCol(w, act), ...playerCols(w)]} rows={found} open={(p) => player(p.id)} limit={40} min={700} empty="Nobody matches these filters. Try a wider search." />
        </>
      )}
      {tab === 'Shortlist' && <List cols={[starCol(w, act), ...playerCols(w)]} rows={short} open={(p) => player(p.id)} min={700} empty="Star a player in Search, or send a scout, to add names here." />}
      {tab === 'Offers' && (
        <div className="bids">
          {bids.map((b) => {
            const p = w.players[b.p]
            return p ? (
              <article className={'bid ' + (active(b) ? 'open' : '')} key={b.id}>
                <button className="personrow" onClick={() => player(p.id)}>
                  <Face p={p} />
                  <span>
                    <b>{p.name}</b>
                    <small>
                      {b.from ? w.clubs[b.from]?.name : 'Free agent'} · {b.type === 'loan' ? 'Loan, ' + b.split * 100 + '% of wages' : money(b.fee)} · {dayText(b.at)}
                    </small>
                  </span>
                  <em className={'stage ' + b.stage}>{stageText[b.stage]}</em>
                </button>
                <p>{b.note}</p>
                {(b.stage === 'counter' || b.stage === 'terms' || b.stage === 'club') && <Negotiate b={b} />}
              </article>
            ) : null
          })}
          {!bids.length && <p className="empty">You have no offers. Open a player in Search to make one.</p>}
        </div>
      )}
      {tab === 'Activity' && (
        <List
          min={620}
          id={(x) => x.d + x.p + x.kind}
          rows={w.market.log}
          open={(x) => (w.players[x.p] ? player(x.p) : club(x.to))}
          limit={40}
          empty="No transfers have been completed yet."
          cols={[
            ['d', 'Date', '70px', (x) => dayText(x.d)],
            ['n', 'Player', '1.4fr', (x) => <b>{x.name}</b>],
            ['f', 'From', '1.2fr', (x) => (<><Crest club={w.clubs[x.from]} />{w.clubs[x.from]?.name || 'Free agent'}</>)],
            ['t', 'To', '1.2fr', (x) => (<><Crest club={w.clubs[x.to]} />{w.clubs[x.to]?.name}</>)],
            ['fee', 'Fee', '80px', (x) => (x.kind === 'loan' ? 'Loan' : x.fee ? money(x.fee) : 'Free'), (x) => x.fee, 'num'],
          ]}
        />
      )}
    </section>
  )
}
export function Scouting() {
  const { w, act, player } = useGame()
  const [t, set] = useState({ region: 'Anywhere', pos: '', age: '30' })
  const slots = scoutSlots(w),
    tasks = w.scout.tasks
  const known = Object.entries(w.scout.know).sort((a, b) => b[1] - a[1]).map(([id]) => w.players[id]).filter((p) => p && p.club !== w.me.club)
  return (
    <div className="twocol wide-left">
      <Panel title="Scouted players" icon={Binoculars}>
        <List cols={[starCol(w, act), ...playerCols(w).filter((c) => c[0] !== 'wage')]} rows={known} open={(p) => player(p.id)} limit={30} min={600} empty="No reports yet. Start an assignment and your scouts will report back within a few weeks." />
      </Panel>
      <div className="stack">
        <Panel title="Assignments" icon={Clock3} side={<small className="side-note">{tasks.length} of {slots} scouts busy</small>}>
          <div className="pad">
            {tasks.map((x) => {
              const total = daysBetween(x.start, x.due)
              return (
                <div className="task" key={x.id}>
                  <b>{x.p ? 'Watching ' + (w.players[x.p]?.name || 'a player') : (x.pos || 'All positions') + ' · ' + x.region + (x.age < 40 ? ' · up to age ' + x.age : '')}</b>
                  <small>Report due {dayText(x.due)}</small>
                  <Meter v={clamp(total - daysBetween(w.date, x.due), 0, total)} max={total} tone="good" label="Progress" />
                </div>
              )
            })}
            {!tasks.length && <p className="muted">Your scouts are waiting for instructions.</p>}
          </div>
        </Panel>
        <Panel title="New search" icon={Search}>
          <div className="pad formstack">
            <Choice label="Region" value={t.region} set={(region) => set({ ...t, region })} options={Object.keys(REGIONS)} />
            <Choice label="Position" value={t.pos} set={(pos) => set({ ...t, pos })} options={[['', 'Any'], ...POSITIONS]} />
            <Choice label="Maximum age" value={t.age} set={(a) => set({ ...t, age: a })} options={['18', '21', '23', '26', '30', ['40', 'Any']]} />
            <button className="primary" disabled={tasks.length >= slots} onClick={() => act(() => assign(w, { region: t.region, pos: t.pos || null, age: +t.age }))}>
              Send a scout
            </button>
            <small>
              Chief scout rating {staffLevel(w, 'scout')}. Better scouts work faster and judge players more accurately. Finds are added to your shortlist.
            </small>
          </div>
        </Panel>
        <Panel title="How well you know the market" icon={Info}>
          <div className="factrow pad">
            {['ENG', 'ESP', 'GER', 'ITA', 'FRA'].map((n) => {
              const L = Object.values(LEAGUES).find((x) => x.nation === n)
              return (
                <Fact key={n} label={L.name}>
                  {plural(known.filter((p) => w.clubs[p.club]?.nation === n).length, 'report')}
                </Fact>
              )
            })}
          </div>
        </Panel>
      </div>
    </div>
  )
}
