import React from 'react'
import { Heart, Star } from 'lucide-react'
import { basePos, places } from '../core/players'
import { EFFECT, LEVELS, levelIn, rolesOf } from '../core/roles'

export const percent = (level) => (EFFECT[level] >= 1 ? '+' : '−') + Math.abs(Math.round((EFFECT[level] - 1) * 1000) / 10) + '%'
const Badge = ({ level }) => (
  <em className={'liking l' + level}>
    {level === 3 && <Star fill="currentColor" />}
    {LEVELS[level]}
  </em>
)
// All roles of a position, the ones the player likes most first
export function RolePicker({ p, slot, role, set, everybody }) {
  const list = rolesOf(p, slot),
    now = list.find((x) => x.role === role)?.level ?? 1
  return (
    <>
      <div className="field rolefield">
        <small id="role-label">Role · his favourite comes first</small>
        <div className="rolelist" role="radiogroup" aria-labelledby="role-label">
          {list.map((x) => (
            <button key={x.role} role="radio" aria-checked={x.role === role} className={x.role === role ? 'chosen' : ''} onClick={() => set(x.role)}>
              <span>{x.role}</span>
              <Badge level={x.level} />
            </button>
          ))}
        </div>
        <small className="rolehint">
          {now === 3 ? 'His favourite role. He plays ' : now === 2 ? 'This suits him well. He plays ' : now === 1 ? 'He can do this job. He plays ' : 'Not his kind of role. He plays '}
          <b className={'likes l' + now}>{percent(now)}</b> compared with his usual level.
        </small>
      </div>
      <button className="control everybody" onClick={everybody}>
        <Heart />
        Favourite roles for all
      </button>
    </>
  )
}
export const roleClass = (p, slot, role) => (p ? 'likes l' + levelIn(p, slot, role) : '')
// One line for the box under the pitch
export function LikesLine({ p, slot }) {
  const [first] = rolesOf(p, slot)
  return (
    <span className="likesline" title={'The role he likes most as ' + slot}>
      <Star fill="currentColor" />
      <b className={'likes l' + first.level}>{first.role}</b>
    </span>
  )
}
// For the player's profile: his favourite and other good roles in every position he knows
export function PreferredRoles({ p }) {
  return (
    <div className="preferred">
      <h3>Preferred roles</h3>
      {places(p)
        .slice(0, 4)
        .map((pos) => (
          <div key={pos}>
            <small>{pos}</small>
            <span>
              {rolesOf(p, basePos(pos))
                .filter((x) => x.level >= 2)
                .map((x) => (
                  <em key={x.role} className={'liking l' + x.level}>
                    {x.level === 3 && <Star fill="currentColor" />}
                    {x.role}
                  </em>
                ))}
            </span>
          </div>
        ))}
      <small className="muted">
        <Star fill="currentColor" /> Favourite, {percent(3)}. Other roles shown suit him well.
      </small>
    </div>
  )
}
