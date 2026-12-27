// Club badges from Wikimedia Commons, each checked by eye in December 2026: club id = file name.
//   node tools/squads/badges.mjs
// Downloads small versions into game/public/badges and writes career/data/badges.js and game/BADGES.md.
// Left out on purpose: photographs, old or anniversary versions, flags and plain wordmarks.
// A club that is not listed keeps the neutral shield. "light" clubs have dark badges and get a pale background.
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { call, strip } from './wiki.mjs'
import * as C from '../../game/career/data/clubs.js'
import { WORLD_CLUBS } from '../../game/career/data/nations.js'

const LIGHT = new Set('eu:ofi eu:clj eu:ara fra:met w:hil'.split(' '))
const PICKS = `
esp:cel=Escudo RC Celta de Vigo.svg
esp:get=Getafe CF Logo.png
eng:wok=Logowoking.png
eng:bor=Boreham Wood FC logo.svg
ita:int=FC Internazionale Milano 2021.svg
ita:nap=SSC Napoli 2025 (white and azure).svg
ita:par=Logo Parma Calcio 1913 (adozione 2016).svg
ita:udi=Udinese Calcio 2010.svg
ger:vfb=VfB Stuttgart 1893 Logo.svg
ita:emp=Empoli FC logo.svg
ger:fck=Logo 1 FC Kaiserslautern.svg
ita:spe=Logo of Spezia Calcio (2025-).svg
ger:svw=SV-Werder-Bremen-Logo.svg
ita:mon=Logo of AC Monza.png
ita:pis=Logo Pisa Sporting Club.svg
eu:las=LASK-Logo 2023.svg
fra:gui=Logo EA Guingamp 2019.svg
ger:d98=SV Darmstadt 98 Logo.svg
eu:gal=Galatasaray S.K. Logo 2026 5-stars.svg
fra:tro=ESTAC Troyes Logo.svg
fra:ang=Angers Sporting Club de l'Ouest logo.svg
eu:ofi=OFI Crete FC logo.svg
eu:pnt=Panathinaikos.svg
ita:juv=Juventus FC - pictogram white (Italy, 2017).svg
ita:mil=Logo of AC Milan.svg
ita:ata=Atalanta BC.png
ita:bol=Bologna F.C. 1909 logo.svg
ita:fio=Logo ACF Fiorentina.svg
ita:laz=S.S. Lazio logo.svg
ger:fcb=FC Bayern München logo (2024).svg
fra:mpl=Montpellier HSC logo.svg
fra:ste=Logo AS Saint-Étienne.svg
ger:tsg=Logo TSG Hoffenheim.svg
ger:s04=FC Schalke 04 Logo.svg
ger:h96=Hannover 96 Logo.svg
ger:bvb=Borussia Dortmund logo.svg
ger:hsv=HSV-Logo.svg
ger:wob=VfL Wolfsburg logo 2026.svg
ger:bmg=Borussia Mönchengladbach logo.svg
ger:bsc=Hertha BSC Logo 2012.svg
ger:koe=Wappen 1 FC Koeln.svg
ger:m05=1. FSV Mainz 05 logo.svg
eu:rap=SK Rapid Wien Logo.svg
fra:mar=Olympique de Marseille 2026 logo.svg
ger:f95=Fortuna Düsseldorf.svg
ger:scp=SC Paderborn 07 Logo new.svg
ger:hdh=1. FC Heidenheim 1846.svg
eu:bjk=BesiktasJK-Logo.svg
eu:din=Logo GNK Dinamo Zagreb (2019).svg
eu:czv=Red Star Belgrade crest.svg
eu:dyk=Futbolny Klub Dynamo Kyiv logo.svg
eu:haj=HNK Hajduk Split logo.svg
fra:nic=OGC Nice (simplified logo).svg
eu:bas=FC Basel crest.svg
eu:yb=BSC Young Boys.svg
eu:az=AZ Alkmaar.svg
fra:nan=Logo FC Nantes (avec fond) - 2019.svg
eu:spa=AC-Sparta-LOGO2021.svg
eu:sla=SK Slavia Praha full logo.svg
eu:usg=USG.png
eu:mff=Malmo FF logo.svg
fra:rei=Stade de Reims logo.svg
eu:vik=Viking Logo.png
eu:lsk=Lillestrom SK logo.svg
eu:gnk=KRC Genk Logo 2016.svg
fra:met=FC Metz 2021 Logo.svg
ger:elv=SV Elversberg Logo 2021.svg
ita:com=Calcio Como - logo (Italy, 2019-).svg
eu:stu=SK Sturm Graz.svg
w:itn=Sport Club Internacional logo.svg
w:pal=Sociedade Esportiva Palmeiras logo (1 red star).svg
w:flu=Fluminense Football Club.svg
w:tol=Club Toluca Logo.svg
w:spr=Escudo Saprissa 2012.svg
w:riv=Club Atlético River Plate logo.svg
w:pen=Escudo del Club Atlético Peñarol.svg
eu:clj=NK Celje logo.png
w:spo=São Paulo Futebol Clube logo (2022).svg
w:hil=Al Hilal SFC Logo.svg
w:bot=Botafogo de Futebol e Regatas logo.svg
eu:bbl=FK Borac Banja Luka logo.png
eu:csk=CSKA Sofia logo.svg
w:boc=Boca Juniors logo18.svg
w:cru=Cruzeiro Esporte Clube (logo).svg
eu:jag=Jagiellonia Białystok Logo 1.png
eu:slo=SK Slovan Bratislava logo.svg
w:van=Vancouver Whitecaps logo.svg
eu:brn=Brann logo.svg
eu:ftc=Ferencvarosi TC.svg
w:edl=Estudiantes de la Plata crest (2025) cropped.svg
w:ldu=Liga Deportiva Universitaria (Ecuador) logo (5 stars).svg
w:raa=Escudo de Racing Club (2014).svg
w:atn=Atletico Nacional Logo.svg
eu:kai=FCKairat logo.png
eu:jab=FK Jablonec logo.svg
w:clb=Columbus Crew logo 2021.svg
eu:thu=FC Thun Logo 2011.svg
w:nas=Nassr FC Logo.svg
w:nac=Club Nacional de Football logo.svg
eu:lug=Logo FC Lugano 2025.svg
w:mty=Club de Fútbol Monterrey logo.svg
w:caz=Club de Futbol Cruz Azul logo.svg
w:tig=Escudo del Club de Fútbol Tigres UANL.svg
w:wyd=Wydad Athletic Club logo.svg
w:far=AS FAR logo.png
w:alj=Logo LDA.png
w:laf=Los Angeles Football Club.svg
eu:ara=FC Ararat-Armenia logo.svg
eng:cam=Cambridge United FC crest.png
ger:fcu=1. FC Union Berlin Logo.svg
eu:aja=Logo AFC Ajax (1928-1991, 2025-).png
eu:fey=Feyenoord logo since 2024.svg
eu:fsb=Fcsb-logo.svg
eu:ice=Inter d'Escaldes logo.png
w:fla=Clube de Regatas do Flamengo logo.svg
w:kob=Vissel Kobe logo.svg
w:usm=USMAlger4Stars.png
w:mca=Mouloudia logo 2024.png
`
const at = (p) => new URL('../../game/' + p, import.meta.url)
const list = PICKS.trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
const names = new Map([...C.championship, ...C.leagueOne, ...C.leagueTwo, ...C.nonLeague, ...C.spain, ...C.germany, ...C.italy, ...C.france, ...Object.values(C.feeders).flat(), ...C.europe, ...WORLD_CLUBS].map((c) => [c.id.slice(5), c.name]))
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const info = new Map()
for (let i = 0; i < list.length; i += 40) {
  const j = await call({ action: 'query', prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '120', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist', titles: list.slice(i, i + 40).map((x) => 'File:' + x[1]).join('|') }, 'commons.wikimedia.org')
  for (const p of j.query.pages) if (p.imageinfo?.[0]) info.set(p.title.slice(5), p.imageinfo[0])
}
const data = {},
  credits = [],
  keep = new Set()
for (const [id, file] of list) {
  const x = info.get(file),
    lic = strip(x?.extmetadata?.LicenseShortName?.value)
  // Only free files, and only from Wikimedia's own image hosts
  if (!x || !/^(public domain|cc0|cc by(-sa)? \d)/i.test(lic)) {
    console.log('Skipped, not available under a free licence: ' + id + ' ' + file + ' ' + lic)
    continue
  }
  const url = x.thumburl.split('?')[0],
    name = id.replace(':', '-') + (x.mime === 'image/jpeg' ? '.jpg' : '.png')
  if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//.test(url)) throw Error('Unexpected address: ' + url)
  if (!existsSync(at('public/badges/' + name)) || process.argv.includes('--again')) {
    const r = await fetch(url, { headers: { 'User-Agent': 'squad-import-script/1.0' }, signal: AbortSignal.timeout(30000) })
    if (!r.ok || !/^image\/(png|jpeg)/.test(r.headers.get('content-type'))) throw Error('No image for ' + id + ': ' + r.status)
    writeFileSync(at('public/badges/' + name), Buffer.from(await r.arrayBuffer()))
    await pause(150)
  }
  keep.add(name)
  data[id] = LIGHT.has(id) ? [name, 1] : [name]
  const by = strip(x.extmetadata?.Artist?.value).replace(/^(unknown author ?)+$/i, 'Unknown author').slice(0, 400) || 'Unknown author'
  credits.push([names.get(id), file, by, lic, strip(x.extmetadata?.LicenseUrl?.value), x.descriptionurl])
}
for (const f of readdirSync(at('public/badges'))) if (!keep.has(f)) unlinkSync(at('public/badges/' + f))
const owed = credits.filter((c) => /^cc by/i.test(c[3])).sort((a, b) => a[0].localeCompare(b[0]))
const js = (v) => JSON.stringify(v)
writeFileSync(at('career/data/badges.js'), '// Generated by tools/squads/badges.mjs. Do not edit.\nconst files = ' + js(data) + '\nexport const badgeOf = (id) => files[id?.slice(5)] || null\n// Badges whose licence asks for credit: club, author, licence, licence address, file page\nexport const CREDITS = ' + js(owed.map(([a, , by, l, u, p]) => [a, by, l, u, p])) + '\n')
writeFileSync(at('BADGES.md'), '# Club badges\n\nSmall versions of files on Wikimedia Commons, fetched by `tools/squads/badges.mjs`. A free copyright licence does not cover trademarks: the badges belong to the clubs. Clear them with the clubs before you publish or sell the game.\n\n| Club | File | Author | Licence |\n| --- | --- | --- | --- |\n' + credits.sort((a, b) => a[0].localeCompare(b[0])).map(([a, f, by, l, u, p]) => '| ' + a + ' | [' + f.replace(/[|[\]]/g, ' ') + '](' + p.replaceAll('(', '%28').replaceAll(')', '%29') + ') | ' + by.replace(/\|/g, ' ') + ' | ' + (u ? '[' + l + '](' + u + ')' : l) + ' |').join('\n') + '\n')
console.log(keep.size + ' badges, ' + owed.length + ' need credit')
