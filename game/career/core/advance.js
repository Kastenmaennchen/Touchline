import { addDays, weekday } from './util.js'
import { fixturesOn, clubFixtures } from './competitions.js'
import { postResult, simulate, quick, full, isUser } from './results.js'
import { daily, monthly, moods, trackMinutes, hireDefaults } from './people.js'
import { weekly } from './economy.js'
import { marketDay, listedInterest, contracts, expire, scouting } from './market.js'
import { afterMatch, weeklyBoard, jobMarket, works, monthlyBoard } from './board.js'
import { draws, progress, closeSeason, youthDay, refill, seasonDone, openSeason, begin } from './season.js'
import { createWorld, takeOver, touchPlayers, squad, defaultTactic } from './world.js'
import { blank } from './players.js'
import { nationsMorning, nationsEvening, simulateNations, openNations, afterNation, takeNation } from './nations.js'
import { mail } from './inbox.js'
import { brief } from './opponent.js'

export const userFixture = (w) => fixturesOn(w, w.date).find((f) => !f.s && isUser(w, f)) || null
export const nextFixture = (w, id = w.me.club) => clubFixtures(w, id).find((f) => !f.s) || null
function morning(w) {
  const md = w.date.slice(5)
  daily(w)
  if (!w.quiet) {
    marketDay(w)
    listedInterest(w)
    if (w.me.club) scouting(w)
    works(w)
  }
  if (weekday(w.date) === 0) {
    weekly(w)
    if (!w.quiet) {
      moods(w)
      weeklyBoard(w)
      jobMarket(w)
    }
  }
  if (md.slice(3) === '01' && !w.quiet) {
    monthly(w)
    contracts(w)
    monthlyBoard(w)
  }
  if (md === '03-15' && !w.quiet) youthDay(w)
  nationsMorning(w)
  draws(w)
  brief(w)
}
const compact = (w, f) => (f.c.startsWith('nat') && f.c !== 'nat-cwc') || w.clubs[f.h].group === 'world' || w.clubs[f.a].group === 'world'
// Plays everything on the current day apart from the user's own match.
export function playDay(w, budget = Infinity) {
  const list = fixturesOn(w, w.date).filter((f) => !f.s && !isUser(w, f)).sort((a, b) => (a.t < b.t ? -1 : 1))
  const t = Date.now()
  for (const f of list) {
    postResult(w, f, f.real ? { score: f.real, ev: [], lines: [{}, {}], quick: true } : compact(w, f) ? simulateNations(w, f) : full(w, f) ? simulate(w, f) : quick(w, f))
    if (Date.now() - t > budget) return false
  }
  return true
}
// One step of the calendar. Returns what the caller should show, if anything.
// "budget" lets the interface stay responsive on busy days; the result is identical either way.
export function advance(w, budget = Infinity) {
  if (w.phase === 0) {
    const seen = w.nextMail
    let ended = null
    if (w.date.slice(5) === '06-20' && +w.date.slice(0, 4) > w.season && seasonDone(w)) ended = closeSeason(w)
    if (w.date.slice(5) === '07-01' && !w.quiet && +w.date.slice(0, 4) === w.season && w.season > 2026) {
      expire(w)
      refill(w)
    }
    morning(w)
    w.phase = 1
    if (ended) return { stop: 'season', season: ended.y }
    const urgent = w.inbox.find((m) => m.id >= seen && m.urgent)
    if (urgent) return { stop: 'mail', id: urgent.id }
  }
  if (w.phase === 1) {
    const f = userFixture(w)
    if (f) return { stop: 'match', id: f.id }
    if (!playDay(w, budget)) return { busy: true }
    w.phase = 2
  }
  const seen = w.nextMail
  progress(w)
  nationsEvening(w)
  w.date = addDays(w.date, 1)
  w.phase = 0
  const urgent = w.inbox.find((m) => m.id >= seen && m.urgent)
  return urgent ? { stop: 'mail', id: urgent.id } : { day: w.date }
}
// Posts the user's match and everything that follows from it.
export function finishUserMatch(w, f, rep) {
  postResult(w, f, rep)
  if (f.h === w.me.club || f.a === w.me.club) {
    if (f.c !== 'fri') {
      afterMatch(w, f)
      trackMinutes(w, f)
    }
    w.tactic.fam[w.tactic.setup.Formation] = Math.min(1, (w.tactic.fam[w.tactic.setup.Formation] ?? 0.45) + 0.02)
  }
  if (w.me.nation && (f.h === w.me.nation || f.a === w.me.nation)) afterNation(w, f)
  w.live = null
  return f
}
export function runTo(w, date, play = null) {
  const out = []
  while (w.date < date) {
    const r = advance(w)
    if (r.stop === 'match') {
      const f = userFixture(w)
      finishUserMatch(w, f, play ? play(w, f) : simulate(w, f))
    } else if (r.stop) out.push(r)
  }
  return out
}
// The round-12 start keeps the supplied results and simulates every other competition up to the same date.
export function newCareer(options) {
  const steps = careerSteps(options)
  let r = steps.next()
  while (!r.done) r = steps.next()
  return r.value
}
// The same creation as a generator, so the interface can show progress between days.
export function* careerSteps(options) {
  yield { date: null, target: null }
  const w = createWorld({ ...options, club: null })
  w.quiet = options.start === 'now'
  openSeason(w, options.pack)
  openNations(w)
  if (w.quiet) {
    const target = nowDate(options.pack)
    while (w.date < target) {
      advance(w)
      yield { date: w.date, target }
    }
    for (const p of Object.values(w.players)) {
      p.st = blank()
      p.m0 = 0
      delete p.lg
      p.mor = Math.min(p.mor, 80)
    }
    w.statsFrom = w.date
    w.quiet = false
    w.inbox = []
  }
  if (options.club) {
    takeOver(w, options.club)
    hireDefaults(w)
    begin(w)
    brief(w)
    mail(w, { k: 'club', from: 'Football operations', title: 'Welcome to ' + w.clubs[options.club].name, text: 'Pick your team on the Tactics page, set the training week and press Continue when you are ready.', link: 'tactics' })
  }
  if (options.nation) {
    takeNation(w, options.nation)
    brief(w)
  }
  touchPlayers(w)
  return w
}
export function nowDate(pack) {
  const next = pack.fixtures.filter((f) => !f[5]).map((f) => f[4].slice(0, 10)).sort()[0]
  return addDays(next, -3)
}
export { squad, defaultTactic }
