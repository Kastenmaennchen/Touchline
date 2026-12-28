import { LEAGUES, EURO, CUPS, NATIONAL_CUP } from '../data/leagues.js'
import { clamp, by, ordinal, daysBetween, addDays, monthOf, plural, money, withThe } from './util.js'
import { Rng } from './rng.js'
import { power, coachFor, takeOver, mine } from './world.js'
import { table, isLeague, clubFixtures } from './competitions.js'
import { hireDefaults } from './people.js'
import { mail } from './inbox.js'

// Season objectives come from the club's standing in its division.
// "late" is for a career that begins during the season: the board allows for the position and the cups the manager inherits.
export function objectives(w, id, late = false) {
  const c = w.clubs[id],
    L = LEAGUES[c.league]
  if (!L) return null
  const rank = [...w.comps[c.league].teams].sort(by((t) => -(power(w, t) * 0.75 + w.clubs[t].rep * 0.25))).indexOf(id) + 1
  const keen = c.owner === 'Demanding' ? -1 : c.owner === 'Patient' ? 1 : 0
  const safe = L.size - (L.down || 0)
  let pos = clamp(Math.round(rank + keen + (rank > 12 ? -1 : 0)), 1, safe)
  if (late) {
    const t = table(w, c.league),
      now = t.findIndex((r) => r.id === id) + 1
    pos = clamp(Math.round(pos + Math.max(0, now - pos) * (t[now - 1].p / (2 * (L.size - 1)))), 1, safe)
  }
  const text = pos === 1 ? 'Win ' + withThe(L.name) : L.tier === 1 && pos <= 5 ? 'Qualify for the Champions League' : L.tier === 1 && pos <= 8 ? 'Qualify for Europe' : L.up && pos <= L.up ? 'Win automatic promotion' : L.playoff && pos <= L.playoff[1] ? 'Reach the play-offs' : pos >= safe - 3 ? 'Avoid relegation' : pos <= L.size / 2 ? 'Finish in the top half' : 'Finish in mid-table'
  const limit = pos === 1 ? 1 : L.tier === 1 && pos <= 5 ? 5 : L.tier === 1 && pos <= 8 ? 8 : L.up && pos <= L.up ? L.up : L.playoff && pos <= L.playoff[1] ? L.playoff[1] : pos >= safe - 3 ? safe : pos <= L.size / 2 ? Math.floor(L.size / 2) : pos + 2
  const out = [{ k: 'league', text, pos: limit, weight: 3 }]
  const cup = NATIONAL_CUP[c.nation],
    title = CUPS[cup]?.name
  if (cup === 'fac') out.push({ k: 'fac', text: L.tier === 1 ? (rank <= 6 ? 'Reach the FA Cup quarter-finals' : 'Reach the FA Cup fourth round') : 'Compete in the FA Cup', round: L.tier === 1 ? (rank <= 6 ? 'Quarter-finals' : 'Fourth round') : 'Third round', weight: 1 })
  else if (cup) out.push({ k: cup, text: 'Reach the ' + title + (rank <= 5 ? ' semi-finals' : rank <= 10 ? ' quarter-finals' : ' round of 16'), round: rank <= 5 ? 'Semi-finals' : rank <= 10 ? 'Quarter-finals' : 'Round of 16', weight: 1 })
  for (const k of ['ucl', 'uel', 'uecl']) if (w.comps[k]?.teams?.includes(id)) out.push({ k, text: 'Reach the ' + EURO[k].name + ' ' + (rank <= 3 ? 'quarter-finals' : 'knockout stage'), round: rank <= 3 ? 'Quarter-finals' : 'Knockout play-offs', weight: 1.5 })
  out.push({ k: 'money', text: 'Keep the club in the black', weight: 0.7 })
  return late ? out.filter((o) => ['league', 'money'].includes(o.k) || objectiveState(w, o, id).ok !== false) : out
}
const order = ['Preliminary round', 'First round', 'Second round', 'Round of 32', 'Third round', 'Fourth round', 'Fifth round', 'Knockout play-offs', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Final']
export function objectiveState(w, o, id = w.me.club) {
  if (o.k === 'league') {
    const t = table(w, w.clubs[id].league),
      pos = t.findIndex((r) => r.id === id) + 1
    return { now: t[pos - 1].p ? ordinal(pos) : '—', ok: t[pos - 1].p ? pos <= o.pos : null }
  }
  if (o.k === 'money') return { now: w.clubs[id].bal >= 0 ? 'In credit' : 'Overdrawn', ok: w.clubs[id].bal >= 0 }
  const comp = w.comps[o.k]
  if (!comp) return { now: 'Not started', ok: null }
  let best = null,
    out = false
  for (const r of comp.rounds) {
    const t = r.ties.find((x) => x.h === id || x.a === id)
    if (t || r.byes?.includes(id)) best = r.name
    if (t?.w && t.w !== id) out = true
  }
  if (comp.winner === id) return { now: 'Winners', ok: true }
  const reached = best && order.indexOf(best) >= order.indexOf(o.round)
  if (comp.type === 'euro' && comp.stage !== 'league' && !best && !comp.final?.slice(0, 24).includes(id)) return { now: 'Out in the league phase', ok: false }
  return { now: best ? best + (out ? ' (out)' : '') : comp.type === 'euro' ? 'League phase' : 'Not entered yet', ok: reached ? true : out ? false : null }
}
// Expected points from a result, compared with what happened
export function afterMatch(w, f) {
  const me = w.me,
    side = f.h === me.club ? 0 : f.a === me.club ? 1 : -1
  if (side < 0) return
  const [gf, ga] = side ? [f.s[1], f.s[0]] : f.s,
    gap = power(w, me.club) - power(w, side ? f.h : f.a) + (f.n ? 0 : side ? -2.6 : 2.6)
  const win = 1 / (1 + Math.exp(-gap * 0.115 + 0.45)),
    draw = 0.25,
    exp = win * 3 + draw
  const got = gf > ga ? 3 : gf === ga ? 1 : 0,
    k = isLeague(f.c) ? 1.55 : EURO[f.c] ? 1.4 : CUPS[f.c] ? 0.8 : 0.2
  me.board = clamp(me.board + (got - exp) * k + (gf - ga) * 0.12, 0, 100)
  me.rep = Math.round(clamp(me.rep + (got - exp) * 0.09, 5, 97) * 100) / 100
  mine(w).coach.rep = me.rep
}
export function weeklyBoard(w) {
  const me = w.me
  if (!me.club) return
  const c = w.clubs[me.club],
    goals = me.goals || []
  let pull = 0
  for (const o of goals) {
    const s = objectiveState(w, o)
    if (o.k === 'league') {
      const t = table(w, c.league),
        row = t.find((r) => r.id === me.club)
      if (!row.p) continue
      const pos = t.indexOf(row) + 1,
        share = clamp(row.p / 14, 0.15, 1)
      pull += clamp((o.pos - pos) * 0.32, -2.6, 1.3) * share
    } else if (s.ok === false) pull -= o.weight * 0.12
    else if (s.ok) pull += o.weight * 0.07
  }
  me.board = clamp(me.board + pull + (58 - me.board) * 0.025 + (c.fans - 58) * 0.006, 0, 100)
  const limit = { Patient: 10, Ambitious: 17, Careful: 13, Demanding: 21 }[c.owner]
  if (me.board < limit + 9 && !me.warned) {
    me.warned = w.date
    mail(w, { k: 'board', from: 'The board', title: 'The board is concerned', text: 'Results are below what we agreed. We need to see an improvement in the coming weeks.', link: 'board', urgent: true })
  }
  if (me.board > limit + 22) delete me.warned
  if (me.board < limit && me.warned && daysBetween(me.warned, w.date) > 13) sack(w)
}
export function leaveClub(w, why) {
  const c = w.clubs[w.me.club]
  w.me.jobs = [...w.me.jobs, { club: c.id, name: c.name, from: w.me.since, to: w.date, why }]
  c.coach = coachFor(w, new Rng(w.seed + '/coach/' + c.id + w.date), c.nation, c.rep)
  w.me.club = null
  w.me.con = null
  w.me.goals = null
  w.tactic = null
  w.staff = {}
  w.market.bids = []
  w.market.listed = []
}
// The club has been relegated to a division outside the simulated leagues, so the job there ends.
export function dropOut(w) {
  const c = w.clubs[w.me.club]
  mail(w, { k: 'board', from: 'The board', title: c.name + ' leave the playable leagues', text: 'Relegation takes the club to a division that is not simulated, so your time there ends today. Other clubs that know your work will be in touch.', urgent: true, link: 'jobs' })
  leaveClub(w, 'Relegated out of the playable leagues')
}
// Clubs of a similar standing offer a post, so a manager without a club can start the season somewhere.
export function summerOffers(w, count = 2) {
  const rng = new Rng(w.seed + '/offers/' + w.date),
    last = w.clubs[w.me.jobs.at(-1)?.club]
  const near = Object.values(w.clubs)
    .filter((c) => c.league && c.id !== last?.id)
    .map((c) => [c, Math.abs(c.rep - w.me.rep) + (c.nation === last?.nation ? 0 : 8) + rng.next() * 3])
    .sort((a, b) => a[1] - b[1])
    .map((x) => x[0])
  w.jobs = w.jobs || []
  for (const c of near.slice(0, count)) {
    c.coach = null
    w.jobs = [...w.jobs.filter((j) => j.club !== c.id), { club: c.id, d: w.date, asked: true, open: true }]
    mail(w, { k: 'job', from: c.name, title: c.name + ' want to speak to you', text: 'They need a manager in the ' + LEAGUES[c.league].name + ' and would like you to take over. The offer is open for two weeks.', club: c.id, urgent: true, link: 'jobs', act: { k: 'job', club: c.id, until: addDays(w.date, 14) } })
  }
}
function sack(w) {
  const c = w.clubs[w.me.club],
    pay = Math.round(w.me.con.w * 26)
  mail(w, { k: 'board', from: c.name, title: c.name + ' have dismissed you', text: 'The board has ended your contract after poor results. You receive ' + money(pay) + ' in compensation. Vacancies are listed on the Jobs page.', urgent: true, link: 'jobs' })
  w.me.rep = clamp(w.me.rep - 5, 5, 97)
  leaveClub(w, 'Dismissed')
}
// --- Vacancies ------------------------------------------------------------------------------------------------------------
export function jobMarket(w) {
  w.jobs = (w.jobs || []).filter((j) => daysBetween(j.d, w.date) < 28 && w.clubs[j.club].coach === null)
  const rng = new Rng(w.seed + '/jobs/' + w.date)
  // Unfilled posts are taken by a new manager after about three weeks.
  for (const c of Object.values(w.clubs))
    if (c.league && c.coach === null && !w.jobs.some((j) => j.club === c.id && daysBetween(j.d, w.date) < 21)) {
      c.coach = coachFor(w, rng, c.nation, c.rep)
      w.jobs = w.jobs.filter((j) => j.club !== c.id)
    }
  for (const [key, L] of Object.entries(LEAGUES)) {
    const t = table(w, key)
    if (!t[0].p || t[0].p < 6) continue
    const strong = [...w.comps[key].teams].sort(by((x) => -power(w, x)))
    t.forEach((r, i) => {
      const c = w.clubs[r.id]
      if (!c.coach || c.coach.user) return
      const miss = i - strong.indexOf(r.id)
      c.coach.job = clamp(c.coach.job - miss * 0.75 + (55 - c.coach.job) * 0.06 - (i >= L.size - (L.down || 0) ? 0.9 : 0), 0, 100)
      if (c.coach.job < 12 && rng.chance(0.3) && w.date.slice(5) < '05-10') {
        const old = c.coach.name
        c.coach = null
        w.jobs.push({ club: c.id, d: w.date, old })
        if (w.me.club === null || (c.league === w.clubs[w.me.club]?.league && L.tier === 1)) mail(w, { k: 'news', from: 'Football news', title: c.name + ' part company with ' + old, text: 'The club is ' + ordinal(i + 1) + ' in the ' + L.name + ' and will look for a new manager.', club: c.id, link: 'jobs' })
      }
    })
  }
  // Clubs contact managers whose reputation fits.
  for (const j of w.jobs) {
    const c = w.clubs[j.club]
    if (j.asked || w.me.club === c.id) continue
    if (w.me.rep > c.rep - 9 && w.me.rep < c.rep + 14 && (!w.me.club || c.rep > w.clubs[w.me.club].rep - 4) && rng.chance(w.me.club ? 0.22 : 0.5)) {
      j.asked = true
      j.open = true
      mail(w, { k: 'job', from: c.name, title: c.name + ' want to speak to you', text: 'They are looking for a manager and would like you to take over. The offer is open for two weeks.', club: c.id, urgent: true, link: 'jobs', act: { k: 'job', club: c.id, until: addDays(w.date, 14) } })
    }
  }
}
export const chance = (w, c) => clamp(Math.round(50 + (w.me.rep - c.rep + 5) * 5), 2, 95)
export function apply(w, id) {
  const j = w.jobs.find((x) => x.club === id),
    c = w.clubs[id]
  if (!j) return { ok: false, text: 'That post has been filled.' }
  if (j.open) return { ok: true, text: c.name + ' have offered you the job.' }
  if (j.tried) return { ok: false, text: 'They have already considered your application.' }
  j.tried = true
  if (new Rng(w.seed + '/apply/' + id + j.d).chance(chance(w, c) / 100)) {
    j.open = true
    return { ok: true, text: c.name + ' have offered you the job.' }
  }
  return { ok: false, text: c.name + ' have decided to look at other candidates.' }
}
export function acceptJob(w, id) {
  const j = (w.jobs || []).find((x) => x.club === id && x.open),
    item = w.inbox.find((m) => m.act?.k === 'job' && m.act.club === id && !m.act.done)
  if (!j) return { ok: false, text: 'That offer is no longer available.' }
  if (w.me.club) leaveClub(w, 'Moved to ' + w.clubs[id].name)
  if (item) item.act.done = 'accept'
  w.jobs = w.jobs.filter((x) => x.club !== id)
  takeOver(w, id)
  hireDefaults(w)
  w.me.goals = objectives(w, id)
  w.money.ledger = {}
  mail(w, { k: 'board', from: 'The board', title: 'Welcome to ' + w.clubs[id].name, text: 'Your main objective is to ' + w.me.goals[0].text.replace(/^./, (x) => x.toLowerCase()) + '.', link: 'board' })
  return { ok: true, text: 'You are the new manager of ' + w.clubs[id].name + '.' }
}
// Requests to the board. Approval depends on confidence and money.
export const REQUESTS = {
  budget: { name: 'More transfer funds', text: 'Ask for a larger transfer budget.' },
  wages: { name: 'A higher wage budget', text: 'Ask for more room on wages.' },
  train: { name: 'Better training ground', text: 'Improve development for every player.' },
  youth: { name: 'Better youth academy', text: 'Improve the quality of each youth intake.' },
  medical: { name: 'Better medical centre', text: 'Shorten recovery from injuries.' },
}
export const upgradeCost = (c, k) => Math.round((c.fac[k] + 1) ** 2 * 62000)
export function request(w, k) {
  const c = mine(w),
    me = w.me,
    last = me.asked?.[k]
  if (last && daysBetween(last, w.date) < 90) return { ok: false, text: 'You asked about this recently. The board will not discuss it again yet.' }
  me.asked = { ...me.asked, [k]: w.date }
  const mood = me.board + (c.owner === 'Ambitious' ? 8 : c.owner === 'Careful' ? -8 : 0)
  if (k === 'budget') {
    const spare = c.bal * 0.25
    if (mood < 60 || spare < 2e5) return { ok: false, text: 'The board does not feel this is the right time to release more money.' }
    c.tb += Math.round(spare / 1e5) * 1e5
    return { ok: true, text: 'The board has added ' + money(Math.round(spare / 1e5) * 1e5) + ' to your transfer budget.' }
  }
  if (k === 'wages') {
    if (mood < 58 || c.bal < c.wb * 12) return { ok: false, text: 'The board wants you to work within the current wage budget.' }
    c.wb = Math.round((c.wb * 1.07) / 1e3) * 1e3
    return { ok: true, text: 'Your wage budget has been raised by 7%.' }
  }
  const cost = upgradeCost(c, k)
  if (c.fac[k] >= 20) return { ok: false, text: 'These facilities are already as good as they can be.' }
  if (mood < 52 || c.bal < cost * 1.6) return { ok: false, text: 'The board cannot justify the cost at the moment.' }
  c.bal -= cost
  if (c.id === me.club) w.money.ledger.upkeep = (w.money.ledger.upkeep || 0) - cost
  w.works = [...(w.works || []), { k, club: c.id, due: addDays(w.date, 120) }]
  return { ok: true, text: 'Approved. The work will cost ' + money(cost) + ' and take about four months.' }
}
export function works(w) {
  if (!w.works?.length) return
  for (const x of w.works) {
    if (x.due > w.date) continue
    const c = w.clubs[x.club]
    c.fac[x.k] = Math.min(20, c.fac[x.k] + 1)
    x.done = true
    if (x.club === w.me.club) mail(w, { k: 'board', from: 'The board', title: 'Building work finished', text: 'The improvements to the ' + { train: 'training ground', youth: 'youth academy', medical: 'medical centre' }[x.k] + ' are complete.' })
  }
  w.works = w.works.filter((x) => !x.done)
}
export function monthlyBoard(w) {
  if (!w.me.club || monthOf(w.date) === 7) return
  const b = w.me.board
  const last = clubFixtures(w, w.me.club).filter((f) => f.s && f.d > addDays(w.date, -32)).length
  mail(w, { k: 'board', from: 'The board', title: 'Monthly review: ' + mood(b).toLowerCase(), text: (last ? 'We reviewed ' + plural(last, 'match', 'matches') + ' this month. ' : '') + (b > 70 ? 'The board is delighted with your work.' : b > 50 ? 'The board is satisfied with progress.' : b > 32 ? 'The board expects better.' : 'Your position is under review.'), link: 'board' })
}
export const mood = (b) => (b >= 80 ? 'Delighted' : b >= 62 ? 'Pleased' : b >= 46 ? 'Satisfied' : b >= 32 ? 'Concerned' : 'Unhappy')
