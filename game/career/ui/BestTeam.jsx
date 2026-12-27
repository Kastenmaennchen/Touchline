import React from 'react'
import { Check } from 'lucide-react'
import { shapes } from '../../data'
import { useGame } from './game-context'
import { Meter, abilityGrade } from './parts'
import { rate } from '../core/players'
import { assistantTeam, useTeam } from '../core/selection'
import { plural } from '../core/util'

// What the assistant changed and why, in one or two lines
export function Changes({ list, max = 3 }) {
  if (!list.length) return <small>Your assistant agrees with this team. No change makes it stronger.</small>
  return (
    <small className="reasons">
      {list.slice(0, max).map((c) => (
        <span key={c.in.id}>
          <b>{c.in.short}</b> {c.out ? 'for ' + c.out.short : ''} <i>{c.why}</i>
        </span>
      ))}
      {list.length > max && <span>and {plural(list.length - max, 'more change')}</span>}
    </small>
  )
}
// The assistant's proposal, shown before it replaces the saved team
export function BestTeam({ comp, national }) {
  const { w, act, close } = useGame()
  const F = (national ? w.natTactic : w.tactic).setup.Formation,
    r = assistantTeam(w, { comp, national }),
    fresh = new Set(r.changes.map((c) => c.in.id)),
    same = !r.changes.length && !r.moved
  return (
    <div className="bestteam">
      <p className="muted">The strongest available team in {F}. Your assistant weighs each player’s ability in his position against how much of it tired legs would cost him over ninety minutes.</p>
      <div className="bestlist">
        {r.xi.map((p, i) =>
          p ? (
            <div key={p.id} className={fresh.has(p.id) ? 'new' : ''}>
              <small>{shapes[F][i][0]}</small>
              <span>
                {p.short}
                {fresh.has(p.id) && <em>In</em>}
              </span>
              <b className={abilityGrade(rate(p, shapes[F][i][0]))}>{Math.round(rate(p, shapes[F][i][0]))}</b>
              <Meter v={p.fit} tone={p.fit < 65 ? 'low' : p.fit < 80 ? 'mid' : 'good'} label={Math.round(p.fit) + '% condition'} />
              <small>{Math.round(p.fit)}%</small>
            </div>
          ) : null,
        )}
      </div>
      {same ? (
        <p>This is already your team.</p>
      ) : (
        r.changes.length > 0 && (
          <>
            <h3>{plural(r.changes.length, 'change')}</h3>
            <ul className="bestwhy">
              {r.changes.map((c) => (
                <li key={c.in.id}>
                  <b>{c.in.short}</b> {c.out ? 'replaces ' + c.out.short : 'comes in'}. <small>{c.why}.</small>
                </li>
              ))}
            </ul>
          </>
        )
      )}
      <div className="dialogactions">
        <button className="control" onClick={close}>
          {same ? 'Close' : 'Cancel'}
        </button>
        {!same && (
          <button
            className="primary"
            data-first
            onClick={() => {
              close()
              act(() => {
                useTeam(w, r, national)
                return { text: 'Your assistant’s team is saved' }
              })
            }}
          >
            <Check />
            Use this team
          </button>
        )}
      </div>
    </div>
  )
}
