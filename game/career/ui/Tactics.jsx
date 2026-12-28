import React, { useEffect, useMemo, useState } from 'react'
import { ClipboardList, Wand2 } from 'lucide-react'
import { Tactics } from '../../src'
import { useGame } from './game-context'
import { view, Meter, Inspect, comfort } from './parts'
import { squad, myLeague } from '../core/world'
import { available, xiStrength, pickXI } from '../core/tactics'
import { nextFixture } from '../core/advance'
import { assistantTeam } from '../core/selection'
import { Changes } from './BestTeam'
import SetPieces from './SetPieces'
import Freedom, { Explained } from './Movement'
import { RolePicker, roleClass } from './Roles'
import { PlanDialog } from './Scout'
import { favourites } from '../core/roles'
import { fit, ability, basePos } from '../core/players'
import { userSheet } from '../core/results'
import { person, natSheet } from '../core/nations'
import { plural } from '../core/util'
import { shapes } from '../../data'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// Builds the ordered list the shared tactics board works with: eleven starters, the bench, then everyone else.
function lineup(w, national, comp) {
  const T = national ? w.natTactic : w.tactic,
    seats = national ? 12 : 9
  const all = national ? (w.nations[w.me.nation].sq?.length ? w.nations[w.me.nation].sq : w.natSquad).map((id) => person(w, id)).filter(Boolean) : squad(w, w.me.club)
  let xi, bench
  if (national) {
    const s = natSheet(w, w.me.nation, { h: w.me.nation, a: w.me.nation })
    xi = s.xi.map((p) => person(w, p.id))
    bench = s.bench.map((p) => person(w, p.id))
  } else {
    const s = userSheet(w, { c: comp })
    xi = s.xi
    bench = s.bench
  }
  const where = national ? 'nat' : comp,
    ready = (p) => (national ? !p.inj : available(p, comp))
  const rest = all.filter((p) => !xi.includes(p) && !bench.includes(p)).sort((a, b) => ready(b) - ready(a) || ability(b) - ability(a))
  return { setup: JSON.parse(JSON.stringify(T.setup)), squad: [...xi, ...bench, ...rest].map((p) => view(w, p, where)), seats }
}
// The strongest side the next opponents can probably field, as far as their squad is known
function nextRival(w, national) {
  const me = national ? w.me.nation : w.me.club,
    f = nextFixture(w, me)
  if (!f) return null
  const id = f.h === me ? f.a : f.h,
    c = w.clubs[id]
  const list = national ? (w.nations[id]?.sq || []).map((x) => person(w, x)).filter((p) => p && !p.inj) : squad(w, id).filter((p) => available(p, f.c))
  const formation = c.formation || '4-3-3 DM Wide'
  return list.length < 14 ? null : { name: c.short || c.name, xi: pickXI(list, formation), bases: shapes[formation].map(([pos]) => basePos(pos)) }
}
export default function TacticsPage({ national = false }) {
  const { w, act, go, notify, arg, next, player, show } = useGame()
  const comp = next?.c || myLeague(w)
  const start = useMemo(() => lineup(w, national, comp), [w.date, national, comp])
  const [draft, update] = useState(start),
    [saved, keep] = useState(start),
    [selected, select] = useState(null),
    [report, setReport] = useState(null),
    [told, tell] = useState(null) // Defending or Movement, whichever was used last, is explained under the pitch
  useEffect(() => {
    update(start)
    keep(start)
    setReport(null)
    tell(null)
    const i = arg ? start.squad.findIndex((p) => p.id === arg) : -1
    select(i >= 0 ? i : null)
  }, [start])
  const T = national ? w.natTactic : w.tactic,
    get = (p) => (national ? person(w, p.id) : w.players[p.id]),
    fam = T.fam[draft.setup.Formation] ?? 0.45
  const key = (d) => [d.setup, d.squad.slice(0, 11 + start.seats).map((p) => p.id)],
    dirty = !same(key(draft), key(saved)) || !same(key(saved)[1].slice(0, 11), T.xi)
  function apply() {
    act(() => {
      const xi = draft.squad.slice(0, 11).map((p) => p.id),
        bench = draft.squad.slice(11, 11 + start.seats).filter((p) => !p.out).map((p) => p.id)
      T.setup = JSON.parse(JSON.stringify(draft.setup))
      T.xi = xi
      T.bench = bench
      T.fam[draft.setup.Formation] = fam
      return { text: 'Team and tactics saved' }
    })
    keep(draft)
    select(null)
  }
  // The assistant fills the chosen formation with the best available players and says what he changed.
  function auto() {
    const r = assistantTeam(w, { national, comp, formation: draft.setup.Formation, current: draft.squad.slice(0, 11).map((p) => p.id) }),
      used = [...r.xi, ...r.bench].filter(Boolean),
      row = (p) => draft.squad.find((v) => v.id === p.id) || view(w, p, national ? 'nat' : comp)
    const order = [...used.map(row), ...draft.squad.filter((v) => !used.some((p) => p.id === v.id))]
    update({ ...draft, squad: order })
    select(null)
    setReport(r)
    notify(r.changes.length ? 'Best XI picked with ' + plural(r.changes.length, 'change') + '. Confirm to save it.' : 'This is already the best available XI')
  }
  const rival = useMemo(() => nextRival(w, national), [w.date, national])
  // The assistant's whole plan goes into the draft, so it can still be changed before it is confirmed.
  function plan() {
    const f = nextFixture(w, national ? w.me.nation : w.me.club)
    show(
      'Match plan',
      <PlanDialog
        f={f}
        national={national}
        done={(r) => {
          const used = [...r.xi, ...r.bench].filter(Boolean),
            row = (p) => start.squad.find((v) => v.id === p.id) || view(w, p, national ? 'nat' : comp)
          update({ setup: JSON.parse(JSON.stringify(r.setup)), squad: [...used.map(row), ...start.squad.filter((v) => !used.some((p) => p.id === v.id))] })
          select(null)
          tell(null)
          setReport(r)
          notify('The match plan is ready. Confirm to save it.')
        }}
      />,
      'wide',
    )
  }
  const moves = (d) => ({ setup: d.setup, xi: d.squad.slice(0, 11).map(get), fam, rival })
  const strength = xiStrength(draft.squad.slice(0, 11).map(get), draft.setup.Formation)
  return (
    <Tactics
      {...{ draft, selected, select, apply, notify, dirty }}
      update={update}
      club
      before
      seats={start.seats}
      available={start.squad}
      reset={() => {
        update(saved)
        select(null)
        setReport(null)
      }}
      pieces={(props) => <SetPieces {...props} get={get} />}
      movement={({ set }) => (
        <Freedom
          {...moves(draft)}
          set={(v, topic) => {
            set(v)
            select(null)
            setReport(null)
            tell(topic)
          }}
        />
      )}
      note={report ? <Changes list={report.changes} /> : told && <Explained topic={told} {...moves(draft)} />}
      rolePicker={({ p, slot, role, setup, set, choose }) => <RolePicker p={get(p)} slot={shapes[setup.Formation][slot][0]} role={role} set={choose} everybody={() => set({ roles: favourites(draft.squad.slice(0, 11).map(get), setup) })} />}
      roleMark={(p, i, role) => roleClass(get(p), shapes[draft.setup.Formation][i][0], role)}
      action={
        <span className="assist">
        <button className="control bestbutton" onClick={plan} title="Your assistant picks formation, team, roles and instructions for the next match">
          <ClipboardList />
          Pick tactics
        </button>
        <button className="control bestbutton" onClick={auto} title="Your assistant picks the strongest available team from ability and fitness">
          <Wand2 />
          Pick best XI
        </button>
        </span>
      }
      back={() => {
        update(saved)
        go('Home')
      }}
      mark={(p, i) => {
        const f = fit(get(p), shapes[draft.setup.Formation][i][0])
        return p.out ? 'unfit' : f < 0.8 ? 'unfit' : f < 0.93 ? 'awkward' : ''
      }}
      suits={(p, i) => 'for-' + comfort(get(p), shapes[draft.setup.Formation][i][0])}
      inspect={(p, i) => <Inspect p={get(p)} slot={i < 11 ? shapes[draft.setup.Formation][i][0] : null} open={() => player(p.id)} />}
      extra={
        <span className="famline">
          <span>
            <small>
              Familiarity with {draft.setup.Formation} {Math.round(fam * 100)}%
            </small>
            <Meter v={fam * 100} label={'Familiarity ' + Math.round(fam * 100) + '%'} />
          </span>
          <small>Team ability {Math.round(strength)}</small>
        </span>
      }
    />
  )
}
