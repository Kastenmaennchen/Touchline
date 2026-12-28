import { LEAGUES, CUPS, EURO as CONTINENTAL, EURO_2026 } from '../data/leagues.js'
import { financeOf } from '../data/finance.js'
import { clamp, sum, monthOf, weekday, daysBetween, ageOn, EURO } from './util.js'
import { owned, squad } from './world.js'
import { ability, wageFor } from './players.js'
import { table } from './competitions.js'

export const CATEGORIES = { gate: 'Match tickets', tv: 'Broadcasting', prize: 'Prize money', sponsor: 'Commercial', sales: 'Player sales', wages: 'Player wages', staff: 'Staff wages', buys: 'Transfer fees', upkeep: 'Facilities and operations', owner: 'Owner, tax and debt', bonus: 'Bonuses and agent fees' }
// Every movement of money goes through here. The user's club also keeps a season ledger.
export function book(w, id, cat, amount) {
  const c = w.clubs[id]
  if (!c || !amount) return
  c.bal = Math.round(c.bal + amount)
  if (id === w.me.club) w.money.ledger[cat] = Math.round((w.money.ledger[cat] || 0) + amount)
}
export const wageBill = (w, id) => sum(owned(w, id), (p) => (p.loan ? p.con.w * (1 - p.loan.share) : p.con.w)) + sum(squad(w, id).filter((p) => p.loan), (p) => p.con.w * p.loan.share)
// --- A club's books ------------------------------------------------------------------------------------------------------
// Yearly amounts on every club: tv, com (commercial), tick (income per spectator), opx (running costs as a share of tv and com),
// own (yearly support from the owner), wr (wages as a share of income), pay (its wage level) and inc (expected income).
const M = 1e6 / EURO
const KEEN = { Patient: 0.7, Ambitious: 0.92, Careful: 0.55, Demanding: 0.85 }
const inEurope = new Set(Object.values(EURO_2026).flatMap((x) => x.split(' ')).map((x) => 'club:' + x))
const EFL_TV = { 'eng-2': 13 * M, 'eng-3': 2.5 * M, 'eng-4': 1.8 * M }
// Relegated English clubs get parachute payments for two seasons.
const PARACHUTE = [45 * M, 35 * M]
const FILL = { ENG: 0.29, GER: 0.29, ESP: 0.2, ITA: 0.18, FRA: 0.19 }
const homeLeague = (c) => c.league || (c.group?.startsWith('feed-') ? c.group.slice(5) : null)
const upkeep = (c) => c.capacity * 1.5 + sum(Object.values(c.fac), (x) => x * x * 260)
const crowds = (c, L) => c.capacity * (L.tier === 1 ? 0.92 : 0.68) * (L.size - 1 + (c.euro ? 5 : 1.5))
export function expected(w, c) {
  const L = LEAGUES[homeLeague(c)]
  const list = w.comps[c.league]?.teams || Object.values(w.clubs).filter((x) => x.league === c.league).map((x) => x.id),
    rank = c.league ? list.filter((id) => w.clubs[id].strength > c.strength).length : L.size - 3
  return c.tv + (c.para || 0) + c.com + c.tick * crowds(c, L) + L.merit * (L.size - rank)
}
const bill52 = (w, c) => sum(owned(w, c.id), (p) => p.con.w) * 52
// Sets a club up from the researched figures, or from its size where there are none. "fresh" also brings contracts and cash in line.
export function openBooks(w, c, fresh = false) {
  const key = homeLeague(c),
    L = LEAGUES[key],
    f = financeOf(c.id)
  if (!L) return
  c.euro = inEurope.has(c.id)
  c.lg = key
  const tv = EFL_TV[key] ?? L.tv
  c.tv = f ? (EFL_TV[key] ? Math.min(tv, f.tv * M) : f.tv * M) : tv
  if (f && EFL_TV[key] && f.tv * M > tv * 1.2) c.para = f.tv * M - tv
  c.com = f ? f.com * M : 0.9e6 * Math.exp((c.rep - 48) * 0.14)
  c.tick = f ? (f.gate * M) / crowds(c, L) : { 1: 30, 2: 24, 3: 17, 4: 14 }[L.tier]
  const income = expected(w, c),
    model = bill52(w, c)
  const pays = f ? Math.max(f.wages * M, income * 0.25) : model * (L.nation === 'ENG' ? 1.7 : 1)
  if (fresh && model) {
    c.pay = Math.round(clamp(pays / model, 0.35, 3.4) * 1000) / 1000
    for (const p of owned(w, c.id)) {
      const x = p.con.w * c.pay
      p.con.w = x > 1e5 ? Math.round(x / 5e3) * 5e3 : x > 1e4 ? Math.round(x / 500) * 500 : Math.max(200, Math.round(x / 50) * 50)
    }
  }
  const bill = bill52(w, c),
    spend = f ? f.spend * M : income * 0.05,
    room = f?.room || 1.1,
    costs = income - bill * 1.07 - spend - upkeep(c) * 52,
    base = c.tv + c.com
  c.opx = Math.max(0.04, costs / base)
  c.own = Math.max(0, base * 0.04 - costs)
  c.wr = (bill * room) / income
  c.inc = Math.round(income)
  // The most cash a club keeps before the owner uses the rest
  c.cr = Math.max(0.22, (1.2 * (spend / KEEN[c.owner] + income * 0.07)) / income)
  if (!fresh) return
  c.wb = Math.round((bill * room) / 52 / 1e3) * 1e3
  c.bal = Math.round(spend / KEEN[c.owner] + income * 0.07)
  c.tb = Math.round(spend / 1e5) * 1e5
}
export function crowd(w, f) {
  const h = w.clubs[f.h],
    a = w.clubs[f.a]
  if (f.n) return Math.round(clamp(Math.min(CUPS[f.c]?.crowd || 62000, (h.capacity + a.capacity) * 0.95), 8000, 87000))
  const cup = !LEAGUES[f.c]
  const fill = clamp(0.62 + (h.fans - 50) * 0.004 + (a.rep - h.rep) * 0.004 + (LEAGUES[h.league]?.tier === 1 ? FILL[h.nation] : h.nation === 'ENG' ? 0.06 : 0.16) - (cup ? 0.12 : 0), 0.22, 0.995)
  return Math.round(h.capacity * fill)
}
export function matchIncome(w, f) {
  const per = (w.clubs[f.h].tick || 15) * (CONTINENTAL[f.c] ? 1.15 : LEAGUES[f.c] ? 1 : 0.7)
  if (f.n) {
    book(w, f.h, 'gate', f.att * 14)
    book(w, f.a, 'gate', f.att * 14)
  } else if (CUPS[f.c]?.shared) {
    book(w, f.h, 'gate', f.att * per * 0.5)
    book(w, f.a, 'gate', f.att * per * 0.45)
  } else book(w, f.h, 'gate', f.att * per)
}
export function weekly(w) {
  if (weekday(w.date) !== 0) return
  for (const c of Object.values(w.clubs)) {
    if (!c.league) continue
    if (c.com == null) openBooks(w, c)
    const bill = wageBill(w, c.id)
    book(w, c.id, 'wages', -bill)
    book(w, c.id, 'staff', -bill * 0.07 - staffBill(w, c.id))
    book(w, c.id, 'upkeep', -upkeep(c) - (c.opx * (c.tv + c.com)) / 52)
    book(w, c.id, 'tv', (c.tv + (c.para || 0)) / 52)
    book(w, c.id, 'sponsor', c.com / 52)
    book(w, c.id, 'owner', c.own / 52)
  }
}
export const staffBill = (w, id) => (id === w.me.club ? sum(Object.values(w.staff).flat().filter(Boolean), (s) => s.w) : 0)
export function cupPrize(w, comp, round) {
  const def = CUPS[comp.id]
  if (!def?.prize) return
  for (const t of round.ties) if (t.w) book(w, t.w, 'prize', def.prize[round.prize] || 0)
}
export function euroResult(w, f) {
  const E = CONTINENTAL[f.c]
  if (!E || f.tie != null) return
  const [x, y] = f.s
  euroPrize(w, f.h, x > y ? E.win : x === y ? E.draw : 0)
  euroPrize(w, f.a, y > x ? E.win : x === y ? E.draw : 0)
}
// Nearly half of European prize money goes to the players and staff as bonuses.
export function euroPrize(w, id, amount) {
  book(w, id, 'prize', amount)
  book(w, id, 'bonus', -amount * 0.45)
}
// Merit payments at the end of a league season
export function merit(w, league) {
  const L = LEAGUES[league],
    t = table(w, league)
  t.forEach((r, i) => book(w, r.id, 'prize', L.merit * (L.size - i)))
}
// Owners use part of a large surplus for tax, debt and dividends, so money does not pile up for ever, and cover the worst losses.
export function surplus(w) {
  for (const c of Object.values(w.clubs)) {
    if (!c.league || c.inc == null) continue
    const cap = c.inc * (c.cr || 0.3),
      floor = -c.inc * 0.12
    if (c.bal > cap) book(w, c.id, 'owner', -(c.bal - cap) * 0.8)
    else if (c.bal < floor && c.id !== w.me.club) book(w, c.id, 'owner', floor - c.bal)
  }
}
// Income follows the club's standing. "before" is its reputation a season ago.
export function drift(c, before) {
  if (c.com == null) return
  c.com = Math.round(c.com * clamp(Math.exp((c.rep - before) * 0.03), 0.92, 1.1))
  if (LEAGUES[c.league]?.tier === 1 && c.league !== 'eng-1') c.tv = Math.round(c.tv * clamp(Math.exp((c.rep - before) * 0.015), 0.95, 1.05))
}
// A new division changes television and commercial income.
function moved(w, c) {
  const from = LEAGUES[c.lg],
    to = LEAGUES[c.league],
    f = financeOf(c.id)
  if (from.nation === 'ENG') {
    c.tv = EFL_TV[c.league] ?? to.tv
    c.para = to.tier === 2 && from.tier === 1 ? PARACHUTE[0] : 0
  } else c.tv = f ? f.tv * M : to.tv
  c.com = Math.round(c.com * (to.tier < from.tier ? 1.35 : 0.72))
  c.lg = c.league
}
// New transfer and wage budgets for a season. The transfer budget is what is left after a reserve, as far as the owner allows.
export function setBudgets(w) {
  for (const c of Object.values(w.clubs)) {
    if (!c.league) continue
    if (c.com == null) openBooks(w, c)
    else if (c.lg !== c.league) moved(w, c)
    else if (c.para && w.season > 2026) c.para = c.para > PARACHUTE[1] * 1.05 ? PARACHUTE[1] : 0
    if (w.season > 2026) c.euro = ['ucl', 'uel', 'uecl'].some((k) => w.comps[k]?.season === w.season && w.comps[k].teams?.includes(c.id))
    c.inc = Math.round(expected(w, c))
    const bill = wageBill(w, c.id)
    c.tb = Math.max(0, Math.round(((c.bal - c.inc * 0.07) * KEEN[c.owner]) / 1e5) * 1e5)
    c.wb = Math.round(clamp(Math.max(bill * 0.97, (c.inc * c.wr) / 52), bill * 0.9, bill * 1.6 + 20000) / 1e3) * 1e3
    if (c.bal < 0) c.wb = Math.round(bill * 0.94)
  }
}
// Season forecast shown on the finance page.
export function forecast(w) {
  const c = w.clubs[w.me.club],
    end = +w.date.slice(0, 4) + (monthOf(w.date) > 6 ? 1 : 0) + '-06-30',
    weeks = daysBetween(w.date, end) / 7,
    L = LEAGUES[c.league]
  if (c.com == null) openBooks(w, c)
  const games = Object.values(w.fixtures).filter((f) => f.h === c.id && !f.s && LEAGUES[f.c]).length
  return Math.round(c.bal + weeks * ((c.tv + (c.para || 0) + c.com * (1 - c.opx) - c.opx * c.tv + c.own) / 52 - wageBill(w, c.id) * 1.07 - staffBill(w, c.id) - upkeep(c)) + games * c.capacity * 0.9 * c.tick + (L?.merit || 0) * (L ? L.size / 2 : 0))
}
