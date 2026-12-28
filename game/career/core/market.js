import { LEAGUES } from '../data/leagues.js'
import { clamp, by, ageOn, addDays, money, daysBetween, plural, sum } from './util.js'
import { Rng } from './rng.js'
import { ability, valueOf, wageFor, plays } from './players.js'
import { squad, owned, power, touchPlayers, giveNumber, contractFor, ensureSquad } from './world.js'
import { book, wageBill } from './economy.js'
import { squadRole, staffLevel, PLAYING } from './people.js'
import { mail } from './inbox.js'

// Two registration windows, applied to every league for simplicity.
export function windowOf(d) {
  const x = d.slice(5)
  return x >= '06-15' && x <= '09-01' ? 'Summer' : x >= '01-01' && x <= '02-01' ? 'Winter' : null
}
export const windowText = (d) => (windowOf(d) === 'Summer' ? 'Closes 1 Sep' : windowOf(d) === 'Winter' ? 'Closes 1 Feb' : d.slice(5) > '09-01' ? 'Opens 1 Jan' : 'Opens 15 Jun')
const yearsLeft = (w, p) => (p.con ? daysBetween(w.date, p.con.end) / 365.25 : 0)
const group = { GK: 'GK', RB: 'FB', LB: 'FB', CB: 'CB', DM: 'MF', CM: 'MF', AM: 'AM', RW: 'WG', LW: 'WG', ST: 'ST' }
const need = { GK: 2, FB: 4, CB: 4, MF: 5, AM: 2, WG: 4, ST: 3 }

// --- Knowledge -------------------------------------------------------------------------------------------------------
export function knowledge(w, p) {
  if (p.club === w.me.club || p.loan?.to === w.me.club) return 100
  const c = w.clubs[p.club],
    mineClub = w.clubs[w.me.club]
  const base = !c ? 45 : c.league === mineClub?.league ? 62 : c.nation === mineClub?.nation ? 44 : c.league ? 38 : 24
  return Math.min(100, Math.max(base + (ability(p) > 82 ? 14 : 0) + staffLevel(w, 'analyst') * 0.5, w.scout.know[p.id] || 0))
}
// Current ability and attributes are open for every player. Potential is a range until a player has been scouted.
export function seen(w, p) {
  const k = knowledge(w, p),
    err = (100 - k) * 0.13,
    now = Math.round(ability(p))
  const pb = new Rng(w.seed + '/seen/' + p.id).normal(0, 0.6) * err
  const top = (v) => Math.round(clamp(v, now, 99))
  return { k, mid: now, pot: [top(p.pot + pb - err * 1.5), top(p.pot + pb + err * 1.5)] }
}

