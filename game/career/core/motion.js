import { clamp } from './util.js'
import { compile } from './match.js'
import { nextFrame } from './viewer.js'
import { jump } from './marking.js'

// How the players move on screen. The match is already decided when it is shown, so this layer knows who gets the ball
// next and can send him there early. It adds runs, rotations, pressing and tracking on top of the engine's team shape,
// and moves everyone like a person: limited acceleration, a top speed from his Pace, curved changes of direction.
// The Movement setting decides how far they go: a strict side covers every gap a runner leaves, a free one roams.
// The Defending setting decides whom they follow: an area, one opponent, or whoever is near the ball.
// It never changes the match. Distances are metres, times are seconds on screen.
const W = 105,
  H = 68,
  PX = W / 100,
  PY = H / 100
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)),
  lerp = (a, b, t) => a + (b - a) * t
const DEAD = new Set(['corner', 'freekick', 'throw', 'goalkick', 'kickoff', 'pen', 'kick', 'sub'])
// When the ball leaves the foot, as a share of the beat
export const kickAt = (b) => (b.o || b.k === 'shot' ? (b.k === 'pen' || b.k === 'kick' ? 0.6 : 0.4) : 0.3)
const ROOM = 5 // metres players like to keep between each other
const lineOf = (b) => (b === 'CB' || b === 'LB' || b === 'RB' ? 0 : b === 'ST' || b === 'LW' || b === 'RW' ? 2 : 1)
// Which team-mates step in when a player of a line leaves his place in a strict side
const COVER = [['DM', 'CM', 'LW', 'RW', 'CB'], ['CM', 'DM', 'AM'], ['AM', 'CM', 'ST']]
const FREE_PAIRS = { ST: ['LW', 'RW', 'AM', 'CM', 'ST'], LW: ['ST', 'AM', 'RW', 'CM', 'LB'], RW: ['ST', 'AM', 'LW', 'CM', 'RB'], AM: ['CM', 'DM', 'LW', 'RW'], CM: ['CM', 'AM', 'DM', 'LB', 'RB', 'LW', 'RW'], DM: ['CM', 'AM'], LB: ['LW', 'CM'], RB: ['RW', 'CM'] }
const ROAM = { AM: 3.2, CM: 2.6, LW: 2.6, RW: 2.6, ST: 2.4, LB: 1.4, RB: 1.4, DM: 1.2 }
const plans = new WeakMap()
const planOf = (setup) => {
  if (!plans.has(setup)) plans.set(setup, compile(setup))
  return plans.get(setup)
}
// The team shape is averaged over about four seconds around the present, leaning towards what comes next.
const LOOK = [-2.4, -1.6, -0.9, -0.3, 0.3, 0.9, 1.6, 2.4, 3.2].map((d) => [d, Math.exp(-(((d - 0.5) / 1.5) ** 2) / 2)])

