import React, { useEffect, useRef } from 'react'
import { matchSpeed, offset } from './coaching'
import { city, opponents } from './data'
import { Ball } from './icons'

function paint(canvas, clean, theme) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  const dpr = 2
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  let seed = 171
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function rect(c, x, y, width, height) {
    ctx.fillStyle = c
    ctx.fillRect(x, y, width, height)
  }
  function line(x, y, x2, y2, c, t) {
    ctx.lineWidth = t
    ctx.strokeStyle = c
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  function dot(x, y, r, c) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = c
    ctx.fill()
  }
  const left = 0.065 * w,
    top = 0.096 * h,
    pw = w - 2 * left,
    ph = h - 2 * top
  const scale = Math.min(w / 980, h / 456)
  const ax = 0.029 * w,
    ay = 0.039 * h
  rect('#2f733a', 0, 0, w, h)
  for (let i = -1; i <= 16; i++)
    rect(
      i % 2 === 0 ? '#428c46' : '#397f40',
      left + (pw * i) / 16,
      0,
      pw / 16 + 0.5,
      h,
    )
  for (let i = 0; i < 12; i++)
    if (i % 2 === 1) rect('#001f1410', 0, top + (i * ph) / 12, w, ph / 12)
  for (let j = 0; j < w * 1.6; j++)
    rect(rand() > 0.5 ? '#123e2305' : '#e6ffa705', rand() * w, 0, rand() * 3, h)
  let glow = ctx.createRadialGradient(
    w / 2,
    h * 0.46,
    0,
    w / 2,
    h * 0.46,
    w * 0.59,
  )
  glow.addColorStop(0, 'rgba(138,208,85,.18)')
  glow.addColorStop(0.7, 'rgba(80,175,55,.05)')
  glow.addColorStop(1, 'rgba(0,29,25,.5)')
  rect(glow, 0, 0, w, h)
  const grass = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let j = 0; j < grass.data.length; j += 4) {
    let a = (rand() + rand() - 1) * 21
    grass.data[j] += a
    grass.data[j + 1] += a
    grass.data[j + 2] += a
  }
  ctx.putImageData(grass, 0, 0)
  const chalk = '#f4ffefc4',
    t = Math.max(1, 1.55 * scale)
  ctx.strokeStyle = chalk
  ctx.lineWidth = t
  ctx.strokeRect(left, top, pw, ph)
  line(w / 2, top, w / 2, h - top, chalk, t)
  let radius = Math.min(0.086 * pw, 0.166 * ph)
  function arc(x, y, r, a = 0, b = Math.PI * 2) {
    ctx.beginPath()
    ctx.arc(x, y, r, a, b)
    ctx.strokeStyle = chalk
    ctx.lineWidth = t
    ctx.stroke()
  }
  arc(w / 2, h / 2, radius)
  dot(w / 2, h / 2, t * 1.6, chalk)
  for (let side of [0, 1]) {
    ctx.save()
    if (side) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
    }
    ctx.translate(left, h / 2)
    let box = pw * 0.144,
      spot = pw * 0.099
    ctx.beginPath()
    ctx.moveTo(0, -ph * 0.287)
    ctx.lineTo(box, -ph * 0.287)
    ctx.lineTo(box, ph * 0.287)
    ctx.lineTo(0, ph * 0.287)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, -ph * 0.136)
    ctx.lineTo(pw * 0.051, -ph * 0.136)
    ctx.lineTo(pw * 0.051, ph * 0.136)
    ctx.lineTo(0, ph * 0.136)
    ctx.stroke()
    let r = Math.max(radius * 0.91, (box - spot) * 1.25),
      ang = Math.acos((box - spot) / r)
    arc(spot, 0, r, -ang, ang)
    dot(spot, 0, t * 1.6, chalk)
    arc(0, -ph / 2, 10 * scale, 0, Math.PI / 2)
    arc(0, ph / 2, 10 * scale, -Math.PI / 2, 0)
    for (let y of [-ph / 2, ph / 2]) {
      dot(0, y, 2 * scale, '#ffd250')
      line(0, y, -4 * scale, y - 2 * scale, '#ffec82', 2.3 * scale)
    }
    // Goal frames, mesh and the cast shadow behind each net
    let g = ph * 0.065,
      z = pw * 0.019
    rect('#031c2699', -z - 2, -g + 1, z + 2, g * 2 + 3)
    rect('#eaf2ffa1', -z, -g, z, g * 2)
    for (let i = 0; i < 8; i++)
      line((-z * i) / 8, -g, (-z * i) / 8, g, '#f3ffffbd', 0.65)
    for (let i = 0; i <= 24; i++)
      line(-z, g - (i * g) / 12, 0, g - (i * g) / 12, '#ffffffc0', 0.5)
    ctx.strokeStyle = '#edf6f5'
    ctx.lineWidth = 1.5 * scale
    ctx.strokeRect(-z, -g, z, g * 2)
    line(0, -g - 1, 0, g + 1, 'white', 2.6 * scale)
    ctx.restore()
  }
  if (clean) return
  // Stands and perimeter boards
  function stand(len, depth, edge) {
    let b = Math.min(10 * scale, depth * 0.53)
    rect('#131b20', 0, 0, len, depth)
    const shirts = theme?.shirts || [
      '#a12326',
      '#ee3637',
      '#af2829',
      '#22232a',
      '#15181d',
      '#772126',
      '#202438',
      '#f7eee3',
      '#303543',
      '#e83939',
      '#c62629',
    ]
    for (let y = depth - b - 2; y > -3; y -= 3.9 * scale) {
      for (let x = rand() * 3; x < len; x += scale * (3.25 + rand() * 1.7)) {
        const col = shirts[Math.floor(rand() * shirts.length)],
          dy = y + (rand() - 0.5) * scale * 2
        if (x % (len / 6) < 5 * scale) continue
        rect(
          col,
          x - 1.6 * scale,
          dy - 1.4 * scale,
          scale * (3 + rand()),
          3.5 * scale,
        )
        dot(
          x,
          dy,
          1.12 * scale,
          ['#0d1016', '#392219', '#c7906e', '#321714', '#ead8bb'][
            Math.floor(rand() * 5)
          ],
        )
      }
    }
    rect('#0004', 0, 0, len, depth - b)
    let qty = edge % 2 ? 7 : 12
    for (let i = 0; i < qty; i++) {
      let x = (i * len) / qty,
        size = len / qty,
        color = (theme?.boards || [
          '#d62230',
          '#e1232d',
          '#11141b',
          '#171820',
          '#d62230',
          '#e1232d',
        ])[i % 6]
      rect(color, x, depth - b, size - 0.5, b)
      ctx.fillStyle = theme?.ink?.[i % 6] || '#fffe'
      ctx.font = 'italic 800 ' + b * 0.73 + 'px Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      let label = theme
        ? theme.labels[i % theme.labels.length]
        : i % 6 === 2 || i % 6 === 3
          ? 'YOUR TEAM'
          : i % 6 > 3
            ? 'YOUR DECISIONS'
            : 'TOUCHLINE'
      ctx.fillText(label, x + size / 2, depth - b * 0.46, size * 0.86)
    }
    rect('#0007', 0, depth, len, scale * 2.7)
    rect('#fff4', 0, depth - 1, len, 1)
    let shadow = ctx.createLinearGradient(0, depth, 0, depth + 21 * scale)
    shadow.addColorStop(0, '#00121862')
    shadow.addColorStop(1, '#02182300')
    rect(shadow, 0, depth, len, 21 * scale)
    if (edge !== 2) {
      for (let i = 1; i < 12; i++) {
        if (i === 6 && edge % 2 === 1) continue
        let x = (len * i) / 12 + (rand() - 0.5) * 7,
          y = depth + 4 * scale
        rect('#101618ac', x - 3 * scale, y, 7 * scale, 4 * scale)
        rect(
          i % 3 ? '#1c2433' : '#d7dc45',
          x - 2 * scale,
          y - 1,
          4 * scale,
          3 * scale,
        )
        dot(x, y + 1, 1.45 * scale, '#1c1622')
      }
    }
  }
  for (let e = 0; e < 4; e++) {
    ctx.save()
    ctx.translate(e === 1 || e === 2 ? w : 0, e === 2 || e === 3 ? h : 0)
    ctx.rotate((e * Math.PI) / 2)
    stand(e % 2 ? h : w, e % 2 ? ax : ay, e)
    ctx.restore()
  }
  for (let i of [-1, 1]) {
    let xx = w / 2 + i * w * 0.092
    ctx.strokeStyle = '#fff9'
    ctx.lineWidth = scale
    ctx.setLineDash([4 * scale, 3 * scale])
    ctx.strokeRect(
      xx - w * 0.059,
      h - top + scale * 5,
      w * 0.118,
      top - ay - 7 * scale,
    )
    ctx.setLineDash([])
    rect('#101621', xx - 36 * scale, h - ay, 72 * scale, ay)
    for (let j = -4; j <= 4; j++) {
      rect(
        i === 1 ? '#83aac2' : '#cd2235',
        xx + (j * 7 - 3) * scale,
        h - ay + 2 * scale,
        5.6 * scale,
        5 * scale,
      )
      dot(xx + j * 7 * scale, h - ay + 2 * scale, 1.8 * scale, '#281e22')
    }
    rect('#344050', xx - 36 * scale, h - ay + 8 * scale, 72 * scale, 11 * scale)
    rect(
      '#717d84',
      xx - 36 * scale,
      h - ay + 8 * scale,
      72 * scale,
      1.5 * scale,
    )
    dot(xx - i * 20 * scale, h - ay - 7 * scale, 3.8 * scale, '#172230')
    dot(xx - i * 20 * scale, h - ay - 7 * scale, 1.8 * scale, '#d7ac85')
  }
}
export function Turf({ clean = false, theme = null }) {
  const ref = useRef()
  useEffect(() => {
    let ro = new ResizeObserver(() => paint(ref.current, clean, theme))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [clean, theme])
  return <canvas aria-hidden ref={ref} className="turf" />
}
// The preview uses a phase of attacking play for each formation.
const backFour = [
  [5, 49],
  [45, 87],
  [26, 68],
  [24, 33],
  [45, 11],
]
const positionsByShape = {
  '4-3-3 DM Wide': [
    ...backFour,
    [42, 48],
    [59, 62],
    [51, 32],
    [71, 79],
    [72, 45],
    [68, 14],
  ],
  '4-2-3-1 Wide': [
    ...backFour,
    [42, 61],
    [55, 47],
    [42, 35],
    [67, 80],
    [72, 53],
    [66, 15],
  ],
  '4-4-2 Flat': [
    ...backFour,
    [47, 57],
    [71, 66],
    [47, 34],
    [58, 91],
    [70, 35],
    [57, 8],
  ],
  '3-4-2-1': [
    [5, 49],
    [23, 76],
    [21, 47],
    [26, 23],
    [48, 11],
    [41, 61],
    [65, 34],
    [43, 34],
    [48, 86],
    [72, 49],
    [65, 66],
  ],
}
positionsByShape['3-5-2'] = [
  [5, 49],
  [23, 76],
  [21, 47],
  [26, 23],
  [48, 11],
  [41, 48],
  [55, 64],
  [56, 34],
  [48, 86],
  [72, 63],
  [71, 35],
]
positionsByShape['4-1-4-1'] = [
  ...backFour,
  [40, 48],
  [56, 62],
  [49, 32],
  [60, 88],
  [72, 45],
  [57, 11],
]
const awayNames = opponents.slice(0, 11).map((p) => p.short)
// Each possession defines the runner, team depth, width shift, commentary and type of release.
const sequence = [
  [8, 0, 3, 'drives forward down the right flank...'],
  [6, 4, 6, 'finds space between the lines...'],
  [1, 6, 9, 'overlaps on the right...'],
  [8, 10, 6, 'whips a cross into the box!', 'cross'],
  [9, 12, 1, 'gets a head to it!', 'shot'],
  [11, 10, -1, 'makes the save and looks upfield...'],
  [13, 4, -4, 'plays out from the back...'],
  [16, -2, -3, 'turns away from pressure...'],
  [18, -8, -7, 'slides the ball down the line...'],
  [19, -15, -9, 'cuts inside and picks out the striker...'],
  [20, -20, -3, 'hits it first time!', 'shot'],
  [0, -19, 0, 'holds on and rolls it out...'],
  [3, -15, -4, 'steps forward with the ball...'],
  [7, -10, -6, 'picks out a run on the left...'],
  [10, -4, -9, 'races down the touchline...'],
  [4, 1, -7, 'plays it back into midfield...'],
  [5, 3, -2, 'switches play to the far side...', 'cross'],
  [1, 4, 7, 'looks inside for support...'],
  [6, 6, 5, 'tries to thread a pass through...'],
  [16, 3, 3, 'reads the pass and intercepts!'],
  [17, -4, 7, 'breaks quickly into space...'],
  [21, -11, 9, 'takes on the full-back...'],
  [2, -15, 6, 'wins the ball back for Arsenal...'],
  [5, -11, 1, 'turns out of trouble...'],
  [7, -6, -2, 'carries it through the middle...'],
  [6, -3, 1, 'spots a run on the right...'],
]
const duration = 2.85
const cycle = (i) => ((i % sequence.length) + sequence.length) % sequence.length
export function playAt(seconds, team) {
  const step = seconds / duration,
    index = cycle(Math.floor(step))
  const [active, , , line] = sequence[index]
  return {
    index,
    active,
    line,
    carrier: active < 11 ? team[active].short : awayNames[active - 11],
    progress: step % 1,
  }
}
const limit = (v, min, max) => Math.max(min, Math.min(max, v))
function path(a, b, c, d, t) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  )
}
// Build two waypoints per possession, at the first touch and at the release.
// Supporting runs anticipate the next receiver. Midfielders screen the passing lane.
function makeRuns(setup) {
  const base = [
    ...positionsByShape[setup.Formation],
    ...city.map(([, x, y]) => [x, y]),
  ]
  const offsets = base.slice(0, 11).map((_, i) => offset(setup, i))
  const width = { Narrow: -0.22, Standard: 0, Wide: 0.16 }[setup.Width]
  const focus = {
    'Left flank': -7,
    'Right flank': 7,
    'Through middle': 0,
    Mixed: 0,
  }[setup.Focus]
  const height =
    [
      'Very Defensive',
      'Defensive',
      'Cautious',
      'Balanced',
      'Positive',
      'Attacking',
      'Very Attacking',
    ].indexOf(setup.Mentality) - 4
  return Array.from({ length: sequence.length * 2 }, (_, k) => {
    const n = Math.floor(k / 2),
      kick = k % 2
    const [runner, depth, flank] = sequence[n]
    const [next, d2, f2] = sequence[cycle(n + 1)]
    const forward = depth + (d2 - depth) * kick * 0.38
    const side = flank + (f2 - flank) * kick * 0.39
    const [targetX, targetY] = base[runner]
    return base.map(([x, y], i) => {
      const home = i < 11,
        sign = home ? 1 : -1

      if (i === 0 || i === 11)
        return [
          x +
            (home ? offsets[i][0] : 0) +
            forward * 0.089 +
            Math.sin(k + i) * 1.5,
          50 + side * 0.65 + Math.cos(k + i) * 3,
        ]
      const attacking = home === runner < 11
      const w = (2 * Math.PI * k) / (2 * sequence.length)
      const press = home
        ? { 'Less often': 0.11, Standard: 0.18, 'More often': 0.29 }[
            setup.Pressing
          ]
        : 0.26
      const line =
        home && x < 40
          ? { Low: -6, Standard: -3, High: 0 }[setup['Defensive line']]
          : 0
      const closeness =
        !attacking && runner !== 11 && runner !== 0
          ? Math.max(
              0,
              1 - Math.hypot((targetX - x) * 1.2, (targetY - y) * 0.57) / 28,
            )
          : 0
      const drift =
        Math.sin(w * 10 + i * 2.15) * 2.65 + Math.cos(w * 4 - i * 1.92) * 1.68
      const check =
        i === runner ? (kick ? 4.7 : -1.6) : next === i && kick ? -2.8 : 0
      const sprint =
        attacking &&
        i !== runner &&
        Math.abs(x - 50) > 15 &&
        sign * (x - 50) > 0
          ? Math.sin(w * 6 + i) * 4
          : 0
      const build =
        home && attacking && i !== runner
          ? { Shorter: 0, Mixed: 1.6, 'More direct': 3.3 }[setup.Passing]
          : 0
      const shift =
        build +
        forward * (0.9 + 0.08 * Math.sin(i)) +
        (attacking ? 0 : sign * -2)
      const [roleX, roleY] = home ? offsets[i] : [0, 0]
      const transition = home
        ? setup.Transition === 'Regroup' && !attacking
          ? -5
          : setup.Transition === 'Counterattack' && attacking
            ? 4
            : 0
        : 0
      const px =
        roleX +
        transition +
        x +
        shift +
        drift +
        sign * (check + sprint) +
        line +
        (home ? height * 1.4 : 0) +
        (targetX - x) * closeness * press
      const py =
        y +
        (home
          ? (y - 50) *
              (width + roleY + (setup.Focus === 'Through middle' ? -0.15 : 0)) +
            focus
          : 0) +
        side * 0.67 +
        Math.sin(w * 7 + i * 2.1) * 4.5 +
        Math.cos(w * 11 + i) * 3 +
        (targetY - y) * closeness * 0.5 +
        (i === runner && kick ? (50 - y) * 0.14 : 0)
      return [limit(px, 10, 90), limit(py, 6, 94)]
    })
  })
}
export function separate(points, aspect, space) {
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < points.length; i++) {
      const a = points[i]
      for (let j = 0; j < i; j++) {
        const b = points[j],
          x = a[0] - b[0],
          y = (a[1] - b[1]) / aspect
        if (Math.abs(x) > space || Math.abs(y) > space) continue
        const gap = Math.hypot(x, y)
        if (gap > 0 && gap < space) {
          const adjust = ((space - gap) * 0.5) / gap
          a[0] += x * adjust
          b[0] -= x * adjust
          a[1] += y * aspect * adjust
          b[1] -= y * aspect * adjust
        }
      }
    }
}
export default function Stadium({
  team,
  setup,
  clock,
  until,
  stopped,
  speed,
  sync,
  labels,
  clean,
  onPlayer,
}) {
  const field = useRef()
  const teamKey = team.map((p) => p.id).join('-')
  React.useLayoutEffect(() => {
    const el = field.current,
      nodes = [...el.querySelectorAll('.token')],
      ball = el.querySelector('.football')
    const runs = makeRuns(setup)
    let frame, last, prevIndex, prevSecond, width, height, size
    const setSize = () => {
      width = el.clientWidth
      height = el.clientHeight
      size = nodes[0].offsetWidth
    }
    const move = (node, x, y, extra = '') => {
      node.style.transform =
        'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%) ' + extra
    }
    function draw(now) {
      const motion = clock.current
      const dt =
        stopped || last == null
          ? 0
          : limit((now - last) / 1000, 0, 0.075) * parseFloat(speed)
      motion.elapsed = Math.min(until, motion.elapsed + dt * matchSpeed)
      motion.play +=
        dt * { Higher: 1, Standard: 0.89, Lower: 0.77 }[setup.Tempo]
      last = now
      const { index, progress: t, active } = playAt(motion.play, team)
      const seconds = Math.floor(motion.elapsed)
      if (seconds !== prevSecond || index !== prevIndex) {
        sync({ seconds, play: motion.play })
        prevSecond = seconds
      }
      const next = sequence[cycle(index + 1)][0],
        kind = sequence[index][4]
      const kick = kind === 'shot' ? 0.8 : kind === 'cross' ? 0.53 : 0.63
      const key = index * 2 + Number(t >= kick)
      const ratio = t < kick ? t / kick : (t - kick) / (1 - kick)
      const at = (n) => runs[(key + n + runs.length) % runs.length]
      const coords = at(0).map((b, j) =>
        b.map((v, axis) =>
          path(at(-1)[j][axis], v, at(1)[j][axis], at(2)[j][axis], ratio),
        ),
      )
      // Steer from the last displayed position, limiting sudden reversals during a challenge.
      if (motion.positions) {
        const ease = 1 - Math.exp(-dt * 12)
        coords.forEach((point, j) => {
          const [x, y] = motion.positions[j],
            dx = point[0] - x,
            dy = point[1] - y
          const f = Math.min(
            ease,
            (dt * 11) / Math.max(0.001, Math.hypot(dx, dy * 0.65)),
          )
          point[0] = x + dx * f
          point[1] = y + dy * f
        })
      }
      separate(coords, width / height, (size * 117) / width)
      motion.positions = coords

      for (let j = 0; j < nodes.length; j++) {
        const [x, y] = coords[j],
          node = nodes[j]
        move(node, (x * width) / 100, (y * height) / 100)

        if (index !== prevIndex) {
          node.classList.toggle('focus', j === active)
          node.children[0].hidden = !(
            labels !== 'Off' &&
            (active === j || (labels === 'All players' && j < 11))
          )
        }
        node.children[0].classList.toggle('above', y > 81)
      }
      prevIndex = index
      const u = limit((t - kick) / (1 - kick), 0, 1),
        flight = u * (1.17 - 0.17 * u)
      const arc = Math.sin(Math.PI * flight)
      const touch = (i) => [
        (coords[i][0] * width) / 100 +
          (i < 11 ? 1 : -1) * size * (0.92 + 0.11 * Math.sin(t * 4 * Math.PI)),
        (coords[i][1] * height) / 100 + size * 0.23 * Math.sin(t * 2 * Math.PI),
      ]
      const [ax, ay] = touch(active),
        [bx, by] = touch(next)
      move(
        ball,
        ax + (bx - ax) * flight,
        ay + (by - ay) * flight - arc * size * (kind === 'cross' ? 1 : 0.17),
        'scale(' +
          (1 + arc * (kind === 'cross' ? 0.7 : 0.15)) +
          ') rotate(' +
          motion.play * 250 +
          'deg)',
      )
      if (!stopped) frame = requestAnimationFrame(draw)
    }
    setSize()
    const resize = new ResizeObserver(() => {
      setSize()
      if (stopped) draw(performance.now())
    })
    resize.observe(el)
    draw(performance.now())
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
    }
  }, [setup, stopped, speed, labels, clock, sync, teamKey, until])
  return (
    <div className="stadium">
      <Turf clean={clean} />
      <div className="players" ref={field}>
        {team.map((p, i) => (
          <button
            type="button"
            aria-label={p.name}
            onClick={() => onPlayer(i)}
            key={p.id}
            className={'token arsenal ' + (!i ? 'keeper' : '')}
          >
            {p.num}
            <span className="marker">{p.short}</span>
          </button>
        ))}
        {city.map(([num], i) => (
          <span key={num} className={'token city ' + (!i ? 'keeper' : '')}>
            {num}
            <span className="marker">{awayNames[i]}</span>
          </span>
        ))}
        <span className="football">
          <Ball />
        </span>
      </div>
    </div>
  )
}
