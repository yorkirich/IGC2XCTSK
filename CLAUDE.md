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

1. The user picks a `.igc` file. `parseIgc` reads every `C` line with the `C_RECORD` regex (`C DDMMmmm N|S DDDMMmmm E|W <text>`).
   - The header line (date/time/task no.) doesn't match the regex, because it has digits where N/S and E/W should be.
   - Records with all-zero coordinates (placeholder take-off/landing) are skipped.
   - Records whose text starts with `TAKEOFF` or `LANDING` are skipped.
   - Flymaster's 26 extra digits before the text are stripped.
   - What remains is the declared points in order (start, turnpoints, finish), as `{ label, lat, lon }` with lat/lon rounded to 5 dp.
2. `detectType` picks the XC League flight type from the points:
   - 2 points → Goal.
   - Start ≈ finish (within 100 m): 3 points → Out & Return, 4 → Triangle.
   - Anything else → Turnpoint.
   There's no manual override: the user asked for the type buttons to be removed, so the detected type is always used. `FORMS` maps each type to the XC League form rows, and `warningsFor` flags mismatches.
3. **Phone use:** each Lat/Lon value is a button that copies that value.
4. **Desktop (or Android with some setup):** **Copy all** copies `st:lat,lon;tp1:lat,lon;…`. The `BOOKMARKLET` (the "XC Fill" bookmark), run on the XC League Positions page, asks for that text and fills boxes `<key>LatDdd` / `<key>LonDdd`. It reports how many boxes it filled and any it couldn't find, and asks for confirmation if the site isn't xcleague.com. Keep `%` and `#` out of the bookmarklet code, because they break as bookmark URLs.
5. **Download XCTSK** writes `{ taskType: "CLASSIC", version: 1, turnpoints: [{ radius: 400, waypoint: { name, lat, lon, altSmoothed: 0 } }] }`.
   - lat/lon are numbers.
   - `waypointName` strips `START`/`TURN`/`FINISH`(`AREA`) prefixes. If nothing useful is left (blank or `?`), it falls back to Start / TP*n* / Finish.

6. **Task check:** `parseIgc` also collects B-record track fixes. `checkTask` checks each declared point in order: for each one it finds the earliest fix within `TP_RADIUS` (400 m, haversine), then searches on from that fix for the next point. The result shows achieved / not achieved, the UTC time each point was reached, and, for the first missed point, the track's closest approach after the previous point. Later points show "not checked". Fix validity (A/V) is ignored. This is the user's own rule; there's no check against official XC League scoring.

State is held in the `state` object (`points`, `fileName`, `type`, `detected`).

**Testing:** scripts in the session scratchpad ran `parseIgc`/`detectType` over all the sample IGCs and drove the page and bookmarklet in headless Edge (playwright-core) against the saved Positions pages. To repeat this, set it up again in a scratchpad. Don't add Node tooling to the repo.

## Known quirks / things to be aware of

- All turnpoints get a fixed 400 m radius; no `type` (`TAKEOFF`/`SSS`/`ESS`), no `sss`/`goal` blocks, no altitudes. This works in XCTrack and isn't needed.
- C-record name formats seen in the samples:
  - XCTrack: `TAKEOFF <site>`, `START <name>`, `TURN <name>`, `FINISH <name>`, often with `?` as the name.
  - Flymaster: `STARTAREA`/`TURNAREA`/`FINISHAREA <name>`, after 26 digits of cylinder/time data.
  - Naviter: bare `WPT n`.
- Before Nov 2026 the app read names from column 35, which gave empty or garbled names. It also dropped any line containing TAKEOFF/LANDING/TASK anywhere; it now only drops lines whose name starts with TAKEOFF or LANDING.
- The XC League Turnpoint form takes at most 3 turnpoints. Competition tasks with more get a warning, and only the first 3 are shown.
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

Firebase Hosting, project `igc-to-xctsk-converter`. The GitHub repo is https://github.com/yorkirich/IGC2XCTSK (**public**). Commits must use the GitHub noreply address `88928818+yorkirich@users.noreply.github.com`, which is set in this repo's git config. GitHub also blocks pushes that expose the user's private email.

- **Push to `main` → deploys to the live site** (`.github/workflows/firebase-hosting-merge.yml`).
- **Pull request → temporary preview site**, with its link posted on the PR (`firebase-hosting-pull-request.yml`).
- These use the repo secret `FIREBASE_SERVICE_ACCOUNT_IGC_TO_XCTSK_CONVERTER`, created by `firebase init hosting:github`.
- A manual `firebase deploy --only hosting` still works, but isn't normally needed.

Pushing to `main` is therefore a production deploy. Confirm with the user before pushing, and use a PR when a change should be tried on a phone first. The service worker cache name is stamped automatically during deploy (see Known quirks).

## Conventions

- Keep it dependency-free and single-file unless there's a good reason to split.
- Test changes against several of the sample IGC files (each logger formats C records differently), and check the resulting `.xctsk` loads in XCTrack.
- The coordinate display is the main feature (used for XC League claims). Don't change its format without asking.

## Backlog

1. **Compulsory update (minimum version), as in PG Plan-Alize.** Plan to copy: `docs/plans/min-version.md` in the sibling `xc-plan-alize-code` repo (originally from the BPRA performance-management app, `src/pwa.js` / `src/core/pwa.js`). In outline:
   - Keep a minimum version set by hand and publish it in a `version.json` that is never cached.
   - Check it at start, every 15 min and when the app comes back to the foreground.
   - Below the minimum, show a full-screen update bar with no Later. Offline or a failed check: carry on as normal.
   - Add an ordinary "new version" bar with Later at the same time.
   - Optional `disabled` message in `version.json` (a remote kill switch): show a full-screen message with no buttons instead of the app.
   - Differences here:
     - There is no version number yet: add one (e.g. `APP_VERSION` in `index.html`). The SW cache name is the commit SHA, so it can't be compared.
     - There is no build step, so `version.json` is hand-edited (or stamped by the deploy workflows, like `__BUILD__`).
     - `firebase.json` has no headers yet: give `/version.json` `Cache-Control: no-store`, and have `sw.js` send it straight to the network.
     - Pages already load network-first, so online users mostly get the latest anyway. The gain is for an installed copy left open or used offline.
2. **Fill the XC League Positions form automatically (idea, to explore).** Put the declared coordinates straight into the XC League claim while the user is signed in to xcleague.com in another window or tab. This was discussed before; the "XC Fill" bookmarklet is today's answer, but it needs Copy all, a paste and a bookmark (awkward on a phone). The browser stops one site's page from writing into another site's page. So the routes to look at are:
   - a smoother bookmarklet hand-off (e.g. reading the clipboard itself);
   - a browser extension;
   - a page opened from this app that the user then submits.
   The user mostly claims on a phone, so check what works there first. Nothing decided yet.