export class Motion {
  constructor(live) {
    this.live = live
    this.T = 0
    this.x = new Float64Array(44)
    this.v = new Float64Array(44)
    this.at = new Float64Array(44) // what to draw, in percent of the pitch
    this.push = new Float64Array(44)
    this.slide = new Float64Array(44)
    this.goal = new Float64Array(44)
    this.anchor = new Float64Array(44)
    this.act = Array(22).fill(null)
    this.rest = new Float64Array(22)
    this.guard = new Int8Array(22).fill(-1)
    this.tight = new Int8Array(22).fill(-1) // in a hybrid press: the opponent he marks man to man at the moment
    this.chase = new Uint8Array(22) // sprints to stay with his man
    this.press = this.cover = this.third = this.man = -1
    this.heat = [0, 0]
    this.shape = [] // [time, snapshot index]
    this.events = [] // who has or gets the ball, when and where
    this.ball = [W / 2, H / 2]
    this.think = 0
    this.seed = 7
    this.runs = 0
    const pace = new Map([live.input.home, live.input.away].flatMap((t) => [...t.xi, ...t.bench].filter(Boolean).map((p) => [p.id, p.a?.[18] ?? 12])))
    this.pace = (n) => pace.get(live.snaps[live.at].on[n > 10 ? 1 : 0][n % 11]?.id) ?? 12
    this.place(live.at)
  }
  rnd() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  // Puts everyone straight into position, for the first picture and after a cut.
  place(i) {
    const pos = this.live.snaps[clamp(i, 0, this.live.snaps.length - 1)].pos
    for (let n = 0; n < 22; n++) {
      this.x[n * 2] = pos[n * 2] * PX
      this.x[n * 2 + 1] = pos[n * 2 + 1] * PY
    }
    this.v.fill(0)
    this.push.fill(0)
    this.slide.fill(0)
    this.act.fill(null)
    this.shape = [[this.T, i]]
    this.events = []
    this.show()
  }
  show() {
    for (let n = 0; n < 22; n++) {
      this.at[n * 2] = (this.x[n * 2] + this.push[n * 2]) / PX
      this.at[n * 2 + 1] = (this.x[n * 2 + 1] + this.push[n * 2 + 1]) / PY
    }
  }
  // Metres between a player and a point given in percent of the pitch
  gap(n, p) {
    return Math.hypot(this.x[n * 2] - p[0] * PX, this.x[n * 2 + 1] - p[1] * PY)
  }
  // Nobody can be in two places at once: a passage waits for the man it needs, within reason.
  allow(frame, b, last) {
    const next = this.live.beats[Math.min(last, frame.to + 1)]
    if (frame.skip) {
      if (next.a != null) frame.dur = Math.max(frame.dur, Math.min(3.6, this.gap(next.s * 11 + next.a, next.f) / 8.6))
      return
    }
    if (b.a != null && b.k !== 'sub') {
      const late = (this.gap(b.s * 11 + b.a, b.f) - 2.5) / 8.6
      if (late > (frame.wait || 0)) frame.wait = Math.min(2.4, late)
    }
    if (b.r != null && !b.out && !(b.rs === b.s && b.r === b.a)) frame.dur = Math.max(frame.dur, Math.min(2.8, this.gap(b.rs * 11 + b.r, b.to) / 9.2 - (frame.wait || 0)))
  }
  // During a fast-forward the ball is passed on quickly instead of gliding over the pitch. Returns the men on its way.
  chain(frame, ball) {
    const last = this.live.beats.length - 1,
      next = this.live.beats[Math.min(last, frame.to + 1)]
    if (next.a == null) return []
    const end = next.s * 11 + next.a,
      on = this.live.snaps[this.live.at].on[next.s],
      [bx, by] = [ball[0] * PX, ball[1] * PY],
      [ex, ey] = [this.x[end * 2], this.x[end * 2 + 1]],
      stops = Math.min(3, Math.round(Math.hypot(ex - bx, ey - by) / 24)),
      out = []
    for (let r = 1; r <= stops; r++) {
      let best = -1,
        d0 = 20
      for (let i = 1; i < 11; i++) {
        const n = next.s * 11 + i
        if (!on[i] || n === end || out.includes(n)) continue
        const d = Math.hypot(this.x[n * 2] - lerp(bx, ex, r / (stops + 1)), this.x[n * 2 + 1] - lerp(by, ey, r / (stops + 1)))
        if (d < d0) [d0, best] = [d, n]
      }
      if (best >= 0) out.push(best)
    }
    return [...out, end]
  }
  // Called when a new passage starts. Plans the next few seconds from what the viewer is about to see.
  // Returns true when the picture should cut, for example to a kick-off after a goal.
  begin(frame, detail = 'Full match') {
    const { live } = this,
      first = live.beats[frame.to],
      last = live.beats.length - 1
    const cut = !frame.skip && first.k === 'kickoff' && frame.to > 1
    if (cut) this.place(frame.to)
    this.allow(frame, first, last)
    this.shape = this.shape.filter((m) => m[0] < this.T && m[0] > this.T - 5)
    this.events = this.events.filter((e) => e.t1 > this.T - 1.2 && e.t0 <= this.T)
    const ahead = Object.create(live, { at: { value: live.at, writable: true } })
    let t = this.T,
      f = frame
    for (let k = 0; k < 6 && f && t < this.T + 6; k++) {
      const start = t + (f.wait || 0),
        end = start + f.dur
      if (f.skip) {
        if (!k) this.shape.push([t, Math.min(last, live.at + 1)])
        this.shape.push([end, Math.min(last, f.to + 1)])
      } else {
        const b = live.beats[f.to],
          next = live.beats[Math.min(last, f.to + 1)]
        if (k && b.k === 'kickoff') break
        if (f.wait) this.shape.push([t + f.wait * 0.7, f.to])
        this.shape.push([start, f.to])
        // After a goal the shape waits for the celebration.
        if (f.hold) this.shape.push([end + f.hold * 0.8, f.to])
        const own = b.a == null ? -1 : b.s * 11 + b.a,
          gets = b.r == null || b.out ? -1 : b.rs * 11 + b.r
        if (own >= 0 && b.k !== 'sub') this.events.push({ n: own, t0: start, t1: gets === own ? end : start + kickAt(b) * f.dur, from: b.f, to: gets === own ? b.to : b.f })
        if (gets >= 0 && gets !== own) this.events.push({ n: gets, t0: end, t1: end + 0.15, from: next.a != null && next.s * 11 + next.a === gets ? next.f : b.to, get: 1 })
        if (b.o === 'goal' && b.p !== 5) this.cheer = { t0: start + f.dur * 0.95, t1: end + f.hold, n: own }
      }
      t = end + (f.hold || 0)
      ahead.at = f.to
      if (live.snaps[f.to].pause) break
      f = nextFrame(ahead, detail, false)
    }
    // The further away, the earlier he sets off.
    for (const e of this.events) if (!e.lead) e.lead = clamp(this.gap(e.n, e.from) / 6.2, 1.4, 4.5)
    this.shape.sort((a, b) => a[0] - b[0])
    return cut
  }
  // Advances the movement. Large steps are split so that fast playback stays smooth.
  step(dt, frame, time) {
    const parts = Math.max(1, Math.ceil(dt / 0.034))
    for (let i = 0; i < parts; i++) this.tick(dt / parts, frame, time)
    this.show()
  }
  tick(dt, frame, time) {
    const { live, x, v, goal, anchor } = this,
      T = (this.T += dt),
      on = live.snaps[live.at].on,
      beat = live.beats[Math.min(live.beats.length - 1, frame.skip ? frame.to + 1 : frame.to)],
      side = beat.s,
      still = DEAD.has(beat.k) && !frame.skip,
      setup = live.snaps[live.at].setup
    // 1. Team shape
    const use = new Map()
    for (const [d, w] of LOOK) {
      const t = T + d
      let i = this.shape.findIndex((m) => m[0] > t)
      if (i < 0) i = this.shape.length
      const a = this.shape[Math.max(0, i - 1)],
        b = this.shape[Math.min(this.shape.length - 1, i)],
        u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 0
      use.set(a[1], (use.get(a[1]) || 0) + w * (1 - u))
      use.set(b[1], (use.get(b[1]) || 0) + w * u)
    }
    const mix = [...use].filter((e) => e[1] > 0.001).map(([k, w]) => [live.snaps[k].pos, w])
    for (let n = 0; n < 22; n++) {
      let sx = 0,
        sy = 0,
        sw = 0
      for (const [pos, w] of mix) {
        const px = pos[n * 2]
        if (px < -20 || px > 120) continue
        sx += px * w
        sy += pos[n * 2 + 1] * w
        sw += w
      }
      if (sw) {
        anchor[n * 2] = (sx / sw) * PX
        anchor[n * 2 + 1] = (sy / sw) * PY
      }
    }
    // 2. Where the ball is, roughly, for decisions
    const now = this.events.filter((e) => e.t0 <= T).sort((a, b) => b.t0 - a.t0)[0]
    if (now) this.man = now.n
    if (now) for (const i of [0, 1]) this.ball[i] = lerp(this.ball[i], x[now.n * 2 + i], 1 - Math.exp(-dt * 6))
    // 3. Decisions a few times a second
    this.think -= dt
    if (this.think <= 0) {
      this.think = 0.26
      this.decide(side, on, setup, still, frame.skip)
    }
    // 4. Targets
    const busy = new Float64Array(22),
      ex = new Float64Array(44)
    for (const e of this.events) {
      const w = T < e.t0 ? ease(1.12 * (1 - (e.t0 - T) / e.lead)) : T <= e.t1 ? 1 : ease(1 - (T - e.t1) / 0.8)
      if (w <= busy[e.n]) continue
      busy[e.n] = w
      const u = e.to && e.t1 > e.t0 ? clamp((T - e.t0) / (e.t1 - e.t0), 0, 1) : 0
      ex[e.n * 2] = lerp(e.from[0], e.to ? e.to[0] : e.from[0], u) * PX
      ex[e.n * 2 + 1] = lerp(e.from[1], e.to ? e.to[1] : e.from[1], u) * PY
    }
    this.busy = busy
    const cheer = this.cheer && T > this.cheer.t0 && T < this.cheer.t1 ? this.cheer : null
    for (let n = 0; n < 22; n++) {
      const s = n > 10 ? 1 : 0,
        i = n % 11
      if (!on[s][i]) continue
      let gx = anchor[n * 2],
        gy = anchor[n * 2 + 1]
      this.chase[n] = 0
      if (i) {
        // Nobody stands perfectly still.
        const a = T * (0.55 + (n % 5) * 0.07) + n * 1.9,
          free = planOf(setup[s]).free,
          sway = free > 0 ? 1.6 : free < 0 ? 0.75 : 1
        gx += (Math.sin(a) * 0.9 + Math.sin(a * 2.3 + n) * 0.35) * sway
        gy += (Math.cos(a * 0.83 + n) * 1.1 + Math.sin(a * 1.9) * 0.35) * sway
        const act = this.act[n]
        if (act) {
          const p = (T - act.t0) / act.dur
          if (p >= 1) {
            this.act[n] = null
            this.rest[n] = T + (free > 0 ? 0.9 : free < 0 ? 3.6 : 2.4) + this.rnd() * (free > 0 ? 2.4 : 4)
          } else {
            let [ax, ay] = this.route(act, n, s, p)
            const w = ease(p / 0.16) * (1 - ease((p - 0.7) / 0.3))
            if (free && act.k !== 'swap' && act.k !== 'fill') {
              // Nobody goes too far: a few metres in a strict side, about a quarter of the pitch in a free one.
              const far = Math.hypot(ax - anchor[n * 2], ay - anchor[n * 2 + 1]),
                most = free > 0 ? 25 : act.k === 'overlap' ? 19 : 9.5
              if (far > most) {
                ax = lerp(anchor[n * 2], ax, most / far)
                ay = lerp(anchor[n * 2 + 1], ay, most / far)
              }
            }
            gx = lerp(gx, ax, w)
            gy = lerp(gy, ay, w)
          }
        }
        if (s !== side && !still) [gx, gy] = this.defend(n, s, gx, gy, on, setup)
      }
      if (cheer && s === (cheer.n > 10 ? 1 : 0) && i) {
        // The scorer runs to the corner and the nearest team-mates follow.
        const cx = s ? 4 : W - 4,
          cy = x[cheer.n * 2 + 1] < H / 2 ? 5 : H - 5
        if (n === cheer.n) [gx, gy] = [cx, cy]
        else if (Math.hypot(x[n * 2] - x[cheer.n * 2], x[n * 2 + 1] - x[cheer.n * 2 + 1]) < 34) [gx, gy] = [x[cheer.n * 2] - (s ? -1 : 1) * (2 + (n % 3) * 1.6), x[cheer.n * 2 + 1] + ((n % 5) - 2) * 1.9]
      } else if (busy[n]) {
        gx = lerp(gx, ex[n * 2], busy[n])
        gy = lerp(gy, ex[n * 2 + 1], busy[n])
      }
      goal[n * 2] = clamp(gx, 1, W - 1)
      goal[n * 2 + 1] = clamp(gy, 1, H - 1)
    }
    // Players give each other room. The man on the ball keeps his line and the others go round him.
    for (let n = 0; n < 22; n++)
      for (let m = 0; m < n; m++) {
        const dx = x[n * 2] - x[m * 2],
          dy = x[n * 2 + 1] - x[m * 2 + 1]
        if (Math.abs(dx) > ROOM || Math.abs(dy) > ROOM) continue
        const d = Math.hypot(dx, dy) || 0.1
        if (d > ROOM) continue
        const f = ((ROOM - d) * 1.1) / d,
          a = 1 - busy[n],
          b = 1 - busy[m]
        goal[n * 2] += dx * f * a
        goal[n * 2 + 1] += dy * f * a
        goal[m * 2] -= dx * f * b
        goal[m * 2 + 1] -= dy * f * b
      }
    // 5. Legs. Speed builds up and fades, and turning takes time.
    for (let n = 0; n < 22; n++) {
      if (!on[n > 10 ? 1 : 0][n % 11]) continue
      const k = n * 2,
        dx = x[k] - goal[k],
        dy = x[k + 1] - goal[k + 1],
        far = Math.hypot(dx, dy),
        e = cheer ? 0.4 : busy[n],
        run = this.act[n] || this.chase[n] || cheer ? 1 : 0
      const best = (7.6 + this.pace(n) * 0.17) * (frame.skip ? 1.35 : 1),
        need = Math.max(run * 0.9, e, clamp((far - 3) / 14, 0, 1)),
        top = lerp(3.6, best, need) * (1 + e * 0.25),
        smooth = lerp(run ? 0.42 : 0.62, 0.24, e) * (1 + (n % 4) * 0.06),
        w = 2 / smooth,
        z = w * dt,
        q = 1 / (1 + z + 0.48 * z * z + 0.235 * z * z * z),
        reach = top * smooth,
        part = far > reach ? reach / far : 1
      const cx = dx * part,
        cy = dy * part
      let ax = (v[k] - w * (v[k] + w * cx) * dt) * q - v[k],
        ay = (v[k + 1] - w * (v[k + 1] + w * cy) * dt) * q - v[k + 1]
      const most = lerp(run ? 9 : 7, 19, e) * (frame.skip ? 1.5 : 1) * dt,
        size = Math.hypot(ax, ay)
      if (size > most) {
        ax *= most / size
        ay *= most / size
      }
      v[k] += ax
      v[k + 1] += ay
      x[k] += v[k] * dt
      x[k + 1] += v[k + 1] * dt
    }
  }
  // Team view: x runs towards the opponents' goal and y from left to right.
  rel(s, n) {
    return s ? [W - this.x[n * 2], H - this.x[n * 2 + 1]] : [this.x[n * 2], this.x[n * 2 + 1]]
  }
  // Which free players start a run, a rotation or a supporting movement
  decide(side, on, setup, still, quick) {
    const { T, live } = this
    // A lost ball ends the runs of that side.
    for (let n = 0; n < 22; n++) {
      const act = this.act[n]
      if (act && (still || (n > 10 ? 1 : 0) !== side) && T - act.t0 < act.dur * 0.7) act.dur = Math.max(0.35, (T - act.t0) / 0.7)
    }
    this.watch(1 - side, on, setup)
    if (still) return
    const plan = planOf(setup[side]),
      base = (i) => plan.slots[i].base,
      ball = side ? [W - this.ball[0], H - this.ball[1]] : [...this.ball],
      off = side * 11
    let line = 52
    for (let i = 1; i < 11; i++) if (on[1 - side][i]) line = Math.max(line, this.rel(side, (1 - side) * 11 + i)[0])
    line = Math.min(line, 96)
    const free = [],
      active = []
    for (let i = 1; i < 11; i++) {
      const n = off + i
      if (!on[side][i]) continue
      if (this.act[n]) this.act[n].k !== 'fill' && active.push(i)
      else if (this.rest[n] < T && !this.events.some((e) => e.n === n && e.t1 > T - 0.3 && e.t0 < T + 1.7)) free.push(i)
    }
    const loose = plan.free > 0,
      strict = plan.free < 0
    const room = (loose ? clamp(7 + plan.men * 0.35 + plan.tempo * 0.5, 6, 8) : strict ? 2 : clamp(4 + plan.men * 0.35 + plan.tempo * 0.5, 2, 6)) - active.length
    if (room <= 0 || !free.length) return
    // Even a free side keeps three men at home behind the ball.
    let home = 0
    if (loose) for (let i = 1; i < 11; i++) if (on[side][i] && !this.act[off + i] && this.rel(side, off + i)[0] < ball[0] - 2) home++
    const gone = active.filter((i) => this.act[off + i].k !== 'swap').map((i) => lineOf(base(i)))
    const isFree = (i) => free.includes(i),
      wide = Math.abs(ball[1] - H / 2) > 12,
      box = ball[0] > 74 && wide,
      options = []
    for (const i of free) {
      const [px, py] = this.rel(side, off + i),
        b = base(i),
        left = plan.slots[i].w < 50,
        near = left === ball[1] < H / 2,
        keen = plan.slots[i].duty === 'Attack' ? 1.35 : plan.slots[i].duty === 'Defend' ? 0.6 : 1
      const add = (k, w, more = {}) => {
        if (strict && k !== 'swap' && gone.includes(lineOf(b))) return
        if (loose && k !== 'swap' && k !== 'short' && home < 4 && px < ball[0] - 2) return
        if (w > 0) options.push([w * keen, i, k, more])
      }
      if (loose && ROAM[b]) {
        add('roam', ROAM[b])
        this.pair(plan, on[side], i, FREE_PAIRS[b], isFree, off, add, 1.5, 34)
      }
      if (b === 'LB' || b === 'RB') {
        const mate = this.slot(plan, on[side], b === 'LB' ? 'LW' : 'RW')
        if (near && ball[0] > 44 && ball[0] < 94 && px < ball[0] + 7) add('overlap', 4, { left, mate: mate && isFree(mate) ? mate : 0 })
        else if (ball[0] < 60) add('push', 1.5, { left })
      } else if (b === 'LW' || b === 'RW') {
        if (ball[0] > 36 && ball[0] < 86) add('behind', 3.4, { left, inside: this.rnd() < 0.7 })
        add('short', near ? 1.5 : 0.4)
        if (ball[0] < 70) add('wide', 1, { left })
        this.pair(plan, on[side], i, ['ST', 'AM', b === 'LW' ? 'RW' : 'LW'], isFree, off, add, 1.7)
      } else if (b === 'ST') {
        if (ball[0] > 34 && ball[0] < 88) add('behind', 3.2, { left: this.rnd() < 0.5 })
        add('short', 2)
        this.pair(plan, on[side], i, ['LW', 'RW', 'AM', 'ST'], isFree, off, add, 1.6)
      } else if (b === 'AM' || b === 'CM' || b === 'DM') {
        if (ball[0] > 66 && b !== 'DM') add('arrive', 2.6)
        if (b === 'AM' && ball[0] > 40) add('behind', 1.4, { left: this.rnd() < 0.5 })
        if (ball[0] < 44 && b === 'DM') add('drop', 1.8)
        add('short', 1.6)
        this.pair(plan, on[side], i, ['CM', 'AM', 'DM'], isFree, off, add, 2.6)
      } else if (ball[0] > 40 && ball[0] < 64) add('step', 0.5)
      if (box && ['ST', 'LW', 'RW', 'AM', 'CM'].includes(b) && !(near && b.endsWith('W'))) add('post', 6)
    }
    let starts = loose ? 2 : 1
    const taken = new Set()
    while (starts-- > 0 && options.length) {
      let r = this.rnd() * options.reduce((a, o) => a + o[0], 0)
      const pick = options.find((o) => (r -= o[0]) <= 0) || options[0],
        [, i, k, more] = pick
      const go = (i, k, dur, more = {}) => {
        taken.add(i)
        this.runs++
        const [x0, y0] = this.rel(side, off + i)
        this.act[off + i] = { k, t0: T, dur, x0, y0, line, spin: this.rnd() < 0.5 ? -1 : 1, r: this.rnd(), ...more }
      }
      if (k === 'roam') {
        const spot = this.space(side, i, on, line)
        if (spot) go(i, 'roam', 3.4 + this.rnd() * 2, spot)
        else this.rest[off + i] = T + 0.8
      } else if (k === 'swap') {
        // In a free side they stay in each other's place for longer.
        const dur = (4.2 + this.rnd() * 2.4) * (loose ? 1.7 : strict ? 0.9 : 1),
          spin = this.rnd() < 0.5 ? -1 : 1
        go(i, 'swap', dur, { mate: more.mate, spin })
        go(more.mate, 'swap', dur * (0.94 + this.rnd() * 0.1), { mate: i, spin })
      } else {
        const dur = { behind: 2.5, short: 1.9, overlap: 3, push: 2.8, wide: 2.6, arrive: 2.5, drop: 3.4, step: 2.2, post: 2 }[k] * (0.9 + this.rnd() * 0.3)
        go(i, k, dur, more)
        if (strict) {
          // Somebody covers for the runner, so the shape stays complete. On the flank the winger takes over from his full-back.
          const j = k === 'overlap' && more.mate ? more.mate : this.coverFor(plan, on[side], i, isFree, off)
          if (j) go(j, 'fill', dur * 1.08, { mate: i, share: k === 'overlap' ? 0.85 : 0.5 })
        } else if (k === 'overlap' && more.mate) go(more.mate, 'inside', 2.9, { left: more.left }) // The winger moves inside to open the flank for his full-back.
      }
      for (let j = options.length - 1; j >= 0; j--) if (taken.has(options[j][1]) || taken.has(options[j][3].mate)) options.splice(j, 1)
    }
    if (live.over) this.act.fill(null)
  }
  slot(plan, team, base) {
    const i = plan.slots.findIndex((s, i) => i && team[i] && s.base === base)
    return i > 0 ? i : 0
  }
  // The nearest free team-mate who can take over from a runner
  coverFor(plan, team, i, isFree, off) {
    const list = COVER[lineOf(plan.slots[i].base)]
    let best = 0,
      d0 = 24
    for (let j = 1; j < 11; j++) {
      if (j === i || !team[j] || !isFree(j) || !list.includes(plan.slots[j].base)) continue
      const d = Math.hypot(this.anchor[(off + i) * 2] - this.anchor[(off + j) * 2], this.anchor[(off + i) * 2 + 1] - this.anchor[(off + j) * 2 + 1]) + list.indexOf(plan.slots[j].base)
      if (d < d0) [d0, best] = [d, j]
    }
    return best
  }
  // The most useful open space within reach: away from opponents and team-mates, onside, and close enough to be found.
  // Returned as a distance from the ball, so that the run follows the play.
  space(side, i, on, line) {
    const n = side * 11 + i,
      [px, py] = this.rel(side, n),
      ball = side ? [W - this.ball[0], H - this.ball[1]] : this.ball
    const worth = (x, y) => {
      let open = 12,
        crowd = 0
      for (let j = 1; j < 11; j++) {
        if (on[1 - side][j]) {
          const [ox, oy] = this.rel(side, (1 - side) * 11 + j)
          open = Math.min(open, Math.hypot(ox - x, oy - y))
        }
        if (j !== i && on[side][j]) {
          const [mx, my] = this.rel(side, side * 11 + j)
          crowd += Math.max(0, 11 - Math.hypot(mx - x, my - y))
        }
      }
      const d = Math.hypot(ball[0] - x, ball[1] - y)
      return open * 0.8 - crowd * 0.45 - Math.max(0, d - 20) * 0.22 - Math.max(0, 8 - d) * 0.6 + (x - px) * 0.05
    }
    let best = null,
      v = worth(px, py) + 1.2
    for (let k = 0; k < 14; k++) {
      const a = this.rnd() * Math.PI * 2,
        r = 7 + this.rnd() * 14,
        x = clamp(px + Math.cos(a) * r, 6, Math.min(97, line - 0.6)),
        y = clamp(py + Math.sin(a) * r, 3, H - 3),
        w = worth(x, y)
      if (w > v) [v, best] = [w, { tx: x - ball[0], ty: y - ball[1] }]
    }
    return best
  }
  // Two players of a line change places when both have a few seconds without the ball.
  pair(plan, team, i, with_, isFree, off, add, weight, most = 27) {
    for (let j = 1; j < 11; j++) {
      if (j === i || !team[j] || !isFree(j) || !with_.includes(plan.slots[j].base)) continue
      const gap = Math.hypot(this.anchor[(off + i) * 2] - this.anchor[(off + j) * 2], this.anchor[(off + i) * 2 + 1] - this.anchor[(off + j) * 2 + 1])
      if (gap > 7 && gap < most) add('swap', weight / 1.6, { mate: j })
    }
  }
  // Where a run leads at the moment, in real pitch coordinates
  route(act, n, s, p) {
    const ball = s ? [W - this.ball[0], H - this.ball[1]] : this.ball,
      mid = H / 2,
      edge = act.left ? 3.5 : H - 3.5
    let gx = act.x0,
      gy = act.y0
    if (act.k === 'behind') {
      // Along the last line first, then through the gap
      const to = act.inside === false ? edge + (mid - edge) * 0.25 : act.inside ? mid + (act.left ? -9 : 9) : act.y0 + (act.left ? -11 : 11)
      gx = p < 0.3 ? Math.min(act.line - 0.8, act.x0 + 9) : Math.min(100, Math.max(act.line + 3 + p * 6, act.x0 + 8))
      gy = lerp(act.y0, to, ease(p * 1.25))
    } else if (act.k === 'short') {
      const d = Math.hypot(ball[0] - act.x0, ball[1] - act.y0) || 1,
        stop = Math.max(8, d * 0.5)
      gx = ball[0] + ((act.x0 - ball[0]) / d) * stop + act.spin * 2
      gy = ball[1] + ((act.y0 - ball[1]) / d) * stop + act.spin * 2.5
    } else if (act.k === 'overlap') {
      gx = Math.min(99, Math.max(ball[0] + 10, act.x0 + 13))
      gy = edge
    } else if (act.k === 'inside') {
      gx = Math.max(ball[0] + 3, act.x0 - 2)
      gy = mid + (act.left ? -11 : 11)
    } else if (act.k === 'push') {
      gx = act.x0 + 15
      gy = edge
    } else if (act.k === 'wide') {
      gx = act.x0 + 3
      gy = edge
    } else if (act.k === 'arrive') {
      gx = Math.min(96, Math.max(act.x0 + 8, 87 + act.r * 7))
      gy = mid + (act.r - 0.5) * 22
    } else if (act.k === 'drop') {
      gx = Math.max(12, ball[0] - 9)
      gy = mid + act.spin * 5
    } else if (act.k === 'step') {
      gx = act.x0 + 8
      gy = act.y0 + act.spin * 3
    } else if (act.k === 'post') {
      const sign = ball[1] < mid ? -1 : 1
      gx = 95 + act.r * 5
      gy = act.r < 0.36 ? mid + sign * 4.5 : act.r < 0.72 ? mid - sign * 6.5 : mid - sign * 0.5
    } else if (act.k === 'roam') {
      gx = clamp(ball[0] + act.tx, 5, 98)
      gy = clamp(ball[1] + act.ty, 2.5, H - 2.5)
    } else if (act.k === 'fill') {
      const m = (s * 11 + act.mate) * 2
      return [lerp(this.anchor[n * 2], this.anchor[m], act.share), lerp(this.anchor[n * 2 + 1], this.anchor[m + 1], act.share)]
    } else if (act.k === 'swap') {
      // Round each other in an arc rather than straight through
      const m = (s * 11 + act.mate) * 2,
        ax = this.anchor[n * 2],
        ay = this.anchor[n * 2 + 1],
        bx = this.anchor[m],
        by = this.anchor[m + 1],
        d = Math.hypot(bx - ax, by - ay) || 1,
        arc = Math.sin(Math.PI * clamp(p * 2.2, 0, 1)) * 4.5 * act.spin
      return [bx + (-(by - ay) / d) * arc, by + ((bx - ax) / d) * arc]
    }
    return s ? [W - gx, H - gy] : [gx, gy]
  }
  // Every defender keeps an eye on one opponent and only changes when another is clearly closer.
  watch(s, on, setup) {
    const plan = planOf(setup[s]),
      { x, anchor } = this
    let one = 1e9,
      two = 1e9
    const was = this.press,
      near = []
    this.press = this.cover = this.third = -1
    for (let i = 1; i < 11; i++) {
      const n = s * 11 + i
      if (!on[s][i]) continue
      let best = -1,
        d0 = plan.slots[i].q < 0.12 ? 17 : 13
      for (let j = 1; j < 11; j++) {
        const m = (1 - s) * 11 + j
        if (!on[1 - s][j]) continue
        const d = Math.hypot(anchor[m * 2] - anchor[n * 2], anchor[m * 2 + 1] - anchor[n * 2 + 1]) - (this.guard[n] === m ? 4 : 0)
        if (d < d0) [d0, best] = [d, m]
      }
      this.guard[n] = best
      const g = Math.hypot(x[n * 2] - this.ball[0], x[n * 2 + 1] - this.ball[1]) - (was === n ? 2.5 : 0)
      if (plan.free > 0 && g < (plan.slots[i].base === 'CB' ? 11 : 26)) near.push([g, n])
      if (g < one) {
        this.cover = this.press
        two = one
        this.press = n
        one = g
      } else if (g < two) {
        this.cover = n
        two = g
      }
    }
    this.tight.fill(-1)
    if (plan.mark === 1) return this.pairs(s, on)
    if (plan.mark === 2) return this.trap(s, on, plan)
    // A free side hunts in a pack. Centre-backs only join when the ball is close.
    if (plan.free > 0) {
      const pack = near.sort((a, b) => a[0] - b[0]).filter((e) => e[1] !== this.press)
      this.cover = pack[0]?.[1] ?? -1
      this.third = pack[1]?.[1] ?? -1
    }
  }
  // Man to man: the engine has decided who follows whom. The marker of the man on the ball attacks it.
  pairs(s, on) {
    const { snaps, at } = this.live,
      marks = snaps[Math.min(snaps.length - 1, at + 1)].marks?.[s] || snaps[at].marks?.[s] || this.men?.[s]
    if (!marks) return
    this.men = this.men || [null, null]
    this.men[s] = marks
    this.cover = -1
    let mine = -1
    for (let i = 1; i < 11; i++) {
      const n = s * 11 + i,
        k = marks[i]
      this.guard[n] = on[s][i] && k >= 0 && on[1 - s][k] ? (1 - s) * 11 + k : -1
      if (this.guard[n] >= 0 && this.guard[n] === this.man) mine = n
    }
    // Nobody marks their deepest man, so the nearest forward goes to him when he has the ball.
    if (mine >= 0) this.press = mine
  }
  // Hybrid press: the nearest passing options are marked, a second man helps at the ball, everybody else keeps his zone.
  trap(s, on, plan) {
    // They read the next pass and are already on their way when it arrives.
    const { x, T } = this,
      next = this.events.filter((e) => e.t0 > T && e.t0 < T + 1.7 && (e.n > 10 ? 1 : 0) !== s).sort((a, b) => a.t0 - b.t0)[0],
      early = next ? clamp(1.25 - (next.t0 - T) / 1.7, 0.3, 1) : 0,
      ball = next ? [lerp(this.ball[0], next.from[0] * PX, early), lerp(this.ball[1], next.from[1] * PY, early)] : this.ball,
      fam = this.live.input[s ? 'away' : 'home'].familiarity ?? 0.8,
      now = jump(plan.press, fam, (s ? W - ball[0] : ball[0]) / PX, ball[1] / PY),
      gap = (n, u, v) => Math.hypot(x[n * 2] - u, x[n * 2 + 1] - v),
      was = this.held || {}
    this.heat[s] += (now - this.heat[s]) * 0.35
    this.held = {}
    this.aim = ball
    const used = new Set(),
      near = [],
      gets = next ? next.n : this.man
    for (let k = 1; k < 11; k++) {
      const m = (1 - s) * 11 + k
      if (!on[1 - s][k] || m === gets) continue
      const d = gap(m, ball[0], ball[1])
      if (d < 26) near.push([d, m])
    }
    near.sort((a, b) => a[0] - b[0])
    const nearest = (u, v, most, cb, old) => {
      let best = -1
      for (let i = 1; i < 11; i++) {
        const n = s * 11 + i
        if (!on[s][i] || used.has(n)) continue
        const d = gap(n, u, v) + (plan.slots[i].base === 'CB' ? cb : 0) - (old === n ? 5 : 0)
        if (d < most) [most, best] = [d, n]
      }
      return best
    }
    this.press = nearest(ball[0], ball[1], 60, 4, this.press)
    used.add(this.press)
    for (const [, m] of near.slice(0, 3)) {
      const n = nearest(x[m * 2], x[m * 2 + 1], 18, 9, was[m])
      if (n < 0) continue
      used.add(n)
      this.tight[n] = m
      this.held[m] = n
    }
    this.cover = nearest(ball[0], ball[1], 24, 40)
  }
  // Stays goal side of an opponent and runs with him
  shadow(n, m, s, gx, gy, w, gap) {
    const { x, v } = this,
      back = s ? 1 : -1,
      tx = x[m * 2] + back * gap + v[m * 2] * 0.3,
      ty = x[m * 2 + 1] + (H / 2 - x[m * 2 + 1]) * 0.05 + v[m * 2 + 1] * 0.3
    if (w > 0.6 && (Math.hypot(x[n * 2] - tx, x[n * 2 + 1] - ty) > 3 || Math.hypot(v[m * 2], v[m * 2 + 1]) > 4.5)) this.chase[n] = 1
    return [lerp(gx, tx, w), lerp(gy, ty, w)]
  }
  defend(n, s, gx, gy, on, setup) {
    const { x, anchor } = this,
      plan = planOf(setup[s]),
      slot = plan.slots[n % 11],
      back = s ? 1 : -1 // towards his own goal
    const m = this.guard[n]
    if (plan.mark === 1 && (m >= 0 || n !== this.press)) {
      if (m < 0) return [gx, gy] // The spare man stays behind the others.
      const far = s ? W - x[m * 2] : x[m * 2],
        w = far < 54 ? 0.95 : far < 72 ? 0.9 + plan.press * 0.05 : 0.76 + plan.press * 0.16
      return this.shadow(n, m, s, gx, gy, w, n === this.press ? 1.6 : 2.2)
    }
    if (plan.mark === 2) {
      const hot = this.heat[s],
        [bx, by] = this.aim || this.ball
      if (n === this.press) {
        const w = clamp(0.74 + hot * 0.24, 0, 0.98)
        this.chase[n] = 1
        return [lerp(gx, bx + back * 1.8, w), lerp(gy, by, w)]
      }
      if (n === this.cover) {
        const from = x[n * 2 + 1] < by ? -1 : 1,
          w = clamp(hot * 0.9, 0, 0.92)
        if (hot > 0.5) this.chase[n] = 1
        return [lerp(gx, bx + back * 2.6, w), lerp(gy, by + from * 3.8, w)]
      }
      if (this.tight[n] >= 0) return this.shadow(n, this.tight[n], s, gx, gy, clamp(hot * 0.95, 0.15, 0.94), 2)
      // The rest move up and across, so that the block stays close to the press.
      gx -= back * 3.2 * hot * (slot.base === 'CB' ? 0.6 : 1)
      gy = lerp(gy, by, 0.17 * clamp(hot, 0, 1))
    }
    const
      follow = ({ CB: 0.72, LB: 0.75, RB: 0.75, DM: 0.6, CM: 0.45, LW: 0.4, RW: 0.4, AM: 0.2, ST: 0.1 }[slot.base] || 0) * (plan.free > 0 ? 1.15 : plan.free < 0 ? 0.55 : 1),
      reach = plan.free > 0 ? 17 : plan.free < 0 ? 8 : 13
    if (m >= 0 && follow) {
      // Shadow the runner by as much as he has left his usual place.
      const dx = clamp(x[m * 2] - anchor[m * 2], -reach, reach),
        dy = clamp(x[m * 2 + 1] - anchor[m * 2 + 1], -reach, reach)
      gx += dx * follow
      gy += dy * follow
    }
    if (plan.free > 0 && (n === this.press || n === this.cover || n === this.third)) {
      // Close the man on the ball down from different sides
      const first = n === this.press,
        w = first ? 0.96 : n === this.cover ? 0.82 : 0.56,
        side = this.x[n * 2 + 1] < this.ball[1] ? -1 : 1
      gx = lerp(gx, this.ball[0] + back * (first ? 2 : n === this.cover ? 3.6 : 7), w)
      gy = lerp(gy, this.ball[1] + (first ? 0 : side * (n === this.cover ? 3.4 : 5)), w)
    } else if (plan.free < 0 && (n === this.press || n === this.cover)) {
      // One man steps out, and not far. The rest keep the block together.
      const w = n === this.press ? 0.6 + plan.press * 0.1 : 0.14,
        tx = (this.ball[0] + back * 2.4 - gx) * w,
        ty = (this.ball[1] - gy) * w,
        part = Math.min(1, 8.5 / (Math.hypot(tx, ty) || 1))
      gx += tx * part
      gy += ty * part
    } else if (n === this.press) {
      const w = 0.72 + plan.press * 0.12
      gx = lerp(gx, this.ball[0] + back * 2.2, w)
      gy = lerp(gy, this.ball[1] + (H / 2 - this.ball[1]) * 0.04, w)
    } else if (n === this.cover) {
      gx = lerp(gx, this.ball[0] + back * 8, 0.35)
      gy = lerp(gy, this.ball[1] + (H / 2 - this.ball[1]) * 0.2, 0.35)
    }
    return [gx, gy]
  }
  // Keeps the markers apart without jumps. "space" is the smallest distance in metres.
  spread(space, dt) {
    const { x, push } = this,
      p = new Float64Array(44)
    for (let k = 0; k < 44; k++) p[k] = x[k]
    for (let pass = 0; pass < 5; pass++)
      for (let i = 0; i < 22; i++)
        for (let j = 0; j < i; j++) {
          const dx = p[i * 2] - p[j * 2],
            dy = p[i * 2 + 1] - p[j * 2 + 1]
          if (Math.abs(dx) > space || Math.abs(dy) > space) continue
          const gap = Math.hypot(dx, dy) || 0.01
          if (gap >= space) continue
          const a = ((space - gap) * 0.5) / gap
          p[i * 2] += dx * a
          p[j * 2] -= dx * a
          p[i * 2 + 1] += dy * a
          p[j * 2 + 1] -= dy * a
        }
    // A damped spring, so markers slide apart and back without a jolt
    const parts = Math.max(1, Math.ceil(dt / 0.034)),
      h = dt / parts
    for (let i = 0; i < parts; i++)
      for (let k = 0; k < 44; k++) {
        this.slide[k] += ((p[k] - x[k] - push[k]) * 80 - this.slide[k] * 17.5) * h
        push[k] += this.slide[k] * h
      }
    this.show()
  }
}
