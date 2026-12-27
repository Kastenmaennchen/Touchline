import { clamp, ageOn, weekday, by, avg, addDays, sum } from './util.js'
import { Rng } from './rng.js'
import { ability, nudge, A } from './players.js'
import { namesFor } from '../data/names.js'
import { touchPlayers, squad, mySquad, nationality, owned } from './world.js'
import { clubFixtures } from './competitions.js'
import { injure, gapText } from './results.js'
import { mail } from './inbox.js'

// --- Staff -------------------------------------------------------------------------------------------------------
export const ROLES = {
  assistant: 'Assistant manager', attack: 'Attacking coach', defence: 'Defensive coach', fitness: 'Fitness coach', keepers: 'Goalkeeping coach',
  analyst: 'Performance analyst', physio: 'Head physio', youth: 'Head of youth', scout: 'Chief scout', scout2: 'Scout', opposition: 'Opponent scout',
}
const quality = (rng, rep) => clamp(Math.round(rng.normal(rep / 5.6, 1.8)), 3, 20)
export function newStaff(w, rng, role, rep, nation) {
  const nat = nationality(rng, nation, 2),
    [f, l] = namesFor(nat),
    rating = quality(rng, rep)
  return { id: 's' + rng.int(1, 2e9).toString(36), name: rng.pick(f) + ' ' + rng.pick(l), nat, role, rating, w: Math.round((420 * Math.exp(rating * 0.165)) / 50) * 50, end: +w.date.slice(0, 4) + rng.int(1, 3) + '-06-30' }
}
export function hireDefaults(w) {
  const c = w.clubs[w.me.club],
    rng = new Rng(w.seed + '/staff/' + c.id + w.date)
  w.staff = {}
  for (const role of Object.keys(ROLES)) w.staff[role] = newStaff(w, rng, role, c.rep, c.nation)
}
// Three candidates per role, refreshed monthly.
export function candidatesFor(w, role) {
  const c = w.clubs[w.me.club]
  const rng = new Rng(w.seed + '/jobs/' + role + w.date.slice(0, 7) + c.id)
  return [0, 1, 2].map((i) => newStaff(w, rng, role, clamp(c.rep + 6 - i * 5, 20, 96), c.nation)).filter((s) => !(w.hired || []).includes(s.id))
}
export function hire(w, role, s) {
  const old = w.staff[role]
  const cost = old ? old.w * 12 : 0
  w.staff[role] = s
  w.hired = [...(w.hired || []), s.id].slice(-40)
  return cost
}
export const staffLevel = (w, role) => w.staff[role]?.rating || 6

