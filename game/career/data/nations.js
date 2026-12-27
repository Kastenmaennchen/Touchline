// National teams: code | name | strength estimate (0-100). Strengths are Touchline estimates, not a published ranking.
const list = (conf, text) =>
  text.trim().split('\n').join(',').split(',').map((x) => {
    const [code, name, s] = x.trim().split('|')
    return { id: 'nat:' + code, code, name, conf, strength: +s }
  })
export const NATIONS = [
  ...list('UEFA', `ESP|Spain|89,FRA|France|89,ENG|England|88,POR|Portugal|87,NED|Netherlands|86,GER|Germany|86,ITA|Italy|84,BEL|Belgium|83,CRO|Croatia|83,DEN|Denmark|81,NOR|Norway|82,SUI|Switzerland|80,AUT|Austria|80,TUR|Turkey|81,UKR|Ukraine|78,SRB|Serbia|78,POL|Poland|78,SWE|Sweden|79,SCO|Scotland|77,CZE|Czechia|77,HUN|Hungary|77,WAL|Wales|76,GRE|Greece|77,SVK|Slovakia|75,ROU|Romania|75,SVN|Slovenia|75,IRL|Republic of Ireland|74,ALB|Albania|73,GEO|Georgia|74,BIH|Bosnia and Herzegovina|74,ISL|Iceland|72,NIR|Northern Ireland|71,FIN|Finland|71,MKD|North Macedonia|71,ISR|Israel|71,KOS|Kosovo|71,MNE|Montenegro|69,BUL|Bulgaria|68,ARM|Armenia|67,LUX|Luxembourg|65,BLR|Belarus|64,CYP|Cyprus|62,KAZ|Kazakhstan|63,AZE|Azerbaijan|62,EST|Estonia|61,LVA|Latvia|60,LTU|Lithuania|59,FRO|Faroe Islands|58,MDA|Moldova|57,MLT|Malta|55,AND|Andorra|48,GIB|Gibraltar|45,LIE|Liechtenstein|44,SMR|San Marino|38`),
  ...list('CONMEBOL', `ARG|Argentina|89,BRA|Brazil|87,URU|Uruguay|82,COL|Colombia|83,ECU|Ecuador|80,PAR|Paraguay|77,CHI|Chile|74,PER|Peru|73,VEN|Venezuela|73,BOL|Bolivia|69`),
  ...list('CAF', `MAR|Morocco|84,SEN|Senegal|81,NGA|Nigeria|79,EGY|Egypt|78,CIV|Ivory Coast|79,ALG|Algeria|78,CMR|Cameroon|77,GHA|Ghana|76,MLI|Mali|75,TUN|Tunisia|75,RSA|South Africa|74,COD|DR Congo|75,BFA|Burkina Faso|73,CPV|Cape Verde|71,GUI|Guinea|71,GAB|Gabon|71,ZAM|Zambia|69,ANG|Angola|70,BEN|Benin|69,UGA|Uganda|67,GNB|Guinea-Bissau|66,MOZ|Mozambique|66,GEQ|Equatorial Guinea|66,KEN|Kenya|65,TAN|Tanzania|64,NAM|Namibia|64,GAM|Gambia|67,MTN|Mauritania|65,TOG|Togo|65,ZIM|Zimbabwe|65,SUD|Sudan|64,COM|Comoros|64`),
  ...list('AFC', `JPN|Japan|82,IRN|Iran|77,KOR|South Korea|79,AUS|Australia|76,UZB|Uzbekistan|73,KSA|Saudi Arabia|71,QAT|Qatar|72,IRQ|Iraq|70,JOR|Jordan|71,UAE|United Arab Emirates|70,OMN|Oman|67,BHR|Bahrain|66,CHN|China|66,SYR|Syria|65,PLE|Palestine|64,THA|Thailand|64,VIE|Vietnam|63,KGZ|Kyrgyzstan|63,TJK|Tajikistan|62,PRK|North Korea|62,LBN|Lebanon|61,IDN|Indonesia|63,MAS|Malaysia|60,IND|India|59,KUW|Kuwait|59,TKM|Turkmenistan|58,PHI|Philippines|56,HKG|Hong Kong|55`),
  ...list('CONCACAF', `USA|United States|79,MEX|Mexico|79,CAN|Canada|78,PAN|Panama|73,CRC|Costa Rica|71,JAM|Jamaica|70,HON|Honduras|68,HAI|Haiti|67,SLV|El Salvador|65,GUA|Guatemala|66,CUW|Curaçao|68,TRI|Trinidad and Tobago|64,SUR|Suriname|66,NCA|Nicaragua|61,DOM|Dominican Republic|60,CUB|Cuba|58`),
  ...list('OFC', `NZL|New Zealand|69,NCL|New Caledonia|55,FIJ|Fiji|53,TAH|Tahiti|53,SOL|Solomon Islands|53,VAN|Vanuatu|51,PNG|Papua New Guinea|51,SAM|Samoa|46`),
]
export const CONF = { UEFA: 'Europe', CONMEBOL: 'South America', CAF: 'Africa', AFC: 'Asia', CONCACAF: 'North and Central America', OFC: 'Oceania' }
// Clubs from the other five confederations. They have no stored squads until the user meets them.
const clubs = (conf, text) =>
  text.trim().split('\n').map((x) => {
    const [name, abbr, nation, c1, c2, strength] = x.trim().split('|')
    return { id: 'club:w:' + abbr.toLowerCase(), name, abbr, nation, conf, colors: ['#' + c1, '#' + c2], stadium: name + ' stadium', capacity: 40000, strength: +strength }
  })
