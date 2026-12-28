// What each club earns, pays and spends in a year, in millions of euros, and how good its facilities are (1 to 20).
// Researched in December 2026, see SOURCES-CAREER.md:
//   Commercial and match-day income: Deloitte Money League 2026 for the 20 richest clubs. Others are estimated from published total revenue
//     (Calcio e Finanza, DFL accounts, Ligue 1 budgets), minus television, European prize money and player sales.
//   Television: domestic share without the part that depends on the final position.
//   Players' wages: Capology figures as published by Planet Football (28 August and 7 September 2026), Calcio e Finanza for Serie A.
//     The Championship and the second divisions are estimates around the published league averages.
//   Transfers: a normal season's budget, estimated from what the club spent and received in summer 2026.
//   Facilities: Touchline estimates from the known training grounds, English academy categories and the CIES academy studies.
// Row: club | television | commercial | match days | wages | transfers | training | youth | medical | board (P patient, A ambitious, C careful, D demanding) | room in the wage budget
const rows = `
pl:3|113|314|183|197.9|140|19|18|19|D
pl:14|113|366|150|219.8|170|19|17|19|D
pl:43|113|408|89|220.2|170|20|20|20|D
pl:1|113|397|191|178.3|140|17|18|18|A
pl:6|113|330|150|168.3|140|20|17|19|D
pl:8|113|239|103|145|150|19|20|19|A
pl:7|113|88|75|115.4|70|17|17|17|A
pl:4|113|139|68|101.6|90|14|15|16|A
pl:36|113|45|35|80.9|80|18|16|17|P
pl:11|113|60|45|67.8|60|16|16|16|C
pl:31|113|40|22|81.4|55|15|17|15|P
pl:91|113|30|10|73.9|60|16|12|15|A
pl:94|113|25|17|58.5|70|14|10|15|P
pl:54|113|40|35|69.4|60|15|16|15|P
pl:17|113|40|22|87.2|65|14|15|15|D
pl:2|113|65|38|64.8|65|14|16|14|A
pl:56|113|35|32|69.8|55|15|16|14|A
pl:40|113|35|20|32.8|90|14|13|13|P|1.5
pl:88|113|14|13|21.2|70|11|13|11|A|1.6
pl:9|113|18|18|18.1|70|12|12|12|P|1.6
esp:rma|120|594|232|295.1|160|20|19|20|D
esp:bar|118|522|210|208.3|90|18|20|18|D
esp:atm|85|156|80|146.6|90|17|16|17|A
esp:ath|52|45|40|90.5|25|17|19|16|P
esp:bet|58|55|30|62.9|25|13|14|14|A|1.2
esp:rso|55|45|28|57.4|25|17|19|16|P|1.2
esp:vil|56|45|14|57|30|17|18|15|P|1.2
esp:sev|60|50|28|46|4|14|15|14|C|0.97
esp:val|55|35|25|45.2|12|14|17|13|C|1.15
esp:cel|42|25|10|34.5|15|15|16|13|P|1.2
esp:ray|38|12|7|28.7|8|6|8|8|C
esp:get|38|14|6|28.2|15|9|10|10|C
esp:osa|40|14|11|26.6|10|13|15|11|P|1.15
esp:ala|38|12|8|23.5|10|12|12|11|C|1.1
esp:esp|40|22|12|22.4|10|14|16|12|A|1.35
esp:elc|36|12|9|15.9|10|8|10|9|A|1.4
esp:lev|36|12|9|14.8|6|12|14|10|C|1.3
esp:dep|36|18|12|8.6|22|11|14|10|A|1.5
esp:rac|35|12|9|6.7|8|10|13|9|P|1.5
esp:mlg|35|14|11|6|4|8|14|9|C|1.2
ita:int|62|155|100|145.8|110|18|17|18|D
ita:juv|62|160|60|145.5|110|19|17|19|D
ita:mil|60|162|85|103.1|90|18|16|18|D
ita:nap|55|75|45|109.7|95|13|11|15|D
ita:rom|48|75|50|92.7|60|17|17|17|A
ita:ata|40|45|28|73.8|60|18|19|16|P
ita:laz|44|35|25|69.9|25|14|13|14|C
ita:fio|38|60|18|60.9|80|19|15|16|A
ita:bol|35|35|20|65|45|15|13|14|A
ita:com|28|30|6|62.5|90|14|11|14|A|1.2
ita:tor|33|25|12|48.5|25|13|14|13|C
ita:sas|28|25|5|38.4|25|17|15|14|P
ita:ven|26|14|5|38.3|18|10|9|10|A
ita:gen|30|22|16|34.1|12|12|14|12|C
ita:cag|28|18|9|30.8|15|12|13|12|C
ita:udi|30|25|10|28.7|18|14|12|13|P
ita:par|27|15|8|25.7|20|15|14|13|P|1.15
ita:mon|26|14|5|22.9|15|15|11|13|A|1.2
ita:lec|27|12|9|16.2|8|11|13|10|P|1.15
ita:fro|26|8|5|15.3|10|11|12|9|P|1.25
ger:fcb|75|461|147|236.3|110|20|18|20|D
ger:bvb|68|209|95|101.9|80|19|19|18|D
ger:b04|60|130|35|90|75|18|16|18|A
ger:rbl|58|150|40|75.6|75|19|18|19|A
ger:sge|52|110|55|54.8|50|17|15|17|A|1.2
ger:vfb|45|95|50|57.1|50|17|18|16|A|1.2
ger:tsg|40|45|15|53.2|45|18|18|16|P
ger:scf|45|50|30|50.1|35|15|18|14|P|1.15
ger:bmg|45|70|35|45.6|20|16|15|15|C
ger:m05|38|32|17|39.1|14|14|16|13|P
ger:fca|36|30|16|34.4|12|14|13|13|P
ger:svw|40|50|30|33.7|14|14|15|13|C|1.15
ger:hsv|34|55|38|32.3|22|15|16|14|A|1.25
ger:koe|35|55|33|31.8|22|13|16|13|C|1.25
ger:fcu|42|45|22|28.7|14|13|12|13|P|1.2
ger:s04|33|70|45|17.3|8|14|19|13|D|1.4
ger:elv|28|9|5|8.9|6|8|8|8|P|1.4
ger:scp|27|12|7|6.9|4|11|11|10|P|1.4
fra:psg|22|367|150|188.8|140|20|19|20|D
fra:mar|16|90|45|67.9|45|15|14|15|D
fra:lyo|14|70|40|61.2|15|18|19|17|C|0.98
fra:ren|12|35|15|56.9|45|17|20|15|A
fra:asm|14|45|6|45.8|45|19|17|18|A
fra:lil|13|45|22|41.3|30|18|17|16|C
fra:nic|11|30|10|39.3|20|17|15|15|C|0.98
fra:pfc|9|20|6|35.2|50|14|17|12|A|1.25
fra:rcs|10|30|14|27.6|60|15|16|14|A|1.3
fra:len|12|35|24|27.4|20|16|16|15|P|1.15
fra:brs|9|14|6|21.3|6|12|12|11|C
fra:aux|8|10|5|17.6|6|11|15|10|P
fra:tfc|9|18|10|16.6|12|13|17|13|P|1.15
fra:lor|8|14|6|16.3|10|14|15|12|P|1.15
fra:ang|8|8|4|14.2|3|11|12|10|C
fra:hac|8|10|6|12.1|5|11|17|10|C
fra:tro|8|8|4|7.5|6|12|14|10|P|1.2
fra:lem|8|5|4|3.2|3|8|10|8|P|1.5
eng:whu|58|60|42|75|45|15|17|16|D
eng:wol|58|35|19|52|30|15|17|15|C
eng:bur|58|22|12|38|20|15|15|14|C
eng:sou|45|24|17|42|25|17|19|16|A
eng:bir|13|40|14|30|18|14|14|13|A
eng:shu|22|16|14|30|12|13|15|12|A
eng:wre|13|32|10|26|20|10|8|10|A
eng:nor|13|18|14|26|9|14|16|13|P
eng:mid|13|14|14|25|10|15|17|13|P
eng:wba|13|14|12|24|5|14|16|13|C
eng:stk|13|16|10|23|7|15|15|13|A
eng:brc|13|14|11|20|5|15|14|13|P
eng:car|13|10|9|18|5|12|14|11|D
eng:qpr|13|11|9|18|4|14|13|12|A
eng:wat|13|13|10|18|5|13|13|12|D
eng:der|13|14|13|17|5|14|15|12|P
eng:mil|13|9|9|17|5|10|13|10|C
eng:swa|13|9|8|17|4|13|14|12|A
eng:blb|13|10|7|16|3|13|16|12|C
eng:pne|13|7|7|15|3|10|10|9|C
eng:bol|13|10|9|13|4|11|11|10|P
eng:cha|13|8|7|13|4|10|15|10|P
eng:por|13|10|10|13|5|9|10|9|P
eng:lin|13|5|5|9|2|9|9|8|P
eng:lei|42|30|18|40|10|20|18|17|D|0.97
eng:lut|10|9|6|14|4|11|10|10|P
eng:hud|2.5|8|7|9|2|13|12|11|A
eng:shw|2.5|9|9|8|2|9|11|9|C
eng:rea|2.5|8|6|7|1|14|16|11|P
ger:wob|45|75|14|60|35|19|18|18|A
ger:hdh|30|14|7|18|5|12|10|10|P
ger:stp|32|35|14|20|6|12|12|11|P
ger:bsc|32|28|18|18|4|16|19|14|C
ger:f95|28|20|14|15|3|13|14|12|C
ger:h96|28|18|12|15|3|13|14|12|C
ger:d98|28|14|9|14|3|12|11|11|P
ger:fck|28|22|18|12|3|11|14|10|P
esp:gir|40|25|9|30|15|12|13|12|A
esp:mll|40|16|12|25|8|12|12|11|P
esp:alm|36|12|5|18|12|14|12|11|A
esp:lpa|38|12|9|14|3|11|17|10|P
esp:vld|36|12|9|12|3|11|14|10|C
esp:leg|36|9|5|11|3|12|12|10|C
esp:ovi|36|10|9|10|5|9|13|9|A
esp:spg|36|10|9|9|3|12|17|10|C
ita:ver|28|15|10|18|6|11|13|11|C
ita:pal|28|20|13|16|10|15|13|12|A
ita:cre|27|8|5|14|5|13|12|10|A
ita:pis|26|10|5|14|8|10|9|9|A
ita:spe|26|8|4|11|3|12|11|10|C
ita:emp|27|8|4|10|3|12|18|10|P
ita:sam|28|14|10|10|3|13|14|11|D
ita:bai|27|8|7|9|2|9|11|9|C
fra:nan|10|20|12|18|5|14|18|12|D
fra:rei|9|14|7|14|4|15|17|13|C
fra:ste|10|22|17|14|8|14|17|12|A
fra:met|8|10|8|10|5|12|17|10|C
fra:mpl|9|12|7|9|2|14|18|12|C
fra:cle|8|6|3|6|1|12|11|9|P
fra:gui|8|6|5|6|1|12|14|9|P
`
const BOARD = { P: 'Patient', A: 'Ambitious', C: 'Careful', D: 'Demanding' }
const table = new Map(
  rows.trim().split('\n').map((l) => {
    const [id, tv, com, gate, wages, spend, train, youth, medical, board, room] = l.split('|')
    return ['club:' + id, { tv: +tv, com: +com, gate: +gate, wages: +wages, spend: +spend, fac: { train: +train, youth: +youth, medical: +medical }, owner: BOARD[board], room: +room || 1.1 }]
  }),
)
export const financeOf = (id) => table.get(id) || null
export const RESEARCHED = table.size