// --- Prices ------------------------------------------------------------------------------------------------------------
export function asking(w, p) {
  const v = valueOf(p, w.date),
    c = w.clubs[p.club]
  if (!c) return 0
  const rng = new Rng(w.seed + '/ask/' + p.id + w.season),
    role = squadRole(w, p)
  let f = [1.55, 1.28, 1.08, 0.92, 1.2][role] * rng.range(0.94, 1.14)
  if (p.listed) f = Math.min(f, 0.85)
  if (c.bal < 0) f *= 0.88
  if (yearsLeft(w, p) < 1) f *= 0.85
  // Clubs short of cover in a position want more
  let depth = 0
  for (const q of squad(w, p.club)) if (group[q.pos] === group[p.pos]) depth++
  if (depth < need[group[p.pos]] && !p.listed) f *= 1.12
  const v2 = v * f
  return v2 > 2e7 ? Math.round(v2 / 1e6) * 1e6 : v2 > 1e6 ? Math.round(v2 / 1e5) * 1e5 : Math.max(1e4, Math.round(v2 / 1e4) * 1e4)
}
// How willing a player is to join a club, 0-100
export function interest(w, p, id) {
  const to = w.clubs[id],
    from = w.clubs[p.club]
  const step = to.rep - (from?.rep ?? 40),
    fits = ability(p) - power(w, id)
  const league = (LEAGUES[to.league]?.tier || 3) - (LEAGUES[from?.league]?.tier || 3)
  return clamp(56 + step * (1.5 + p.per[0] * 0.05) - league * 9 - Math.max(0, fits - 3) * 3 - (p.per[1] - 10) * 1.1 + (p.mor < 45 ? 14 : 0) + (p.listed ? 16 : 0) + (from ? 0 : 25), 0, 100)
}
export function demands(w, p, id, role = null) {
  const c = w.clubs[id],
    will = interest(w, p, id),
    base = Math.max(wageFor(ability(p), c.rep, ageOn(p.born, w.date), c.pay), p.club ? p.con?.w * (p.club === id ? 1.04 : 1.08) || 0 : 0)
  const want = p.club === id ? base * (1 + (p.mor < 45 ? 0.12 : 0) + (yearsLeft(w, p) < 0.6 ? 0.08 : 0)) : base * (1.18 - will * 0.0022)
  const r = role ?? expectedRole(w, p, id)
  const round = (v) => (v > 1e5 ? Math.ceil(v / 5e3) * 5e3 : v > 1e4 ? Math.ceil(v / 1e3) * 1e3 : Math.ceil(v / 50) * 50)
  return { w: round(want * (r > expectedRole(w, p, id) ? 1.12 : 1)), years: ageOn(p.born, w.date) > 31 ? 1 : ageOn(p.born, w.date) > 28 ? 2 : 4, role: expectedRole(w, p, id), bonus: Math.round((want * 8) / 1e4) * 1e4, will }
}
export function expectedRole(w, p, id) {
  const list = squad(w, id).filter((q) => q.id !== p.id).map(ability).sort((a, b) => b - a),
    i = list.filter((x) => x > ability(p)).length
  return ageOn(p.born, w.date) < 21 && i > 12 ? 4 : i < 4 ? 0 : i < 11 ? 1 : i < 18 ? 2 : 3
}

// --- Moves -----------------------------------------------------------------------------------------------------------------
export function transfer(w, p, to, fee, con, kind = 'buy') {
  const from = p.club
  if (p.loan) delete p.loan
  if (from) {
    book(w, from, 'sales', fee)
    if (w.clubs[from]) w.clubs[from].tb += fee * (from === w.me.club ? 0.7 : 0.8)
  }
  book(w, to, 'buys', -fee)
  w.clubs[to].tb = Math.max(0, w.clubs[to].tb - fee)
  p.hist = [...(p.hist || []), [w.season, from, p.st.ap, p.st.g, p.st.as]].slice(-24)
  p.club = to
  p.con = con
  p.since = w.date
  p.st = { ...p.st, ap: 0, s: 0, g: 0, as: 0, cs: 0, y: 0, r: 0, rt: 0, rn: 0, m: 0 }
  p.m0 = 0
  delete p.lg
  delete p.listed
  delete p.next
  p.mins = []
  p.grum = 0
  p.rel = 55
  p.mor = clamp(p.mor + 8, 0, 100)
  touchPlayers(w)
  giveNumber(w, p)
  w.market.listed = w.market.listed.filter((x) => x !== p.id)
  w.market.log.unshift({ d: w.date, p: p.id, name: p.name, from, to, fee, kind })
  w.market.log = w.market.log.slice(0, 160)
  if (from === w.me.club && w.tactic) drop(w, p.id)
}
export function loanOut(w, p, to, until, split = 0.5, fee = 0) {
  p.loan = { to, until, share: split }
  if (fee) {
    book(w, p.club, 'sales', fee)
    book(w, to, 'buys', -fee)
  }
  p.mins = []
  touchPlayers(w)
  w.market.log.unshift({ d: w.date, p: p.id, name: p.name, from: p.club, to, fee, kind: 'loan' })
  if (p.club === w.me.club) drop(w, p.id)
}
export function drop(w, id) {
  w.tactic.xi = w.tactic.xi.map((x) => (x === id ? null : x))
  w.tactic.bench = w.tactic.bench.filter((x) => x !== id)
}
export function release(w, p) {
  const left = Math.max(0, daysBetween(w.date, p.con.end) / 7),
    cost = Math.round(p.con.w * left * 0.6)
  book(w, p.club, 'bonus', -cost)
  leave(w, p)
  return cost
}
export function leave(w, p, quiet = false) {
  p.hist = [...(p.hist || []), [w.season, p.club, p.st.ap, p.st.g, p.st.as]].slice(-24)
  if (p.club === w.me.club) drop(w, p.id)
  p.club = null
  p.con = null
  delete p.loan
  if (!quiet) touchPlayers(w)
}

