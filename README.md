![Starblast Ship Index](images/readme.png)

# Starblast Ship Index

An unofficial index of [Starblast.io](https://starblast.io) ships: browse, sort, filter and compare their stats.
A static site on GitHub Pages. No server to run.

## Features

- **Tree view**: the upgrade graph with one column per tier and curves for each upgrade path. Hover a ship to
  trace everything it can upgrade to and everything that leads to it; the rest fades out. For MCST, pick one of the
  four classes (Fighter, Heavy, Speedster, Support).
- **Table view**: sort by any column, filter by tier. The best value in each column of the current list is
  highlighted.
- Thirteen ship sets. With an upgrade tree: **Vanilla**, **MCST** (Multi-Class Ship Tree), **Nautic Series**,
  **U-Series**, **Alien Intrusion** and **KEST**. Without one (ships are picked per match, so only the table is shown):
  **Battle Royale**, **Capture the Flag**, **Destroy the Mothership**, **SDC**, **SRC**, **Racing** (old mod) and
  **Escalation** (old mod). Search by name or designer. On phones the sets are a drop-down list.
- Ship pictures: thumbnails in the table and in the comparison, and a preview card (picture, tier, designer and all
  stats) when you hover a ship in the tree. The images are loaded from the wiki's image server (Fandom CDN) by the
  visitor's browser, not copied into this repository; a ship without a picture simply shows none.
- **Ship editor code** for Vanilla ships: a `</>` button in the table and on the comparison chips opens the ship as
  Starblast ship editor code (CoffeeScript), ready to copy. It is read live from the editor's own page when you press
  the button, in your browser; nothing is stored on this site. Ships the editor does not list (H-Mercury, Toscain)
  say so.
- Stats are shown as base → fully upgraded (shield, shield regen, energy, energy regen, turning, acceleration,
  speed; mass is fixed).
- Select up to four ships (click them in the tree, or tick them in the table) and compare them side by side. The
  darker part of each bar is the base value, the rest is what upgrades add.
- Your last view, set, class, tier and sort order are remembered in the browser.

## Where the data comes from

The numbers come from the [Starblast Wiki](https://starblast.fandom.com) on Fandom, which is edited by the
community and licensed CC BY-SA. They can differ from the game. Each ship name links to its wiki page.

A GitHub Actions workflow reads the wiki's MediaWiki API (`api.php`) and parses the `Ship-Infobox` on every ship
page of the two categories, and the upgrade tables for the tree. The browser never calls the wiki: the page reads `ships.json`, which the build writes.

- `parse.js` – turns a page's wikitext into numbers (`base/max` pairs, single values).
- `tree.js` – reads the "Upgrades To" tables (the Ships page for Vanilla, the four class pages for MCST). Cells
  shared between rows (`rowspan`) are filled in first, then columns are picked by their header names.
- `build.js` – fetches each set's category and its tree pages, writes `dist/` (page, `ships.json`, fonts). It fails if too few ships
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

## How the editor code works

The ship editor page (`starblast.data.neuronality.com/shipeditor/`) contains the vanilla ships as minified JS objects.
The page cuts out the object of the ship, undoes the minifier (`!0`, `!1`, `arrayMult(...)`), reads it with JSON5 and
converts it with js2coffee, the same way the Ship Mod Export code converter does (`return model = ...`). Both libraries
are vendored in `vendor/` (MIT) and only loaded when a code button is pressed. If the editor page changes its format,
the dialog says so instead of showing wrong code. Ships from other mods (Mod Archive scripts) are not covered yet.

## Limits

- The Prototypes mod is not included (no ship category on the wiki, and the mod was removed). Pages that do not
  list all eight stats (for example Sunder, Zarion) are skipped. More sets can be added to `SETS` in `build.js`.
- Stats and upgrade paths are whatever the wiki says at build time. Vanilla, Nautic Series and U-Series paths check out (every
  ship leads to the next tier, links only go up one tier); some MCST paths are missing or odd because the class pages are edited by hand, so the tree
  only draws links between adjacent tiers.
- Ship pictures belong to their uploaders and the game's author; they are hotlinked, not redistributed.
- Fonts: IBM Plex Sans (SIL Open Font License), served from `vendor/fonts`.

## Disclaimer

Unofficial fan project. Not affiliated with or endorsed by Starblast.io.

## License

MIT, see [LICENSE](LICENSE). Wiki data remains under its own CC BY-SA license.
