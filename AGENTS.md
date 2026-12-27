# For agents

A browser app: Three.js, no framework, no server. Read the README's "Where things are" first.

## Commands

- `npm ci`, `npm run dev`, `npm run build`
- `npm test` runs without a browser. `npm run check` builds, then uploads a song and saves an MP4 in Chromium.
- `npm run screenshots` retakes the stills in `docs/` and `public/og.jpg`. Look at them before committing.

## How it fits together

- A **track** is one object: score, sections, moments, cuts, cues, fades, palettes and a `beat(seconds)` function. `src/demo.js` is the hand-made one. `src/analysis/stage.js` makes one for an upload.
- `loadSong(track)` in `src/song.js` swaps it. Modules that cache per song register with `onSong`. `duration`, `tempo`, `sections`, `cuts` and `cues` are live bindings, so never copy them at import.
- `renderAt(seconds, dt, fps)` in `src/main.js` draws any moment. The show depends only on song time, which is what makes export exact. Never read the wall clock or unseeded `Math.random` in a pose, a light or a cut.
- The analyser expects 44.1 or 48 kHz. The app always decodes to 48 kHz.
- Three materials share the laser light through `src/laser-light.js`. Change a laser's color and the fur and fog follow.

## Never

- Change `src/score.js`, `src/demo*.js` or the poses without `npm run bake` and a passing `npm test`. The Blender samples must match.
- Add a server, tracking, or anything that sends the song away.
- Remove Matthew Greenberg's credit, or add a licence.
- Commit `dist/`, `Dayglow.html` or anyone's music.

## Style

One space of indent, no semicolons, short comments that say why. Words in the page and docs are short and plain, with no em dashes.

## Done means

`npm test` and `npm run check` pass, you've looked at the result with a real song, and the docs still say what is true.
