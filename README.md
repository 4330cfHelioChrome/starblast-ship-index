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
- Thirty ship sets. With an upgrade tree: **Vanilla**, **MCST** (Multi-Class Ship Tree), **Nautic Series**,
  **U-Series**, **Alien Intrusion** and **KEST**. Without one (ships are picked per match, so only the table is shown):
  **Battle Royale**, **Capture the Flag**, **Destroy the Mothership**, **SDC**, **SRC**, **Racing** (old mod) and
  **Escalation** (old mod); and mods whose ships come straight from their scripts in the Mods Archive: **Starblast O.P**,
  **New-Age**, **Strawberry**, **Barracuda Series**, **Piranha Mod**, **Rumble**, **Mega Rumble**, and three mods kept in repositories (the archive only links the
  repository, so the script files are named in `build.js`): **Alpha Orionis War** (five seasons), **Starblast Prototypes** (28 files), **Arena Mod**, **Starfleet** and **Anarchy**. Five Pastebin mods are listed with stats only (**H-Series**, **X-Series**, **Cursed Series**, **City Mod**,
  **Pirate Mod**): the build reads their scripts, but a visitor's browser cannot, so they have no code or 3D view; neither does
  Battle Royale (KEST and SRC now have code from pmgl's repository). A note under the set buttons says why. Without a tree the
  sets sit in the "More mods" list. Search by name or designer. On phones all sets are one drop-down list.
- Ship pictures: thumbnails in the table and in the comparison, and a preview card (picture, tier, designer and all
  stats) when you hover a ship in the tree. The images are loaded from the wiki's image server (Fandom CDN) by the
  visitor's browser, not copied into this repository; a ship without a picture simply shows none.
- **Damage and DPS**: columns in the table, the comparison and the hover card. Damage is one volley of all cannons; DPS = damage × shots per second (base → max). They are read from the ships' scripts when the site is built, so ships without a script show –.
- **Colored code**: the code view is colored like in an editor (read-only; edit it in the Ship Studio).
- **Prototypes mod ships**: the team ring (the `teamMarker` bodies) is left out of the 3D view, and ships whose cannons exist only in the compiled form of the script still get cannons (and Fire) in the preview.
- **Decimal textures** (3.9, 10.24 ...): the game reads the texture sheet at `number * 1/8` across, so the decimal part slides the sampling window sideways over the sheet (3.9 shows almost texture 4); the 3D view does the same. The view also frees its graphics-card buffers when a new ship is shown.
- **Devices**: the page adapts to phones, tablets, laptops and big screens: safe areas for notched phones, bigger tap targets on touch screens, a compact layout in landscape, and a centered, limited width on very large screens.
- **Ship editor code**: a `</>` button in the table and on the comparison chips opens the ship as Starblast ship
  editor code (CoffeeScript), ready to copy. It is read live from the original source when you press the button, in
  your browser; nothing is stored on this site. Vanilla ships come from the ship editor's own page, the ships of
  MCST, Nautic Series, U-Series, Alien Intrusion, Capture the Flag, DTM, SDC, Escalation and Racing from the mod's script
  in the [Starblast Mods Archive](https://bhpsngum.github.io/starblast/mods/). A ship the source does not contain says so.
- **3D preview**: the same dialog has a 3D model tab. You can drag to rotate, scroll or pinch to zoom, and jump to
  top, side, front and 3D views. The shape is built the way the ship editor builds it (see below); booster flames show behind every propeller, and
  panels are textured from the editor's texture chart (grays, window panels, light strips, rainbow...), cut live out of the picture on the Starblast wiki (nothing is copied into this site; drawn look-alikes are used if the picture cannot be read). A color control (eight swatches, a slider whose track
  shows the color range, and a degree readout; keyboard friendly, with large touch targets on phones and the last color remembered)
  changes the ship color that the color-based textures and the flames follow.
- **Look: material and laser** (below the 3D view): the ship in one of the materials of the Elite Commander Pass (Zinc, Alloy, Carbon, Titanium, Gold) and the shots of **Fire** in one of its laser styles (Single, Double, Digital, Lightning). Both are previews made from pictures and recordings of the game, made like in the [Ship Studio](https://4330cfheliochrome.github.io/starblast-ship-studio/), and are remembered. The shots follow the Studio too: the laser picture is laid over the shot and over each trailing piece, the pieces grow longer as they fly out, and a few shots in a narrow fan (the U-Bruiser) leave as one clump.
- Stats are shown as base → fully upgraded (shield, shield regen, energy, energy regen, turning, acceleration,
  speed; mass is fixed).
- Select up to four ships (click them in the tree, or tick them in the table) and compare them side by side. The
  darker part of each bar is the base value, the rest is what upgrades add.
- A **Sector Index** button in the header (and a link in the footer) opens the sister site, the [Starblast Sector Index](https://4330cfheliochrome.github.io/starblast-sector-index/)
  (which sectors are open right now, with history).
- The 3D and code view appears when you select a ship: a selection bar shows **3D · Code** per selected ship, and the selected table row's cube button lights up. Double-click a tree node to open it directly.
- **Test flight** (in the 3D view): fly the ship over a field of asteroids in the whole window, at the size, speed, turning, guns, energy and shield of its code. Mouse: left button fires, right button thrusts; keys: arrows, Space, Ctrl for RCS, Alt or E for the chosen weapon, Shift or the wheel for the next one, Esc to end. Phones and tablets: the steering circle at the bottom left turns the ship to where its knob is pushed, and past the inner ring it also thrusts; Fire, RCS and the weapon are on the right.
  Switches for upgrades, game mode and asteroids; a second ship beside the start; **Aliens…**, **Pods…** and **Weapons…** (rockets, missiles, torpedoes, mines) of the game; **Duel…** against any ship of the index that the computer flies. It is the flight of the [Ship Studio](https://4330cfheliochrome.github.io/starblast-ship-studio/) (its README says which numbers are estimates).
  Ramming an asteroid costs the ship as much shield as the damage it does to the asteroid; at zero it explodes and is back after three seconds.
  **Full gems** fills the cargo (20 × tier²): when the shield is gone, damage costs gems instead of the ship; they slide out from under it to all sides and can be picked up again after half a second, with the number of each pick-up shown. Asteroids that break drop gems too. A shot that the shield cannot take explodes on the hull; the opponent of a duel has two bars, shield and gems, and aliens have none. Ships that push each other grind on each other as on an asteroid, with sparks and damage that goes on.
  Models of aliens, pods and weapons are read live from the game's servers and never stored here. Ships without code, without a speed, or browsers without WebGL have no Test flight button.
- **Fire** (in the 3D view): the ship's cannons shoot at their own rate and speed from the positions the ship code gives, with the damage, rate and speed figures listed under the model. Illustrative only, not the game's exact motion; ships without code have no cannon data.
- Long explanations sit behind (i) buttons and stay closed until pressed: one next to the Tree / Table tabs (how to use the page and where
  the data comes from), one on the "Stats only" note of a set without code, and one in the ship dialog (where the code comes from).
- Made for phones, tablets and desktops: on phones the first visit opens the table and the tree uses compact text nodes with a
  "scroll sideways" hint; the ship dialog scrolls inside the screen (also on a phone held sideways) with a fixed header; on touch screens
  checkboxes, buttons and the color control are larger. Nothing makes the page itself scroll sideways from 320 px up.
- Your last view, set, class, tier and sort order are remembered in the browser.

## Where the data comes from

The numbers come from the [Starblast Wiki](https://starblast.fandom.com) on Fandom, which is edited by the
community and licensed CC BY-SA. They can differ from the game. Each ship name links to its wiki page.

A GitHub Actions workflow reads the wiki's MediaWiki API (`api.php`) and parses the `Ship-Infobox` on every ship
page of the two categories, and the upgrade tables for the tree. The browser never calls the wiki: the page reads `ships.json`, which the build writes.

- `parse.js` – turns a page's wikitext into numbers (`base/max` pairs, single values).
- `tree.js` – reads the "Upgrades To" tables (the Ships page for Vanilla, the four class pages for MCST). Cells
  shared between rows (`rowspan`) are filled in first, then columns are picked by their header names.
- `build.js` – for the script-based mods it reads the script (found through the Mods Archive) and takes the stats from each
  ship's `specs`; for the others it fetches each set's category and its tree pages, writes `dist/` (page, `ships.json`, fonts). It fails if too few ships
  parse, so a broken wiki edit or API change leaves the previous deploy online instead of replacing it with a
  half-empty site. Pages with a missing stat are skipped and listed in the build log.
- `sync-flight.js` – takes the test flight over from a copy of the Ship Studio (`node sync-flight.js ../starblast-ship-studio`): it copies `flight.js`, `aliens.js`, `pods.js`, `duel.js`, `arms.js` and `gems.js` and
  puts `stage.js`, which draws the flight, together from the Studio's 3D view. Do not edit these seven files here.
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

**Where the code comes from.** Ship code is read live, on click, from pmgl's [Starblast modding repository](https://github.com/pmgl/starblast-modding/tree/master/mods)
(`mods/`, MIT): a set's own file (for example `useries.js`), then `vanilla.js`, which also holds Toscain and H-Mercury. Whatever that repository does not
cover keeps the old source: the ship editor page for vanilla ships, or the mod's script in the Mods Archive for the other mods. Nothing is stored on this site.

**Vanilla**: the ship editor page (`starblast.data.neuronality.com/shipeditor/`) contains the vanilla ships as minified
JS objects. The page cuts out the ship's object, undoes the minifier (`!0`, `!1`, `arrayMult(...)`), reads it with JSON5
and converts it with js2coffee, the same way the Ship Mod Export code converter does (`return model = ...`).

**Ship formats**: modding scripts keep ships in several shapes, and one reader (`parse.js`, shared by the build and the page) handles
them: a quoted JSON string (`var Fly = '{...}'`, `Fly: '{...}'` or a list item), a string split over several quoted pieces joined with `+`
(Prototypes), and a plain JSON object (Arena). The nested `typespec` copy inside each ship is not counted as another ship.

**Mods**: the archive's `modsinfo.json` lists each mod with a link to its script. For a GitHub file link the page reads the raw
script (GitHub allows that cross-origin), finds the ship by name among the `'{"name":...}'` ship strings the modding scripts
keep, drops `typespec` and converts it the same way. Names are matched ignoring case, spaces and punctuation.

**3D preview** (`model.js`): a port of the ship editor's own geometry code. Each body is a ring of `section_segments`
stretched along its sections (`position`, `width`, `height`, `offset`, `angle`, `vertical`) and mirrored when it is off
center; each wing is a strip of segments with a bump, built on both sides; `scale` applies at the end. The page draws the
triangles with WebGL (no 3D library) and a depth buffer, so surfaces never show through each other, lit by a fixed light; without WebGL it falls back to a 2D canvas with sorted triangles, with each panel textured by its texture number (`textures.js` draws a sheet of 64 tiles on a canvas, patterned like the texture chart, and the page then replaces the charted tiles with the game's own panels cut out of the wiki's chart picture:
grays 0-5, flat misc colors, window panels 8 and 9, stripes 12 and 13, blue 14, lit panels 10, 11, 16, 17, 18, whites 42-50, a rainbow 39, a
fixed red 62; the editor shows texture 15 as 13). The textures are drawn in red where they follow the ship color, and the shader swaps that
red for the chosen color. Texture coordinates follow the editor: round each body section in half turns (repeated on long thin bodies) and
once down each section. These are new drawings of similar patterns, not the game's image files. Boosters are six flat quads round the length axis behind each `propeller` body, drawn as added light. Cannon positions are white dots. The ship's real materials are not drawn.

The libraries (json5, js2coffee; MIT) are vendored in `vendor/` and only loaded when a code button is pressed. If a source
changes its format, the dialog says so instead of showing wrong code. Code and 3D are not available for the Pastebin mods (Pastebin does not allow reading it from another site; their stats are listed), Battle Royale (no
script file linked). Not covered at all: Private Dueling (3 MB, mostly copies of other mods' ships), Flintlock, Tag Mode and Team Fights (only utility ships),
Team Deathmatch (copies vanilla ships) and Alien Defence (its repository could not be read).
Editing ship code (live 3D preview, find and replace, opening pasted code or modding scripts) lives in its own site, the [Starblast Ship Studio](https://github.com/4330cfHelioChrome/starblast-ship-studio); the code dialog here links to it. Here the code is read-only: view the 3D model, fire the cannons and copy the code.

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
