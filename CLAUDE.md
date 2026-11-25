# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

**IGC2XCTSK** is a small, single-page Progressive Web App (PWA) that converts the task declaration in a paragliding/gliding **IGC flight log** into an **XCTSK task file** (the JSON task format used by XCTrack). Everything runs client-side in the browser: no backend, no build step, no dependencies.

Originally written with ChatGPT; this file was created when Claude first picked up the project.

**Purpose / users.** To claim a declared flight in the UK XC League, a pilot must enter the declared start, turnpoint and finish coordinates when uploading their IGC. The app shows those coordinates (dd.ddddd) for copy and paste. It can also build an `.xctsk` from the declaration, which is useful for looking at other pilots' declared tasks in XCTrack. The `.xctsk` output works in XCTrack as it is. Start/finish/turnpoint types are **not** needed.

- **Live:** https://igc-to-xctsk-converter.web.app/
- **History:** this began as `IGC2XCTSK v07.html` and was published (renamed) as the single-file `IGC-C-Extractor v01.html` at https://github.com/yorkirich/IGC-C-Extractor (Dec 2024). The script logic is the same as this app's. This version only drops comments and dead code (`OLDconvertToDecimalDegrees`) and adds the PWA shell (manifest, service worker, Firebase hosting).
- **Sample IGC files:** `d:\Coding\PG Plan Alize\developer docs\igc files\` (UK and Brazil flights, from XCTrack, Flymaster, Naviter/Oudie, FlySkyHy and others). Use these for testing.

## Layout

```
public/              # Deployed web root (Firebase Hosting "public" dir)
  index.html         # The whole app: HTML + inline CSS + inline JS
  manifest.json      # PWA manifest (name, colours, icons)
  sw.js              # Service worker: cache-first, caches index.html only
  IGC2XCTSK.png      # App icon (used for both 192 and 512 sizes)
firebase.json        # Hosting config: serves public/, SPA rewrite ** -> /index.html
.firebaserc          # Firebase project: igc-to-xctsk-converter
.firebase/           # Firebase CLI deploy cache (generated, don't edit)
```

This folder is not a git repository. See History above for the related GitHub repo.

## How the conversion works (`public/index.html`)

1. User picks a `.igc` file; on `change` it is read with `FileReader` as text and split into lines.
2. Every line starting with `C` (IGC task declaration records) is considered, except lines containing `TAKEOFF`, `LANDING` or `TASK` anywhere (case-insensitive) — see `isExcludedSuffix`.
3. `isValidCRecord` keeps only lines with `N`/`S` at index 8 and `E`/`W` at index 17, and non-zero coordinates. This also drops the C header line (date/time/task number), since it has digits at those positions.
4. `parseLatLng` / `convertToDecimalDegrees` decode `DDMMmmm` (lat) and `DDDMMmmm` (lon) into decimal degrees, formatted with `toFixed(5)`.
5. `extractName` takes `line.slice(35).trim()` as the waypoint name.
6. Each waypoint becomes `{ radius: 400, waypoint: { name, lat, lon, altSmoothed: 0 } }`.
7. Extracted C records and coordinates are echoed into the `<pre id="output">` for the user to check.
8. Clicking **Download XCTSK** builds `{ taskType: "CLASSIC", version: 1, turnpoints: [...] }` and downloads it as `<input name>.xctsk` (pretty-printed JSON).

State between the two steps is stashed as ad-hoc properties (`waypoints`, `fileName`) on the button element.

## Known quirks / things to be aware of

- `lat`/`lon` are written as **strings** (result of `toFixed`), not numbers.
- All turnpoints get a fixed 400 m radius; no `type` (`TAKEOFF`/`SSS`/`ESS`), no `sss`/`goal` blocks, no altitudes.
- **Names are effectively broken.** `extractName` reads from column 35, but the C-record text starts at column 18. Checked against the sample files:
  - XCTrack / Naviter / FlySkyHy records (`C5421744N00228346WSTART WPT 1`) are shorter than 35 chars, so every name comes out **empty**.
  - Flymaster (`XFH`) records put 26 extra digits (cylinder/time data) after the coordinates, so names come out as garbage such as `000360000STARTAREA WPT 1`.
  - XCTrack still accepts the file, so this has gone unnoticed.
- C-record name formats seen in the samples: `TAKEOFF <site>`, `START <name>`, `TURN <name>`, `FINISH <name>` (XCTrack, often `?` as the name), `STARTAREA`/`TURNAREA`/`FINISHAREA <name>` (Flymaster), and bare `WPT n` (Naviter). The C header line ends in `TASK` for Flymaster, which is one reason `TASK` is in the exclusion list.
- The `TAKEOFF`/`LANDING`/`TASK` exclusion is a substring match on the whole line, so a real turnpoint whose name contains one of those words would be dropped too. This is a small, accepted risk; it works in practice.
- `index.html` references `icon-192.png` for `apple-touch-icon`, which does not exist (the icon is `IGC2XCTSK.png`).
- `sw.js` is cache-first with a fixed cache name (`igc-v1`) and no `activate` cleanup, so installed users keep the old `index.html` until `cacheName` is changed. **Bump `cacheName` whenever `index.html` changes.**

## Running locally

No build. Serve `public/` over HTTP (service workers need http/https, not `file://`), e.g.:

```
firebase serve --only hosting     # or: firebase emulators:start --only hosting
npx serve public                  # any static server works
```

## Deploying

Firebase Hosting, project `igc-to-xctsk-converter`:

```
firebase deploy --only hosting
```

Deploying is outward-facing — confirm with the user before running it.

## Conventions

- Keep it dependency-free and single-file unless there's a good reason to split.
- Test changes against several of the sample IGC files (each logger formats C records differently), and check the resulting `.xctsk` loads in XCTrack.
- The coordinate display is the main feature (used for XC League claims). Don't change its format without asking.
