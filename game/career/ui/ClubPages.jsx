import React, { useState } from 'react'
import { Headset, GraduationCap, Wallet, Landmark, Target, TrendingUp, Hammer, Info, Building2, UserPlus } from 'lucide-react'
import { Toggle } from '../../Staff'
import { useGame } from './game-context'
import { Panel, List, Face, Stars, starsFor, Rated, age, Fact, Meter, nationName, contractText } from './parts'
import { ROLES, candidatesFor, hire } from '../core/people'
import { mySquad, owned } from '../core/world'
import { ability } from '../core/players'
import { CATEGORIES, wageBill, staffBill, forecast, book } from '../core/economy'
import { objectiveState, REQUESTS, upgradeCost, request, mood } from '../core/board'
import { money, dayText, seasonText, plural } from '../core/util'
import { windowText } from '../core/market'

export function Rules({ rules, set }) {
  return (
    <>
      <Toggle title="Replace injured players" value={rules.injury} change={(injury) => set({ ...rules, injury })} />
      <Toggle title="Replace tired players" value={rules.tired} change={(tired) => set({ ...rules, tired })} />
      <label className="threshold">
        Condition threshold <b>{rules.threshold}%</b>
        <input type="range" min="50" max="80" step="5" disabled={!rules.tired} value={rules.threshold} onChange={(e) => set({ ...rules, threshold: +e.target.value })} />
      </label>
      <small>Changes use the matchday bench and happen when play stops. Injuries take priority, and tired players are only replaced in the second half.</small>
    </>
  )
}
const duty = { assistant: 'Tactical familiarity and advice', attack: 'Development of midfielders and forwards', defence: 'Development of defenders', fitness: 'Fewer training injuries', keepers: 'Development of goalkeepers', analyst: 'Match preparation', physio: 'Faster recovery', youth: 'Quality of the youth intake', scout: 'Speed and accuracy of reports', scout2: 'One extra scouting assignment', opposition: 'Depth and accuracy of reports on the next opponent' }
export function StaffPage() {
  const { w, act, show, close } = useGame()
  const pick = (role) =>
    show(
      ROLES[role],
      <div className="stafflist">
        <p className="muted">{duty[role]}. New candidates are available each month.</p>
        {candidatesFor(w, role).map((s) => (
          <div className="personrow" key={s.id}>
            <span>
              <b>{s.name}</b>
              <small>
                {nationName(s.nat)} · {money(s.w)} a week
              </small>
            </span>
            <span className="relation">
              <small>Rating {s.rating}/20</small>
              <Meter v={s.rating} max={20} label={'Rating ' + s.rating + ' of 20'} />
            </span>
            <button
              className="primary"
              onClick={() => {
                act(() => {
                  const cost = hire(w, role, s)
                  if (cost) book(w, w.me.club, 'staff', -cost)
                  return { text: s.name + ' joins as ' + ROLES[role].toLowerCase() + (cost ? '. Compensation cost ' + money(cost) + '.' : '.') }
                })
                close()
              }}
            >
              Hire
            </button>
          </div>
        ))}
      </div>,
    )
  return (
    <div className="twocol">
      <Panel title="Coaching team" icon={Headset} side={<small className="side-note">{money(staffBill(w, w.me.club))} a week</small>}>
        {Object.entries(ROLES).map(([role, title]) => {
          const s = w.staff[role]
          return (
            <div className="personrow" key={role}>
              <span>
                <b>{s ? s.name : 'Vacant'}</b>
                <small>
                  {title} · {duty[role]}
                </small>
              </span>
              <span className="relation">
                <small>{s ? 'Rating ' + s.rating + '/20' : 'No rating'}</small>
                <Meter v={s?.rating || 0} max={20} label={'Rating ' + (s?.rating || 0) + ' of 20'} />
              </span>
              <button className="control" onClick={() => pick(role)}>
                <UserPlus />
                Replace
              </button>
            </div>
          )
        })}
      </Panel>
      <Panel title="Matchday instructions" icon={Headset}>
        <div className="staffbody">
          <Rules rules={w.tactic.rules} set={(r) => act(() => void (w.tactic.rules = r))} />
        </div>
      </Panel>
    </div>
  )
}
export function Youth() {
  const { w, player } = useGame(),
    c = w.clubs[w.me.club]
  const list = [...new Set([...mySquad(w), ...owned(w, w.me.club)])].filter((p) => age(w, p) < 21)
  return (
    <div className="twocol wide-left">
      <Panel title="Young players" icon={GraduationCap}>
        <List
          rows={list}
          sort={['pot', -1]}
          open={(p) => player(p.id)}
          min={560}
          empty="There are no players under 21 at the club."
          cols={[
            ['name', 'Player', 'minmax(170px,1.6fr)', (p) => (<><Face p={p} /><span className="who">{p.name}<small>{p.pos} · {age(w, p)}{p.youth ? ' · Academy' : ''}{p.loan ? ' · On loan' : ''}</small></span></>), (p) => p.name.split(' ').at(-1), 'person'],
            ['abi', 'Ability', '118px', (p) => <Rated w={w} v={ability(p)} />, (p) => ability(p), '', '42px'],
            ['pot', 'Potential', '92px', (p) => <Stars n={starsFor(w, p.pot)} title="Estimated potential" />, (p) => p.pot, '', '76px'],
            ['ap', 'Apps', '50px', (p) => p.st.ap || '–', (p) => p.st.ap, 'num', '32px'],
            ['end', 'Contract', '104px', (p) => contractText(w, p), (p) => p.con?.end, 'opt'],
          ]}
        />
      </Panel>
      <div className="stack">
        <Panel title="Academy" icon={Building2}>
          <div className="factrow pad">
            <Fact label="Academy level">{c.fac.youth}/20</Fact>
            <Fact label="Training ground">{c.fac.train}/20</Fact>
            <Fact label="Head of youth">{w.staff.youth?.rating || '—'}/20</Fact>
          </div>
          <p className="note pad">
            <Info />
            New academy players arrive on 15 March each year. A better academy and head of youth raise their potential. Loans and first-team minutes speed up development.
          </p>
        </Panel>
      </div>
    </div>
  )
}
export function Finances() {
  const { w, act } = useGame(),
    c = w.clubs[w.me.club],
    L = w.money.ledger
  const rows = Object.entries(CATEGORIES).map(([k, text]) => ({ id: k, text, v: L[k] || 0 })),
    income = rows.reduce((a, r) => a + Math.max(0, r.v), 0),
    spend = rows.reduce((a, r) => a + Math.min(0, r.v), 0),
    top = Math.max(1, ...rows.map((r) => Math.abs(r.v)))
  const wages = wageBill(w, c.id),
    ahead = forecast(w)
  function move(dir) {
    act(() => {
      const step = Math.round((c.wb * 0.03) / 1e3) * 1e3,
        cost = step * 52
      if (dir > 0 && c.tb < cost) return { ok: false, text: 'There is not enough left in the transfer budget.' }
      if (dir < 0 && c.wb - step < wages) return { ok: false, text: 'Your current wages need that money.' }
      c.wb += dir * step
      c.tb -= dir * cost
      return { text: 'Budgets updated.' }
    })
  }
  return (
    <div className="twocol wide-left">
      <Panel title={'Income and spending ' + seasonText(w.season)} icon={Wallet}>
        <div className="ledger">
          {rows.filter((r) => r.v).sort((a, b) => b.v - a.v).map((r) => (
            <div key={r.id}>
              <span>{r.text}</span>
              <div className="ledgerbar">
                <i className={r.v > 0 ? 'in' : 'outgo'} style={{ width: (Math.abs(r.v) / top) * 100 + '%' }} />
              </div>
              <b className={r.v > 0 ? 'goodtext' : ''}>{money(r.v)}</b>
            </div>
          ))}
          {!rows.some((r) => r.v) && <p className="empty">No money has moved yet this season.</p>}
          <div className="total">
            <span>Net this season</span>
            <small>
              {money(income)} in · {money(-spend)} out
            </small>
            <b className={income + spend >= 0 ? 'goodtext' : 'cautiontext'}>{money(income + spend)}</b>
          </div>
        </div>
      </Panel>
      <div className="stack">
        <Panel title="Balance" icon={Landmark}>
          <div className="factrow pad">
            <Fact label="Bank balance" tone={c.bal < 0 ? 'cautiontext' : ''}>
              {money(c.bal)}
            </Fact>
            <Fact label="Forecast for June">{money(ahead)}</Fact>
            <Fact label="Staff wages">{money(staffBill(w, c.id))} a week</Fact>
          </div>
        </Panel>
        <Panel title="Budgets" icon={TrendingUp}>
          <div className="pad formstack">
            <div className="factrow">
              <Fact label={'Transfers · ' + windowText(w.date)}>{money(c.tb)}</Fact>
              <Fact label="Player wages">
                {money(wages)} of {money(c.wb)}
              </Fact>
            </div>
            <Meter v={wages} max={c.wb || 1} tone={wages > c.wb ? 'low' : wages > c.wb * 0.93 ? 'mid' : 'good'} label="Wage budget used" />
            <div className="chips">
              <button className="control" onClick={() => move(1)}>
                Move to wages
              </button>
              <button className="control" onClick={() => move(-1)}>
                Move to transfers
              </button>
            </div>
            <small>Moving 3% of the wage budget changes the transfer budget by a year of those wages.</small>
          </div>
        </Panel>
        {w.money.log.length > 0 && (
          <Panel title="Past seasons" icon={Wallet}>
            <div className="ledger">
              {[...w.money.log].reverse().map((x) => (
                <div key={x.y}>
                  <span>{seasonText(x.y)}</span>
                  <small>Closing balance</small>
                  <b>{money(x.bal)}</b>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </div>
    </div>
  )
}
export function Board() {
  const { w, act } = useGame(),
    c = w.clubs[w.me.club],
    me = w.me
  const [reply, setReply] = useState(null)
  return (
    <div className="twocol">
      <div className="stack">
        <Panel title="Confidence in you" icon={Landmark}>
          <div className="pad formstack">
            <div className="confidence">
              <b>{mood(me.board)}</b>
              <span>{Math.round(me.board)}%</span>
            </div>
            <Meter v={me.board} label={'Board confidence ' + Math.round(me.board) + '%'} />
            <p className="muted">
              The board is {c.owner.toLowerCase()}. {me.warned ? 'You were warned on ' + dayText(me.warned) + '. Results need to improve.' : me.board > 60 ? 'Your position is secure.' : 'Results will decide what happens next.'}
            </p>
            <div className="factrow">
              <Fact label="Your contract">{me.con ? money(me.con.w) + ' a week' : '—'}</Fact>
              <Fact label="Until">{me.con ? dayText(me.con.end, true) : '—'}</Fact>
              <Fact label="Reputation">{Math.round(me.rep)}/100</Fact>
              <Fact label="Supporters">{mood(c.fans)}</Fact>
            </div>
          </div>
        </Panel>
        <Panel title="Season objectives" icon={Target}>
          {(me.goals || []).map((o) => {
            const s = objectiveState(w, o)
            return (
              <div className="objective" key={o.k}>
                <span>
                  <b>{o.text}</b>
                  <small>{s.now}</small>
                </span>
                <em className={'stage ' + (s.ok ? 'done' : s.ok === false ? 'rejected' : '')}>{s.ok ? 'On track' : s.ok === false ? 'Off target' : 'To come'}</em>
              </div>
            )
          })}
          {!me.goals?.length && <p className="empty">Objectives are set when the season starts.</p>}
        </Panel>
      </div>
      <div className="stack">
        <Panel title="Requests" icon={Hammer}>
          {Object.entries(REQUESTS).map(([k, r]) => (
            <div className="objective" key={k}>
              <span>
                <b>{r.name}</b>
                <small>
                  {r.text}
                  {c.fac[k] != null && ' Level ' + c.fac[k] + '/20, about ' + money(upgradeCost(c, k)) + '.'}
                </small>
              </span>
              <button className="control" onClick={() => setReply(act(() => request(w, k)))}>
                Ask
              </button>
            </div>
          ))}
          {reply && (
            <p className={'pad ' + (reply.ok ? 'goodtext' : 'cautiontext')} role="status">
              {reply.text}
            </p>
          )}
        </Panel>
        {w.works?.length > 0 && (
          <Panel title="Building work" icon={Building2}>
            {w.works.map((x) => (
              <div className="objective" key={x.k + x.due}>
                <span>
                  <b>{{ train: 'Training ground', youth: 'Youth academy', medical: 'Medical centre' }[x.k]}</b>
                  <small>Finished on {dayText(x.due, true)}</small>
                </span>
              </div>
            ))}
          </Panel>
        )}
        <Panel title="Club" icon={Building2}>
          <div className="factrow pad">
            <Fact label="Stadium">{c.stadium}</Fact>
            <Fact label="Capacity">{c.capacity.toLocaleString()}</Fact>
            <Fact label="Squad size">{plural(mySquad(w).length, 'player')}</Fact>
          </div>
        </Panel>
      </div>
    </div>
  )
}
