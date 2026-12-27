import { shapes } from '../../data.js'
import { A, ability, basePos, raw } from './players.js'
import { addDays, avg, clamp } from './util.js'
import { Rng } from './rng.js'
import { available, bans, pickXI } from './tactics.js'
import { ensureSquad, power, squad } from './world.js'
import { aiSheet } from './results.js'
import { natSheet, person } from './nations.js'
import { clubFixtures } from './competitions.js'
import { newStaff } from './people.js'
import { mail } from './inbox.js'

// The opponent scout. The day before every match he compares the eleven he expects with the other teams of your division
// and reports what they are good at, where they can be hurt, and what to do about it. Better scouts see more and err less.
const mean = (list, f) => (list.length ? list.reduce((sum, p) => sum + f(p), 0) / list.length : 10)
const mixed = (p, w) => {
  let v = 0,
    t = 0
  for (const k in w) {
    v += p.a[A[k]] * w[k]
    t += w[k]
  }
  return v / t
}
const WALL = { tac: 3, mar: 3, pos: 3, pac: 1.5 }
// What the scout measures. Every number is an average of attributes, from 1 to 20.
export function measure(xi, bases) {
  const men = xi.map((p, i) => (p ? { p, b: bases[i], i } : null)).filter(Boolean),
    of = (...b) => men.filter((m) => b.includes(m.b)).map((m) => m.p),
    out = men.filter((m) => m.b !== 'GK').map((m) => m.p),
    front = of('ST', 'LW', 'RW', 'AM'),
    back = of('CB', 'LB', 'RB'),
    wide = of('LB', 'RB', 'LW', 'RW'),
    mids = of('DM', 'CM', 'AM')
  const tall = [...out].sort((a, b) => mixed(b, { hea: 5, jum: 3, str: 2 }) - mixed(a, { hea: 5, jum: 3, str: 2 })).slice(0, 5),
    shots = [...out].sort((a, b) => mixed(b, { fin: 6, off: 2, com: 2 }) - mixed(a, { fin: 6, off: 2, com: 2 })).slice(0, 3),
    taker = Math.max(...out.map((p) => mixed(p, { set: 6, cro: 3, pas: 1 })))
  const wall = (b) => mean(of(b), (p) => mixed(p, WALL))
  return {
    pace: mean(front, (p) => mixed(p, { pac: 6, agi: 2, off: 2 })),
    finish: mean(shots, (p) => mixed(p, { fin: 6, off: 2, com: 2 })),
    create: mean(mids.length > 1 ? mids : [...mids, ...of('LW', 'RW')], (p) => mixed(p, { vis: 4, pas: 3.5, tec: 2.5 })),
    air: mean(tall, (p) => mixed(p, { hea: 5, jum: 3, str: 2 })),
    cross: mean(wide, (p) => mixed(p, { cro: 6, pac: 2, dri: 2 })),
    dribble: mean(front, (p) => mixed(p, { dri: 6, tec: 2, agi: 2 })),
    work: mean(out, (p) => mixed(p, { wor: 5, sta: 5 })),
    cover: mean(back, (p) => mixed(p, { pac: 8, agi: 2 })),
    mark: mean([...back, ...of('DM')], (p) => mixed(p, { mar: 5, pos: 3, dec: 2 })),
    build: mean([...of('GK'), ...back, ...of('DM')], (p) => mixed(p, { pas: 4, tec: 3, com: 3 })),
    keeper: mean(of('GK'), (p) => mixed(p, { ref: 3.5, han: 2.5, one: 2.5, cmd: 1.5 })),
    set: taker * 0.5 + mean(tall, (p) => mixed(p, { hea: 6, jum: 4 })) * 0.5,
    calm: mean(out, (p) => mixed(p, { com: 4, dec: 3 }) - p.a[A.agg] * 0.35),
    left: of('LB').length ? wall('LB') : mean(back, (p) => mixed(p, WALL)),
    right: of('RB').length ? wall('RB') : mean(back, (p) => mixed(p, WALL)),
    centre: mean([...of('CB'), ...of('DM')], (p) => mixed(p, WALL)),
    all: mean(men, ({ p }) => raw(p.a, p.pos)),
  }
}
const basesOf = (F) => shapes[F].map(([pos]) => basePos(pos))
// How the teams of a division usually measure up. Kept until a day passes or a player moves.
const cache = new WeakMap()
function usual(w) {
  const key = w.date + '/' + (w.plRev || 0) + '/' + w.me.club,
    old = cache.get(w)
  if (old?.key === key) return old.value
  const league = w.clubs[w.me.club]?.league || 'eng-1'
  const list = w.comps[league].teams.map((id) => {
    const c = w.clubs[id],
      men = squad(w, id).filter((p) => !p.inj)
    return men.length < 14 ? null : measure(pickXI(men, c.formation || '4-3-3 DM Wide'), basesOf(c.formation || '4-3-3 DM Wide'))
  }).filter(Boolean)
  const value = {}
  for (const k of Object.keys(list[0])) {
    const stat = (f) => {
      const m = avg(list, f)
      return [m, Math.max(0.12, Math.sqrt(avg(list, (x) => (f(x) - m) ** 2)))]
    }
    value[k] = { abs: stat((x) => x[k]), rel: stat((x) => x[k] - x.all) }
  }
  cache.set(w, { key, value })
  return value
}
// How far each quality stands out: above 0 is better than the division and than the team's own general level.
export function standOut(w, xi, F) {
  const m = measure(xi, basesOf(F)),
    base = usual(w),
    s = {}
  for (const k in base) if (k !== 'all') s[k] = clamp(0.45 * ((m[k] - base[k].abs[0]) / base[k].abs[1]) + 0.55 * ((m[k] - m.all - base[k].rel[0]) / base[k].rel[1]), -3, 3)
  return s
}
const best = (list, w) => [...list].sort((a, b) => mixed(b, w) - mixed(a, w))[0],
  worst = (list, w) => [...list].sort((a, b) => mixed(a, w) - mixed(b, w))[0],
  n = (p, k) => Math.round(p.a[A[k]])
