# Career data: sources and what is estimated

Data date: **24 December 2026** for the Premier League and **25 December 2026** for all other squads. The game never fetches updates.

## What is real, estimated or generated

| Data | Status |
| --- | --- |
| 20 Premier League clubs, 591 players, 380 fixtures | From the Premier League squad pages and the Fantasy Premier League feed. It also holds the real results of rounds 1–11, which only careers begun before 27 December 2026 at round 12 still show |
| Birth dates, nationalities and short names of those players | From the Fantasy Premier League feed. 18 birth dates and 7 nationalities were missing and are filled in with estimates |
| Playing positions | Specific positions assigned by Touchline. 35 are inferred and flagged |
| **Player attributes, ability and potential** | **Touchline estimates** from public indicators such as price, minutes and form. Not licensed ratings |
| Income, wages, transfer budgets | **Researched per club** for all 96 clubs of the five big leagues, the Championship and the second divisions, see [below](#club-finances-and-facilities). Partly published figures, partly estimates |
| Training grounds, academies, medical centres | Touchline estimates from known training grounds, English academy categories and the CIES academy studies |
| Fixture lists 2026/27 of the five big leagues | **Real.** Kick-off times that were not fixed yet are filled in |
| Club strength, capacity outside the Premier League, colours | Estimates or rounded public facts |
| National team strength | Estimate. Not the FIFA ranking |
| Nationality | From the feed. It is **not** verified eligibility to play for that country |
| Squads, shirt numbers, loans and managers outside the Premier League | **Real.** Read from the club articles on Wikipedia. Each article is as current as its last editor made it |
| Birth dates, heights, positions and caps of those players | From their own articles. Missing birth dates are estimated and flagged `birth`. Broad positions such as "defender" are made specific by Touchline. Further positions come from the fact box and the opening text of the article. About 100 versatile players are set by hand in `tools/squads/stars.mjs` |
| **Attributes and ability of those players** | **Touchline estimates** from club level, playing time, earlier clubs and caps. About 400 well-known players are set by hand in `tools/squads/stars.mjs` |
| National squads | The latest call-ups on Wikipedia, plus every player of that nationality in the game |
| A few small clubs without a squad list, and countries short of players | Generated people with invented names, flagged `generated` |
| Academy players, backroom staff, single players' contracts, injuries | Fictional. A player's wage is his estimated market wage, scaled so that his club's wage bill matches the researched one |
| Player career history before the save starts | Not available. The game shows an em dash and never invents it |

## Pages used

| Topic | Source | Confidence |
| --- | --- | --- |
| Player feed | https://fantasy.premierleague.com/api/bootstrap-static/ | Direct |
| Club squads, managers and grounds | https://en.wikipedia.org/ articles listed in `tools/squads/pages.mjs`, text under CC BY-SA 4.0 | Public pages, edited by volunteers |
| Badges of 118 clubs outside the Premier League | https://commons.wikimedia.org/, chosen in `tools/squads/badges.mjs`, see [BADGES.md](BADGES.md) | Each picture checked by eye. Photographs, old versions, flags and wordmarks were left out |
| Player photographs | https://commons.wikimedia.org/, one file per player, listed in `career/data/photos.js` | Matched through each player's article |
| Player facts and national squads | The linked articles, read through https://en.wikipedia.org/w/api.php | Public pages, edited by volunteers |
| Fixtures and scores used for checking | ESPN scoreboard data through a football connector | Direct |
| League One and EFL members, 2026/27 | https://en.wikipedia.org/wiki/2026%E2%80%9327_EFL_League_One and https://en.wikipedia.org/wiki/2026%E2%80%9327_English_Football_League | Public page |
| Championship play-offs expand to six clubs from 2026/27 | https://www.skysports.com/football/news/12040/13515549/championship-play-offs-efl-confirms-expansion-from-four-to-six-teams-from-2026-27-season-onwards and https://africa.espn.com/football/story/_/id/48109150/efl-championship-playoffs-expand-six-teams | Expansion confirmed. **The pairings 5th v 8th and 6th v 7th are an assumption** |
| Conference League field and dates, 2026/27 | https://en.wikipedia.org/wiki/2026%E2%80%9327_UEFA_Conference_League and https://www.uefa.com/uefaconferenceleague/news/02a6-20d57d15f093-a90cf54c928f-1000--202627-conference-league-teams-dates-draws-format-final/ | **Unverified.** Read from a summary, and the first matchday had conflicting dates |

## Club finances and facilities

The figures are in `career/data/finance.js`, in millions of euros a year.

| What | Source |
| --- | --- |
| Commercial and match-day income of the 20 richest clubs | [Deloitte Football Money League 2026](https://en.wikipedia.org/wiki/Deloitte_Football_Money_League), season 2024/25 |
| Player wages, England, Spain, Germany, France | Capology figures published by Planet Football on [28 August](https://www.planetfootball.com/stats-tables/every-club-europe-ranked-2026-27-wage-bill) and [7 September 2026](https://www.planetfootball.com/premier-league/premier-league-wage-bills-2026-27-ranking) |
| Player wages, Italy | [Calcio e Finanza, 7 September 2026](https://www.calcioefinanza.it/2026/09/07/stipendi-serie-a-2026-2027-inter-juve-milan-monte-ingaggi/) |
| Room in the wage budget, Spain | LaLiga's squad cost limits, [Calcio e Finanza, 11 September 2026](https://www.calcioefinanza.it/2026/09/11/liga-costo-rose-limite-barcellona-real-madrid/) |
| Income, Italy | [Calcio e Finanza, 2 February 2026](https://www.calcioefinanza.it/2026/02/02/serie-a-classifica-ricavi-2024-2025-inter-juventus-milan/) |
| Income and staff costs, Germany | DFL key figures for the [Bundesliga](https://media.bundesliga-gruppe.de/sites/2/2025/07/clubs-der-bundesliga-2025-2026-geschaeftsjahresende-2024.pdf) and [2. Bundesliga](https://media.bundesliga-gruppe.de/sites/2/2025/07/clubs-der-2-bundesliga-2025-2026-geschaeftsjahresende-2024.pdf) |
| Budgets, France | [90min](https://www.90min.com/fr/psg-om-ol-le-classement-des-budgets-des-clubs-de-ligue-1-pour-la-saison-2025-2026) and [Planète Grandes Écoles](https://www.planetegrandesecoles.com/budgets-clubs-ligue-1-2025), 2025/26. They disagree on several clubs |
| Transfer spending in summer 2026 | [Planet Football](https://www.planetfootball.com/latest/worldwide-net-spend-table-2026-27-ranked), [Football Whispers](https://footballwhispers.com/blog/premier-league-net-spend-table), [El Gol Digital](https://www.elgoldigital.com/futbol/real-madrid-cf/gasto-fichajes-laliga-2026-27-veinte-clubes/) |
| Championship | League totals from [Deloitte](https://www.deloitte.com/uk/en/services/financial-advisory/research/annual-review-of-football-finance-football-league-clubs.html), split by estimate |

Estimated: commercial and match-day income of the other clubs, television shares, transfer budgets as a "normal" season, all facility levels, and everything below the Championship. The published wage bills of six promoted clubs look too low, because they were probably not yet updated. The game never starts a club below a quarter of its income.

The fixture lists come from [openfootball](https://github.com/openfootball/football.json) (public domain). `tools/fixtures/build.mjs` turns them into `career/data/fixtures.js`. Results are not used.

## Rights

This copy leaves out the Premier League badges, the league logo and the player photographs that are not free to use. These points remain, above all if you want to sell the game or advertise with it:

- Club and competition names are trademarks. The 118 badges in `public/badges` have a free copyright licence but are still trademarks. [BADGES.md](BADGES.md) lists every file, author and licence
- Player photographs. They have free copyright licences, but people keep their own rights to their image, above all in advertising. Keep the credit on each player's profile
- Player names and likenesses. This now covers about 13,000 real people
- Facts taken from Wikipedia. Keep the credit in the main menu and in Settings
- Fixture and player feed data. The Fantasy Premier League feed has its own terms of use
- The Emirates Stadium photograph is by Ed g2s, CC BY-SA 3.0. The credit appears on Home and in the main menu and must stay

Clubs without a free badge, including all 20 in the Premier League, use a neutral shield in their colours. Players without a free photograph use initials.

## Player photographs

All photographs come from Wikimedia Commons. `tools/squads/photos.mjs` takes the picture in a player's own Wikipedia article, and only if Commons offers it in the public domain or under CC0, CC BY or CC BY-SA. For players without a usable picture there, `tools/squads/photos-more.mjs` looks in the player's own category on Commons, which has to carry his year of birth. The game shows a small crop around the face. The photographer, licence and original file are named at the bottom of the player's profile, and the crops of CC BY-SA pictures stay under that licence.

The pictures were matched by article, not by looking at the person, so a mistake in an article would carry over. Pictures without one clear face are left out.

## Updating the data

**All squads outside the Premier League:** run `npm run squads` in `game/`. It needs a connection and takes about 25 minutes, because Wikipedia limits how fast a script may read. It rewrites `tools/squads/source.json` and `career/data/world.js`. To change ratings only, edit `tools/squads/stars.mjs` and run `node ../tools/squads/build.mjs`, which takes a second.

**The Premier League:** edit `career/data/england.json`, run `npm test`, then start a **new** career. Existing careers keep the data they started with.

Other countries are plain rows in `career/data/clubs.js`, `leagues.js` and `nations.js`.
