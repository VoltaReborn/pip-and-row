# Sequence

[Play on GitHub Pages](https://voltareborn.github.io/pip-and-row/) · A local card-and-chip strategy game for one screen. No account, analytics or network AI.

## Getting started

Choose **How to play → Play the tutorial** for a guided round. A random player opens each new game. Play again and Restart game pass the opening turn to the next seat after the previous starter. Match a card to an empty space. Link five chips in a straight line. The four stars are shared. A two-eyed Jack places anywhere open, a one-eyed Jack removes an unprotected rival chip, and a dead ordinary card can be exchanged once before playing. Protected lines may intersect in one space per pair. The draw pile does not recycle.

Play against Easy, Medium, Hard or Expert bots, or take turns on one device. Two or three players compete individually. Four can compete individually or in pairs. Six play in two or three equal teams. Choose one to three lines to win. For four players we recommend pairs, as crowded individual games often end in draws.

* The mint **NEW** tab marks the card you just drew, including after an exchange. It stays on that card while other players take their turns. Gold outlines show your current selection.
* A mint **AI** badge marks the last space where a bot placed or removed a chip. Tap **AI move** or **AI cleared** beside the zoom controls to find it again. The marker survives an exchange or reload, then moves or clears on the next board play.
* Pinch, pan, use + or −, and tap the percentage to reset. Tap the last move to locate it. With no card selected, tap a chip to inspect the covered card.
* Keyboard players can select cards with 1–7, move with the arrow keys, confirm with Enter, and cancel with Escape.
* Change the table in **Settings → Table felt**. Light and dark themes, chip colors, AI speed and explanations, motion, synthesized sound effects and browser-dependent vibration are independent preferences.
* On iPhone or iPad open in Safari, choose Share → Add to Home Screen, then launch online once. On other devices use the browser install command. Check **Settings** for “Ready offline” in the installed app before going offline.

One active game, one recovery snapshot, the last 100 completed results and lifetime totals live in browser storage. Closing the app leaves a Resume option. Undo in solo games goes back to the previous human decision, including any following bot moves. It ends at the final result. The tutorial never replaces an active game. Data may be separate between installed apps, devices, profiles and browsers. Clearing website data or storage eviction may erase it.

## Development

The static files in `docs/` are the entire playable release. No build or runtime dependencies are required to serve them. Serve over localhost or HTTPS. The service worker uses scope-relative URLs and a release-specific inventory. When changing shipped files, update the version in package.json and docs/app.js for a release and regenerate docs/sw.js with `node tools/worker.mjs`. Keep the deal algorithm and board compatible with version 1 event logs, or migrate a copy to a new save schema before changing either.

Tests use Node 24. Browser checks were run with Playwright 1.62.1, Chrome and Playwright WebKit. Make Playwright available to Node and set PLAYWRIGHT_BROWSERS_PATH if needed. The optional icon generator uses sharp. Python 3.10+ is sufficient for packaging.

```sh
node --test tests/*.test.mjs
node tests/sim.mjs 200 1000
node tools/package.mjs
node tests/ui.cjs
node tests/last-move.cjs
node tests/install.cjs
node tests/upgrade.cjs
python tools/archive.py
```

Use WEBKIT=1 for the WebKit UI run. Browser tests serve a loopback site and use disposable profiles. The installer test checks the browser's offer to install without confirming an OS install. To test an extracted release, pass its directory as the first argument to the UI, install, upgrade and package checks. For live verification set LIVE to the site's full URL with trailing slash for the package and UI checks. The upgrade test optionally accepts a second directory containing the previous release. Otherwise it uses a synthetic predecessor. It rejects a deliberately inconsistent build, upgrades multiple tabs, checks recovery after cache eviction and returns to the predecessor.

The distribution contains original vector art and procedural sound effects. Fraunces and DM Sans Latin variable webfonts are bundled from @fontsource-variable 6.0.0 with their respective SIL Open Font License files.

## Updates and recovery

Deploy the complete release as a unit. A waiting update is offered from the home screen or **Settings → Check for updates**. An open match is saved after each move. If a release fails loading, offline play or save restoration, republish the complete last verified build including its worker and all its matching assets. Retain pre-upgrade save copies when changing schema. Do not clear site data to force an update.