// --- Daily condition ---------------------------------------------------------------------------------------------
export const SESSIONS = ['Recovery', 'Match review', 'Possession', 'Defending', 'Attacking', 'Set pieces', 'Physical', 'Teamwork', 'Rest']
const load = [-4, 0, 1.6, 1.8, 1.8, 0.8, 3.4, 0.9, -5]
const work = { 2: 'pos', 3: 'def', 4: 'att', 5: 'set', 6: 'phy', 7: 'team' }
export const FOCUS = {
  Balanced: null,
  Finishing: [A.fin, A.off, A.com],
  Creativity: [A.vis, A.pas, A.tec, A.cro],
  Defending: [A.tac, A.mar, A.pos],
  Aerial: [A.hea, A.jum, A.str],
  Dribbling: [A.dri, A.tec, A.agi],
  Physical: [A.pac, A.sta, A.str, A.agi],
  Mentality: [A.dec, A.com, A.pos],
  Goalkeeping: [A.ref, A.han, A.one, A.cmd],
}
export function daily(w) {
  for (const p of Object.values(w.players)) {
    if (p.inj) {
      if (p.inj.until <= w.date) {
        p.inj = null
        p.fit = Math.max(p.fit, 82)
        p.sharp = Math.min(p.sharp, 35)
        if (p.club === w.me.club) mail(w, { k: 'medical', from: 'Medical team', title: p.short + ' returns to training', text: 'He is available again but short of match sharpness.', player: p.id })
      }
      continue
    }
    if (p.fit < 100) p.fit = Math.min(100, p.fit + (100 - p.fit) * (0.225 + p.a[A.sta] * 0.0055) + 0.4)
    if (p.sharp > 40) p.sharp -= 0.55
  }
  if (w.me.club) training(w)
}
function training(w) {
  const day = weekday(w.date),
    match = clubFixtures(w, w.me.club).some((f) => f.d === w.date)
  if (match) return
  const T = w.training,
    [am, pm] = T.plan[day],
    k = [0.65, 1, 1.4][T.load],
    list = mySquad(w).filter((p) => !p.inj && !p.away),
    rng = new Rng(w.seed + '/train/' + w.date)
  T.work = T.work || {}
  const total = load[am] + load[pm]
  for (const s of [am, pm]) if (work[s]) T.work[work[s]] = (T.work[work[s]] || 0) + k
  for (const p of list) {
    const easy = T.auto?.[p.id] === 'rest' || p.fit < 60
    p.fit = clamp(p.fit - (total > 0 ? total * k * (easy ? 0.35 : 1) : total * 0.55), 20, 100)
    if ([am, pm].some((s) => s > 1 && s < 8)) p.sharp = clamp(p.sharp + 0.7 * k, 0, 78 + p.sharp * 0.2)
    const risk = 0.00085 * Math.max(0, total * k) * p.prone * (p.fit < 60 ? 2.4 : p.fit < 75 ? 1.4 : 1) * (1.25 - staffLevel(w, 'fitness') * 0.022)
    if (rng.chance(risk)) {
      const inj = injure(w, p, rng, 0.4)
      mail(w, { k: 'medical', from: 'Medical team', title: p.name + ' hurt in training', text: inj.t + '. He should be back in about ' + gapText(w, inj.until) + '.', player: p.id })
    }
    if ([am, pm].includes(7)) p.mor = clamp(p.mor + 0.25, 0, 100)
  }
  // Tactical familiarity grows with match review, teamwork and possession sessions.
  const fam = w.tactic.fam,
    f = w.tactic.setup.Formation,
    learn = [am, pm].reduce((a, s) => a + ({ 1: 0.008, 2: 0.006, 3: 0.004, 4: 0.004, 5: 0.002, 7: 0.007 }[s] || 0), 0)
  fam[f] = clamp((fam[f] ?? 0.45) + learn * (0.8 + staffLevel(w, 'assistant') * 0.025), 0.2, 1)
  for (const key in fam) if (key !== f) fam[key] = Math.max(0.3, fam[key] - 0.0015)
  if (am === 1 || pm === 1) T.boost = clamp(0.25 + staffLevel(w, 'analyst') * 0.03, 0, 0.9)
  else T.boost = Math.max(0, (T.boost || 0) - 0.18)
}
// --- Development ---------------------------------------------------------------------------------------------------
export function yearlyGrowth(p, date, minutes, coaching) {
  const age = ageOn(p.born, date) - (p.pos === 'GK' ? 3 : 0),
    room = Math.max(0, p.pot - ability(p))
  const play = 0.5 + 0.8 * Math.min(1, minutes / 280),
    work = 0.75 + p.per[2] * 0.025
  if (age < 28) return Math.min(room, room * (age < 21 ? 0.3 : age < 25 ? 0.33 : 0.24) + 0.15) * play * coaching * work
  if (age < 31) return -0.75 * (age - 27) + (minutes > 200 ? 0.2 : -0.15)
  return -(2.4 + (age - 31) * 0.9) * (1.22 - p.per[2] * 0.02)
}
export function monthly(w) {
  const rng = new Rng(w.seed + '/dev/' + w.date),
    T = w.training,
    jobs = T.work || {}
  const grown = []
  for (const p of Object.values(w.players)) {
    const at = w.clubs[p.loan ? p.loan.to : p.club],
      my = at && at.id === w.me.club
    const total = p.st.m || 0,
      minutes = Math.max(0, total - (p.m0 || 0))
    p.m0 = total
    let coaching = 0.72 + (at?.fac?.train || 6) * 0.028,
      focus = null
    if (my) {
      const def = ['CB', 'LB', 'RB', 'DM'].includes(p.pos)
      const staff = p.pos === 'GK' ? staffLevel(w, 'keepers') : def ? staffLevel(w, 'defence') : staffLevel(w, 'attack')
      const hours = p.pos === 'GK' ? 10 : (def ? jobs.def || 0 : jobs.att || 0) + (jobs.pos || 0) * 0.7 + (jobs.phy || 0) * 0.35
      coaching *= (0.72 + staff * 0.026) * (0.72 + Math.min(1, hours / 14) * 0.42)
      focus = FOCUS[T.focus?.[p.id]] || null
      if (focus) coaching *= 0.97
    }
    const before = my ? ability(p) : 0
    const pts = yearlyGrowth(p, w.date, minutes, coaching) / 12 + rng.normal(0, 0.05)
    const steps = Math.abs(pts) / 0.055,
      n = Math.floor(steps) + (rng.chance(steps % 1) ? 1 : 0),
      old = ageOn(p.born, w.date) > 29
    for (let i = 0; i < n; i++) nudge(p, rng, Math.sign(pts), focus, pts < 0 && old && rng.chance(0.75))
    if (my) {
      p.tr = [...(p.tr || []), Math.round(ability(p) * 10) / 10].slice(-14)
      const d = ability(p) - before
      if (d > 0.35) grown.push([p, d])
    }
  }
  // Abilities have changed, so every cached team strength is out of date.
  touchPlayers(w)
  if (w.me.club) {
    const set = (jobs.set || 0) > 3
    T.set = set
    if (grown.length) {
      const top = grown.sort((a, b) => b[1] - a[1]).slice(0, 3)
      mail(w, { k: 'training', from: 'Coaching team', title: 'Monthly development report', text: 'Best progress this month: ' + top.map(([p]) => p.name).join(', ') + '. Their individual pages show the trend.', link: 'training' })
    }
    T.work = {}
  }
}
// --- Morale and relationships -------------------------------------------------------------------------------------
export const PLAYING = ['Key player', 'Regular starter', 'Rotation', 'Backup', 'Prospect']
const share = [0.78, 0.6, 0.35, 0.1, 0]
export function squadRole(w, p) {
  if (p.con?.role != null) return p.con.role
  const list = squad(w, p.loan ? p.loan.to : p.club).map(ability).sort((a, b) => b - a),
    i = list.indexOf(ability(p))
  if (ageOn(p.born, w.date) < 21 && i > 13) return 4
  return i < 5 ? 0 : i < 12 ? 1 : i < 19 ? 2 : 3
}
export function trackMinutes(w, f) {
  const side = f.h === w.me.club ? 0 : 1
  for (const p of mySquad(w)) {
    if (p.inj || p.away) continue
    p.mins = [...(p.mins || []), f.rep?.lines[side][p.id]?.min || 0].slice(-8)
  }
}
export const minuteShare = (p) => (p.mins?.length ? sum(p.mins) / (p.mins.length * 90) : null)
export function moods(w) {
  if (weekday(w.date) !== 0 || !w.me.club) return
  const list = mySquad(w)
  const leaders = [...list].sort(by((p) => -p.a[A.lea] - ageOn(p.born, w.date) * 0.15)).slice(0, 4),
    tone = avg(leaders, (p) => p.mor)
  for (const p of list) {
    const role = squadRole(w, p),
      got = minuteShare(p)
    p.mor = clamp(p.mor + (62 - p.mor) * 0.035 + (tone - p.mor) * 0.03 + (p.rel - 50) * 0.008, 5, 100)
    if (got != null && (p.mins?.length || 0) >= 5 && role < 3) {
      const gap = share[role] - got
      if (gap > 0.18) {
        p.mor = clamp(p.mor - 1 - gap * 3.2 * (1.3 - p.per[3] * 0.03), 5, 100)
        p.grum = (p.grum || 0) + 1
      } else p.grum = Math.max(0, (p.grum || 0) - 1)
      if (p.grum >= 4 && !p.asked && p.mor < 52) {
        p.asked = w.date
        mail(w, { k: 'player', from: p.name, title: p.short + ' wants more playing time', text: 'He feels his recent minutes do not match the role of ' + PLAYING[role].toLowerCase() + ' that he was given.', player: p.id, act: { k: 'minutes', p: p.id } })
      }
    }
    if (p.asked && p.asked < addDays(w.date, -60)) delete p.asked
  }
  for (const pr of w.promises || []) {
    if (pr.done || pr.due > w.date) continue
    pr.done = true
    const p = w.players[pr.p]
    if (!p || p.club !== w.me.club) continue
    const ok = (minuteShare(p) || 0) >= 0.45
    p.rel = clamp(p.rel + (ok ? 8 : -22), 0, 100)
    p.mor = clamp(p.mor + (ok ? 6 : -14), 0, 100)
    mail(w, { k: 'player', from: p.name, title: ok ? p.short + ' thanks you for keeping your word' : p.short + ' says you broke a promise', text: ok ? 'He is happy with the minutes he has had since you spoke.' : 'You promised him more minutes and he has not had them. Your relationship has suffered.', player: p.id })
  }
}
// One-to-one conversations. Each player can be spoken to once a fortnight.
export const CHATS = { praise: 'Praise recent form', push: 'Ask for more', minutes: 'Promise more playing time', support: 'Offer support' }
export const canChat = (w, p) => !p.chat || p.chat <= addDays(w.date, -14)
export function chat(w, id, tone) {
  const p = w.players[id]
  if (!canChat(w, p)) return { ok: false, text: 'You spoke to him recently. Give it some time.' }
  p.chat = w.date
  const form = avg(p.form?.length ? p.form : [6.6], (x) => x),
    temper = p.per[3]
  let d = 0,
    text = ''
  if (tone === 'praise') {
    d = form >= 6.9 ? 7 : form >= 6.5 ? 2 : -3
    text = d > 3 ? 'He appreciates it and leaves smiling.' : d > 0 ? 'He thanks you, though he knows he can do better.' : 'He does not think he has earned it.'
  }
  if (tone === 'push') {
    d = form < 6.6 ? (temper > 9 ? 4 : -6) : -5
    text = d > 0 ? 'He accepts the point and promises a response.' : 'He feels the criticism is unfair.'
  }
  if (tone === 'support') {
    d = p.mor < 55 ? 6 : 2
    text = d > 3 ? 'He was glad you noticed. His mood has lifted.' : 'He says everything is fine.'
  }
  if (tone === 'minutes') {
    d = 8
    w.promises = [...(w.promises || []).filter((x) => !x.done), { p: id, due: addDays(w.date, 56) }]
    text = 'He is pleased. He expects to play a regular part over the next eight weeks.'
    p.grum = 0
  }
  p.mor = clamp(p.mor + d, 0, 100)
  p.rel = clamp(p.rel + d * 0.6, 0, 100)
  return { ok: d > 0, text }
}
export const word = (m) => (m >= 82 ? 'Superb' : m >= 70 ? 'Very good' : m >= 58 ? 'Good' : m >= 46 ? 'Okay' : m >= 32 ? 'Poor' : 'Very poor')
export function dressingRoom(w) {
  const list = mySquad(w)
  if (!list.length) return null
  const rank = [...list].sort(by((p) => -(p.a[A.lea] * 2 + Math.max(0, ageOn(p.born, w.date) - 22) * 0.8 + ability(p) * 0.12 + daysAt(w, p) * 0.4)))
  return { leaders: rank.slice(0, 4), influential: rank.slice(4, 10), others: rank.slice(10), morale: avg(list, (p) => p.mor), support: avg(list, (p) => p.rel), unhappy: list.filter((p) => p.mor < 42) }
}
const daysAt = (w, p) => Math.min(8, (p.hist || []).filter((h) => h[1] === p.club).length)
export { owned }
