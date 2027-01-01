# Touchline

A football management game that runs in the browser. Pick a club, a country or both, set the tactics, and play as many seasons as your board allows.

![A match in Touchline](docs/match.jpg)

## Play

**[Play in the browser](https://kastenmaennchen.github.io/Touchline/)**. Nothing to install. It works on computers and fits phone screens, upright or sideways.

Or keep your own copy:

1. Download [`game/Touchline-Career.html`](game/Touchline-Career.html). On the file's page, use the download button at the top right.
2. Open it in Chrome or Edge. The file works best on a computer.
3. Choose **New career**, or **Play demo** for a quick look.

The file contains the whole game and works offline. Careers are saved in your browser, separately for the web version and the file, so keep the file in the same place. **Settings → Export to a file** makes a backup.

It has been tested in Chromium browsers only, including phone screen sizes, but not in Safari, Firefox or on a real phone.

## Work on the code

You need Node.js 22.12 or newer.

```sh
cd game
npm ci
npm run dev
```

Played this way, careers are also saved as files in `Career-Backups/`, see the [career guide](docs/CAREER.md#backup-files).

`npm test` runs all tests. `npm run offline` rebuilds `Touchline-Career.html`. The [career guide](docs/CAREER.md) describes everything the game does and its known gaps.

## Rights and credits

This is an unofficial fan project, not connected to or endorsed by any club, league or player. Ability ratings, finances and staff are estimates or invented.

- Club and competition names and badges are trademarks of their owners. Badges come from Wikimedia Commons and are listed in [BADGES.md](game/BADGES.md). Clubs without a free badge, including all Premier League clubs, have a plain shield.
- Player photographs come from Wikimedia Commons. The photographer and licence are named on each player's profile and in [photos.js](game/career/data/photos.js).
- Squad facts outside the Premier League come from Wikipedia, CC BY-SA 4.0. All sources are in [SOURCES-CAREER.md](game/SOURCES-CAREER.md).
- The stadium photograph is by Ed g2s, CC BY-SA 3.0. Fonts and software licences are in [LICENSES.txt](game/LICENSES.txt).

If you own something shown here and want it removed, please open an issue.
