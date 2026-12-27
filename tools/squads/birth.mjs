import { templates } from './wiki.mjs'
// Reads the birthday out of the templates used in infoboxes and squad lists
export function birth(s = '') {
  const t = templates(s).find((x) => /birth|age/.test(x.name))
  const n = t ? Object.entries(t.args).filter(([k, v]) => /^\d+$/.test(k) && /^\d{1,4}$/.test(v)).map(([, v]) => +v) : (s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/) || []).slice(1).map(Number)
  // "birth date and age2" starts with the reference date
  const d = t && /age2|nat fs age/.test(t.name) && n.length >= 6 ? n.slice(3) : n
  return d.length >= 3 && d[0] > 1970 && d[0] < 2013 && d[1] <= 12 && d[2] <= 31 ? d[0] + '-' + String(d[1]).padStart(2, '0') + '-' + String(d[2]).padStart(2, '0') : null
}
