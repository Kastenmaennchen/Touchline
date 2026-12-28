// Competition rules used by the career. Each edition is data so formats can change without touching the engine.
// "slots" are matchweeks counted from the season's reference Saturday (nearest to 20 August). m = midweek, s = Sunday.
const pl = '0 1 2 3 4 7 8 9 10 11 13 14 14m 15 16 17 18 18m 19 19m 21 22 23 24 24m 26 27 27m 29 30 33 34 35 36 37 38 39s 40s'
const efl = '-2 -1 0 1 1m 2 3 4 7 8 8m 9 10 10m 11 13 13m 14 15 15m 16 17 18 18m 19 21 22 22m 23 24 24m 25 26 26m 27 27m 28 29 29m 30 32 33 33m 34 35 36'
const lower = '-2 -1 0 1 1m 2 3 4 5 7 8 8m 9 10 10m 12 13 13m 14 16 17 18 18m 19 20 21 22 22m 23 24 24m 25 26 26m 27 27m 28 29 29m 30 31 32 33 34 35 36'
const eighteen = '1 2 3 4 7 8 9 10 11 13 14 15 16 17 20 21 21m 22 23 24 25 26 27 28 29 30 32 33 34 35 36 37 38 39'
export const LEAGUES = {
  'eng-1': { name: 'Premier League', nation: 'ENG', tier: 1, size: 20, down: 3, below: 'eng-2', slots: pl, times: ['12:30', '15:00', '15:00', '15:00', '17:30', '14:00', '16:30'], tv: 98e6, merit: 2.9e6, },
  'eng-2': { name: 'Championship', nation: 'ENG', tier: 2, size: 24, up: 2, playoff: [3, 8], down: 3, above: 'eng-1', below: 'eng-3', slots: efl, times: ['12:30', '15:00'], tv: 11e6, merit: 0.12e6 },
  'eng-3': { name: 'League One', nation: 'ENG', tier: 3, size: 24, up: 2, playoff: [3, 6], down: 4, above: 'eng-2', below: 'eng-4', slots: lower, times: ['15:00'], tv: 2.2e6, merit: 0.03e6 },
  'eng-4': { name: 'League Two', nation: 'ENG', tier: 4, size: 24, up: 3, playoff: [4, 7], down: 2, above: 'eng-3', slots: lower, times: ['15:00'], tv: 1.5e6, merit: 0.02e6 },
  'esp-1': { name: 'La Liga', nation: 'ESP', tier: 1, size: 20, down: 3, slots: pl, times: ['14:00', '16:15', '18:30', '21:00'], tv: 31e6, merit: 1.4e6 },
  'ger-1': { name: 'Bundesliga', nation: 'GER', tier: 1, size: 18, down: 2, slots: eighteen, times: ['15:30', '18:30', '17:30'], tv: 26e6, merit: 1.3e6 },
  'ita-1': { name: 'Serie A', nation: 'ITA', tier: 1, size: 20, down: 3, slots: pl, times: ['15:00', '18:00', '20:45'], tv: 23e6, merit: 1.05e6 },
  'fra-1': { name: 'Ligue 1', nation: 'FRA', tier: 1, size: 18, down: 2, slots: eighteen, times: ['17:00', '19:00', '21:00'], tv: 7e6, merit: 0.45e6 },
}
// Europe's five big leagues. Their clubs carry extra weight in reputation.
export const BIG = { 'eng-1': 3, 'esp-1': 3, 'ita-1': 3, 'ger-1': 3, 'fra-1': 2 }
export const TOP = ['eng-1', 'esp-1', 'ita-1', 'ger-1', 'fra-1']
// European places by finishing position: Champions League, Europa League, Conference League.
export const ACCESS = {
  'eng-1': [5, 2, 1],
  'esp-1': [5, 2, 1],
  'ita-1': [4, 2, 1],
  'ger-1': [4, 2, 1],
  'fra-1': [4, 2, 1],
}
// Each country's main cup, and the super cup between its winner and the champions
export const NATIONAL_CUP = { ENG: 'fac', ESP: 'rey', ITA: 'coppa', GER: 'pokal', FRA: 'coupe' }
export const SUPER_CUP = { ENG: 'shield', ESP: 'sesp', ITA: 'sita', GER: 'sger', FRA: 'sfra' }
export const CUPS = {
  fac: {
    name: 'FA Cup',
    short: 'FA Cup',
    nation: 'ENG',
    shared: true, // both clubs share the gate
    crowd: 87000,
    prize: [0.05e6, 0.08e6, 0.12e6, 0.13e6, 0.25e6, 0.5e6, 1.1e6, 2.2e6],
    rounds: [
      { name: 'First round', week: 11, enter: ['eng-3', 'eng-4', 'non'] },
      { name: 'Second round', week: 15 },
      { name: 'Third round', week: 20, enter: ['eng-1', 'eng-2'] },
      { name: 'Fourth round', week: 25 },
      { name: 'Fifth round', week: 28 },
      { name: 'Quarter-finals', week: 32 },
      { name: 'Semi-finals', week: 35, neutral: true },
      { name: 'Final', week: 39, neutral: true },
    ],
  },
  lcup: {
    name: 'EFL Cup',
    short: 'EFL Cup',
    nation: 'ENG',
    crowd: 87000,
    straight: true, // level ties before the final go straight to penalties
    prize: [0.01e6, 0.02e6, 0.03e6, 0.05e6, 0.08e6, 0.15e6, 0.3e6],
    rounds: [
      { name: 'First round', week: -2, day: 3, enter: ['eng-2', 'eng-3', 'eng-4'] },
      { name: 'Second round', week: 0, day: 3, enter: ['rest'] },
      { name: 'Third round', week: 3, day: 4, enter: ['euro'] },
      { name: 'Fourth round', week: 9, day: 4 },
      { name: 'Quarter-finals', week: 16, day: 4 },
      { name: 'Semi-finals', week: 20, day: 3, legs: 2, second: { week: 23, day: 4 } },
      { name: 'Final', week: 30, day: 1, neutral: true, extra: true },
    ],
  },
  shield: { name: 'Community Shield', short: 'Shield', nation: 'ENG', crowd: 87000, straight: true, rounds: [{ name: 'Final', week: -1, day: 1, neutral: true }] },
  // The cups of the other big leagues. The field is the top division and the leading clubs of the second one, so early rounds are left out.
  rey: {
    name: 'Copa del Rey',
    short: 'Copa del Rey',
    nation: 'ESP',
    shared: true,
    crowd: 70000,
    prize: [0.05e6, 0.15e6, 0.3e6, 0.6e6, 1.5e6],
    rounds: [
      { name: 'Round of 32', week: 16, day: 4, enter: ['esp-1', 'feed-esp-1'], byes: 4 },
      { name: 'Round of 16', week: 20, day: 4 },
      { name: 'Quarter-finals', week: 23, day: 4 },
      { name: 'Semi-finals', week: 24, day: 4, legs: 2, second: { week: 27, day: 4 } },
      { name: 'Final', week: 35, neutral: true },
    ],
  },
  coppa: {
    name: 'Coppa Italia',
    short: 'Coppa Italia',
    nation: 'ITA',
    straight: true,
    crowd: 67000,
    prize: [0.08e6, 0.2e6, 0.6e6, 1.1e6, 3.6e6],
    rounds: [
      { name: 'Round of 32', week: 4, day: 4, enter: ['ita-1', 'feed-ita-1'], byes: 4 },
      { name: 'Round of 16', week: 14, day: 4 },
      { name: 'Quarter-finals', week: 24, day: 4 },
      { name: 'Semi-finals', week: 27, day: 4, legs: 2, second: { week: 32, day: 4 } },
      { name: 'Final', week: 38, day: 4, neutral: true, extra: true },
    ],
  },
  pokal: {
    name: 'DFB-Pokal',
    short: 'DFB-Pokal',
    nation: 'GER',
    crowd: 74000,
    prize: [0.36e6, 0.72e6, 1.45e6, 2.9e6, 3.7e6],
    rounds: [
      { name: 'Second round', week: 9, day: 4, enter: ['ger-1', 'feed-ger-1'], byes: 6 },
      { name: 'Round of 16', week: 14, day: 4 },
      { name: 'Quarter-finals', week: 24, day: 3 },
      { name: 'Semi-finals', week: 32, day: 4 },
      { name: 'Final', week: 40, neutral: true },
    ],
  },
  coupe: {
    name: 'Coupe de France',
    short: 'Coupe de France',
    nation: 'FRA',
    straight: true,
    crowd: 78000,
    prize: [0.05e6, 0.1e6, 0.25e6, 0.6e6, 1e6],
    rounds: [
      { name: 'Round of 32', week: 17, day: 1, enter: ['fra-1', 'feed-fra-1'], byes: 7 },
      { name: 'Round of 16', week: 23, day: 4 },
      { name: 'Quarter-finals', week: 27, day: 4 },
      { name: 'Semi-finals', week: 32, day: 4 },
      { name: 'Final', week: 39, neutral: true },
    ],
  },
  // Super cups follow from last season's champions and cup winners, so they start in the second season.
  sesp: { name: 'Supercopa de España', short: 'Supercopa', nation: 'ESP', crowd: 60000, prize: [1.2e6, 1.7e6], rounds: [{ name: 'Semi-finals', week: 19, day: 4, neutral: true }, { name: 'Final', week: 20, day: 1, neutral: true }] },
  sita: { name: 'Supercoppa Italiana', short: 'Supercoppa', nation: 'ITA', straight: true, crowd: 60000, prize: [1.4e6, 2.8e6], rounds: [{ name: 'Semi-finals', week: 19, day: 4, neutral: true }, { name: 'Final', week: 20, day: 1, neutral: true }] },
  sger: { name: 'Franz Beckenbauer Supercup', short: 'Supercup', nation: 'GER', straight: true, crowd: 66000, prize: [0.9e6], rounds: [{ name: 'Final', week: 0, neutral: true }] },
  sfra: { name: 'Trophée des Champions', short: 'Trophée', nation: 'FRA', straight: true, crowd: 55000, prize: [0.5e6], rounds: [{ name: 'Final', week: -1, neutral: true }] },
  // Last season's Champions League and Europa League winners, on the Wednesday before the league starts
  usc: { name: 'UEFA Super Cup', short: 'Super Cup', straight: true, prize: [1e6], rounds: [{ name: 'Final', week: -1, day: 4, neutral: true }] },
}
// Three 36-club league phases with seeded pots, then two-legged knockouts.
export const EURO = {
  ucl: { name: 'Champions League', short: 'UCL', games: 8, pots: 4, size: 36, entry: 16e6, win: 1.8e6, draw: 0.6e6, ko: [1e6, 9.5e6, 10.8e6, 13e6, 16e6, 5.6e6], md: ['2:3', '7:3', '8:3', '10:3', '13:3', '15:3', '21:3', '22:4'], po: ['25:3', '26:3'], r16: ['28:3', '29:3'], qf: ['33:3', '34:3'], sf: ['35:3', '36:3'], final: '41:0', time: '20:00' },
  uel: { name: 'Europa League', short: 'UEL', games: 8, pots: 4, size: 36, entry: 3.7e6, win: 0.4e6, draw: 0.13e6, ko: [0.3e6, 1.5e6, 2.2e6, 3.7e6, 6e6, 5.2e6], md: ['3:4', '7:5', '8:5', '10:5', '13:5', '15:5', '21:5', '22:5'], po: ['25:5', '26:5'], r16: ['28:5', '29:5'], qf: ['33:5', '34:5'], sf: ['35:5', '36:5'], final: '39:4', time: '20:00' },
  uecl: { name: 'Conference League', short: 'UECL', games: 6, pots: 6, size: 36, entry: 2.7e6, win: 0.35e6, draw: 0.11e6, ko: [0.2e6, 0.7e6, 1.1e6, 2.1e6, 3.4e6, 2.6e6], md: ['7:5', '8:5', '10:5', '13:5', '15:5', '16:5'], po: ['25:5', '26:5'], r16: ['28:5', '29:5'], qf: ['33:5', '34:5'], sf: ['35:5', '36:5'], final: '40:4', time: '17:45' },
}
// Real 2026/27 league-phase fields where known (club abbreviations inside each data group).
export const EURO_2026 = {
  ucl: 'pl:7 pl:43 pl:14 pl:3 pl:1 esp:bar esp:rma esp:atm esp:vil esp:bet ger:fcb ger:bvb ger:rbl ger:vfb ita:int ita:nap ita:rom ita:com fra:psg fra:len fra:lil eu:fcp eu:scp eu:psv eu:fey eu:bru eu:aek eu:las eu:sla eu:gal eu:fen eu:shk eu:bod eu:vik eu:slo eu:sab',
  uel: 'pl:56 pl:91 pl:31 esp:cel esp:rso ger:b04 ger:tsg ita:mil ita:juv fra:lyo fra:ren fra:mar eu:slb eu:and eu:spa eu:oly eu:omo eu:clj eu:din eu:hbs eu:jag eu:stu eu:az eu:lev eu:rbs eu:ofi eu:bjk eu:cel eu:ftc eu:lpo eu:nec eu:lsk eu:tre eu:plz eu:usg eu:ara',
  // Read from a summary of the public competition page, not from a licensed feed.
  uecl: 'pl:36 esp:get ita:ata ger:scf fra:asm eu:lug eu:stv eu:trb eu:twe eu:fcn eu:fck eu:czv eu:gnt eu:pnt eu:scb eu:ucv eu:brn eu:aja eu:agf eu:fcm eu:jab eu:egn eu:csk eu:hea eu:mja eu:haj eu:rig eu:kai eu:ibe eu:ice eu:paf eu:thu eu:bbl eu:kza eu:lri eu:kup',
}
// Weeks reserved for national teams.
export const BREAKS = [5, 6, 12, 31]
