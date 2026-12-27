// 2026/27 Premier League squad snapshot. Matchday selections, fitness and ratings are illustrative.
function players(rows, home = false) {
  return rows.map(([id, name, num, pos, age, starts, goals, photo], i) => ({
    id,
    name,
    num,
    pos,
    age,
    starts,
    goals,
    photo,
    short: name === 'Gabriel Magalhães' ? 'Gabriel' : name.split(' ').pop(),
    rating: home
      ? ([7.0, 6.9, 7.3, 7.1, 6.7, 6.8, 7.6, 7.2, 7.3, 7.5, 6.9][i] ?? null)
      : null,
    fitness: [98, 81, 91, 88, 72, 86, 83, 89, 80, 83, 74][i] ?? 100 - (i % 4),
  }))
}
export const profiles = players(
  [
    ['154561', 'David Raya', 1, 'GK', 31, 16, 0, true],
    ['445122', 'Jurriën Timber', 12, 'RB', 25, 6, 1, true],
    ['462424', 'William Saliba', 2, 'CB', 25, 2, 0, true],
    ['226597', 'Gabriel Magalhães', 6, 'CB', 29, 16, 2, true],
    ['466075', 'Riccardo Calafiori', 33, 'LB', 24, 13, 1, true],
    ['481655', 'Martín Zubimendi', 36, 'DM', 27, 0, 0, true],
    ['184029', 'Martin Ødegaard', 8, 'CM', 28, 16, 5, true],
    ['204480', 'Declan Rice', 41, 'CM', 27, 14, 0, true],
    ['248857', 'Noni Madueke', 20, 'RW', 24, 10, 2, true],
    ['219847', 'Kai Havertz', 29, 'ST', 27, 14, 6, true],
    ['232413', 'Eberechi Eze', 10, 'AM', 28, 5, 2, true],
    ['224117', 'Viktor Gyökeres', 14, 'ST', 28, 2, 0, true],
    ['223340', 'Bukayo Saka', 7, 'RW', 25, 7, 3, true],
    ['439509', 'Christos Tzolis', 17, 'LW', 24, 10, 1, true],
    ['208706', 'Bruno Guimarães', 39, 'CM', 29, 10, 3, true],
    ['195384', 'Mikel Merino', 23, 'CM', 30, 3, 0, true],
    ['198869', 'Ben White', 4, 'RB', 29, 10, 0, true],
    ['448104', 'Piero Hincapié', 5, 'LB', 24, 2, 1, true],
    ['199798', 'Ezri Konsa', 15, 'CB', 29, 12, 1, true],
    ['109745', 'Kepa Arrizabalaga', 13, 'GK', 32, 0, 0, true],
    ['437495', 'Illan Meslier', 30, 'GK', 26, 0, 0, true],
    ['616059', 'Jack Porter', 55, 'GK', '–', '–', '–', false],
    ['500040', 'Cristhian Mosquera', 3, 'CB', 22, 2, 0, true],
    ['499169', 'Myles Lewis-Skelly', 49, 'LB', 20, 6, 0, true],
    ['591387', 'Marcell Washington', 60, 'LB', '–', '–', '–', false],
    ['616065', 'Marli Salmon', 89, 'CB', '–', '–', '–', true],
    ['616063', 'Josh Ogunnaike', '–', 'CB', '–', '–', '–', false],
    ['616068', 'Ife Ibrahim', 44, 'DM', '–', '–', '–', false],
    ['616071', 'Theo Julienne', 45, 'CM', '–', '–', '–', false],
    ['646242', 'Maalik Hashi', 74, 'CM', '–', '–', '–', false],
    ['646243', 'Andre Harriman-Annous', 43, 'ST', '–', '–', '–', true],
    ['645551', 'Ceadach O’Neill', 53, 'LW', '–', '–', '–', false],
    ['616077', 'Max Dowman', 56, 'RW', 16, 0, 0, true],
  ],
  true,
)
export const opponents = players([
  ['204936', 'Gianluigi Donnarumma', 1, 'GK', 27, 16, 0, true],
  ['465351', 'Matheus Nunes', 27, 'RB', 28, 8, 0, true],
  ['171314', 'Rúben Dias', 3, 'CB', 29, 14, 0, true],
  ['209036', 'Marc Guéhi', 6, 'CB', 26, 15, 1, true],
  ['477424', 'Josko Gvardiol', 24, 'CB', 24, 12, 1, true],
  ['215379', 'Elliot Anderson', 5, 'DM', 24, 15, 1, true],
  ['448047', 'Enzo Fernández', 17, 'CM', 25, 12, 3, true],
  ['466052', 'Rayan Cherki', 10, 'AM', 23, 8, 5, true],
  ['209244', 'Phil Foden', 47, 'RW', 26, 5, 1, true],
  ['223094', 'Erling Haaland', 9, 'ST', 26, 16, 15, true],
  ['248875', 'Jérémy Doku', 11, 'LW', 24, 9, 1, true],
  ['440993', 'Iliman Ndiaye', 7, 'LW', 26, 14, 1, true],
  ['437730', 'Antoine Semenyo', 42, 'RW', 26, 8, 2, true],
  ['578153', 'Abdukodir Khusanov', 45, 'CB', 22, 11, 0, true],
  ['472769', "Nico O'Reilly", 33, 'LB', 21, 6, 0, true],
  ['637238', 'Ayyoub Bouaddi', 32, 'DM', 19, 6, 0, true],
  ['91651', 'Mateo Kovacic', 8, 'CM', 32, 2, 0, true],
  ['448514', 'Rayan Aït-Nouri', 21, 'LB', 25, 0, 0, true],
  ['477064', 'Rico Lewis', 82, 'RB', 22, 1, 0, true],
  ['106921', 'Gerónimo Rulli', 28, 'GK', 34, 0, 0, true],
  ['122074', 'Marcus Bettinelli', 13, 'GK', 34, 0, 0, true],
  ['713410', 'Max-Edgar Chabot', 94, 'GK', '–', '–', '–', false],
  ['616222', 'Vitor Reis', 22, 'CB', 20, 0, 0, true],
  ['554054', 'Kaden Braithwaite', 61, 'CB', 18, 0, 0, false],
  ['595480', 'Floyd Samba', 75, 'DM', 17, 0, 0, false],
  ['679860', 'Dexter Oliver', 76, 'CM', '–', '–', '–', false],
  ['624777', 'Allan', 37, 'RW', 22, 0, 0, true],
  ['616288', 'Ryan McAidoo', 56, 'RW', 18, 0, 0, true],
])
export const prematchLeague = [
  ['Arsenal', 11, 28, 10, 'arsenal'],
  ['Brighton', 11, 22, 17, 36],
  ['Man City', 11, 22, 8, 'city'],
  ['Liverpool', 11, 21, 8, 14],
  ['Bournemouth', 11, 18, 4, 91],
  ['Brentford', 11, 17, 9, 94],
  ['Leeds', 11, 17, 5, 2],
  ['Chelsea', 11, 16, 0, 8],
  ['Everton', 11, 16, -2, 11],
  ['Spurs', 11, 15, 1, 6],
  ['Hull City', 11, 14, 2, 88],
  ['Aston Villa', 11, 14, -3, 7],
  ['Newcastle', 11, 13, -3, 4],
  ['Coventry City', 11, 12, -8, 9],
  ['Fulham', 11, 11, -2, 54],
  ['Ipswich Town', 11, 11, -7, 40],
  ["Nott'm Forest", 11, 9, -6, 17],
  ['Sunderland', 11, 9, -9, 56],
  ['Man Utd', 11, 8, -9, 1],
  ['Crystal Palace', 11, 7, -15, 31],
]
export function standings(homeGoals) {
  if (!homeGoals) return prematchLeague
  return prematchLeague
    .map(([name, p, pts, gd, id]) => {
      const diff = id === 'arsenal' ? homeGoals - 1 : 1 - homeGoals
      return ['arsenal', 'city'].includes(id)
        ? [
            name,
            p + 1,
            pts + (diff > 0 ? 3 : diff === 0 ? 1 : 0),
            gd + diff,
            id,
          ]
        : [name, p, pts, gd, id]
    })
    .sort((a, b) => b[2] - a[2] || b[3] - a[3])
}
