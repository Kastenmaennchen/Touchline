# Career mode: status and guide

[Front page](../README.md) · [Data sources and rights](../game/SOURCES-CAREER.md)

Career mode is playable over many seasons, for a club, a country or both. A short demo match sits next to it in the main menu.

## Play it

Open [game/Touchline-Career.html](../game/Touchline-Career.html) in a modern browser. It needs no connection or installation. Careers are saved in that browser. Use **Settings → Export to a file** for a backup, or to move a career to another computer. Played through `npm run dev`, every career is also kept as a file, see [backup files](#backup-files). If the browser blocks storage for local files, the menu says so and export is the only way to keep a career.

To work on the code, install Node.js 22.12 or newer:

```sh
cd game
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | All rule, engine, save and full-season tests |
| `npm run offline` | Rebuilds `dist/` and `Touchline-Career.html` |
| `npm run squads` | Reads every other squad again from Wikipedia and rebuilds them |
| `npm run photos` | Fetches free player photos from Wikimedia Commons after `npm run squads`. Needs a Mac with Apple's command line tools for the cropping |
| `npm run badges` | Fetches the checked club badges from Wikimedia Commons |

The first build needs `npm ci`. `npm run offline` writes the whole game into one file.

### Backup files

A browser can lose its storage, and the careers with it. While the game runs through `npm run dev`, it therefore also writes every career to `Career-Backups/`, next to `game/`.

- Each save updates the file of the day. Every career keeps one file for each day it is played, up to 10. A career takes 1 to 2 MB per file.
- Going back to an older state starts a new file, so the newer one is not lost.
- A career that has files but is missing from the browser appears in the main menu with **Bring back**. **Backups** lists all files.
- Deleting a career in the game keeps its files and marks the folder as deleted. Delete the folder yourself to free the space.
- **Import a file** also reads these files, on any computer and in the web version.
- The folder is ignored by Git, because the files contain your name as the manager. They are on the same disk as the game, so they do not replace a real backup.

The web version and `Touchline-Career.html` have no server behind them and save in the browser only. Another place for the files can be set with the environment variable `TOUCHLINE_BACKUPS`.

## What works

| Area | Implemented |
| --- | --- |
| Start | Fresh season on 1 July 2026, or any matchday of your league. Everything before that matchday is simulated: tables, cups, Europe, internationals, player statistics, injuries and development. Your own league uses the full match engine if it is English, all other matches the quick model. Nobody changes clubs and no manager is replaced before the career begins, not even in January. The board allows for the position you inherit. Any club in 8 leagues, any of 148 countries (matchdays follow the Premier League), or both |
| Squads | Real squads, managers, shirt numbers and loans for nearly every club in the game, and real call-ups for the national teams. An older career can switch to them during its first season, in Settings |
| Attributes | All 28 attributes and the overall ability are shown as numbers for every player, in profiles, squad lists, club pages, the tactics editor and during matches. Potential stays a range until a player is scouted |
| Photos | 5,386 player photos from Wikimedia Commons. The credit is on each profile. Everyone else shows initials |
| Club finances | All 96 clubs of the five big leagues, the Championship and the second divisions have their own income, wage bill, transfer budget, owners and facility levels, researched in December 2026. Income, running costs and owner support are set so that a club can afford its normal spending. Success, relegation, parachute payments and European prize money change it from season to season. Every club's figures are on its page |
| Five big leagues | Premier League, La Liga, Serie A, Bundesliga and Ligue 1 are treated alike: real 2026/27 fixture lists, full match engine, national cup, super cup from the second season, European places for cup winners. England's lower divisions use the quick model unless you manage there |
| Money | Shown and typed in euros. Amounts are stored in pounds and converted at a fixed €1.15 to £1 (`EURO` in `core/util.js`), an assumption that never changes during a career. Messages in older careers are converted when they are opened |
| Positions | A third of the players know two to five positions. Profiles show a pitch with the ability in each one, the tactics board colours the slots that suit the selected player, and line-ups, substitutions, transfer searches and scouting all use them. Playing a position he knows costs a player 4% of his ability. Covering a related one costs about 7% to 18% |
| Match engine | Every pass, duel and shot is simulated from attributes, tactics, condition, morale and familiarity. Watching, speeding up, skipping and instant results give the same match |
| Player movement | Every player has his own acceleration and a top speed from his Pace. Without the ball they run in behind, overlap, come short, arrive late in the box and change places. Defenders track runners and press. `core/motion.js` adds this to the picture only, the result never depends on it |
| Freedom of movement | Tactics → Team → Movement, before and during matches, and a quick choice under the pitch. Strict keeps the shape complete: players still run and swap places, but a team-mate covers every gap. Normal lets players read the situation. Free has no fixed shape: players roam up to about a quarter of the pitch and press in packs, while two or three stay back. It changes the match itself, not only the picture. Free suits a team that reads the game better than the opponents and knows its formation, and costs energy. The screen says how well the choice fits. Opponents choose a level too. `core/freedom.js` |
| Ways to defend | Tactics → Team → Defending, before and during matches, and a quick choice under the pitch. Zonal: everyone guards an area. Man to man: everyone follows one opponent, with a spare centre-back when there are fewer strikers than centre-backs, and a lost duel leaves a gap. Hybrid press: the players near the ball press together and mark man to man, the others hold their zones. Man to man depends on marking and pace against the opponents' runners, the hybrid press on knowing the formation and on energy. It changes the match itself. Opponents have their own way, and may press when they are behind late on. Corners and wide free kicks keep their own marking under Set pieces. `core/marking.js` |
| Opponent scout | A member of the coaching staff who reports on every opponent of your club and national team the day before the match. The calendar stops for it, or it goes to the inbox (Settings). He names strengths, weaknesses, players to watch and absentees, each with a number and an answer. He compares the expected eleven with your division. A better scout finds more and errs less. `core/opponent.js` |
| Assistant's match plan | “Pick tactics” on the Tactics page, in the scout's report, in the team news and during a match. He chooses formation, team, roles and all ten instructions from ability, condition, familiarity, favourite roles and the scout's report, and gives a reason for each. During a match he keeps the eleven and looks at the score. Set-piece plans stay as they are. `core/assistant.js` |
| Preferred roles | Every player has a favourite role in each position he knows, and often a second or third that suits him. He plays 2% above his usual level in his favourite, 0.6% above in a role that suits him, 1% below in one he can do and 2.5% below in one that is not his. The order follows from his attributes. About 195 well-known players are set by hand. Shown in Tactics → Roles and on every profile. Opponents use favourite roles too. `core/roles.js`, `data/roles.js` |
| Best XI | “Pick best XI” on the Tactics page, on Home and in the team news before kick-off. The assistant finds the strongest combination for the chosen formation from ability in the position and condition, using the engine's own fatigue rules, and gives a reason for each change. `core/selection.js` |
| Set pieces | Tactics → Set pieces, before and during matches. Takers for each corner side, shooting and crossing free kicks and penalties, delivery, players forward, marking, and a job for every player on a board. The preview uses the engine's own chances. Opponents have plans too, and send more men forward when they chase a goal. `core/setpieces.js` |
| Scenes | The match names what is happening: attack, dangerous attack, counter-attack, corner, free kick and so on. A list shows every scene with its outcome. Corners and free kicks near goal are shown in full in Key moments and Extended, and this can be changed there or in Settings. `core/scenes.js` |
| During a match | Substitutions with windows, tactics, shouts, team talks, assistant rules, opposition changes, injuries, cards, extra time, penalties, analyst notes based on what happened |
| Club | Training, development and decline, condition, morale, conversations, promises, contracts, transfers, loans, scouting for potential, youth intake, staff, facilities, budgets and ledger |
| Career | Board objectives and confidence, reputation, dismissal, resignations, vacancies and offers, season review, history and records |
| England | Four divisions, promotion, relegation, play-offs, FA Cup, EFL Cup, and the Community Shield from the second season |
| Spain, Italy, Germany, France | La Liga, Serie A, Bundesliga and Ligue 1 with real fixture lists, the Copa del Rey, Coppa Italia, DFB-Pokal and Coupe de France, and four super cups from the second season |
| Continental | Champions, Europa and Conference League with 36-club league phases, the UEFA Super Cup from the second season, champions' competitions in the other five confederations, Club World Cup |
| National teams | Call-ups, breaks, friendlies, Nations League, World Cup with qualifying in all six confederations, and continental championships everywhere except Oceania |
| Saves | Autosave, two older checkpoints, resume in the middle of a match, export and import with checks. A damaged file is refused and never overwrites a career. On your own computer also [backup files](#backup-files) |

## Known gaps and simplifications

**Rules**
- No Community Shield or UEFA Super Cup in the first season.
- There is no division below League Two, or below the top division in Spain, Germany, Italy and France. If your club is relegated from one of these, your job there ends and two other clubs offer you a post.
- One transfer calendar for every league. No 25-man registration, homegrown or work-permit rules.
- No medicals, agents, instalments or release clauses in transfers.
- No German or French relegation play-off. Level teams are not separated by head-to-head results.
- The new Championship play-off pairings are an assumption.
- CONMEBOL qualifying is eight matches. Nations League divisions are reseeded by rating. AFCON and the Gold Cup are held every odd summer. The 2030 World Cup cycle is simplified.

**Simulation**
- Matches in England's lower divisions, between two clubs outside the five big leagues, and national matches you do not manage use a compact goals model instead of the full engine.
- The cups of Spain, Italy, Germany and France begin with the last 32: the top division and the seven or eight leading clubs of the second one. Second divisions outside England are not simulated.
- Over ten seasons the average quality of the Premier League rises by two to three points out of 100.
- Focusing play through the middle is weaker than the other options between equal teams (1.21 against about 1.37 points a game).

**Data**
- Squads outside the Premier League come from Wikipedia and can contain mistakes or be a few weeks old.
- A few small clubs have no squad list and use generated players. 118 clubs have their real badge. All others, including the 20 in the Premier League, use a neutral shield, because there is no current, free version.
- Six in ten players have no photo and show their initials, because there is no free picture with one clear face.
- `Touchline-Career.html` is 20 MB, mostly photos. They use the AVIF format, so a browser from before 2023 may show initials instead.
- All abilities and all finances are estimates or fiction. See [sources and rights](../game/SOURCES-CAREER.md).

**Not built**
- Press conferences, women's football, online play, 3D match view and an in-game database editor.

## Checks behind this status

| Check | Result on 25 and 26 December 2026, unless another date is given |
| --- | --- |
| `npm test` | 114 of 114 pass |
| Backup files, 1 January 2027 | After the browser storage was emptied, the career brought back from its file was identical to the lost one. A folder that refuses writing and a stopped server are both reported, and the missing file is written the next time the menu opens |
| Assistant's plan against the standard tactics, a league season, 10 times each | Arsenal 2.24 points a match instead of 1.87, Everton 1.70 instead of 1.51, Hull City 1.36 instead of 1.09 |
| Favourite roles, one Everton match, 600 times | 2.35 points with favourite roles, 2.03 with the default ones |
| Scout reports, club and country, July to November | One for every match, always the day before |
| Ways to defend, equal teams, 800 matches each | Points a game against Zonal: Man to man 1.32 to 1.42, Hybrid press 1.41 to 1.32. The differences are within chance. Opponents complete 86% of their passes against Zonal and 84% against the other two |
| Ways to defend, unequal teams, 700 matches each | A clear favourite gets 2.27 with Zonal, 2.44 with Man to man and 2.35 with Hybrid press. The underdog gets 0.57, 0.46 and 0.49 |
| Ways to defend on screen | A man-marker is typically 4.4 m from his opponent (circles cannot be drawn closer than 3.4 m) and keeps the same man 96% of the time. Within 12 m of the ball there are 1.7 defenders with Zonal and 2.2 with Hybrid press |
| Movement levels, equal teams that know their formation, 1,100 matches each | Points a game against Normal: Strict 1.34 to 1.35, Free 1.45 to 1.29. Goals in a match between two Strict sides 2.0, two Free sides 2.5 |
| Movement levels, unequal teams, 700 matches each | A clear favourite that knows its formation gets 2.33 with Strict, 2.36 with Normal and 2.56 with Free. An underdog that hardly knows it gets 0.48, 0.41 and 0.29 |
| Movement levels on screen, players away from the ball | Average distance from their own place in attack: Strict 4.2 m, Normal 6.1 m, Free 8.3 m |
| Set pieces, average over 700 league matches | 9.5 corners a match. About 4 in 100 lead to a goal. Average goals per match are the same as before (2.8) |
| Set-piece orders, 2,500 or more single corners each | 4.1 goals per 100 with everyone back, 5.4 with the automatic plan, 7.4 with everyone forward. Goals conceded on the break rise from 0.5 to 1.2 |
| Starting at a matchday | 6 seconds for matchday 25 of the Premier League in the browser. All 330 goals of the first 11 matchdays in a test belong to a player |
| Matches started before set-piece plans, movement, ways to defend or preferred roles | 180 of 180 replay exactly as before |
| Watching a match in Key moments | About 5 minutes at normal speed, 0.8 of them for corners and free kicks |
| Movement on screen, before and after | Average speed 6.1 to 4.1 m/s, top speed 42 to 18 m/s, jerk down by three quarters. The man on the ball is within 2 m of his spot 90% of the time |
| Player photos | 720 crops looked at. All show one face, a few are dark or blurry |
| 380 matches in each of five divisions, real squads | Premier League 2.83 goals a match, La Liga 2.68, Championship 2.59, League One 2.40, League Two 2.34. Draws 25% to 31% |
| Condition left after 90 minutes | About 64% with 16 or more stamina, 59% with 13 to 15 in the top divisions, 49% below 10 in League Two |
| Six seasons in a row, Man City and Portugal, with compact results | No missing clubs, duplicate people, impossible ages or stalled dates. Every save reopened identically |
| Every tactical option against the default, 260 matches each | 1.23 to 1.56 points a game. No option dominates |
| Tactics, squad and player screens at 1440, 390 and 320 px | No sideways scrolling |
| Every page, the match and the demo in simulated phone windows: 390, 360 and 320 px upright, 844 × 390 sideways | No text cut off or outside the screen. Apart from the shirt numbers on the pitch (about 10 px) and the initials inside plain shields, no text is under 11 px. Only the attribute tables scroll sideways, with the name staying in view. At 320 px a long player history does too |

Not tested: other browsers than Chromium, a real phone (only simulated screen sizes), screen readers, and saving when the file is opened directly in Safari or Firefox.

## How it is put together

| Folder in `game/career/` | Role |
| --- | --- |
| `core/` | The whole simulation. Plain functions on one JSON world, no interface code, seeded randomness |
| `data/` | England pack, all other squads (`world.js`), clubs, leagues and formats, countries, name lists |
| `store/saves.js` | IndexedDB, checkpoints, import and export |
| `store/backup.js` | Sends careers to the local server as backup files. Does nothing in a built game. The server side is `game/backups.mjs`, a Vite plugin |
| `ui/` | Screens. They reuse the demo's tactics board, player cards, pitch and styles. `phone.css` holds the phone layout and is loaded last |
| `test/` | Tests, run with `npm test` |

Rules to keep when changing it:

1. **One results path.** Watched, instant and background matches all go through `postResult`. It refuses a second result for the same fixture.
2. **A live match is its input, its orders and the beat on screen.** Orders rebuild the match from the start. What was already shown never changes.
3. **The save holds no caches.** Indexes are rebuilt from the world. Call `touchPlayers(w)` after changing a player's club or ability, otherwise a reloaded career drifts from an uninterrupted one.
4. **All interface changes go through `act()`** in `ui/Game.jsx`, which also schedules the autosave.
5. **New save fields need a migration** in `core/validate.js` once careers exist outside development.
6. **A match keeps its engine version.** Raise `ENGINE` in `core/match.js` when a change would alter results, and keep the old values for saved matches.
7. **Keep it to one script and one stylesheet.** The offline packager does not support dynamic imports.
