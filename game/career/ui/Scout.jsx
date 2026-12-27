import React from 'react'
import { ArrowDown, ArrowRight, ArrowUp, Check, ClipboardList, Star, Waypoints } from 'lucide-react'
import { shapes } from '../../data'
import { useGame } from './game-context'
import { Crest, Face, level } from './parts'
import { person } from '../core/nations'
import { plural, longDay } from '../core/util'
import { assistantPlan, usePlan } from '../core/assistant'
import { reportFor, scoutName, styleText } from '../core/opponent'
import { compName, roundText } from '../core/competitions'

const Finding = ({ x, good }) => (
  <li className={good ? 'up' : 'down'}>
    {good ? <ArrowUp /> : <ArrowDown />}
    <span>
      {x.text}
      <small>
        <ArrowRight /> {x.tip}
      </small>
    </span>
  </li>
)
// The scout's report on one opponent, used in the inbox, on Home and before kick-off
export function Report({ r, buttons = true }) {
  const { w, go, show, close, player } = useGame(),
    c = w.clubs[r.id],
    f = w.fixtures.find((x) => x.id === r.f),
    national = r.me === w.me.nation,
    open = f && !f.s && !w.live && (r.me === w.me.club || national)
  return (
    <div className="scoutreport">
      <div className="scouthead">
        <Crest club={c} />
        <span>
          <b>{c.name}</b>
          <small>
            {f ? compName(w, f.c) + ', ' + roundText(f) + ' · ' + (f.h === r.me ? 'Home' : f.n ? 'Neutral venue' : 'Away') + ' · ' + longDay(f.d) : ''}
          </small>
          <small>
            Expected in {r.F}: {styleText(r)}.
          </small>
        </span>
        {r.form && (
          <span className="formline" aria-label={'Last matches: ' + r.form}>
            {[...r.form].map((x, i) => (
              <i key={i} className={x}>
                {x}
              </i>
            ))}
          </span>
        )}
      </div>
      <div className="findings">
        <section>
          <h3>Strengths</h3>
          {r.up.length ? <ul>{r.up.map((x) => <Finding key={x.k} x={x} good />)}</ul> : <p className="muted">Nothing stands out.</p>}
        </section>
        <section>
          <h3>Weaknesses</h3>
          {r.down.length ? <ul>{r.down.map((x) => <Finding key={x.k} x={x} />)}</ul> : <p className="muted">He found no clear weakness.</p>}
        </section>
      </div>
      <div className="dangermen">
        <h3>Players to watch</h3>
        <div>
          {r.danger.map((id) => {
            const p = person(w, id),
              i = r.xi.indexOf(id)
            return p ? (
              <button key={id} className="subject" onClick={() => w.players[id] && player(id)}>
                <Face p={p} />
                <span>
                  <b>{p.short}</b>
                  <small>
                    {i >= 0 ? shapes[r.F][i][0] : p.pos} · Ability {level(p)}
                  </small>
                </span>
              </button>
            ) : null
          })}
        </div>
        {r.out.length > 0 && <p className="muted">Missing: {r.out.map((x) => x.name + ' (' + x.why + ')').join(', ')}.</p>}
      </div>
      <small className="muted">
        Scouted by {scoutName(w)}, rating {r.skill}/20. A better scout finds more and makes fewer mistakes.
      </small>
      {buttons && open && (
        <div className="dialogactions left">
          <button className="primary" onClick={() => show('Match plan', <PlanDialog f={f} national={national} />, 'wide')}>
            <ClipboardList />
            Let the assistant pick the tactics
          </button>
          <button
            className="control"
            onClick={() => {
              close()
              go(national ? 'nation' : 'tactics', national ? 'Tactics' : null)
            }}
          >
            <Waypoints />
            Open tactics
          </button>
        </div>
      )}
    </div>
  )
}
// Everything the assistant would change, with his reasons. "done" receives the plan instead of saving it.
export function PlanDialog({ f, national = false, done = null }) {
  const { w, act, close } = useGame()
  const r = React.useMemo(() => assistantPlan(w, { national, f }), []),
    changed = r.reasons.filter((x) => x.value !== x.was),
    same = r.reasons.filter((x) => x.value === x.was)
  const Row = ({ x }) => (
    <li className={x.value !== x.was ? 'new' : ''}>
      <small>{x.key}</small>
      <b>
        {x.value !== x.was && x.was && <s>{x.was}</s>} {x.value}
      </b>
      <span>{x.text}</span>
    </li>
  )
  return (
    <div className="plan">
      <p className="muted">
        {r.report ? 'Your assistant used the scout’s report on ' + w.clubs[r.report.id].name + ', the condition and ability of your players, and the roles they like.' : 'There is no scout report on the next opponents yet. Your assistant used the condition and ability of your players, and the roles they like.'}
      </p>
      <h3>{changed.length ? plural(changed.length, 'change') + ' to your tactics' : 'Your tactics already fit'}</h3>
      {changed.length > 0 && (
        <ul className="planlist">
          {changed.map((x) => (
            <Row key={x.key} x={x} />
          ))}
        </ul>
      )}
      <h3>Team and roles</h3>
      <ul className="planlist">
        <li className={r.changes.length ? 'new' : ''}>
          <small>Team</small>
          <b>{r.changes.length ? plural(r.changes.length, 'change') : 'No change'}</b>
          <span>{r.changes.length ? r.changes.slice(0, 5).map((c) => c.in.short + (c.out ? ' for ' + c.out.short : '') + ' (' + c.why.toLowerCase() + ')').join(', ') + '.' : 'Your eleven is the strongest available. Average condition ' + r.legs + '%.'}</span>
        </li>
        <li className="new">
          <small>Roles</small>
          <b>
            <Star fill="currentColor" /> {r.liked} of 11
          </b>
          <span>
            play in their favourite role.{r.special.length ? ' ' + r.special.map((x) => x.name + ' as ' + x.role + ' ' + x.text).join(', ') + '.' : ''}
          </span>
        </li>
      </ul>
      {same.length > 0 && (
        <details>
          <summary>{plural(same.length, 'instruction')} stay as they are</summary>
          <ul className="planlist">
            {same.map((x) => (
              <Row key={x.key} x={x} />
            ))}
          </ul>
        </details>
      )}
      <div className="dialogactions">
        <button className="control" onClick={close}>
          Cancel
        </button>
        <button
          className="primary"
          data-first
          onClick={() => {
            close()
            if (done) return done(r)
            act(() => {
              usePlan(w, r, national)
              return { text: 'The match plan is saved' }
            })
          }}
        >
          <Check />
          Use this plan
        </button>
      </div>
    </div>
  )
}
// Opens the report on the next opponents where there is one
export function useReport(f, national) {
  const { w, show } = useGame()
  const r = f && reportFor(w, f, national ? w.me.nation : w.me.club)
  return r ? () => show('Scout report', <Report r={r} />, 'wide') : null
}
// The plan in a few words, for the box under the pitch during a match
export function PlanNote({ r }) {
  const list = r.reasons.filter((x) => x.value !== x.was)
  if (!list.length) return <small>Your assistant would keep these tactics.</small>
  return (
    <small className="reasons">
      {list.slice(0, 3).map((x) => (
        <span key={x.key}>
          <b>
            {x.key}: {x.value}
          </b>{' '}
          <i>{x.text}</i>
        </span>
      ))}
      {list.length > 3 && <span>and {plural(list.length - 3, 'more change')}</span>}
    </small>
  )
}