// --- The user's bids ------------------------------------------------------------------------------------------------------
export function placeBid(w, id, { fee = 0, type = 'buy', split = 1 }) {
  const p = w.players[id],
    me = w.clubs[w.me.club]
  if (!p) return { ok: false, text: 'That player has left the game.' }
  if (!windowOf(w.date)) return { ok: false, text: 'The transfer window is closed. ' + windowText(w.date) + '.' }
  if (type === 'buy' && p.club && fee > me.tb) return { ok: false, text: 'That is above your transfer budget of ' + money(me.tb) + '.' }
  if (w.market.bids.some((b) => b.p === id && !['done', 'rejected', 'ended'].includes(b.stage))) return { ok: false, text: 'You already have an active offer for him.' }
  const bid = { id: 'b' + w.date + id, p: id, from: p.club, to: w.me.club, fee, type, split, quote: asking(w, p), stage: p.club ? 'club' : 'terms', due: addDays(w.date, 1), at: w.date, note: p.club ? 'Waiting for ' + w.clubs[p.club].name + ' to reply.' : 'Ready to discuss terms.' }
  w.market.bids.unshift(bid)
  return { ok: true, bid, text: p.club ? 'Offer sent to ' + w.clubs[p.club].name + '. They should reply tomorrow.' : 'He is a free agent. You can discuss terms now.' }
}
export function reviseBid(w, bidId, fee) {
  const b = w.market.bids.find((x) => x.id === bidId)
  if (!b || b.stage !== 'counter') return { ok: false, text: 'That offer is no longer open.' }
  if (fee > w.clubs[w.me.club].tb) return { ok: false, text: 'That is above your transfer budget.' }
  Object.assign(b, { fee, stage: 'club', due: addDays(w.date, 1), rounds: (b.rounds || 0) + 1, note: 'Improved offer sent.' })
  return { ok: true, text: 'Improved offer sent.' }
}
function answer(w, b) {
  const p = w.players[b.p],
    c = w.clubs[b.from]
  const say = (stage, note, title) => {
    Object.assign(b, { stage, note })
    mail(w, { k: 'transfer', from: c.name, title, text: note, player: p.id, link: 'transfers' })
  }
  if (p.club !== b.from) return Object.assign(b, { stage: 'ended', note: 'He has already moved elsewhere.' })
  const rng = new Rng(w.seed + '/reply/' + b.id + (b.rounds || 0))

  if (b.type === 'loan') {
    const role = squadRole(w, p)
    if (role < 2 && !p.listed) return say('rejected', 'He is part of our first-team plans and is not available on loan.', 'Loan offer rejected for ' + p.short)
    if (b.split < 0.5 && ability(p) > 66) return say('counter', 'We would agree if you covered at least half of his wages.', c.name + ' want better loan terms')
    return say('terms', 'The clubs have agreed a loan until 30 June. Confirm the move to complete it.', 'Loan agreed for ' + p.short)
  }
  // The club is held to the price it was asking when the bid was made.
  const ask = b.quote ?? asking(w, p)
  if (b.fee >= ask * 0.985) return say('terms', c.name + ' accept your offer of ' + money(b.fee) + '. You can now agree personal terms.', 'Offer accepted for ' + p.short)
  if (b.fee >= ask * 0.72 && (b.rounds || 0) < 3) {
    b.ask = Math.round((ask * rng.range(1, 1.05)) / (ask > 1e7 ? 5e5 : 5e4)) * (ask > 1e7 ? 5e5 : 5e4)
    return say('counter', c.name + ' want ' + money(b.ask) + ' before they will sell.', 'Counter-offer for ' + p.short)
  }
  say('rejected', b.fee < ask * 0.72 ? 'Your offer is well below our valuation.' : 'We have decided to end the talks.', 'Offer rejected for ' + p.short)
}
export function agreeTerms(w, bidId, { wage, years, role, bonus = 0 }) {
  const b = w.market.bids.find((x) => x.id === bidId),
    p = w.players[b?.p],
    me = w.clubs[w.me.club]
  if (!b || b.stage !== 'terms' || !p) return { ok: false, text: 'That offer is no longer open.' }
  if (!windowOf(w.date) && b.from) return { ok: false, text: 'The transfer window has closed.' }
  if (b.type === 'loan') {
    if (wageBill(w, w.me.club) + p.con.w * b.split > me.wb * 1.05) return { ok: false, text: 'His wages would take you over the wage budget.' }
    b.stage = 'done'
    b.note = 'Loan completed.'
    p.con.role = role
    loanOut(w, p, w.me.club, endOfSeason(w), b.split)
    giveNumber(w, p, squad(w, w.me.club))
    return { ok: true, text: p.name + ' joins on loan until 30 June.' }
  }
  // Another signing may have used the money since this offer was accepted.
  if (b.fee > me.tb) return { ok: false, text: 'You no longer have ' + money(b.fee) + ' in the transfer budget.' }
  const d = demands(w, p, w.me.club)
  if (d.will < 28) {
    b.stage = 'ended'
    b.note = 'He is not interested in the move.'
    return { ok: false, text: p.name + ' does not want to join you at this stage of his career.' }
  }
  if (wageBill(w, w.me.club) + wage > me.wb * 1.05) return { ok: false, text: 'That wage would take you over the wage budget.' }
  if (bonus > me.bal) return { ok: false, text: 'The club cannot fund that signing bonus.' }
  const worth = wage / d.w + Math.min(0.12, bonus / (d.w * 90)) + (years - d.years) * 0.012 + (d.role - role) * 0.06
  if (worth < 0.985) {
    b.tries = (b.tries || 0) + 1
    if (b.tries > 3) {
      b.stage = 'ended'
      b.note = 'Personal terms could not be agreed.'
      return { ok: false, text: 'His agent has ended the talks.' }
    }
    return { ok: false, text: 'His agent wants about ' + money(d.w) + ' a week as a ' + PLAYING[d.role].toLowerCase() + '.', demand: d }
  }
  b.stage = 'done'
  b.note = 'Transfer completed.'
  if (bonus) book(w, w.me.club, 'bonus', -bonus)
  transfer(w, p, w.me.club, b.fee, { w: wage, end: contractEnd(w, years), role })
  return { ok: true, text: p.name + ' has signed until ' + contractEnd(w, years).slice(0, 4) + '.' }
}
export const endOfSeason = (w) => (w.date.slice(5) > '06-14' ? +w.date.slice(0, 4) + 1 : +w.date.slice(0, 4)) + '-06-30'
export const contractEnd = (w, years) => +endOfSeason(w).slice(0, 4) + years - 1 + '-06-30'
export function renew(w, id, { wage, years, role }) {
  const p = w.players[id],
    d = demands(w, p, w.me.club)
  if (p.talks && p.talks > w.date) return { ok: false, text: 'He wants to wait before talking again.' }
  if (wageBill(w, w.me.club) - p.con.w + wage > w.clubs[w.me.club].wb * 1.05) return { ok: false, text: 'That wage would take you over the wage budget.' }
  if (p.mor < 34 || p.rel < 22) return { ok: false, text: 'He is unhappy and will not discuss a new deal.' }
  const gap = ability(p) - power(w, w.me.club)
  if (gap > 5 && p.per[0] > 13 && p.per[1] < 12) return { ok: false, text: 'He wants to see whether a bigger club comes in first.' }
  const worth = wage / d.w + (d.role - role) * 0.06 + (years - d.years) * 0.008
  if (worth < 0.985) {
    p.tries = (p.tries || 0) + 1
    if (p.tries > 2) {
      p.talks = addDays(w.date, 45)
      p.tries = 0
      return { ok: false, text: 'Talks have broken down. He will reconsider in about six weeks.' }
    }
    return { ok: false, text: 'He is looking for about ' + money(d.w) + ' a week as a ' + PLAYING[d.role].toLowerCase() + '.', demand: d }
  }
  p.con = { w: wage, end: contractEnd(w, years), role }
  p.mor = clamp(p.mor + 6, 0, 100)
  p.tries = 0
  delete p.next
  return { ok: true, text: p.name + ' has signed a new deal until ' + p.con.end.slice(0, 4) + '.' }
}
// Offers for the user's players are decisions in the inbox.
export function respondOffer(w, item, choice, fee) {
  const { p: id, club, amount, type } = item.act,
    p = w.players[id]
  item.act.done = choice
  if (!p || p.club !== w.me.club) return { ok: false, text: 'He is no longer your player.' }
  if (choice === 'reject') {
    if (!p.listed && p.per[0] > 14 && w.clubs[club].rep > w.clubs[w.me.club].rep + 6) {
      p.mor = clamp(p.mor - 9, 0, 100)
      return { ok: true, text: 'Offer rejected. ' + p.short + ' is disappointed to miss the move.' }
    }
    return { ok: true, text: 'Offer rejected.' }
  }
  if (choice === 'ask') {
    const top = item.act.max
    if (fee <= top) {
      finishSale(w, p, club, fee)
      return { ok: true, text: w.clubs[club].name + ' agree to ' + money(fee) + '. ' + p.short + ' has left the club.' }
    }
    return { ok: false, text: w.clubs[club].name + ' will not go that high and have withdrawn.' }
  }
  if (type === 'loan') {
    loanOut(w, p, club, endOfSeason(w), item.act.split)
    return { ok: true, text: p.short + ' joins ' + w.clubs[club].name + ' on loan until 30 June.' }
  }
  finishSale(w, p, club, amount)
  return { ok: true, text: p.short + ' joins ' + w.clubs[club].name + ' for ' + money(amount) + '.' }
}
function finishSale(w, p, club, fee) {
  const rng = new Rng(w.seed + '/sale/' + p.id + w.date)
  transfer(w, p, club, fee, contractFor(rng, w, p, club, rng.int(3, 5)))
}