// The sentences. Each one names a player and gives his number, and each has an answer the manager can choose in Tactics.
const FINDINGS = {
  pace: { good: (t) => [best(t.front, { pac: 1 }), (p) => 'Quick up front. ' + p.name + ' has pace ' + n(p, 'pac') + '.', 'Do not defend too high, or they will run in behind.'], bad: (t) => [best(t.front, { pac: 1 }), (p) => 'Slow up front. Even their quickest forward, ' + p.name + ', only has pace ' + n(p, 'pac') + '.', 'Push the defensive line up and squeeze them.'] },
  finish: { good: (t) => [best(t.out, { fin: 1 }), (p) => 'Clinical in front of goal. ' + p.name + ' has finishing ' + n(p, 'fin') + '.', 'Keep them away from the penalty area.'], bad: (t) => [best(t.out, { fin: 1 }), (p) => 'They waste chances. Their best finisher is ' + p.name + ' with ' + n(p, 'fin') + '.', 'You can afford to commit players forward.'] },
  create: { good: (t) => [best(t.mids, { vis: 1, pas: 1 }), (p) => 'Creative in midfield. ' + p.name + ' has vision ' + n(p, 'vis') + ' and passing ' + n(p, 'pas') + '.', 'Close the middle and give him no time.'], bad: (t) => [worst(t.mids, { vis: 1, pas: 1 }), (p) => 'Few ideas in midfield. ' + p.name + ' has vision ' + n(p, 'vis') + '.', 'Let them have the ball where it does not hurt.'] },
  air: { good: (t) => [best(t.out, { hea: 5, jum: 3, str: 2 }), (p) => 'Strong in the air. ' + p.name + ' has heading ' + n(p, 'hea') + '.', 'Keep the ball on the ground and avoid cheap corners.'], bad: (t) => [worst(t.cbs, { hea: 5, jum: 3, str: 2 }), (p) => 'Weak in the air. ' + p.name + ' has heading ' + n(p, 'hea') + ' in central defence.', 'Cross the ball and use a target forward.'] },
  cross: { good: (t) => [best(t.wide, { cro: 1 }), (p) => 'Dangerous from the flanks. ' + p.name + ' has crossing ' + n(p, 'cro') + '.', 'Help your full-backs and stop the crosses early.'] },
  dribble: { good: (t) => [best(t.front, { dri: 1 }), (p) => 'They beat defenders one against one. ' + p.name + ' has dribbling ' + n(p, 'dri') + '.', 'Defend in zones, so somebody is always covering.'] },
  work: { good: (t) => [best(t.out, { wor: 1, sta: 1 }), (p) => 'They run all day. ' + p.name + ' has work rate ' + n(p, 'wor') + ' and stamina ' + n(p, 'sta') + '.', 'Move the ball quickly and save your own legs.'], bad: (t) => [worst(t.out, { wor: 1, sta: 1 }), (p) => 'They tire early. ' + p.name + ' has stamina ' + n(p, 'sta') + '.', 'Keep good substitutes for the last half hour.'] },
  cover: { good: (t) => [best(t.back, { pac: 1 }), (p) => 'Quick at the back. ' + p.name + ' has pace ' + n(p, 'pac') + '.', 'Balls over the top will not work often.'], bad: (t) => [worst(t.back, { pac: 1 }), (p) => 'Slow at the back. ' + p.name + ' has pace ' + n(p, 'pac') + '.', 'Play direct balls in behind for your quickest forward.'] },
  mark: { good: (t) => [best(t.back, { mar: 1, pos: 1 }), (p) => 'Well organised in defence. ' + p.name + ' has positioning ' + n(p, 'pos') + '.', 'Be patient and move them from side to side.'], bad: (t) => [worst(t.back, { mar: 1, pos: 1 }), (p) => 'They lose their man. ' + p.name + ' has marking ' + n(p, 'mar') + ' and positioning ' + n(p, 'pos') + '.', 'Let your forwards roam and swap places.'] },
  build: { good: (t) => [best(t.build, { pas: 1, com: 1 }), (p) => 'Calm when they are pressed. ' + p.name + ' has composure ' + n(p, 'com') + '.', 'Pressing high will cost energy and win little.'], bad: (t) => [worst(t.build, { pas: 1, com: 1 }), (p) => 'Nervous when they are pressed. ' + p.name + ' has passing ' + n(p, 'pas') + ' and composure ' + n(p, 'com') + '.', 'Press them together, high up the pitch.'] },
  keeper: { good: (t) => [t.gk, (p) => p.name + ' is hard to beat. Reflexes ' + n(p, 'ref') + '.', 'Look for clear chances instead of shots from distance.'], bad: (t) => [t.gk, (p) => 'A weak point in goal. ' + p.name + ' has reflexes ' + n(p, 'ref') + ' and handling ' + n(p, 'han') + '.', 'Shoot on sight and follow up for rebounds.'] },
  set: { good: (t) => [best(t.out, { set: 6, cro: 3 }), (p) => 'Dangerous from set pieces. ' + p.name + ' takes them with ' + n(p, 'set') + '.', 'Avoid fouls near your own penalty area.'] },
  calm: { bad: (t) => [best(t.out, { agg: 1 }), (p) => 'Short tempers. ' + p.name + ' has aggression ' + n(p, 'agg') + '.', 'Run at them to win free kicks and cards.'] },
  left: { bad: (t) => [t.lb, (p) => 'Their left side is open. ' + p.name + ' has tackling ' + n(p, 'tac') + ' and pace ' + n(p, 'pac') + '.', 'Attack down your right.'] },
  right: { bad: (t) => [t.rb, (p) => 'Their right side is open. ' + p.name + ' has tackling ' + n(p, 'tac') + ' and pace ' + n(p, 'pac') + '.', 'Attack down your left.'] },
  centre: { good: (t) => [best(t.cbs, WALL), (p) => 'Solid through the middle. ' + p.name + ' has tackling ' + n(p, 'tac') + '.', 'Look for space on the flanks.'], bad: (t) => [worst(t.cbs, WALL), (p) => 'They can be opened through the middle. ' + p.name + ' has tackling ' + n(p, 'tac') + '.', 'Run at him with your striker and arrive late from midfield.'] },
}
// The numbers each sentence rests on. A finding is only reported when they really are high or low for the division.
const PROOF = { pace: ['pac'], finish: ['fin'], create: ['vis', 'pas'], air: ['hea'], cross: ['cro'], dribble: ['dri'], work: ['sta'], cover: ['pac'], mark: ['mar', 'pos'], build: ['pas', 'com'], keeper: ['ref'], set: ['set'], left: ['tac', 'pac'], right: ['tac', 'pac'], centre: ['tac'] }
const proven = (k, p, good, par) => {
  if (!PROOF[k]) return true
  const list = PROOF[k].map((x) => p.a[A[x]])
  return good ? Math.max(...list) >= par + 0.5 : Math.min(...list) <= par - 1
}
const national = (w, id) => id.startsWith('nat:')
export const opponentOf = (f, me) => (f.h === me ? f.a : f.h)
export const scoutName = (w) => w.staff?.opposition?.name || 'Opponent scout'
export const scoutSkill = (w) => w.staff?.opposition?.rating || 12
// Careers from before this job existed get a scout of the usual standard for their club.
export function ensureScout(w) {
  if (!w.me.club || !w.staff || w.staff.opposition) return false
  const c = w.clubs[w.me.club]
  w.staff.opposition = newStaff(w, new Rng(w.seed + '/staff/opposition/' + c.id), 'opposition', c.rep, c.nation)
  return true
}
// The complete report on the opponents of one fixture, or null when nothing is known about them.
export function scoutReport(w, f, me) {
  const id = opponentOf(f, me),
    c = w.clubs[id]
  if (!national(w, id) && squad(w, id).filter((p) => available(p, f.c)).length < 14) return null
  const sheet = national(w, id) ? natSheet(w, id, f) : aiSheet(w, id, f),
    F = sheet.setup.Formation,
    bases = basesOf(F),
    xi = sheet.xi,
    skill = scoutSkill(w),
    rng = new Rng(w.seed + '/scout/' + f.id + me),
    true_ = standOut(w, xi, F),
    s = {}
  // A weak scout misjudges things by up to about one level.
  for (const k in true_) s[k] = Math.round((true_[k] + rng.normal(0, 1) * (20 - skill) * 0.045) * 100) / 100
  const at = (...b) => xi.filter((p, i) => p && b.includes(bases[i]))
  const t = { out: xi.slice(1).filter(Boolean), gk: xi[0], front: at('ST', 'LW', 'RW', 'AM'), back: at('CB', 'LB', 'RB'), cbs: at('CB'), wide: at('LB', 'RB', 'LW', 'RW'), mids: at('DM', 'CM', 'AM'), build: [...at('CB', 'LB', 'RB', 'DM')], lb: at('LB')[0], rb: at('RB')[0] }
  const up = [],
    down = [],
    par = usual(w).all.abs[0]
  for (const k in FINDINGS) {
    const good = s[k] > 0,
      make = FINDINGS[k][good ? 'good' : 'bad']
    if (!make) continue
    const [p, text, tip] = make(t)
    if (!p || Math.abs(s[k]) < 0.2 || !proven(k, p, good, par)) continue
    ;(good ? up : down).push({ k, v: Math.abs(s[k]), text: text(p), tip, p: p.id })
  }
  // The state they are in at the moment
  const tomorrow = f.d > w.date,
    legs = mean(t.out, (p) => (tomorrow ? p.fit + (100 - p.fit) * 0.3 : p.fit)),
    tired = [...t.out].sort((a, b) => a.fit - b.fit)[0]
  if (legs < 84) down.push({ k: 'legs', v: (88 - legs) / 6, text: 'Tired legs. ' + tired.name + ' was at ' + Math.round(tired.fit) + '% condition ' + (tomorrow ? 'today' : 'this morning') + '.', tip: 'Make them run. Keep the tempo and the pressing high.', p: tired.id })
  const played = clubFixtures(w, id).filter((x) => x.s && x.c !== 'fri').slice(-5),
    form = played.map((x) => {
      const [a, b] = x.h === id ? x.s : [x.s[1], x.s[0]]
      return a > b ? 'W' : a < b ? 'L' : 'D'
    })
  const wins = form.filter((x) => x === 'W').length,
    losses = form.filter((x) => x === 'L').length
  if (form.length === 5 && wins >= 4) up.push({ k: 'form', v: wins * 0.3, text: 'Full of confidence with ' + wins + ' wins from their last five matches.', tip: 'Stay calm if they start well.' })
  if (form.length === 5 && losses >= 3) down.push({ k: 'form', v: losses * 0.35, text: 'Out of form with ' + losses + ' defeats in their last five matches.', tip: 'An early goal would hurt them.' })
  // Good players who will miss the match
  const level = mean(xi.filter(Boolean), ability),
    all = national(w, id) ? (w.nations[id].sq || []).map((x) => person(w, x)).filter(Boolean) : squad(w, id)
  const out = all.filter((p) => ability(p) > level - 2 && (p.inj || (!national(w, id) && !available(p, f.c)))).sort((a, b) => ability(b) - ability(a)).slice(0, 4)
    .map((p) => ({ id: p.id, name: p.short, why: p.inj ? 'injured' : p.away ? 'with his country' : bans(p).length ? 'suspended' : 'unavailable' }))
  if (out.length && ability(all.find((p) => p.id === out[0].id)) > level + 1) down.push({ k: 'missing', v: 1.1, text: 'They miss ' + out[0].name + ', who is ' + out[0].why + '.', tip: 'His replacement is the man to test.', p: out[0].id })
  const count = skill >= 14 ? 4 : skill >= 8 ? 3 : 2,
    order = (list) => list.sort((a, b) => b.v - a.v).slice(0, count).map((x) => ({ ...x, v: Math.round(x.v * 100) / 100 }))
  const danger = [...t.out].sort((a, b) => ability(b) + (t.front.includes(b) ? 3 : 0) - ability(a) - (t.front.includes(a) ? 3 : 0)).slice(0, 3).map((p) => p.id)
  const x = sheet.setup,
    ours = national(w, me) ? w.clubs[me].strength : power(w, me),
    theirs = national(w, id) ? c.strength : power(w, id)
  return {
    f: f.id, me, id, F, skill,
    plan: { Mentality: x.Mentality, Passing: x.Passing, Pressing: x.Pressing, 'Defensive line': x['Defensive line'], Defending: x.Defending, Movement: x.Movement },
    gap: Math.round((ours - theirs) * 10) / 10,
    up: order(up), down: order(down), s,
    xi: xi.map((p) => p?.id || null), danger, out, form: form.join(''), legs: Math.round(legs),
  }
}
const STYLE = { Free: 'their players roam', Strict: 'they keep their shape' }
export function styleText(r) {
  const p = r.plan
  return [p.Mentality.toLowerCase() + ' approach', p.Pressing === 'More often' ? 'press a lot' : p.Pressing === 'Less often' ? 'sit back' : null, { 'Man to man': 'mark man to man', 'Hybrid press': 'press in groups', Zonal: 'defend in zones' }[p.Defending], STYLE[p.Movement]].filter(Boolean).join(', ')
}
// Sends the report for a match tomorrow. If none could be sent then, it follows on the morning of the match.
export function brief(w) {
  if (w.quiet) return
  const days = [w.date, addDays(w.date, 1)]
  for (const me of [w.me.club, w.me.nation]) {
    if (!me) continue
    const f = clubFixtures(w, me).find((x) => !x.s && days.includes(x.d))
    if (!f || (w.briefed || []).includes(f.id + me)) continue
    ensureScout(w)
    if (!national(w, opponentOf(f, me))) ensureSquad(w, opponentOf(f, me))
    const r = scoutReport(w, f, me)
    w.briefed = [...(w.briefed || []), f.id + me].slice(-6)
    if (!r) continue
    const c = w.clubs[r.id]
    mail(w, {
      k: 'opponent', from: scoutName(w), title: 'Scout report: ' + c.name, club: c.id,
      text: c.name + ' should line up in a ' + r.F + (r.up[0] ? '. Watch out: ' + r.up[0].text : '.') + (r.down[0] ? ' Their weak point: ' + r.down[0].text : ''),
      rep: r, urgent: w.prefs?.reports !== 'Send to the inbox',
    })
  }
}
export const reportFor = (w, f, me) => w.inbox.find((m) => m.rep?.f === f.id && m.rep.me === me)?.rep || null

