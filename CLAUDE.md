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
.github/workflows/   # Firebase Hosting deploy workflows (see Deploying)
developer docs/      # Local reference material, git-ignored (see XC League form)
```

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
- **Service worker (`sw.js`):** the cache name is `igc-__BUILD__`. Both deploy workflows replace `__BUILD__` with the short commit SHA, so every deploy gets a fresh cache automatically and there's no need to bump it by hand. Don't remove the placeholder. Pages load network-first (cached copy used offline); other files load cache-first. On activate, old caches are deleted.

## XC League "Positions" form (where the coordinates get pasted)

Saved copies of the XC League flight-entry Positions page for each declared flight type are in `developer docs/reference information/`. That folder is git-ignored because the pages contain the user's name and BHPA number. All boxes are plain `<input type="text" maxlength="12">` inside `form#entryForm`, and the site's script does no special handling of them. Values are decimal degrees with a minus sign for S/W (e.g. `-2.47243`).

| Flight type | Rows (box names are `<prefix>LatDdd` / `<prefix>LonDdd`) |
|---|---|
| Declared Goal | Start `st`, Finish `fn` |
| Declared Out and Return | Start/Finish `st`, Turnpoint 1 `tp1` |
| Declared FAI Triangle | Start/Finish `st`, Turnpoint 1 `tp1`, Turnpoint 2 `tp2` |
| Declared Turnpoint | Start `st`, Turnpoint 1–3 `tp1`–`tp3`, Finish `fn` |

The user mostly claims flights on a **phone**.

## Running locally

No build. Serve `public/` over HTTP (service workers need http/https, not `file://`), e.g.:

```
firebase serve --only hosting     # or: firebase emulators:start --only hosting
npx serve public                  # any static server works
```

## Deploying

Firebase Hosting, project `igc-to-xctsk-converter`. The GitHub repo is https://github.com/yorkirich/IGC2XCTSK (private).

- **Push to `main` → deploys to the live site** (`.github/workflows/firebase-hosting-merge.yml`).
- **Pull request → temporary preview site**, with its link posted on the PR (`firebase-hosting-pull-request.yml`).
- These use the repo secret `FIREBASE_SERVICE_ACCOUNT_IGC_TO_XCTSK_CONVERTER`, created by `firebase init hosting:github`.
- A manual `firebase deploy --only hosting` still works, but isn't normally needed.

Pushing to `main` is therefore a production deploy. Confirm with the user before pushing, and use a PR when a change should be tried on a phone first. The service worker cache name is stamped automatically during deploy (see Known quirks).

## Conventions

- Keep it dependency-free and single-file unless there's a good reason to split.
- Test changes against several of the sample IGC files (each logger formats C records differently), and check the resulting `.xctsk` loads in XCTrack.
- The coordinate display is the main feature (used for XC League claims). Don't change its format without asking.