export const WORLD_CLUBS = [
  ...clubs('CONMEBOL', `Flamengo|FLA|BRA|d8222e|17191e|79
Palmeiras|PAL|BRA|1f7d4a|ffffff|79
Cruzeiro|CRU|BRA|2a55c0|ffffff|76
Botafogo|BOT|BRA|22242a|ffffff|76
São Paulo|SPO|BRA|f1f3f7|d8222e|75
Corinthians|COR|BRA|f1f3f7|17191e|75
Internacional|ITN|BRA|d8222e|ffffff|74
Fluminense|FLU|BRA|7a2239|1f7d4a|75
River Plate|RIV|ARG|f1f3f7|d8222e|76
Boca Juniors|BOC|ARG|2a4a9a|f5d42e|75
Racing Club|RAA|ARG|8ec7ea|ffffff|74
Estudiantes|EDL|ARG|d8222e|ffffff|72
Peñarol|PEN|URU|f5d42e|17191e|71
Nacional|NAC|URU|f1f3f7|2a55b9|70
LDU Quito|LDU|ECU|f1f3f7|d8222e|71
Atlético Nacional|ATN|COL|1f8a4d|ffffff|70`),
  ...clubs('AFC', `Al Hilal|HIL|KSA|2a5bc4|ffffff|79
Al Nassr|NAS|KSA|f5d42e|2a55b9|77
Al Ahli Jeddah|AHJ|KSA|1f7d4a|ffffff|77
Al Ittihad|ITT|KSA|f5d42e|17191e|76
Al Sadd|SAD|QAT|f1f3f7|17191e|69
Al Ain|AIN|UAE|6b45ad|ffffff|68
Urawa Red Diamonds|URA|JPN|d8222e|17191e|70
Kawasaki Frontale|KAW|JPN|5fb1e2|17191e|70
Vissel Kobe|KOB|JPN|85213a|ffffff|71
Kashima Antlers|KAS|JPN|85213a|17191e|71
Ulsan HD|ULS|KOR|2a55b9|f5d42e|69
Jeonbuk Motors|JEO|KOR|1f8a4d|ffffff|69
Shanghai Port|SHP|CHN|c9202d|ffffff|66
Buriram United|BRU2|THA|24469a|ffffff|64
Persepolis|PER|IRN|d8222e|ffffff|66
Melbourne City|MCY|AUS|8ec7ea|ffffff|64`),
  ...clubs('CAF', `Al Ahly|AHL|EGY|d8222e|ffffff|72
Pyramids|PYR|EGY|24469a|8ec7ea|71
Zamalek|ZAM|EGY|f1f3f7|d8222e|68
Mamelodi Sundowns|MSD|RSA|f5d42e|2a55b9|70
Orlando Pirates|ORP|RSA|22242a|ffffff|67
Espérance de Tunis|EST|TUN|d8222e|f5d42e|69
Wydad Casablanca|WYD|MAR|d8222e|ffffff|68
RS Berkane|RSB|MAR|f0822d|17191e|68
AS FAR|FAR|MAR|22242a|d8222e|67
Raja Casablanca|RAJ|MAR|1f8a4d|ffffff|66
USM Alger|USM|ALG|d8222e|17191e|64
MC Alger|MCA|ALG|1f8a4d|d8222e|64
Simba|SIM|TAN|d8222e|ffffff|62
Young Africans|YAN|TAN|f5d42e|1f8a4d|62
TP Mazembe|TPM|COD|22242a|ffffff|62
ASEC Mimosas|ASM|CIV|f5d42e|17191e|60`),
  ...clubs('CONCACAF', `Inter Miami|MIA|USA|f0a6c0|17191e|74
Los Angeles FC|LAF|USA|22242a|c9a552|72
Seattle Sounders|SEA|USA|5cb531|24469a|70
Columbus Crew|CLB|USA|f5d42e|17191e|69
Philadelphia Union|PHI|USA|1c2f5a|c9a552|69
FC Cincinnati|CIN|USA|f0822d|24469a|69
Club América|AME|MEX|f5d42e|24469a|73
Cruz Azul|CAZ|MEX|2a55b9|ffffff|73
Toluca|TOL|MEX|d8222e|ffffff|72
Tigres UANL|TIG|MEX|f5b32e|24469a|73
Monterrey|MTY|MEX|24469a|ffffff|73
Pachuca|PAC|MEX|24469a|ffffff|69
Vancouver Whitecaps|VAN|CAN|f1f3f7|24469a|69
Alajuelense|ALJ|CRC|d8222e|17191e|63
Saprissa|SPR|CRC|7a2239|ffffff|62
Olimpia|OLI|HON|f1f3f7|2a55b9|60`),
  ...clubs('OFC', `Auckland City|AUC|NZL|24469a|ffffff|54
Wellington Olympic|WEL|NZL|2a55b9|f5d42e|50
Hienghène Sport|HIE|NCL|2a55b9|ffffff|46
AS Magenta|MAG|NCL|c9308a|ffffff|46
Hekari United|HEK|PNG|d8222e|17191e|46
Central Coast|CCO|SOL|24469a|ffffff|45
Rewa|REW|FIJ|5fb1e2|17191e|45
AS Pirae|PIR|TAH|f0822d|17191e|45`),
]
export const WORLD_CUPS = {
  lib: { name: 'Copa Libertadores', conf: 'CONMEBOL' },
  acl: { name: 'AFC Champions League Elite', conf: 'AFC' },
  cafcl: { name: 'CAF Champions League', conf: 'CAF' },
  ccc: { name: 'CONCACAF Champions Cup', conf: 'CONCACAF' },
  ofccl: { name: 'OFC Champions League', conf: 'OFC' },
}
