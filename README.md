# IGC2XCTSK

**Use it here: https://igc-to-xctsk-converter.web.app/**

A small web app for paraglider and hang glider pilots. Open an IGC flight log and it reads the declared task (the C records), then:

- **Checks whether the task was achieved.** Each declared point must have a track point within 400 m, in the declared order. You see the time each point was reached, or how close the track got to a point that was missed.
- **Gives you the coordinates for an XC League claim.** To claim a declared flight in the UK XC League, you enter the declared start, turnpoint and finish coordinates. The app works out the flight type (Goal, Out & Return, Triangle or Turnpoint) and shows each latitude and longitude in the format the XC League form expects (`HDD.ddddd`, minus sign for south and west). Tap a value to copy it.
- **Fills the whole XC League form in one go,** if you set up the optional *XC Fill* bookmarklet. Setup instructions are in the app.
- **Creates an XCTrack task file (`.xctsk`)** from the declaration. This is handy for loading the task into XCTrack or looking at another pilot's declared task.

Everything runs in your browser and the IGC file never leaves your device. You can install the app on your phone's home screen, and it works offline.

## Compatibility

The app has been tested with declarations from XCTrack, Flymaster, Naviter (Oudie) and FlySkyHy. IGC files without a task declaration have no C records, so there's nothing for the app to read.

## Development

The whole app is plain HTML, CSS and JavaScript in [`public/index.html`](public/index.html). There's no build step and no dependencies.

- **Run locally:** serve the `public/` folder with any static web server, e.g. `npx serve public`. The service worker needs `http://localhost`, not `file://`.
- **Deploy:** the site is hosted on Firebase Hosting. Pushing to `main` deploys to the live site, and pull requests get a temporary preview link (see [`.github/workflows`](.github/workflows)).

[CLAUDE.md](CLAUDE.md) has more detailed notes on how the app works.

## History

This started in 2024 as a single downloadable HTML file, *IGC-C-Extractor*. It became an installable web app in 2026, when the task check and the XC League helpers were added.

## Licence

[GNU General Public License v3.0](LICENSE)
