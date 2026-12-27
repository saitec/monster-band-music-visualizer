# Changing things

## Without installing anything

1. Open the file on GitHub and press the pencil.
2. Make the change and press **Commit changes**. Choose a new branch.
3. Open the pull request. Wait for the green tick, then merge. It's live a few minutes later.

This is fine for button words (`index.html`), colors (`src/palette.js`) and the docs.

## On your computer

```sh
npm ci
npm run dev       # edit and watch
npm test          # about half a minute
npm run check     # about a minute, needs: npx playwright install chromium
```

## Common jobs

**Add a color set.** Copy a block in `src/palette.js` and rename it. `rays` are the lasers from the left and right machines, `lamp` the glow, `mist` and `carpet` the fog, and `gain` how bright each side is. It appears in the menu by itself. To let songs pick it on their own, add its number to `colours` near the end of `src/analysis/stage.js`.

**Make the camera calmer.** In `camera` in `src/analysis/stage.js`, `hold` is how many bars a shot lasts. Raise it.

**Add a shot.** Add a row to `src/demo-cuts.js`. Uploaded songs borrow their lens moves from there. It also changes the bundled song's show, so `npm test` will ask you to rebake the camera with `npm run bake`.

**Add a video shape.** Add a line to `formats` in `src/export.js`. Use even numbers.

**Change what counts as a chorus.** See `findSections` in `src/analysis/stage.js`.

## Reviewing

Upload two very different songs. Watch the start, the first chorus and the end. Save a 15 second reel and check that the drums land with the sticks.

## When something looks off

| You see | Do this |
| --- | --- |
| The band is half a beat late | The tempo grid slipped. Add a test for that song's pattern in `studio/test-analysis.mjs`, then fix `beats.js` |
| The lights barely move | Raise **Beat flash**, or check that kicks are found in `score.js` |
| "This browser cannot encode video" | Use Chrome or Edge on a computer |
| The page is slow | Add `?quality=low` to the address. Videos look a little simpler that way |
| The stage doesn't load | Add `?gl` to the address |
| "Missed drum" or "contact" in a test | A pose changed. Undo it, or rebake with `npm run bake` |
