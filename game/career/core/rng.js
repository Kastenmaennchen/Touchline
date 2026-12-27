// Seeded randomness. Every generator is derived from a text key, so results never depend on call order elsewhere.
export function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  return h >>> 0
}
// Plain-array state (sfc32) so a generator can be stored in a save file.
export function seedState(text) {
  const s = [hash(text), hash(text + '~a'), hash(text + '~b'), 1]
  for (let i = 0; i < 12; i++) draw(s)
  return s
}
export function draw(s) {
  const t = (((s[0] + s[1]) | 0) + s[3]) | 0
  s[3] = (s[3] + 1) | 0
  s[0] = s[1] ^ (s[1] >>> 9)
  s[1] = (s[2] + (s[2] << 3)) | 0
  s[2] = (s[2] << 21) | (s[2] >>> 11)
  s[2] = (s[2] + t) | 0
  return (t >>> 0) / 4294967296
}
export class Rng {
  constructor(key) {
    this.s = Array.isArray(key) ? key : seedState(String(key))
  }
  next() {
    return draw(this.s)
  }
  chance(p) {
    return draw(this.s) < p
  }
  range(a, b) {
    return a + (b - a) * draw(this.s)
  }
  int(a, b) {
    return a + Math.floor(draw(this.s) * (b - a + 1))
  }
  pick(list) {
    return list[Math.floor(draw(this.s) * list.length)]
  }
  normal(mean = 0, sd = 1) {
    const u = 1 - draw(this.s),
      v = draw(this.s)
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
  weighted(list, weight) {
    let total = 0
    const w = list.map((x, i) => {
      const v = Math.max(0, weight(x, i))
      total += v
      return v
    })
    if (total <= 0) return this.pick(list)
    let r = draw(this.s) * total
    for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i]
    return list.at(-1)
  }
  shuffle(list) {
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(draw(this.s) * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
}
