import React, { useLayoutEffect, useMemo, useRef } from 'react'
import { Turf } from '../../Stadium'
import { Ball } from '../../icons'
import { inkOn } from './parts'
import { nextFrame, clockText } from '../core/viewer.js'
import { Motion, kickAt } from '../core/motion.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export default function Pitch({ live, kits, theme, stopped, resumed, speed, detail, labels, clean, still, onPlayer, onBeat, onFrame, clock, side, version, scene }) {
  const field = useRef(),
    motion = useRef(null)
  const snap = live.snap
  // The latest callbacks are read from here so the animation loop never restarts for them.
  const call = useRef({})
  call.current = { onBeat, onFrame }
  useLayoutEffect(() => {
    const el = field.current,
      nodes = [...el.querySelectorAll('.token')],
      ball = el.querySelector('.football')
    let raf,
      last,
      width,
      height,
      size
    if (motion.current?.live !== live) motion.current = { live, m: new Motion(live), ball: [50, 50], roll: 0, at: live.at }
    const M = motion.current,
      m = M.m
    // Pausing keeps the current passage. New orders start a fresh one from the same positions, a jump cuts to the new place.
    const key = version + detail
    let { frame, time, shown } = M.key === key && M.play ? M.play : { frame: null, time: 0, shown: false }
    if (M.key !== key && Math.abs(live.at - M.at) > 2) cut(live.at)
    M.key = key
    // Coming back from reduced motion, everybody starts from where he is shown.
    if (M.still && !still) m.place(live.at)
    M.still = still
    function cut(i) {
      m.place(Math.min(live.snaps.length - 1, i + 1))
      const next = live.beats[Math.min(live.beats.length - 1, i + 1)]
      M.ball = [...next.f]
      if (!still) el.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' })
    }
    const measure = () => {
      width = el.clientWidth
      height = el.clientHeight
      size = nodes[0].offsetWidth
    }
    const put = (node, x, y, extra = '') => (node.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) translate(-50%,-50%)' + extra)
    const begin = () => {
      frame = nextFrame(live, detail, resumed)
      shown = false
      time = 0
      if (!frame) return
      if (still) frame.wait = 0
      else if (m.begin(frame, detail)) {
        M.ball = [...live.beats[frame.to].f]
        el.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' })
      }
      time = -(frame.wait || 0)
      frame.from = [...M.ball]
      if (frame.skip) frame.men = m.chain(frame, M.ball)
      call.current.onFrame?.(frame)
    }
    const beside = (s, x, y, wave) => [x + ((s ? -1 : 1) * size * (0.86 + 0.09 * wave) * 100) / width, y + (size * 0.2 * wave * 100) / height]
    const foot = (s, slot, wave) => beside(s, m.at[(s * 11 + slot) * 2], m.at[(s * 11 + slot) * 2 + 1], wave)
    function draw(now) {
      const dt = last == null || stopped ? 0 : clamp((now - last) / 1000, 0, 0.06) * speed
      last = now
      if (!frame && !stopped) begin()
      const i = live.at,
        end = live.snaps.length - 1
      const u = frame ? clamp(time / frame.dur, 0, 1) : 1
      const j = frame ? frame.to : i,
        beat = live.beats[j]
      if (still) {
        // Reduced motion: players appear in their new places once per event.
        const pos = live.snaps[Math.min(end, frame ? j + 1 : i + 1)].pos
        for (let k = 0; k < 44; k++) m.at[k] = pos[k]
      } else {
        if (frame && dt) m.step(dt, frame, time)
        m.spread((size * 109) / width, dt)
      }
      nodes.forEach((node, n) => {
        const x = m.at[n * 2],
          y = m.at[n * 2 + 1]
        put(node, (x * width) / 100, (y * height) / 100)
        node.lastChild.classList.toggle('above', y > 81)
      })
      // The ball
      M.roll += dt
      const wave = Math.sin(M.roll * 7)
      let bx,
        by,
        arc = 0
      const gets = beat && !frame?.skip && beat.r != null ? beat.rs * 11 + beat.r : -1
      if (frame && !frame.skip && time < 0) {
        // On its way to the spot of a set piece, or to the man who is about to reach it
        const g = clamp((time + frame.wait) / (frame.wait * 0.85), 0, 1),
          spot = beside(beat.s, beat.f[0], beat.f[1], 0)
        bx = frame.from[0] + (spot[0] - frame.from[0]) * g * (2 - g)
        by = frame.from[1] + (spot[1] - frame.from[1]) * g * (2 - g)
        frame.rest = [bx, by]
      } else if (frame && !frame.skip) {
        const from = frame.rest || frame.from,
          self = gets === beat.s * 11 + beat.a && !beat.o && !beat.out
        const lift = beat.k === 'long' || beat.k === 'cross' || beat.k === 'corner' || beat.k === 'goalkick' || beat.k === 'clear'
        const shot = !!beat.o || beat.k === 'shot',
          kick = self ? 1 : kickAt(beat)
        const at = foot(beat.s, beat.a, wave),
          settle = clamp(u / (kick * 0.8), 0, 1)
        const start = [from[0] + (at[0] - from[0]) * settle, from[1] + (at[1] - from[1]) * settle]
        if (u < kick || self) [bx, by] = start
        else {
          const g = (u - kick) / (1 - kick || 1),
            fly = shot ? g : g * (1.25 - 0.25 * g)
          const stop = shot || beat.out || beat.r == null || beat.away ? beat.to : foot(beat.rs, beat.r, wave)
          frame.kicked = frame.kicked || start
          bx = frame.kicked[0] + (stop[0] - frame.kicked[0]) * fly
          by = frame.kicked[1] + (stop[1] - frame.kicked[1]) * fly
          arc = Math.sin(Math.PI * g) * (lift ? 1 : shot ? 0.35 : 0.14)
        }
      } else if (frame) {
        const men = frame.men || [],
          legs = Math.max(1, men.length),
          leg = Math.min(legs - 1, Math.floor(u * legs)),
          g = clamp((u * legs - leg) / 0.62, 0, 1),
          spot = (n) => foot(n > 10 ? 1 : 0, n % 11, wave),
          from = leg ? spot(men[leg - 1]) : frame.from,
          stop = men.length ? spot(men[leg]) : beat.to
        bx = from[0] + (stop[0] - from[0]) * g * (1.4 - 0.4 * g)
        by = from[1] + (stop[1] - from[1]) * g * (1.4 - 0.4 * g)
        arc = Math.sin(Math.PI * g) * 0.12
      } else [bx, by] = M.ball
      M.ball = [bx, by]
      put(ball, (bx * width) / 100, (by * height) / 100 - arc * size * 1.05, ' scale(' + (1 + arc * 0.6).toFixed(3) + ') rotate(' + Math.round(M.roll * 260) + 'deg)')
      // Carrier marker and names
      const nxt = live.beats[Math.min(live.beats.length - 1, (frame ? j : i) + 1)],
        man = frame?.skip && frame.men?.length > 1 && u < 0.98 ? frame.men[Math.min(frame.men.length - 1, Math.floor(u * frame.men.length))] : null
      const holder = man != null ? { s: man > 10 ? 1 : 0, a: man % 11 } : frame ? (frame.skip ? nxt : u > 0.62 && beat.r != null && !beat.o && !beat.out ? { s: beat.rs, a: beat.r } : beat) : nxt
      const active = holder.s * 11 + (holder.a ?? 0)
      if (active !== M.active || M.labels !== labels) {
        nodes.forEach((node, n) => {
          node.classList.toggle('focus', n === active)
          node.lastChild.hidden = !(labels !== 'Off' && (n === active || (labels === 'All players' && Math.floor(n / 11) === side)))
        })
        M.active = active
        M.labels = labels
      }
      if (clock.current) {
        const a = live.snaps[i],
          b = live.snaps[j],
          t = frame && a.p === b.p ? a.t + (b.t - a.t) * u : frame ? b.t : a.t
        const text = clockText(t, frame ? b.p : a.p)
        if (clock.current.textContent !== text) clock.current.textContent = text
      }
      if (frame && !stopped) {
        time += dt
        if (time >= frame.dur && !shown) {
          shown = true
          const done = frame.to
          live.at = done
          M.at = done
          call.current.onBeat(done, frame)
        }
        if (time >= frame.dur + frame.hold) frame = null
      }
      M.play = { frame, time, shown }
      if (!stopped) raf = requestAnimationFrame(draw)
    }
    measure()
    const ro = new ResizeObserver(() => {
      measure()
      if (stopped) draw(performance.now())
    })
    ro.observe(el)
    draw(performance.now())
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [live, version, stopped, resumed, speed, detail, labels, still, side])
  const looks = useMemo(
    () =>
      kits.map(([a, b]) => ({
        background: 'linear-gradient(color-mix(in srgb, ' + a + ' 86%, #ffffff), ' + a + ' 86%)',
        color: inkOn(a),
        borderColor: a.toLowerCase() === b.toLowerCase() ? '#ffffff' : 'color-mix(in srgb, ' + b + ' 82%, #ffffff)',
        textShadow: 'none',
      })),
    [kits],
  )
  return (
    <div className="stadium">
      <Turf clean={clean} theme={theme} />
      {/* A soft light at the end of the pitch that is under threat */}
      {[0, 1].map((s) => (
        <i key={s} className={'threat ' + (s ? 'left' : 'right') + (scene?.s === s && !scene.fast && ['danger', 'corner', 'freeNear', 'pen', 'shot', 'goal'].includes(scene.k) ? ' on' : '')} style={{ '--c': kits[s][0] }} />
      ))}
      <div className="players" ref={field}>
        {[0, 1].map((s) =>
          Array.from({ length: 11 }, (_, i) => {
            const p = snap.on[s][i],
              who = p ? live.people[p.id] : null
            return (
              <button type="button" key={s + '-' + i} aria-label={who ? who.full : 'Empty position'} disabled={!who} onClick={() => who && onPlayer(p.id, s)} className={'token ' + (s ? 'city ' : 'arsenal ') + (!i ? 'keeper' : '')} style={{ ...(i ? looks[s] : null), visibility: who ? 'visible' : 'hidden' }}>
                {who?.num}
                <span className="marker">{who?.short}</span>
              </button>
            )
          }),
        )}
        <span className="football">
          <Ball />
        </span>
      </div>
    </div>
  )
}
