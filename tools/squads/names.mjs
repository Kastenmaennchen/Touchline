// Name handling shared by the import steps
export const plain = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ð/g, 'd').replace(/[’‘`]/g, "'").toLowerCase()
export const hash = (s) => {
  let h = 5381n
  for (const c of s) h = (h * 33n + BigInt(c.codePointAt(0))) & 0xffffffffffn
  return h.toString(36)
}
