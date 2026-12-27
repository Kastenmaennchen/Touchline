import React from 'react'
import { Check, Route, ShieldHalf, TriangleAlert } from 'lucide-react'
import { Pick } from '../../src'
import { shapes } from '../../data'
import { basePos } from '../core/players'
import { MOVEMENT, EFFECT, advise } from '../core/freedom'
import { DEFENDING, MEANING, adviseDefending } from '../core/marking'

const basesOf = (setup) => shapes[setup.Formation].map(([pos]) => basePos(pos))
// What the chosen setting means for this team and this opponent. "topic" is Movement or Defending.
function Meaning({ topic, setup, xi, fam, rival, cls }) {
  const movement = topic === 'Movement',
    now = setup[topic] || (movement ? 'Normal' : 'Zonal'),
    men = xi.filter((p, i) => p && i),
    legs = men.reduce((sum, p) => sum + p.fit, 0) / (men.length || 1),
    about = { xi, fam, formation: setup.Formation, rival, legs },
    tip = movement ? advise(now, about) : adviseDefending(now, { ...about, bases: basesOf(setup), movement: setup.Movement })
  return (
    <div className={'movenote ' + cls} role="status">
      <small className="rolehint">
        <b>{now}.</b> {(movement ? EFFECT : MEANING)[now]}
      </small>
      <small className={'movetip ' + tip.tone}>
        {tip.tone === 'good' ? <Check /> : <TriangleAlert />}
        <span>{tip.text}</span>
      </small>
    </div>
  )
}
// How the team defends and how far the players may leave their positions. On a phone or tablet each explanation is next to
// its setting. On larger screens the one used last is in the box under the pitch (Explained).
export default function Freedom({ set, ...rest }) {
  const now = rest.setup.Movement || 'Normal'
  return (
    <>
      <div className="field movement">
        <small>Defending</small>
        <Pick up value={rest.setup.Defending || 'Zonal'} options={DEFENDING} set={(v) => set({ Defending: v }, 'Defending')} />
        <Meaning {...rest} topic="Defending" cls="beside" />
      </div>
      <div className="field movement">
        <small id="movement-label">Movement</small>
        <div className="modebar" role="radiogroup" aria-labelledby="movement-label">
          {MOVEMENT.map((v) => (
            <button key={v} role="radio" aria-checked={now === v} className={now === v ? 'chosen' : ''} title={EFFECT[v]} onClick={() => set({ Movement: v }, 'Movement')}>
              {v}
            </button>
          ))}
        </div>
        <Meaning {...rest} topic="Movement" cls="beside" />
      </div>
    </>
  )
}
export const Explained = (props) => (
  <>
    <Meaning {...props} cls="below" />
    <small className="beside">Select a player to see his stamina and key attributes.</small>
  </>
)
// The quick choices under the pitch during a match
export const QuickChoices = ({ setup, edit }) => (
  <>
    <Pick up cls="mentality quickmove" icon={<ShieldHalf />} label={{ Zonal: 'Zonal marking', 'Man to man': 'Man to man' }[setup.Defending || 'Zonal'] || setup.Defending} value={setup.Defending || 'Zonal'} options={DEFENDING} set={(v) => edit('Defending', v)} />
    <Pick up cls="mentality quickmove" icon={<Route />} label={(setup.Movement || 'Normal') + ' movement'} value={setup.Movement || 'Normal'} options={MOVEMENT} set={(v) => edit('Movement', v)} />
  </>
)
