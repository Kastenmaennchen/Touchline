// Club reference data. Names and divisions follow the 2026/27 competitions (see SOURCES-CAREER.md).
// Row: name | abbreviation | home colour | second colour | stadium | capacity | strength (0-100 estimate of the first XI)
// Strength, capacity and colours are Touchline estimates or rounded public facts, not licensed data.
const row = (text, prefix, extra = {}) =>
  text
    .trim()
    .split('\n')
    .map((line) => {
      const [name, abbr, c1, c2, stadium, capacity, strength] = line.trim().split('|')
      return {
        id: 'club:' + prefix + ':' + abbr.toLowerCase(),
        name,
        abbr,
        colors: ['#' + c1, '#' + c2],
        stadium,
        capacity: +capacity,
        strength: +strength,
        ...extra,
      }
    })

// Extra facts for the 20 clubs that already exist in the supplied Premier League pack, keyed by abbreviation.
export const premier = Object.fromEntries(
  row(
    `Arsenal|ARS|ea2434|ffffff|Emirates Stadium|60704|86
Aston Villa|AVL|7a1f3d|94c6ea|Villa Park|42918|80
Bournemouth|BOU|d2142b|101010|Vitality Stadium|11307|78
Brentford|BRE|d8222a|ffffff|Gtech Community Stadium|17250|77
Brighton|BHA|1d5fd0|ffffff|Amex Stadium|31876|79
Chelsea|CHE|1c46b8|ffffff|Stamford Bridge|40044|83
Coventry City|COV|6db7e8|ffffff|Coventry Building Society Arena|32609|74
Crystal Palace|CRY|2456c4|d3203b|Selhurst Park|25486|77
Everton|EVE|1f45b5|ffffff|Hill Dickinson Stadium|52888|78
Fulham|FUL|f2f3f6|14161c|Craven Cottage|29589|77
Hull City|HUL|f3931e|14161c|MKM Stadium|25586|73
Ipswich Town|IPS|2a55c5|ffffff|Portman Road|30056|74
Leeds|LEE|f4f5f8|1c3f94|Elland Road|37645|77
Liverpool|LIV|cb1230|ffffff|Anfield|61276|84
Man City|MCI|8ccaf2|14284b|Etihad Stadium|61470|86
Man Utd|MUN|dc1f2a|ffffff|Old Trafford|74197|81
Newcastle|NEW|23252b|ffffff|St James' Park|52258|79
Nott'm Forest|NFO|d81e2c|ffffff|City Ground|30404|78
Spurs|TOT|f3f5fa|16254f|Tottenham Hotspur Stadium|62850|80
Sunderland|SUN|e0252f|ffffff|Stadium of Light|49000|77`,
    'pl',
  ).map((c) => [c.abbr, c]),
)
export const championship = row(
  `Birmingham City|BIR|2350c8|ffffff|St Andrew's|29409|70
Blackburn Rovers|BLB|2f62c9|ffffff|Ewood Park|31367|66
Bolton Wanderers|BOL|f2f4f8|1b2c5c|Toughsheet Community Stadium|28723|66
Bristol City|BRC|d72330|ffffff|Ashton Gate|27000|68
Burnley|BUR|7b2140|8fc6ea|Turf Moor|21944|72
Cardiff City|CAR|1d54c0|ffffff|Cardiff City Stadium|33280|67
Charlton Athletic|CHA|d51f2c|ffffff|The Valley|27111|65
Derby County|DER|f3f4f7|15171d|Pride Park|32956|67
Lincoln City|LIN|d52633|ffffff|LNER Stadium|10669|64
Middlesbrough|MID|d61f30|ffffff|Riverside Stadium|34742|71
Millwall|MIL|20397d|ffffff|The Den|20146|69
Norwich City|NOR|f7dd2b|138245|Carrow Road|27359|70
Portsmouth|POR|2050c0|ffffff|Fratton Park|20899|65
Preston North End|PNE|f2f4f8|1c2b57|Deepdale|23404|66
Queens Park Rangers|QPR|2a5dcd|ffffff|Loftus Road|18439|67
Sheffield United|SHU|e02732|ffffff|Bramall Lane|32050|71
Southampton|SOU|d8232f|ffffff|St Mary's Stadium|32384|72
Stoke City|STK|dc2531|ffffff|bet365 Stadium|30089|68
Swansea City|SWA|f3f5f8|16181d|Swansea.com Stadium|21088|67
Watford|WAT|f5d929|17191e|Vicarage Road|22200|68
West Bromwich Albion|WBA|1c2f66|ffffff|The Hawthorns|26850|69
West Ham United|WHU|7a2239|8cc8ec|London Stadium|62500|75
Wolverhampton Wanderers|WOL|f7a823|17191e|Molineux|31750|74
Wrexham|WRE|d7202d|ffffff|Racecourse Ground|13341|70`,
  'eng',
)
export const leagueOne = row(
  `AFC Wimbledon|WIM|2a48a8|f6dc3a|Plough Lane|9215|58
Barnsley|BAR|d5222f|ffffff|Oakwell|23287|60
Blackpool|BPL|f0812a|ffffff|Bloomfield Road|16616|61
Bradford City|BRA|8a2436|f5b935|Valley Parade|24840|61
Bromley|BRO|f1f3f6|17191e|Hayes Lane|5150|57
Burton Albion|BUT|f6d32c|17191e|Pirelli Stadium|6912|58
Cambridge United|CAM|f5b62e|17191e|Abbey Stadium|8127|58
Doncaster Rovers|DON|d9262e|ffffff|Eco-Power Stadium|15231|59
Huddersfield Town|HUD|3f80d9|ffffff|Accu Stadium|24121|63
Leicester City|LEI|2453c4|ffffff|King Power Stadium|32262|69
Leyton Orient|LEY|d6232f|ffffff|Brisbane Road|9271|60
Luton Town|LUT|f0802c|1c2a4e|Kenilworth Road|12056|64
Mansfield Town|MAN|f3b52f|2348a5|Field Mill|9186|60
Milton Keynes Dons|MKD|f3f5f8|17191e|Stadium MK|30500|60
Notts County|NTC|f2f3f6|17191e|Meadow Lane|19841|59
Oxford United|OXF|f4d93a|1c2d60|Kassam Stadium|12500|64
Peterborough United|PET|2b5fc9|ffffff|London Road|15314|61
Plymouth Argyle|PLY|1e6b45|ffffff|Home Park|17900|61
Reading|REA|2d58be|ffffff|Select Car Leasing Stadium|24161|62
Sheffield Wednesday|SHW|2a5dcc|ffffff|Hillsborough|39732|62
Stevenage|STE|d62431|ffffff|Lamex Stadium|7800|60
Stockport County|STO|2758be|ffffff|Edgeley Park|10852|62
Wigan Athletic|WIG|2a5fd0|ffffff|Brick Community Stadium|25138|60
Wycombe Wanderers|WYC|8ec7e8|1c2c58|Adams Park|9558|61`,
  'eng',
)
export const leagueTwo = row(
  `Accrington Stanley|ACC|d9232d|ffffff|Wham Stadium|5450|52
Barnet|BAT|f2933a|17191e|The Hive|6500|53
Bristol Rovers|BRR|2f62cc|ffffff|Memorial Stadium|12300|55
Cheltenham Town|CHT|d8242e|ffffff|Whaddon Road|7066|52
Chesterfield|CHF|2a55b8|ffffff|SMH Group Stadium|10504|56
Colchester United|COL|2c62c9|ffffff|JobServe Community Stadium|10105|54
Crawley Town|CRA|d82430|ffffff|Broadfield Stadium|6134|53
Crewe Alexandra|CRE|d8232f|ffffff|Mornflake Stadium|10153|54
Exeter City|EXE|d9242e|ffffff|St James Park|8696|56
Fleetwood Town|FLE|d8222e|ffffff|Highbury Stadium|5327|54
Gillingham|GIL|2a58c0|ffffff|Priestfield|11582|54
Grimsby Town|GRI|22242a|ffffff|Blundell Park|9052|55
Newport County|NEP|f3ad32|17191e|Rodney Parade|7850|51
Northampton Town|NOH|8a2338|ffffff|Sixfields|8200|55
Oldham Athletic|OLD|2d5ac0|ffffff|Boundary Park|13513|54
Port Vale|PTV|f1f3f7|17191e|Vale Park|15036|56
Rochdale|ROC|2b55ba|17191e|Spotland|10249|53
Rotherham United|ROT|d8222f|ffffff|New York Stadium|12021|57
Salford City|SAL|d7212e|ffffff|Moor Lane|5106|56
Shrewsbury Town|SHR|2d55b5|f4bc36|Croud Meadow|9875|53
Swindon Town|SWI|d9212d|ffffff|County Ground|15728|56
Tranmere Rovers|TRA|f2f4f8|2a55bd|Prenton Park|16567|52
Walsall|WAL|d7222e|ffffff|Bescot Stadium|11300|55
York City|YOR|d8242f|1c2c58|LNER Community Stadium|8500|54`,
  'eng',
)
// Not simulated as a league. Two clubs a year replace the sides relegated from League Two.
export const nonLeague = row(
  `Aldershot Town|ALD|d8232e|2a55bd|Recreation Ground|7100|47
Altrincham|ALT|d9242e|ffffff|Moss Lane|7873|48
Barrow|BRW|2a57bd|ffffff|Holker Street|5045|50
Boreham Wood|BOR|f2f4f8|17191e|Meadow Park|4500|47
Carlisle United|CAL|2a58bf|ffffff|Brunton Park|17949|50
Eastleigh|EAS|2b57bd|ffffff|Silverlake Stadium|5250|46
FC Halifax Town|HAL|2a55b9|ffffff|The Shay|10400|47
Forest Green Rovers|FGR|5cc13a|17191e|New Lawn|5147|49
Harrogate Town|HAR|f3cf2c|17191e|Wetherby Road|5000|49
Kidderminster Harriers|KID|d8222d|ffffff|Aggborough|6238|46
Scunthorpe United|SCU|7a2440|8ec7ea|Glanford Park|9088|48
Southend United|SOE|243f8c|ffffff|Roots Hall|12392|48
Sutton United|SUT|f4b22d|7a2b2b|Gander Green Lane|5032|46
Wealdstone|WEA|2c58c0|ffffff|Grosvenor Vale|4085|45
Woking|WOK|d8232e|ffffff|Kingfield|6036|46
Yeovil Town|YEO|1e7a45|ffffff|Huish Park|9565|47
Boston United|BSU|f3b22d|17191e|Boston Community Stadium|5000|46
Brackley Town|BKT|d8222e|ffffff|St James Park|3500|44
Braintree Town|BRT|f28a2c|2a55b9|Cressing Road|4222|44
Dagenham & Redbridge|DAG|d8222e|2a55b9|Victoria Road|6078|45
Ebbsfleet United|EBB|d8222e|ffffff|Stonebridge Road|4769|44
AFC Fylde|FYL|f3f5f8|2a55b9|Mill Farm|6000|44
Gateshead|GAT|f1f3f7|17191e|Gateshead Stadium|11800|46
Hartlepool United|HPL|2a55b9|ffffff|Victoria Park|7856|47
Maidenhead United|MAI|17191e|f1f3f7|York Road|4000|44
Maidstone United|MDS|f3a92d|17191e|Gallagher Stadium|4200|43
Morecambe|MOR|d8222e|ffffff|Mazuma Stadium|6476|47
Solihull Moors|SOL|f3d72d|2a55b9|Damson Park|5500|45
Tamworth|TAM|d8222e|17191e|The Lamb Ground|4065|44
Truro City|TRU|22242a|d8222e|Truro City Stadium|3600|43
Chester|CSR|2a55b9|ffffff|Deva Stadium|6500|43
Darlington|DAR|17191e|f1f3f7|Blackwell Meadows|3300|42`,
  'eng',
)
export const spain = row(
  `Alavés|ALA|2b5fc4|ffffff|Mendizorrotza|19840|73
Athletic Club|ATH|d8222e|ffffff|San Mamés|53289|80
Atlético Madrid|ATM|d0212f|ffffff|Metropolitano|70692|84
Barcelona|BAR|a3123f|1d3f8f|Camp Nou|99354|88
Celta Vigo|CEL|8cc6ea|ffffff|Balaídos|29000|77
Deportivo|DEP|2d63cb|ffffff|Riazor|32490|72
Elche|ELC|1f8a4c|ffffff|Martínez Valero|31388|72
Espanyol|ESP|2b63cc|ffffff|RCDE Stadium|40000|75
Getafe|GET|2b5bc0|ffffff|Coliseum|16500|74
Levante|LEV|2a4fae|b5203c|Ciutat de València|26354|72
Málaga|MLG|74b6e8|ffffff|La Rosaleda|30044|71
Osasuna|OSA|c71f2e|1b2747|El Sadar|23576|75
Racing Santander|RAC|1f7a4a|ffffff|El Sardinero|22222|71
Rayo Vallecano|RAY|f2f4f8|d8222e|Vallecas|14708|75
Real Betis|BET|1f9a55|ffffff|Benito Villamarín|60721|80
Real Madrid|RMA|f3f5fa|c9a34a|Santiago Bernabéu|83186|89
Real Sociedad|RSO|2a5fc8|ffffff|Reale Arena|39500|78
Sevilla|SEV|f1f3f7|d3202d|Ramón Sánchez-Pizjuán|42714|76
Valencia|VAL|f3f4f7|17191e|Mestalla|49430|75
Villarreal|VIL|f7dc2d|24509f|La Cerámica|23500|81`,
  'esp',
)
export const germany = row(
  `Augsburg|FCA|d02a34|1d7a4c|WWK Arena|30660|74
Bayer Leverkusen|B04|d8222e|17191e|BayArena|30210|82
Bayern Munich|FCB|d81f30|ffffff|Allianz Arena|75024|89
Borussia Dortmund|BVB|f8df2a|17191e|Westfalenstadion|81365|83
Borussia Mönchengladbach|BMG|f2f4f8|17191e|Borussia-Park|54042|75
Eintracht Frankfurt|SGE|24262c|d8222e|Deutsche Bank Park|58000|79
Elversberg|ELV|24262c|ffffff|Waldstadion|10000|69
Freiburg|SCF|d2212d|17191e|Europa-Park Stadion|34700|77
Hamburg|HSV|2a5bc4|ffffff|Volksparkstadion|57000|73
Hoffenheim|TSG|2b5cc2|ffffff|PreZero Arena|30150|77
Köln|KOE|d9222d|ffffff|RheinEnergieStadion|49698|74
Mainz|M05|d8222f|ffffff|Mewa Arena|33305|75
Paderborn|SCP|2a56b2|17191e|Home Deluxe Arena|15000|69
RB Leipzig|RBL|f2f4f8|d8222e|Red Bull Arena|47069|82
Schalke 04|S04|2456b8|ffffff|Veltins-Arena|62271|72
Stuttgart|VFB|f2f4f8|d3212e|MHPArena|60058|80
Union Berlin|FCU|d8232e|f4cf3a|Alte Försterei|22012|74
Werder Bremen|SVW|1f8f57|ffffff|Weserstadion|42100|75`,
  'ger',
)
export const italy = row(
  `Atalanta|ATA|2456b5|17191e|Gewiss Stadium|24950|81
Bologna|BOL|a6202f|1c2d5c|Renato Dall'Ara|36462|78
Cagliari|CAG|a7212f|1c2f60|Unipol Domus|16416|73
Como|COM|2a5fc6|ffffff|Giuseppe Sinigaglia|13602|80
Fiorentina|FIO|6a3fb0|ffffff|Artemio Franchi|43147|77
Frosinone|FRO|f5d52e|2a55b8|Benito Stirpe|16227|70
Genoa|GEN|a8202e|1c2f63|Luigi Ferraris|33205|74
Inter Milan|INT|2050b8|17191e|San Siro|75817|87
Juventus|JUV|f1f3f7|17191e|Allianz Stadium|41507|82
Lazio|LAZ|8fcaee|ffffff|Stadio Olimpico|70634|78
Lecce|LEC|f3cf2d|d8222e|Via del Mare|31533|71
AC Milan|MIL|d3202d|17191e|San Siro|75817|83
Monza|MON|d8212e|ffffff|U-Power Stadium|17102|70
Napoli|NAP|4aa3e6|ffffff|Diego Armando Maradona|54726|85
Parma|PAR|f3f5f8|17191e|Ennio Tardini|22352|73
Roma|ROM|96202f|f2b33a|Stadio Olimpico|70634|82
Sassuolo|SAS|1f8f55|17191e|Mapei Stadium|21525|74
Torino|TOR|85242f|ffffff|Olimpico Grande Torino|27958|74
Udinese|UDI|f1f3f7|17191e|Bluenergy Stadium|25144|74
Venezia|VEN|f0822d|1f7a4c|Pier Luigi Penzo|11150|71`,
  'ita',
)
export const france = row(
  `Angers|ANG|22242a|ffffff|Raymond Kopa|18752|70
Auxerre|AUX|f2f4f8|2a56b8|Abbé-Deschamps|18541|71
Brest|BRS|d8222e|ffffff|Francis-Le Blé|15931|74
Le Havre|HAC|8ec6ea|1c2c58|Stade Océane|25178|70
Le Mans|LEM|d6242f|f5cf35|Marie-Marvingt|25064|67
Lens|LEN|d8222e|f5d02f|Bollaert-Delelis|38223|79
Lille|LIL|d6222e|1c2c58|Pierre-Mauroy|50186|79
Lorient|LOR|f08a2c|17191e|Moustoir|18890|72
Lyon|LYO|f2f4f8|2551b4|Groupama Stadium|59186|79
Marseille|MAR|f2f5f9|45a4dd|Vélodrome|67394|81
Monaco|ASM|d8222e|ffffff|Louis II|18523|80
Nice|NIC|d2212e|17191e|Allianz Riviera|36178|76
Paris FC|PFC|1f3f85|ffffff|Stade Jean-Bouin|20000|74
Paris Saint-Germain|PSG|1c2c66|d8222e|Parc des Princes|47929|89
Rennes|REN|d8222e|17191e|Roazhon Park|29778|78
Strasbourg|RCS|2f74d0|ffffff|Stade de la Meinau|26109|78
Toulouse|TFC|6a42b0|ffffff|Stadium de Toulouse|33150|74
Troyes|TRO|2a5cc4|ffffff|Stade de l'Aube|20400|68`,
  'fra',
)
// Clubs that replace relegated sides in leagues without a simulated second tier.
export const feeders = {
  'esp-1': row(
    `Almería|ALM|d8222e|ffffff|UD Almería Stadium|15274|69
Girona|GIR|d6222e|ffffff|Montilivi|14624|71
Las Palmas|LPA|f6d52e|2a5cc0|Gran Canaria|32400|69
Leganés|LEG|2a5cc0|ffffff|Butarque|12454|68
Mallorca|MLL|d3212d|17191e|Son Moix|23142|71
Real Oviedo|OVI|2a5bc2|ffffff|Carlos Tartiere|30500|69
Real Valladolid|VLD|6b45ad|ffffff|José Zorrilla|27618|68
Sporting Gijón|SPG|d8222e|ffffff|El Molinón|29029|67`,
    'esp',
  ),
  'ger-1': row(
    `Darmstadt|D98|2a58b6|ffffff|Merck-Stadion|17810|68
Fortuna Düsseldorf|F95|d8222e|ffffff|Merkur Spiel-Arena|54600|68
Hannover 96|H96|1f7d4a|17191e|Heinz von Heiden Arena|49000|68
Heidenheim|HDH|d2222e|2a55b0|Voith-Arena|15000|69
Hertha BSC|BSC|2a5bc6|ffffff|Olympiastadion|74475|69
Kaiserslautern|FCK|c9202d|ffffff|Fritz-Walter-Stadion|49327|68
St. Pauli|STP|6b4a35|ffffff|Millerntor|29546|70
Wolfsburg|WOB|5cb531|ffffff|Volkswagen Arena|30000|72`,
    'ger',
  ),
  'ita-1': row(
    `Bari|BAI|f1f3f7|d8222e|San Nicola|58270|67
Cremonese|CRE|a8242f|9aa0aa|Giovanni Zini|15191|69
Empoli|EMP|2a5cc2|ffffff|Carlo Castellani|16284|68
Hellas Verona|VER|f5d12e|24469a|Marcantonio Bentegodi|39211|70
Palermo|PAL|f0a6c0|17191e|Renzo Barbera|36365|69
Pisa|PIS|22242a|2a5cc0|Arena Garibaldi|12508|69
Sampdoria|SAM|2a5cc4|ffffff|Luigi Ferraris|33205|67
Spezia|SPE|f1f3f7|17191e|Alberto Picco|11466|68`,
    'ita',
  ),
  'fra-1': row(
    `Clermont|CLE|d8222e|2a55b0|Gabriel Montpied|11980|66
Guingamp|GUI|d8222e|17191e|Roudourou|18378|65
Metz|MET|85242f|ffffff|Saint-Symphorien|28786|68
Montpellier|MPL|24407f|f08a2c|La Mosson|32900|67
Nantes|NAN|f6dc2d|1f7d4a|La Beaujoire|35322|70
Reims|REI|d8222e|ffffff|Auguste-Delaune|21029|69
Saint-Étienne|STE|1f8f4d|ffffff|Geoffroy-Guichard|41965|69`,
    'fra',
  ),
}
// Other European clubs used by continental competitions. Field after strength in the name is the country code.
const euro = `Porto|FCP|2a5cc4|ffffff|Estádio do Dragão|50033|81|por
Sporting CP|SCP|1f8a4d|ffffff|José Alvalade|50095|82|por
Benfica|SLB|d8212e|ffffff|Estádio da Luz|68100|82|por
Braga|SCB|c9202d|ffffff|Municipal de Braga|30286|76|por
Vitória Guimarães|VSC|f1f3f7|17191e|D. Afonso Henriques|30000|71|por
Torreense|TRE|2456b4|d8222e|Manuel Marques|2431|65|por
Ajax|AJA|d8212e|ffffff|Johan Cruijff Arena|55865|77|ned
PSV Eindhoven|PSV|d8212e|ffffff|Philips Stadion|35000|80|ned
Feyenoord|FEY|d8222e|17191e|De Kuip|47500|78|ned
AZ Alkmaar|AZ|d8222e|ffffff|AFAS Stadion|19478|75|ned
NEC Nijmegen|NEC|d3212e|1f7d4a|Goffertstadion|12500|71|ned
Twente|TWE|d8222e|ffffff|Grolsch Veste|30205|74|ned
Club Brugge|BRU|2a55b8|17191e|Jan Breydel|29062|78|bel
Union Saint-Gilloise|USG|f5d62e|2a55b0|Joseph Marien|9400|77|bel
Anderlecht|AND|63399f|ffffff|Lotto Park|22500|73|bel
Genk|GNK|2a5cc4|ffffff|Cegeka Arena|23718|74|bel
Galatasaray|GAL|a3202f|f6b52e|Rams Park|52280|81|tur
Fenerbahçe|FEN|f5d82e|1c2f63|Şükrü Saracoğlu|47834|80|tur
Beşiktaş|BJK|22242a|ffffff|Tüpraş Stadyumu|42590|77|tur
Trabzonspor|TRB|7d2340|5fb1e2|Papara Park|40782|75|tur
Celtic|CEL|1f8f50|ffffff|Celtic Park|60411|74|sco
Rangers|RAN|2453bb|ffffff|Ibrox|50817|73|sco
Hearts|HEA|85213a|ffffff|Tynecastle|19852|70|sco
Slavia Prague|SLA|d8222e|ffffff|Fortuna Arena|19370|76|cze
Sparta Prague|SPA|9c202e|ffffff|Letná|18944|74|cze
Viktoria Plzeň|PLZ|d8222e|2a55b0|Doosan Arena|11700|72|cze
Shakhtar Donetsk|SHK|f0822d|17191e|Arena Lviv|34915|76|ukr
Dynamo Kyiv|DYK|f1f3f7|2a5cc4|Olimpiyskiy|70050|72|ukr
AEK Athens|AEK|f5d02e|17191e|OPAP Arena|32500|75|gre
Olympiacos|OLY|d8212e|ffffff|Karaiskakis|33334|78|gre
PAOK|PAO|22242a|ffffff|Toumba|28703|75|gre
Panathinaikos|PNT|1f8a4d|ffffff|Apostolos Nikolaidis|16003|74|gre
OFI Crete|OFI|22242a|ffffff|Pankritio|26240|67|gre
Red Bull Salzburg|RBS|f1f3f7|d8222e|Red Bull Arena|30188|75|aut
Sturm Graz|STU|22242a|ffffff|Merkur Arena|15400|72|aut
LASK|LAS|22242a|ffffff|Raiffeisen Arena|19080|70|aut
Rapid Wien|RAP|1f8a4d|ffffff|Allianz Stadion|28345|70|aut
Bodø/Glimt|BOD|f6d92e|17191e|Aspmyra|8270|77|nor
Viking|VIK|24407f|ffffff|SR-Bank Arena|15900|71|nor
Lillestrøm|LSK|f5d42e|17191e|Åråsen|10540|68|nor
Copenhagen|FCK|f1f3f7|2a5cc4|Parken|38065|74|den
Midtjylland|FCM|22242a|d8222e|MCH Arena|11432|75|den
Brøndby|BIF|f5d72e|24469a|Brøndby Stadion|28000|70|den
Malmö FF|MFF|8ec7ea|ffffff|Eleda Stadion|22500|71|swe
Basel|BAS|d3212e|2a4aa0|St. Jakob-Park|37994|72|sui
Young Boys|YB|f6d62e|17191e|Wankdorf|31783|72|sui
Dinamo Zagreb|DIN|2a5bc4|ffffff|Maksimir|35123|74|cro
Hajduk Split|HAJ|f1f3f7|24469a|Poljud|33987|70|cro
Red Star Belgrade|CZV|d8222e|ffffff|Rajko Mitić|51755|74|srb
Partizan|PRT|22242a|ffffff|Partizan Stadium|29775|70|srb
Ferencváros|FTC|1f8a4d|ffffff|Groupama Aréna|22000|74|hun
Slovan Bratislava|SLO|6cb5e6|ffffff|Tehelné pole|22500|69|svk
Lech Poznań|LPO|2a5bc4|ffffff|Enea Stadion|42837|71|pol
Legia Warsaw|LEG|f1f3f7|1f7d4a|Stadion Wojska Polskiego|31006|71|pol
Jagiellonia Białystok|JAG|f5d42e|d8222e|Chorten Arena|22432|70|pol
Qarabağ|QAR|22242a|ffffff|Tofiq Bahramov|31200|72|aze
Sabah|SAB|2a5cc0|ffffff|Bank Respublika Arena|13000|67|aze
Levski Sofia|LEV|2a5bc4|ffffff|Georgi Asparuhov|25000|69|bul
Ludogorets|LUD|1f7d4a|ffffff|Huvepharma Arena|10422|71|bul
Celje|CLJ|f5d62e|2a55b0|Stadion Z'dežele|13059|68|svn
Omonia Nicosia|OMO|1f8a4d|ffffff|GSP Stadium|22859|69|cyp
Pafos|PAF|2a5bc0|ffffff|Stelios Kyriakides|9394|70|cyp
Hapoel Be'er Sheva|HBS|d8222e|ffffff|Turner Stadium|16126|68|isr
Maccabi Tel Aviv|MTA|f5d82e|24469a|Bloomfield Stadium|29150|69|isr
Ararat-Armenia|ARA|2a5bc0|f0822d|Republican Stadium|14403|64|arm
FCSB|FSB|d3212e|24469a|Arena Națională|55634|70|rou
CFR Cluj|CFR|85213a|ffffff|Dr. Constantin Rădulescu|22198|68|rou
Shamrock Rovers|SHM|1f8a4d|ffffff|Tallaght Stadium|10547|62|irl
Lugano|LUG|22242a|ffffff|AIL Arena|8000|70|sui
Thun|THU|d8222e|ffffff|Stockhorn Arena|10014|68|sui
Sint-Truiden|STV|f5d42e|2a55b9|Stayen|14600|70|bel
Gent|GNT|2a55b9|ffffff|Planet Group Arena|20000|73|bel
Nordsjælland|FCN|d8222e|f5d42e|Right to Dream Park|10300|70|den
AGF|AGF|f1f3f7|2a55b9|Vejlby Stadion|19900|70|den
Universitatea Craiova|UCV|2a55b9|ffffff|Ion Oblemenco|30983|68|rou
Brann|BRN|d8222e|ffffff|Brann Stadion|16750|70|nor
Jablonec|JAB|1f8a4d|ffffff|Stadion Střelnice|6108|68|cze
Egnatia|EGN|2a55b9|ffffff|Arena Egnatia|4000|61|alb
CSKA Sofia|CSK|d8222e|ffffff|Balgarska Armia|22995|68|bul
Mjällby AIF|MJA|f5d42e|17191e|Strandvallen|6500|69|swe
Riga FC|RIG|2a55b9|ffffff|Skonto Stadium|8087|64|lva
Kairat|KAI|f5d42e|17191e|Central Stadium|23804|66|kaz
Iberia 1999|IBE|f28a2c|17191e|Mikheil Meskhi|27223|63|geo
Inter Club d'Escaldes|ICE|2a55b9|17191e|Nou Estadi Encamp|1500|54|and
Borac Banja Luka|BBL|d8222e|2a55b9|Gradski Stadion|10030|64|bih
Kauno Žalgiris|KZA|1f8a4d|ffffff|Darius and Girėnas|15315|61|ltu
Lincoln Red Imps|LRI|d8222e|17191e|Europa Point|5000|57|gib
KuPS|KUP|f5d42e|17191e|Väre Areena|5000|64|fin`
export const europe = euro.split('\n').map((line) => {
  const parts = line.split('|'),
    nation = parts.pop()
  return { ...row(parts.join('|'), 'eu')[0], nation }
})
