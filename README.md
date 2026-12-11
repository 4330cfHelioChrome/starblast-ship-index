# Starblast Ship Index

An unofficial index of [Starblast.io](https://starblast.io) ships: browse, sort, filter and compare their stats.
A static site on GitHub Pages. No server to run.

## Features

- Two ship sets: **Vanilla** and **MCST** (Multi-Class Ship Tree), filtered by tier, searchable by name or designer.
- Sort by any column. The best value in each column of the current list is highlighted.
- Stats are shown as base → fully upgraded (shield, shield regen, energy, energy regen, turning, acceleration,
  speed; mass is fixed).
- Select up to four ships to compare them side by side. The darker part of each bar is the base value, the
  rest is what upgrades add.
- Your last set, tier and sort order are remembered in the browser.

## Where the data comes from

The numbers come from the [Starblast Wiki](https://starblast.fandom.com) on Fandom, which is edited by the
community and licensed CC BY-SA. They can differ from the game. Each ship name links to its wiki page.

A GitHub Actions workflow reads the wiki's MediaWiki API (`api.php`) and parses the `Ship-Infobox` on every ship
page of the two categories. The browser never calls the wiki: the page reads `ships.json`, which the build writes.

- `parse.js` – turns a page's wikitext into numbers (`base/max` pairs, single values).
- `build.js` – fetches both categories, writes `dist/` (page, `ships.json`, fonts). It fails if too few ships
  parse, so a broken wiki edit or API change leaves the previous deploy online instead of replacing it with a
  half-empty site. Pages with a missing stat are skipped and listed in the build log.
- `.github/workflows/pages.yml` – runs the tests and the build on every push, weekly, and on demand. The weekly
  run also re-enables the workflow (`keepalive` job) so GitHub does not switch the schedule off after 60 days.

## Run locally

```sh
node --test      # parser tests
node build.js    # writes dist/
npx serve dist   # or any static server
```

Node 20 or newer, no dependencies.

## Deploy your own copy

Fork the repository, then in Settings → Pages set Source to **GitHub Actions** and run the workflow once.

## Limits

- Only Vanilla and MCST ships for now. Other sets (U-Series, Nautic Series, Racing...) can be added to `SETS`
  in `build.js` once their pages are checked.
- Stats are whatever the wiki says at build time.
- Fonts: IBM Plex Sans (SIL Open Font License), served from `vendor/fonts`.

## Disclaimer

Unofficial fan project. Not affiliated with or endorsed by Starblast.io.

## License

MIT, see [LICENSE](LICENSE). Wiki data remains under its own CC BY-SA license.