// --- Other clubs -------------------------------------------------------------------------------------------------------------
export function marketDay(w) {
  for (const b of w.market.bids) if (b.stage === 'club' && b.due <= w.date) answer(w, b)
  w.market.bids = w.market.bids.filter((b) => daysBetween(b.at, w.date) < 60).slice(0, 40)
  if (!windowOf(w.date)) {
    for (const b of w.market.bids) if (['club', 'counter', 'terms'].includes(b.stage) && b.from) Object.assign(b, { stage: 'ended', note: 'The window closed before the deal was done.' })
  }
  for (const p of Object.values(w.players))
    if (p.loan && p.loan.until <= w.date) {
      const back = p.loan.to
      delete p.loan
      touchPlayers(w)
      if (back === w.me.club) drop(w, p.id)
      if (p.club === w.me.club) mail(w, { k: 'transfer', from: 'Football operations', title: p.short + ' returns from loan', text: 'He is back from ' + w.clubs[back].name + '.', player: p.id })
    }
  if (!windowOf(w.date)) return
  const rng = new Rng(w.seed + '/market/' + w.date)
  const clubs = Object.values(w.clubs).filter((c) => c.league && c.id !== w.me.club)
  const last = daysBetween(w.date, w.date.slice(0, 4) + (windowOf(w.date) === 'Summer' ? '-09-01' : '-02-01')) < 5
  let pool = null
  for (const c of clubs) {
    if (!rng.chance(windowOf(w.date) === 'Summer' ? (last ? 0.075 : 0.034) : last ? 0.05 : 0.018)) continue
    pool = pool || Object.values(w.players).filter((p) => !p.loan && !p.inj && (p.since || '') < addDays(w.date, -150))
    buy(w, c, rng, pool)
  }
}
function buy(w, c, rng, pool) {
  const list = squad(w, c.id),
    level = power(w, c.id)
  if (list.length > 31) return
  const depth = {}
  for (const g in need) depth[g] = list.filter((p) => group[p.pos] === g).map(ability).sort((a, b) => b - a)
  // The weakest area relative to the side's level is the priority.
  const want = Object.keys(need).sort((a, b) => score(a) - score(b))[rng.chance(0.72) ? 0 : 1]
  function score(g) {
    const top = depth[g].slice(0, need[g] > 3 ? 2 : 1)
    return (top.length ? sum(top) / top.length : level - 14) - level - (need[g] - depth[g].length) * 2.4 * (depth[g].length < need[g] ? 1 : 0)
  }
  const cash = Math.min(c.tb, Math.max(0, c.bal))
  const options = []
  for (let i = 0; i < 260 && options.length < 14; i++) {
    const p = pool[Math.floor(rng.next() * pool.length)]
    if (!p || p.club === c.id || group[p.pos] !== want || options.includes(p)) continue
    const a = ability(p)
    if (a < level - 4 || a > level + 7 || (a < level && p.pot < level + 2)) continue
    const from = w.clubs[p.club]
    if (from && from.id !== w.me.club) {
      const theirs = squad(w, from.id)
      if (theirs.length < 22) continue
      // Clubs keep important players unless a bigger side comes in or there is cover for the position.
      const same = theirs.filter((q) => group[q.pos] === group[p.pos] && ability(q) > a - 3).length
      if (squadRole(w, p) < 2 && !p.listed && (same < 3 || c.rep < from.rep + 2) && !rng.chance(0.07)) continue
      if (theirs.filter((q) => group[q.pos] === group[p.pos]).length <= need[group[p.pos]] - 1) continue
    }
    if (interest(w, p, c.id) < 42) continue
    options.push(p)
  }
  const ranked = options.map((p) => [p, p.club ? asking(w, p) : 0]).filter(([p, fee]) => fee <= cash && wageFor(ability(p), c.rep, ageOn(p.born, w.date), c.pay) < Math.max(4000, c.wb * 0.13)).sort((a, b) => ability(b[0]) + (b[0].pot - ability(b[0])) * 0.3 - (b[1] / (cash + 1)) * 3 - (ability(a[0]) + (a[0].pot - ability(a[0])) * 0.3 - (a[1] / (cash + 1)) * 3))
  if (!ranked.length) return
  const [p, fee] = ranked[0]
  if (p.club === w.me.club) return approach(w, c, p, fee, rng)
  transfer(w, p, c.id, fee, contractFor(rng, w, p, c.id, rng.int(2, 5)))
}
function approach(w, c, p, fee, rng) {
  if (w.inbox.some((m) => m.act?.k === 'offer' && m.act.p === p.id && daysBetween(m.d, w.date) < 21)) return
  const amount = Math.round((fee * rng.range(p.listed ? 0.92 : 0.82, 1.02)) / 1e5) * 1e5 || 5e4
  mail(w, { k: 'transfer', from: c.name, title: money(amount) + ' offer for ' + p.name, text: c.name + ' want to sign ' + p.short + ' on a permanent deal. Your scouts value him at about ' + money(valueOf(p, w.date)) + '.', player: p.id, club: c.id, urgent: true, act: { k: 'offer', p: p.id, club: c.id, amount, max: Math.round(fee * rng.range(1, 1.22)), type: 'buy' } })
}
// Listed players attract interest faster, and young players receive loan offers.
export function listedInterest(w) {
  if (!windowOf(w.date) || !w.me.club) return
  const rng = new Rng(w.seed + '/listed/' + w.date)
  for (const p of owned(w, w.me.club)) {
    if (p.loan || p.inj || !(p.listed || p.loanList) || !rng.chance(0.13)) continue
    const a = ability(p)
    const clubs = Object.values(w.clubs).filter((c) => c.league && c.id !== w.me.club && Math.abs(power(w, c.id) - a) < (p.loanList ? 5 : 4) && (p.loanList ? w.clubs[c.id].nation === w.clubs[w.me.club].nation : c.tb > asking(w, p) * 0.7))
    if (!clubs.length) continue
    const c = rng.pick(clubs)
    if (p.loanList && !p.listed) {
      if (w.inbox.some((m) => m.act?.k === 'offer' && m.act.p === p.id && !m.act.done)) continue
      const split = rng.pick([0.5, 0.75, 1])
      mail(w, { k: 'transfer', from: c.name, title: 'Loan offer for ' + p.name, text: c.name + ' would take ' + p.short + ' until 30 June and pay ' + Math.round(split * 100) + '% of his wages.', player: p.id, club: c.id, urgent: true, act: { k: 'offer', p: p.id, club: c.id, amount: 0, type: 'loan', split } })
    } else approach(w, c, p, asking(w, p), rng)
  }
}
// Contract housekeeping for every other club. The user's own renewals are always manual.
export function contracts(w) {
  const rng = new Rng(w.seed + '/contracts/' + w.date)
  for (const p of Object.values(w.players)) {
    if (!p.club || p.club === w.me.club || !p.con) continue
    if (yearsLeft(w, p) > 1.3 || !rng.chance(0.24)) continue
    const level = power(w, p.club),
      age = ageOn(p.born, w.date)
    if (ability(p) > level - (age > 32 ? 1 : age > 30 ? 3 : 9) || (age < 28 && p.pot > level)) p.con = contractFor(rng, w, p, p.club, age > 32 ? 1 : rng.int(2, 4))
  }
  if (!w.me.club) return
  const soon = owned(w, w.me.club).filter((p) => p.con.end <= addDays(w.date, 200) && !p.next)
  if (soon.length && ['11', '01', '03'].includes(w.date.slice(5, 7))) mail(w, { k: 'contract', from: 'Football operations', title: plural(soon.length, 'contract') + ' ending this season', text: soon.slice(0, 6).map((p) => p.name).join(', ') + (soon.length > 6 ? ' and others' : '') + ' can leave for nothing in the summer.', link: 'squad' })
}
// Expired deals on 30 June
export function expire(w) {
  const rng = new Rng(w.seed + '/expire/' + w.date)
  const gone = [],
    level = {}
  const ending = Object.values(w.players).filter((p) => p.con && p.con.end <= w.date)
  for (const p of ending) level[p.club] = level[p.club] || power(w, p.club)
  for (const p of ending) {
    const id = p.club,
      age = ageOn(p.born, w.date)
    const wanted = ability(p) > level[id] - (age > 32 ? 1 : age > 30 ? 3 : 6)
    if (id !== w.me.club && (wanted || age < 22) && rng.chance(wanted ? 0.9 : 0.6)) {
      p.con = contractFor(rng, w, p, id, age > 32 ? 1 : rng.int(1, 4))
      continue
    }
    if (id === w.me.club) gone.push(p)
    if (p.next) {
      const { club, con } = p.next
      transfer(w, p, club, 0, con, 'free')
    } else leave(w, p, true)
  }
  touchPlayers(w)
  if (gone.length) mail(w, { k: 'contract', from: 'Football operations', title: plural(gone.length, 'player') + ' left at the end of their contracts', text: gone.map((p) => p.name).join(', ') + '.' })
}

