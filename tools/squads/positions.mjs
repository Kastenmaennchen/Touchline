import { plain } from './names.mjs'
// The ten playing positions, plus broad groups that are made specific later: FB, WG, DF, MF, FW.
export const SPOTS = [
  [/goal ?keeper/, 'GK'], [/right[ -](wing[ -]?|full[ -]?)?back/, 'RB'], [/left[ -](wing[ -]?|full[ -]?)?back/, 'LB'], [/(centre|center|central)[ -]?(half[ -]?)?(back|defender|half)|sweeper/, 'CB'], [/(full|wing)[ -]?back/, 'FB'],
  [/defensive[ -]midfield|holding/, 'DM'], [/attacking[ -]midfield|second[ -]?striker|playmaker|number 10/, 'AM'], [/right[ -](wing|midfield|forward|flank)/, 'RW'], [/left[ -](wing|midfield|forward|flank)/, 'LW'], [/winger|wide midfield|wing$/, 'WG'],
  [/(central|centre|center)[ -]midfield|box/, 'CM'], [/midfield/, 'MF'], [/striker|(centre|center)[ -]?forward/, 'ST'], [/forward|attacker/, 'FW'], [/defender|back/, 'DF'],
]
export const spots = (text) => [...new Set(plain(text).split(/,|\/|;| and | or |\n|•/).map((x) => SPOTS.find(([re]) => re.test(x.trim()))?.[1]).filter(Boolean))]
// Positions named in the opening text: "plays as a right-back or centre-back", "can also play on the left wing".
const SAYS = /\b(?:plays?|playing|played|deployed|operates?|operating|used|featured?|fielded|utili[sz]ed)\b(?: (?:primarily|mainly|mostly|usually|predominantly|principally|naturally|either|both|also|typically|often|occasionally|regularly|sometimes|equally|effectively|comfortably|anywhere))*,? (?:as|at|in|on|across|along)\b([^.;]{3,170})/gi
const PAST = /\b(former|formerly|began|started|initially|originally|previously|youth|early (?:in|years)|before|until|converted from|used to)\b/i
export function spoken(text) {
  const out = []
  for (const line of text.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
    if (/\bcoach|manager\b/i.test(line) || (PAST.test(line) && !/\bcan\b|\bplays as\b/i.test(line))) continue
    for (const m of line.matchAll(SAYS)) {
      // Everything from the club name onwards is about the team, not the position.
      let part = plain(m[1]).split(/\b(?:for|with|captains?|who|where|having|although|but|since|under|during|against|in the 20|season)\b/)[0]
      for (const x of part.split(/,|\/| and | or | as well as | to |\bthe\b/)) {
        const hit = SPOTS.find(([re]) => re.test(x.trim()))
        if (hit && !out.includes(hit[1])) out.push(hit[1])
      }
      if (/(either|both) (wing|flank)s?/.test(part)) for (const s of ['RW', 'LW']) if (!out.includes(s)) out.push(s)
      if (/across the (back|defen)/.test(part)) for (const s of ['CB', 'FB']) if (!out.includes(s)) out.push(s)
    }
  }
  return out.slice(0, 6)
}
