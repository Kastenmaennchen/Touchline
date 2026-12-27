import { shapes, mentalities } from '../../data.js'
import { A, basePos, rate } from './players.js'
import { clamp } from './util.js'
import { available, pickBench, FORMATIONS } from './tactics.js'
import { bestXI, propose, worth, absent } from './selection.js'
import { person } from './nations.js'
import { squad } from './world.js'
import { EFFECT, rolesOf, favourites } from './roles.js'
import { minds } from './freedom.js'
import { markers, runners } from './marking.js'
import { measure, opponentOf, reportFor, scoutReport, standOut } from './opponent.js'

// The assistant's complete plan for a match: formation, team, roles and every instruction, each with its reason. He looks
// at ability, condition, what the players like and are good at, how well they know a formation, and the scout's report.
const mean = (list, f) => (list.length ? list.reduce((sum, p) => sum + f(p), 0) / list.length : 0)
const basesOf = (F) => shapes[F].map(([pos]) => basePos(pos))
// What a formation is worth with these players, on the scale of ability. Knowing it well counts through the engine's rules.
function formationWorth(xi, F, fam) {
  const total = xi.reduce((sum, p, i) => sum + (p ? worth(p, shapes[F][i][0]) * EFFECT[rolesOf(p, shapes[F][i][0])[0].level] : 30), 0) / 11
  return total * (0.955 + fam * 0.05) * (1 + (fam - 0.8) * 0.07)
}
const LINE = ['Low', 'Standard', 'High']
export function planMatch({ players, seats = 9, setup, current = [], fams = {}, report, home = false, formation = null, xi: fixed = null, state = null, why, w }) {
  // 1. Formation and team
  const options = (formation ? [formation] : FORMATIONS).map((F) => {
    const fam = fams[F] ?? 0.45,
      xi = fixed || bestXI(players, F)
    return { F, fam, xi, v: formationWorth(xi, F, fam) + (F === setup.Formation ? 0.35 : 0) }
  })
  options.sort((a, b) => b.v - a.v)
  const { F, fam, xi } = options[0],
    bases = basesOf(F),
    next = options.find((o) => o.F === setup.Formation) || options[1]
  const reasons = [],
    say = (key, value, text) => reasons.push({ key, value, was: setup[key] || { Movement: 'Normal', Defending: 'Zonal' }[key] || null, text })
  const plan = { ...setup, Formation: F }
  const put = (key, value, text) => {
    plan[key] = value
    say(key, value, text)
  }
  put('Formation', F, options.length < 2 ? 'We stay in the shape we are in.' : F === setup.Formation ? 'Still our best shape. The players know it ' + Math.round(fam * 100) + '%.' : 'Gets more from our available players than ' + setup.Formation + ': ' + Math.round(formationWorth(xi, F, fam)) + ' to ' + Math.round(next.v) + '.')

  // 2. What we have and what they have
  const men = xi.filter((p, i) => p && i),
    legs = mean(men, (p) => p.fit),
    us = measure(xi, bases),
    ours = w ? standOut(w, xi, F) : {},
    s = report?.s || {},
    gap = report ? report.gap : 0,
    edge = gap + (home ? 1.6 : -1.2),
    weak = (k, v = 0.45) => (s[k] ?? 0) < -v,
    strong = (k, v = 0.45) => (s[k] ?? 0) > v,
    who = report && w ? w.clubs[report.id].name : 'They'
  const front = xi.filter((p, i) => p && ['ST', 'LW', 'RW'].includes(bases[i])),
    fast = [...front].sort((a, b) => b.a[A.pac] - a.a[A.pac])[0],
    tired = report?.down.some((d) => d.k === 'legs')

  // 3. Instructions
  const late = state && state.min >= 60,
    push = !late || !state.diff ? 0 : state.diff < 0 ? (state.min >= 75 ? 2 : 1) : state.min >= 75 ? -1 : 0,
    level = clamp(Math.round(3 + edge * 0.13) + push, 1, 6)
  put('Mentality', mentalities[level], push > 0 ? 'We are behind with ' + Math.max(1, 90 - state.min) + ' minutes to play.' : push < 0 ? 'We are ahead and protect it.' : !report ? 'A balanced start while we find out how they play.' : edge > 3.8 ? 'We are the stronger side' + (home ? ' and at home' : '') + '.' : edge < -3.8 ? 'They are stronger' + (home ? '' : ' and at home') + ', so we commit fewer players.' : 'The teams are close.')
  if (weak('cover') && fast?.a[A.pac] >= 14) put('Passing', 'More direct', 'They are slow at the back, and ' + fast.short + ' has pace ' + Math.round(fast.a[A.pac]) + '.')
  else if (edge < -5) put('Passing', 'More direct', 'We will not have much of the ball, so we play forward quickly.')
  else put('Passing', 'Mixed', ours.create > 0.6 ? 'Our midfield is good enough to choose the right pass.' : 'Nothing about them asks for a special way of passing.')
  if (legs < 80) put('Tempo', 'Lower', 'Our players average ' + Math.round(legs) + '% condition. We let the ball do the running.')
  else if (tired && legs > 88) put('Tempo', 'Higher', 'They have tired legs. We make them run.')
  else put('Tempo', edge > 6 ? 'Lower' : 'Standard', edge > 6 ? 'We will have the ball a lot and can be patient.' : 'No need to rush or to slow down.')
  if (legs < 78) put('Pressing', 'Standard', 'We save energy. Average condition is ' + Math.round(legs) + '%.')
  else if (weak('build') || tired) put('Pressing', 'More often', weak('build') ? 'Their defenders are nervous on the ball.' : 'They are tired and will make mistakes.')
  else put('Pressing', 'Standard', strong('build') ? 'They are calm under pressure, so chasing them would only cost energy.' : 'Enough to keep them busy without tiring ourselves.')
  const slow = us.cover < 13.5
  if (strong('pace') && (slow || edge < -4)) put('Defensive line', 'Standard', 'They are quick up front. We leave no space behind us.')
  else if (!strong('pace', 0.7) && edge > -5) put('Defensive line', 'High', weak('pace') ? 'Their forwards are slow, so we can squeeze the pitch.' : 'We keep them away from our goal.')
  else put('Defensive line', 'Standard', 'High enough to press, deep enough to be safe.')
  if (weak('air') || ours.cross > 0.5) put('Width', 'Wide', weak('air') ? 'They are weak in the air. We go wide and cross.' : 'Our wide players cross well.')
  else put('Width', strong('centre', 0.9) ? 'Wide' : 'Standard', strong('centre', 0.9) ? 'They are solid in the middle. We go round them.' : 'Our attackers stay close enough to combine.')
  if (edge < -3) put('Transition', 'Counterattack', 'They will leave space when they attack.')
  else if (legs >= 82 && weak('build')) put('Transition', 'Counter-press', 'We win the ball straight back while they are disorganised.')
  else if (fast?.a[A.pac] >= 15 && !strong('cover')) put('Transition', 'Counterattack', fast.short + ' can hurt them on the break.')
  else put('Transition', 'Regroup', 'We get back into position when we lose the ball.')
  // Our left meets their right side.
  const flank = (s.right ?? 0) - (s.left ?? 0)
  if (report && Math.abs(flank) > 1 && Math.min(s.right ?? 0, s.left ?? 0) < -0.5) {
    const left = flank < 0,
      p = xi.find((q, i) => q && bases[i] === (left ? 'LW' : 'RW')) || xi.find((q, i) => q && bases[i] === (left ? 'LB' : 'RB'))
    put('Focus', left ? 'Left flank' : 'Right flank', 'Their ' + (left ? 'right' : 'left') + ' side is the weaker one' + (p ? ', and ' + p.short + ' plays there for us' : '') + '.')
  } else put('Focus', 'Mixed', 'No side of their defence is clearly weaker.')
  // How we defend
  const rival = report ? { xi: report.xi.map((id) => (id ? person(w, id) : null)), bases: basesOf(report.F) } : null,
    grip = markers(xi, bases),
    slip = rival ? runners(rival.xi, rival.bases) : grip
  if (fam >= 0.8 && legs >= 84 && weak('build')) put('Defending', 'Hybrid press', 'They struggle under pressure, and our players know when to press together.')
  else if (rival && edge > 2 && grip >= slip - 1) put('Defending', 'Man to man', 'Our markers (' + grip + ') can keep up with their runners (' + slip + ').')
  else put('Defending', 'Zonal', rival && slip > grip + 3 ? 'Their runners (' + slip + ') are better than our markers (' + grip + '), so we guard space.' : 'The safest way against them.')
  // How freely we move
  const read = minds(xi) * 5,
    theirs = rival ? minds(rival.xi) * 5 : read
  if (push >= 0 && fam >= 0.8 && legs >= 82 && read > theirs + 2) put('Movement', 'Free', 'We read the game better (' + Math.round(read) + ' to ' + Math.round(theirs) + ') and know the formation well.')
  else if (push < 0) put('Movement', 'Strict', 'We keep our shape and see it out.')
  else if (fam < 0.6 || edge < -5) put('Movement', 'Strict', fam < 0.6 ? 'The players still have to learn ' + F + '. A clear shape helps them.' : 'Against a stronger team our shape comes first.')
  else put('Movement', 'Normal', 'The players decide for themselves when to leave their position.')

  // 4. Roles: what each player likes, unless the opponents make another role he also plays well more useful
  const wish = {}
  if (weak('cover')) wish['Advanced forward'] = 'to run behind their slow defence'
  if (weak('air')) wish['Target forward'] = 'to win headers against their defence'
  if (weak('build')) wish['Pressing forward'] = 'to press their nervous defenders'
  if (weak('mark')) wish['False nine'] = 'to pull their markers out of position'
  if (strong('create')) wish['Ball winner'] = 'to stop their playmakers'
  if (plan.Width === 'Wide' || weak('air')) wish.Winger = 'to reach the byline and cross'
  if (strong('cross')) wish['Full-back'] = 'to stop their crosses'
  const roles = favourites(xi, plan),
    special = []
  const taken = new Set()
  xi.forEach((p, i) => {
    if (!p || !i) return
    const list = rolesOf(p, shapes[F][i][0]),
      x = list.find((q) => q.level >= 2 && wish[q.role] && !taken.has(q.role) && q.role !== list[0].role)
    // His favourite already does the job
    if (wish[list[0].role]) return taken.add(list[0].role)
    if (!x || special.length >= 2) return
    taken.add(x.role)
    roles[F + '/' + i] = { ...roles[F + '/' + i], role: x.role }
    special.push({ id: p.id, name: p.short, role: x.role, text: wish[x.role] })
  })
  plan.roles = roles
  const team = fixed ? null : propose(players, F, current, seats, why)
  return { setup: plan, F, xi, bench: team ? team.bench : pickBench(players, xi, seats), changes: team ? team.changes : [], moved: team?.moved || 0, reasons, special, legs: Math.round(legs), report: report || null, liked: xi.filter((p, i) => p && rolesOf(p, shapes[F][i][0]).find((q) => q.role === roles[F + '/' + i]?.role)?.level === 3).length, ability: Math.round(mean(xi.filter(Boolean).map((p) => [p, shapes[F][xi.indexOf(p)][0]]), ([p, slot]) => rate(p, slot))) }
}
// The plan for the next match of the club or the national team
export function assistantPlan(w, { national = false, f = null } = {}) {
  const T = national ? w.natTactic : w.tactic,
    me = national ? w.me.nation : w.me.club,
    get = (id) => (national ? person(w, id) : w.players[id]) || null,
    comp = f?.c || 'eng-1'
  const pool = national ? (w.nations[me].sq?.length ? w.nations[me].sq : w.natSquad).map(get).filter((p) => p && !p.inj) : squad(w, me).filter((p) => available(p, comp))
  const report = f ? reportFor(w, f, me) || scoutReport(w, f, me) : null
  return planMatch({ w, players: pool, seats: national ? 12 : 9, setup: T.setup, current: T.xi.map(get), fams: T.fam, report, home: !!f && f.h === me && !f.n, why: (p) => absent(p, national ? null : comp) })
}
export function usePlan(w, r, national = false) {
  const T = national ? w.natTactic : w.tactic
  T.setup = JSON.parse(JSON.stringify(r.setup))
  T.fam[r.F] = T.fam[r.F] ?? 0.45
  T.xi = r.xi.map((p) => p?.id || null)
  T.bench = r.bench.map((p) => p.id)
}
export { opponentOf }