// --- Scouting --------------------------------------------------------------------------------------------------------------------
export const REGIONS = { Anywhere: null, England: 'ENG', Spain: 'ESP', Italy: 'ITA', Germany: 'GER', France: 'FRA', 'Free agents': 'FREE' }
export const scoutSlots = (w) => (w.staff.scout ? 2 : 0) + (w.staff.scout2 ? 1 : 0)
export function assign(w, task) {
  if (w.scout.tasks.length >= scoutSlots(w)) return { ok: false, text: 'All of your scouts are busy.' }
  if (task.p && w.scout.tasks.some((t) => t.p === task.p)) return { ok: false, text: 'He is already being watched.' }
  const days = Math.round((task.p ? 12 : 24) * (1.3 - staffLevel(w, 'scout') * 0.02))
  w.scout.tasks.push({ ...task, id: 't' + w.nextMail + (w.scout.n = (w.scout.n || 0) + 1), start: w.date, due: addDays(w.date, days) })
  return { ok: true, text: 'Assignment started. Expect a report in about ' + days + ' days.' }
}
export function scouting(w) {
  const done = w.scout.tasks.filter((t) => t.due <= w.date)
  if (!done.length) return
  w.scout.tasks = w.scout.tasks.filter((t) => t.due > w.date)
  const skill = staffLevel(w, 'scout')
  for (const t of done) {
    if (t.p) {
      const p = w.players[t.p]
      if (!p) continue
      w.scout.know[p.id] = Math.min(100, Math.max(knowledge(w, p), 78) + skill * 0.8)
      mail(w, { k: 'scout', from: w.staff.scout?.name || 'Chief scout', title: 'Scout report: ' + p.name, text: verdict(w, p), player: p.id })
      continue
    }
    const rng = new Rng(w.seed + '/scout/' + t.id)
    const level = power(w, w.me.club),
      code = REGIONS[t.region]
    const found = Object.values(w.players)
      .filter((p) => p.club !== w.me.club && !p.loan && (!t.pos || plays(p, t.pos)) && ageOn(p.born, w.date) <= (t.age || 40) && (!code || (code === 'FREE' ? !p.club : w.clubs[p.club]?.nation === code)))
      .map((p) => [p, ability(p) + (p.pot - ability(p)) * (t.age && t.age < 24 ? 0.6 : 0.25) + rng.normal(0, (22 - skill) * 0.35) - Math.max(0, asking(w, p) / 1e6 - (t.max || w.clubs[w.me.club].tb) / 1e6) * 0.6 - (interest(w, p, w.me.club) < 30 ? 14 : 0)])
      .filter(([, v]) => v > level - 16)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([p]) => p)
    for (const p of found) {
      w.scout.know[p.id] = Math.min(100, Math.max(knowledge(w, p), 66) + skill * 0.5)
      if (!w.market.short.includes(p.id)) w.market.short.unshift(p.id)
    }
    w.market.short = w.market.short.slice(0, 60)
    mail(w, { k: 'scout', from: w.staff.scout2?.name || w.staff.scout?.name || 'Scout', title: found.length ? 'Search complete: ' + plural(found.length, 'player') + ' found' : 'Search complete: nobody suitable', text: found.length ? found.map((p) => p.name + ' (' + p.pos + ', ' + (w.clubs[p.club]?.name || 'free agent') + ')').join(' · ') + '. They are on your shortlist.' : 'Nobody matched the brief at a realistic price.', link: 'transfers' })
  }
}
export function verdict(w, p) {
  const level = power(w, w.me.club),
    d = ability(p) - level,
    room = p.pot - ability(p)
  const now = d > 3 ? 'would improve your first team immediately' : d > -2 ? 'would compete for a place in your side' : d > -7 ? 'would be useful cover' : 'is below the level you need now'
  return p.name + ' ' + now + '. Ability ' + Math.round(ability(p)) + (room > 6 ? ', with a lot of room to improve' : room > 2 ? ', with some room to improve' : '') + '. His club would want around ' + money(asking(w, p)) + ' and he would expect about ' + money(demands(w, p, w.me.club).w) + ' a week.'
}
export { ensureSquad }
