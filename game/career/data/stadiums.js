// Stadium photographs from Wikimedia Commons for the main menu and a club's home matches, one from each big league.
// club: [file, title, author, licence, licence address, file page]
const CC = 'https://creativecommons.org/licenses/',
  page = (f) => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f.replaceAll(' ', '_'))
export const STADIUMS = {
  'club:pl:3': ['clubs/emirates.jpg', 'Emirates Stadium – East stand Club Level', 'Ed g2s', 'CC BY-SA 3.0', CC + 'by-sa/3.0/', page('Emirates Stadium - East stand Club Level.jpg')],
  'club:esp:rma': ['stadiums/rma.jpg', 'Santiago Bernabéu panorama', 'Daniel Schroeder (Yaddayadda)', 'CC BY-SA 2.5', CC + 'by-sa/2.5/', page('Santiagobernabeupanorama.jpg')],
  'club:ger:fcb': ['stadiums/fcb.jpg', 'Allianz Arena, Munich', 'HerrAdams', 'CC BY-SA 4.0', CC + 'by-sa/4.0/', page('München, Allianz Arena, innen 2019-11 (3).jpg')],
}
