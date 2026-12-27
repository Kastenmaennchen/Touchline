import React, { useRef, useState } from 'react'
import { CornerUpRight, Goal, ShieldHalf, Target, TriangleAlert, Check, RotateCcw, ArrowUp } from 'lucide-react'
import { face, Pick } from '../../src'
import { shapes } from '../../data'
import { Meter, grade } from './parts'
import { A, basePos } from '../core/players'
import { clamp } from '../core/util'
import { AIMS, FORWARD, JOBS, NUMBERS, STYLES, TARGETS, ZONE, attackBall, autoTaker, defendBall, jobKey, jobsOf, lineUp, outlook, readSet, serve, takerScore } from '../core/setpieces'

const TABS = [['corner', 'Corners', CornerUpRight], ['free', 'Free kicks', Target], ['guard', 'Defending', ShieldHalf], ['pens', 'Penalties', Goal]]
// The board shows one half of the pitch. The penalty area gets most of the room.
const down = (x) => (x >= 76 ? 5 + (100 - x) * 2.72 : 70.3 + (76 - x) * 0.92),
  across = (y) => 4 + y * 0.92
// Zones as [from the goal line, to, nearest to the ball, furthest], in percent of the pitch
const AREAS = {
  attack: { near: [85, 95.4, 4, 15], centre: [85, 95.4, -4, 4], far: [85, 95.4, -15, -4], keeper: [96.2, 100, -5, 5], edge: [77, 83.4, -24, 24], short: [86, 98, 24, 37], back: [51, 71, -30, 30] },
  guard: { near: [92.6, 100, 4, 15], centre: [92.6, 100, -4, 4], far: [92.6, 100, -15, -4], mark: [86.6, 91.6, -15, 15], edge: [77, 85, -24, 24], up: [51, 66, -30, 30] },
}
const LAND = { near: [93, 7.5], centre: [90, 0], far: [92, -8.5], edge: [81.5, 0], short: [92, 32] }
const dummy = Array.from({ length: 11 }, () => ({ a: Array(28).fill(10) }))
// Moves overlapping players apart so that every face and name can be read
function separate(list) {
  for (let k = 0; k < 60; k++)
    for (let i = 0; i < list.length; i++)
      for (let j = 0; j < i; j++) {
        const a = list[i],
          b = list[j],
          dx = a.x - b.x,
          dy = a.y - b.y,
          ox = 15.5 - Math.abs(dx),
          oy = 11.6 - Math.abs(dy)
        if (ox <= 0 || oy <= 0) continue
        if (ox / 15.5 < oy / 11.6) {
          const s = (dx < 0 ? -1 : 1) * ox * 0.26
          a.x += s
          b.x -= s
        } else {
          const s = (dy < 0 ? -1 : 1) * oy * 0.26
          a.y += s
          b.y -= s
        }
      }
  for (const p of list) {
    p.x = clamp(p.x, 7, 93)
    p.y = clamp(p.y, 8, 93)
  }
  return list
}
const round = (v) => Math.round(v)
export default function SetPieces({ draft, update, bar, get }) {
  const { setup, squad } = draft
  const [kind, setKind] = useState('corner'),
    [right, setRight] = useState(false),
    [sel, select] = useState(null)
  const drag = useRef(null)
  const xi = squad.slice(0, 11).map((p) => (p.empty ? null : get(p))),
    bench = squad.slice(11, 23).filter((p) => !p.out).map(get).filter((p) => p && p.pos !== 'GK'),
    plan = readSet(setup),
    guard = kind === 'guard',
    x = plan[kind],
    names = guard ? JOBS.guard : JOBS.attack
  const slotOf = (i) => shapes[setup.Formation][i][0],
    pos = (i) => basePos(slotOf(i))
  const write = (part, value) => update({ ...draft, setup: { ...setup, set: { ...plan, [part]: value } } }),
    set = (patch) => write(kind, { ...x, ...patch })
  function assign(i, job) {
    const jobs = { ...x.jobs },
      key = jobKey(setup, i)
    jobs[key] = job
    // Choosing what he would do anyway removes the special instruction.
    const auto = jobsOf(setup, kind, { ...plan, [kind]: { ...x, jobs: {} } })
    if (auto[i] === job) delete jobs[key]
    set({ jobs })
    select(null)
  }
  const own = Object.keys(x.jobs || {}).filter((k) => k.startsWith(setup.Formation + '/')).length
  const tabs = (
    <div className="modebar setkinds" role="tablist" aria-label="Set pieces">
      {TABS.map(([k, label, Icon]) => (
        <button key={k} role="tab" aria-selected={kind === k} className={kind === k ? 'chosen' : ''} onClick={() => (setKind(k), select(null))}>
          <Icon />
          {label}
        </button>
      ))}
    </div>
  )
  // --- Takers -------------------------------------------------------------------------------------------------------
  function taker({ label, value, onPick, score, auto }) {
    const mark = (p) => round(score(p)),
      sorted = xi.filter((p, i) => p && i).sort((a, b) => score(b) - score(a)),
      gone = value && ![...xi, ...bench].some((p) => p?.id === value)
    return (
      <div className="field">
        <small>{label}</small>
        <select className="control" aria-label={label} value={gone ? '' : value || ''} onChange={(e) => onPick(e.target.value || null)}>
          <option value="">Automatic{xi[auto] ? ' (' + xi[auto].short + ')' : ''}</option>
          <optgroup label="On the pitch">
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {p.short} · {mark(p)}
              </option>
            ))}
          </optgroup>
          {bench.length > 0 && (
            <optgroup label="Substitutes, if they come on">
              {[...bench].sort((a, b) => score(b) - score(a)).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.short} · {mark(p)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
    )
  }
  const direct = (p) => p.a[A.set] * 0.7 + p.a[A.lon] * 0.3

  const controls = (
    <div className="instructions">
      {bar}
      {kind === 'corner' && (
        <>
          {taker({ label: 'Taker from the left', value: x.left, score: serve, auto: autoTaker(xi, setup, 'corner'), onPick: (left) => (set({ left }), setRight(false)) })}
          {taker({ label: 'Taker from the right', value: x.right, score: serve, auto: autoTaker(xi, setup, 'corner', true), onPick: (id) => (set({ right: id }), setRight(true)) })}
        </>
      )}
      {kind === 'free' && (
        <>
          <div className="field">
            <small>Near the goal</small>
            <Pick value={{ Mixed: 'Shoot or cross', Shoot: 'Shoot when in range', Cross: 'Always cross', Short: 'Play it short' }[x.aim]} options={['Shoot or cross', 'Shoot when in range', 'Always cross', 'Play it short']} set={(v) => set({ aim: AIMS[['Shoot or cross', 'Shoot when in range', 'Always cross', 'Play it short'].indexOf(v)] })} />
          </div>
          {taker({ label: 'Shooting taker', value: x.shoot, score: direct, auto: autoTaker(xi, setup, 'shoot'), onPick: (shoot) => set({ shoot }) })}
          {taker({ label: 'Crossing taker', value: x.cross, score: serve, auto: autoTaker(xi, setup, 'cross'), onPick: (cross) => set({ cross }) })}
        </>
      )}
      {(kind === 'corner' || (kind === 'free' && x.aim !== 'Short')) && (
        <>
          <div className="field">
            <small>{kind === 'corner' ? 'Delivery' : 'Cross to'}</small>
            <Pick value={x.to} options={kind === 'corner' ? TARGETS : TARGETS.slice(0, 5)} set={(to) => set({ to })} />
          </div>
          <div className="field">
            <small>Players forward</small>
            <Pick value={x.push} options={NUMBERS} set={(push) => set({ push })} up />
          </div>
        </>
      )}
      {guard && (
        <>
          <div className="field">
            <small>Marking</small>
            <Pick value={x.style} options={STYLES} set={(style) => set({ style })} />
          </div>
          <div className="field">
            <small>Players staying forward</small>
            <Pick value={x.up} options={FORWARD} set={(up) => set({ up })} />
          </div>
        </>
      )}
      {kind !== 'pens' && own > 0 && (
        <button className="bare" onClick={() => (set({ jobs: {} }), select(null))}>
          <RotateCcw />
          Back to automatic jobs
        </button>
      )}
      <small className="rolehint">
        {kind === 'corner'
          ? 'Repeating one delivery makes it easier to defend during a match. Mixed avoids that.'
          : kind === 'free'
            ? 'These orders count in the attacking third. Free kicks further back are passed on.'
            : guard
              ? 'Used against corners and free kicks near our goal. Markers follow the best headers first.'
              : 'The first name on the pitch takes a penalty. The same order starts a shootout.'}
      </small>
    </div>
  )
  // --- Penalties ----------------------------------------------------------------------------------------------------
  if (kind === 'pens') {
    const score = (p) => takerScore.pen(p, 'ST') / 2.4,
      auto = xi.filter((p, i) => p && i).sort((a, b) => score(b) - score(a)),
      chosen = plan.pens.map((id) => [...xi, ...bench].find((p) => p?.id === id)).filter(Boolean),
      order = [...chosen, ...auto.filter((p) => !chosen.includes(p))]
    const save = (list) => write('pens', list.map((p) => p.id))
    return (
      <>
        {controls}
        <div className="boardwrap setwrap">
          {tabs}
          <div className="penlist">
            {order.map((p, n) => {
              const at = chosen.indexOf(p)
              return (
                <div className={'penrow ' + (at >= 0 ? 'set' : '')} key={p.id}>
                  <b className="penno">{n + 1}</b>
                  {face(squad.find((v) => v.id === p.id))}
                  <span className="benchname">
                    {p.short}
                    <small>
                      Finishing {round(p.a[A.fin])} · Composure {round(p.a[A.com])}
                      {!xi.includes(p) && ' · Substitute'}
                    </small>
                  </span>
                  <b className={'penscore ' + grade(round(score(p)))}>{round(score(p))}</b>
                  {at >= 0 ? (
                    <>
                      <button className="iconbtn" aria-label={'Move ' + p.short + ' up'} title="Move up" disabled={!at} onClick={() => save(chosen.map((q, i) => (i === at - 1 ? p : i === at ? chosen[at - 1] : q)))}>
                        <ArrowUp />
                      </button>
                      <button className="control" aria-label={'Remove ' + p.short + ' from the order'} onClick={() => save(chosen.filter((q) => q !== p))}>
                        <Check />
                        {['First', 'Second', 'Third'][at] || at + 1 + 'th'} choice
                      </button>
                    </>
                  ) : (
                    <button className="control" onClick={() => save([...chosen, p])}>
                      Add to order
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <div className="bench setside">
          <h3>What to expect</h3>
          <div className="benchscroll">
            <div className="setnumber">
              <b>{order[0]?.short}</b>
              <span>takes our next penalty{chosen.length ? '' : ', chosen automatically'}.</span>
            </div>
            <p>The rating combines Finishing, Composure and Set pieces. A better taker scores more often, but the goalkeeper still has a say.</p>
            {order[0] && auto[0] && score(auto[0]) - score(order[0]) >= 1.5 && (
              <p className="setwarn">
                <TriangleAlert />
                {auto[0].short} is the better taker: {round(score(auto[0]))} to {round(score(order[0]))}.
              </p>
            )}
            {chosen.length > 0 && (
              <button className="bare" onClick={() => save([])}>
                <RotateCcw />
                Back to automatic order
              </button>
            )}
          </div>
        </div>
      </>
    )
  }
  // --- Board --------------------------------------------------------------------------------------------------------
  const view = outlook(xi, setup, kind, right),
    jobs = guard ? view.guard : view.attack,
    basic = outlook(xi, { Formation: setup.Formation }, kind, right),
    by = kind === 'free' ? (right ? 80 : 20) : right ? 99 : 1,
    bx = kind === 'free' ? 80 : 99.5,
    sign = right ? 1 : -1
  const P = new Float64Array(22),
    Q = new Float64Array(22),
    on = xi.map((p) => p && { a: p.a })
  if (guard) lineUp(P, Q, jobsOf({ Formation: '4-3-3 DM Wide' }, 'corner'), jobs, dummy, on, 7, bx, by, true, false)
  else lineUp(P, Q, jobs, jobsOf({ Formation: '4-3-3 DM Wide' }, 'guard'), on, dummy, view.taker, bx, by, kind === 'corner', false)
  // Our own goal is at the bottom, as on the main board.
  const spot = (px, py) => (guard ? [100 - across(py), 100 - down(px)] : [across(py), down(px)])
  const men = separate(
    xi.flatMap((p, i) => {
      if (!p || !i) return []
      const at = guard ? [100 - Q[i * 2], 100 - Q[i * 2 + 1]] : i === view.taker ? [bx - 1.5, by] : [P[i * 2], P[i * 2 + 1]]
      const [px, py] = spot(Math.max(at[0], 51), at[1])
      return [{ i, p, x: px, y: py }]
    }),
  )
  const rivals = guard ? Array.from({ length: 10 }, (_, k) => k + 1).filter((k) => k !== 7 && P[k * 2] > 72).map((k) => spot(P[k * 2], P[k * 2 + 1])) : []
  const ball = spot(bx, clamp(by, 1.5, 98.5)),
    aims = guard ? ['near', 'centre', 'far'] : ZONE[x.to] ? [ZONE[x.to]] : ['near', 'centre', 'far'],
    picked = sel != null ? jobs[sel] : null,
    areas = AREAS[guard ? 'guard' : 'attack']
  const count = (k) => jobs.filter((j, i) => j === k && xi[i] && !(i === view.taker && !guard)).length
  const swing = kind === 'free' && x.aim === 'Short' ? [] : aims
  // --- Advice -------------------------------------------------------------------------------------------------------
  const inside = xi.map((p, i) => [p, i]).filter(([p, i]) => p && i && i !== view.taker),
    air = (p) => attackBall(p, 'centre'),
    tall = [...inside].sort((a, b) => (guard ? defendBall(b[0], 'centre') - defendBall(a[0], 'centre') : air(b[0]) - air(a[0]))).slice(0, 3),
    warn = []
  const label = (i) => names[jobs[i]].toLowerCase()
  if (guard) {
    const lost = tall.find(([, i]) => jobs[i] === 'up' || jobs[i] === 'edge')
    if (lost) warn.push(lost[0].short + ' is one of our best headers but is kept away from the goal.')
    for (const z of ['near', 'centre', 'far']) if (!count(z)) warn.push('Nobody guards the ' + (z === 'centre' ? 'centre' : z + ' post') + '.')
    if (!count('mark')) warn.push('Nobody follows their runners.')
    if (!count('edge')) warn.push('Nobody waits on the edge for the second ball.')
    if (view.up > 2) warn.push('With ' + view.up + ' men forward we are short of defenders.')
  } else {
    if (view.back < 2) warn.push(view.back ? 'Only one man stays back. A break is dangerous.' : 'Nobody stays back. Any break is very dangerous.')
    if (ZONE[x.to] && x.to !== 'Short' && !count(ZONE[x.to])) warn.push('The ball goes to the ' + x.to.toLowerCase() + ', but nobody attacks it.')
    if (x.to === 'Short' && !count('short')) warn.push('Nobody comes short. The nearest player will be used.')
    const lost = tall.slice(0, 2).find(([, i]) => jobs[i] === 'back')
    if (lost) warn.push(lost[0].short + ' is one of our best in the air but stays back.')
    if (view.inside < 3 && x.to !== 'Short') warn.push('Only ' + view.inside + (view.inside === 1 ? ' man' : ' men') + ' in the area.')
  }
  const risk = guard ? null : view.broken < 1.2 ? ['Low', 22, 'good'] : view.broken < 2.8 ? ['Medium', 55, 'mid'] : ['High', 90, 'low'],
    diff = view.goals - basic.goals
  return (
    <>
      {controls}
      <div className="boardwrap setwrap">
        {tabs}
        <div className={'board setboard ' + (guard ? 'flip' : '')} onPointerDown={(e) => e.target === e.currentTarget && select(null)}>
          <div className="setlines" aria-hidden="true">
            <i className="net" />
            <i className="box" />
            <i className="six" />
            <i className="dot" />
          </div>
          <svg className="swing" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {swing.map((z) => {
              const [lx, ly] = spot(...((p) => [p[0], 50 + sign * p[1]])(LAND[z])),
                mx = (ball[0] + lx) / 2,
                my = (ball[1] + ly) / 2 + (guard ? -1 : 1) * (kind === 'free' ? -4 : 9)
              return <path key={z} d={'M' + ball + ' Q' + [mx, my] + ' ' + [lx, ly]} className={swing.length > 1 ? 'maybe' : ''} vectorEffect="non-scaling-stroke" />
            })}
          </svg>
          {Object.entries(areas).map(([k, [x1, x2, y1, y2]]) => {
            const [ax, ay] = spot(x2, 50 + sign * y1),
              [cx, cy] = spot(x1, 50 + sign * y2),
              live = sel != null || drag.current != null
            return (
              <button
                type="button"
                key={k}
                className={'setzone ' + (['near', 'centre', 'far'].includes(k) ? 'post ' : '') + (sel != null ? 'open ' : '') + (picked === k ? 'now ' : '') + (!guard && ZONE[x.to] === k ? 'aim' : '')}
                tabIndex={live ? 0 : -1}
                aria-hidden={!live}
                aria-label={names[k] + ', ' + count(k)}
                style={{ left: Math.min(ax, cx) + '%', top: Math.min(ay, cy) + '%', width: Math.abs(ax - cx) + '%', height: Math.abs(ay - cy) + '%' }}
                onClick={() => (sel != null ? assign(sel, k) : null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (drag.current != null) assign(drag.current, k)
                  drag.current = null
                }}
              >
                <span>{{ near: 'Near', far: 'Far' }[k] || names[k]}</span>
              </button>
            )
          })}
          {rivals.map(([rx, ry], k) => (
            <i key={k} className="rival" style={{ left: rx + '%', top: ry + '%' }} />
          ))}
          <i className="setball" style={{ left: ball[0] + '%', top: ball[1] + '%' }} />
          {men.map(({ i, p, x: px, y: py }) => {
            const takes = !guard && i === view.taker
            return (
              <button
                type="button"
                key={p.id}
                className={'spot ' + (sel === i ? 'selected ' : '') + (takes ? 'takes ' : '') + (x.jobs?.[jobKey(setup, i)] ? 'fixed' : '')}
                aria-pressed={sel === i}
                aria-label={p.short + ', ' + (takes ? 'taker' : names[jobs[i]])}
                style={{ left: px + '%', top: py + '%' }}
                draggable={!takes}
                onDragStart={(e) => {
                  drag.current = i
                  e.dataTransfer.setData('text/plain', p.short)
                }}
                onDragEnd={() => (drag.current = null)}
                onClick={() => select(sel === i || takes ? null : i)}
              >
                {face(squad[i])}
                <span>{p.short}</span>
                {!takes && <b className={grade(round(guard ? defendBall(p, 'centre') : air(p)))}>{round(guard ? defendBall(p, 'centre') : air(p))}</b>}
              </button>
            )
          })}
          <div className="modebar fromside">
            {[false, true].map((r) => (
              <button key={String(r)} className={right === r ? 'chosen' : ''} aria-pressed={right === r} onClick={() => setRight(r)}>
                {r ? 'Right' : 'Left'}
              </button>
            ))}
          </div>
        </div>
        {/* The same choice as a list, for keyboards and small screens */}
        <div className="inspect setjob">
          {sel != null && xi[sel] ? (
            <>
              <span className="inspecthead">
                <b>{xi[sel].name}</b>
                <small>
                  {slotOf(sel)} · Heading {round(xi[sel].a[A.hea])} · Jumping {round(xi[sel].a[A.jum])} · {guard ? 'Marking ' + round(xi[sel].a[A.mar]) : 'Off the ball ' + round(xi[sel].a[A.off])}
                </small>
              </span>
              <span className="setjobs">
                {Object.entries(names).map(([k, v]) => (
                  <button key={k} className={'chip ' + (picked === k ? 'on' : '')} aria-pressed={picked === k} onClick={() => assign(sel, k)}>
                    {v}
                  </button>
                ))}
              </span>
            </>
          ) : (
            <small>Select a player, then a place on the pitch. You can also drag him there. The number is his strength in the air.</small>
          )}
        </div>
      </div>
      <div className="bench setside">
        <h3>What to expect</h3>
        <div className="benchscroll">
          <div className="setnumber">
            <b>{view.goals.toFixed(1)}</b>
            <span>
              {guard ? 'goals conceded' : 'goals'} from 100 {kind === 'free' ? 'crossed free kicks' : 'corners'} against an equal side
              {Math.abs(diff) >= 0.05 && <em className={diff > 0 === guard ? 'lowtext' : 'uptext'}>{(diff > 0 ? '+' : '−') + Math.abs(diff).toFixed(1) + ' to the automatic plan'}</em>}
            </span>
          </div>
          <div className="setmeters">
            {guard ? (
              ['near', 'centre', 'far'].map((z) => (
                <Row key={z} label={z === 'centre' ? 'They reach the centre' : 'They reach the ' + z + ' post'} text={round(view.zone[z] * 100) + '%'} v={view.zone[z] * 250} tone={view.zone[z] < 0.19 ? 'good' : view.zone[z] < 0.25 ? 'mid' : 'low'} />
              ))
            ) : (
              <>
                {view.first != null && <Row label="We get to the ball first" text={round(view.first * 100) + '%'} v={view.first * (x.to === 'Edge of the area' ? 110 : 250)} />}
                <Row label="We win the second ball" text={round(view.share * 100) + '%'} v={view.share * 145} />
                <Row label="Danger of a break" text={risk[0]} v={risk[1]} tone={risk[2]} />
              </>
            )}
          </div>
          {!guard && xi[view.taker] && (
            <p>
              <b>{xi[view.taker].short}</b> {kind === 'corner' ? 'takes it from the ' + (right ? 'right' : 'left') : 'crosses it'}: Set pieces {round(xi[view.taker].a[A.set])}, Crossing {round(xi[view.taker].a[A.cro])}.
            </p>
          )}
          <h4>Best in the air</h4>
          {tall.map(([p, i]) => (
            <button key={p.id} className="setman" onClick={() => select(i)}>
              <b className={grade(round(guard ? defendBall(p, 'centre') : air(p)))}>{round(guard ? defendBall(p, 'centre') : air(p))}</b>
              <span>
                {p.short}
                <small>{names[jobs[i]]}</small>
              </span>
            </button>
          ))}
          {warn.slice(0, 3).map((t) => (
            <p className="setwarn" key={t}>
              <TriangleAlert />
              {t}
            </p>
          ))}
        </div>
      </div>
    </>
  )
}
const Row = ({ label, text, v, tone }) => (
  <div className="setmeter">
    <span>
      {label}
      <b>{text}</b>
    </span>
    <Meter v={clamp(v, 2, 100)} tone={tone} label={label + ': ' + text} />
  </div>
)
