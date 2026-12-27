# Monster Band Music Visualizer

Drop in any song and a band of fuzzy monsters plays it. The drummer hits your drums, the singer mouths the vocal, the lasers flash on the kick, and the camera cuts on the beat. When you like what you see, save it as a video and post it.

**[Open the hosted version](https://saitec.github.io/monster-band-music-visualizer/)**

![The band playing a song it had never heard](docs/reel.gif)

That clip was made in the browser from one uploaded song. Nobody placed a cut or a light by hand. [Watch it with sound](docs/reel.mp4). The music is "Vibe Ace" by Kevin MacLeod.

## Whose work this is

The monsters, the stage, the fur, the lighting, the bundled song and the original show are by [Matthew Greenberg](https://github.com/MatthewGreenberg/monster-band). His commits are kept in the history here. This version adds song upload, the analyser that directs the show, the color sets and the video export. The original has no open licence, so read [THIRD-PARTY.md](THIRD-PARTY.md) before you reuse any of it.

## Make a video

1. Open the page in Chrome or Edge on a computer.
2. Press **Use your song**, or drop a file anywhere on the stage. MP3, WAV, M4A, FLAC and OGG work, and so does a video with sound.
3. Wait a few seconds while it listens. Your song never leaves your computer.
4. Press play to watch the show, or go straight to **Make video**.
5. Pick a shape and a length, then press **Make video**. The MP4 saves itself when it's done.

| Shape | Size | Good for |
| --- | --- | --- |
| Reel | 1080 × 1920 | Reels, Shorts, TikTok, Stories |
| Post | 1080 × 1350 | Instagram feed, LinkedIn |
| Square | 1080 × 1080 | Anywhere |
| Wide | 1920 × 1080 | YouTube, X |

![The video panel next to a preview of the reel](docs/make-video.jpg)

**Biggest moment** starts the clip one bar before the loudest part of the song, so the good bit lands early. **Current position** starts wherever you left the playhead.

**Try a new edit** keeps the performance and deals new camera cuts and colors. One song can give you several different posts.

Each frame is drawn at its exact time in the song, however long that takes. A slow computer needs more time, but the video comes out smooth and in sync.

## Change the look

Open **Session** at the bottom right.

- **Playback** has the camera. Pick one player and the video will stay on them. Energy makes everyone move more or less.
- **Lights** has fog, lasers, bloom, grain, **Beat flash** for how hard the lights hit on the kick, and **Colors** if you want one set for the whole song.
- **Stage** moves the players around.

| | |
| --- | --- |
| ![Dayglow colors](docs/show-chorus.jpg) | ![Lava colors](docs/show-lava.jpg) |
| ![Candy colors](docs/show-candy.jpg) | ![Deep sea colors](docs/show-deep-sea.jpg) |

Keys: Space plays and pauses, H hides the controls, W is the wide view, 0 is the automatic music video, 1 to 4 pick a player. You can also poke the monsters and brush their fur.

More pictures, including the phone layout, are in [docs/tour.md](docs/tour.md).

## Run it on your computer

You need Node 20.19 or newer.

```sh
npm ci
npm run dev
```

Then open the address it prints. To get the whole thing as one file that works offline:

```sh
npm run portable
```

That writes `Dayglow.html`, about 22 MB. Double-click it and it runs, with no server and no internet.

## How it listens

There's no AI model and no server. The page measures the recording every hundredth of a second and works it out from there.

1. **Beat.** It finds the tempo, lays a grid over the whole song, and works out which beat is the "one".
2. **Players.** Drum hits, low notes, chords and the vocal line each become instructions for one monster.
3. **Sections.** It compares each bar with the ones around it to find the intro, verses, builds and choruses.
4. **Show.** Quiet parts get warm daylight and slow cameras. Choruses go dark with every laser on. Right before a drop, the lights pull in, and then they open.

On the bundled song, the author had marked everything by hand, so there's an answer key. The analyser reads 96.78 BPM where the truth is 96.77, and it finds 95 in 100 of the marked drum hits. It also adds some drum hits that weren't marked. Bass, keys and vocals are looser. They follow the music, but they're not a transcription.

## Where things are

The folders are the same as in the original project, so changes from there are easy to bring over.

```
index.html            the page and its controls
src/                  everything that runs in the browser
  analysis/           listens to a song and writes the show
  maker.js            the upload button and the video panel
  export.js           turns the show into an MP4
  palette.js          the color sets
  demo*.js            the hand-made show for the bundled song
  main.js             starts the stage and draws each frame
public/               the monsters, the bundled song, the share picture
studio/               tests, screenshots and the Blender tools
docs/                 pictures
.github/workflows/    checks every push, then publishes
```

| I want to change | Go to |
| --- | --- |
| Words on the buttons | `index.html` |
| Laser and fog colors | `src/palette.js` |
| How often the camera cuts | `camera` in `src/analysis/stage.js` |
| When the lights go big | `lighting` in `src/analysis/stage.js` |
| How drums are picked out | `src/analysis/score.js` |
| Tempo detection | `src/analysis/beats.js` |
| Video shapes and quality | `src/export.js` |
| How the upload panel looks | `src/maker.css` |

## How it goes live

Push to `main`. GitHub installs the project, runs the tests, builds the page, uploads a test song to it in a real browser, saves a real video, and publishes only if all of that worked. It takes several minutes. Then it opens the live address to make sure it answers.

**Switching it on, once:** in the repository go to **Settings, Pages, Source** and choose **GitHub Actions**. Then open the **Actions** tab, pick the latest **Site** run and press **Re-run all jobs**.

**Undoing a change:** find the commit on GitHub, press **Revert**, and merge. The old version goes back up by itself.

## What the checks protect

```sh
npm test            # the band, the lights and the analyser
npm run check       # the finished page, used like a visitor would
```

- Every stick lands on a drum, every finger on a key, and no arm goes through the bass.
- Songs at 84, 100, 124 and 140 BPM are read correctly, including one where the hats come in late.
- Silence, noise, a single held note and a 4 second clip all still play.
- The page loads without errors, fits a 360 pixel phone, and stays under 20 MB.
- A file that isn't music gets a clear message.
- Uploading a song and saving a video really gives you a working MP4.

`npm run screenshots` takes every still in `docs/` again.

## For agents and for people

- Working on this with a coding agent? It should read [AGENTS.md](AGENTS.md) first. It's short.
- Working on it yourself? [CONTRIBUTING.md](CONTRIBUTING.md) has the common jobs step by step, including edits you can make on GitHub without installing anything.

## Things to keep in mind

- **Post music you're allowed to use.** Your own songs are fine. For others, check the licence.
- **Flashing lights.** Choruses pulse on every kick. Turn **Beat flash** down for sensitive viewers, or add a note to the post.
- **Use Chrome or Edge on a Mac or Windows computer** for the most widely accepted video format. Phones can play the show, but making a long video on one is slow.
- **Keep the tab open** while a video is being made.
- **Ten minutes** is the longest song it takes. Anything after that is cut.
- **Centered vocals work best.** If the singer is spread wide in the mix, the mouth follows the band as well.

## Monthly care

1. Open the hosted page, upload a song, save a 15 second video. If that works, all is well.
2. Look at the **Actions** tab for a red cross.
3. Run `npm outdated`. Update `mediabunny` and `@mediabunny/aac-encoder` together. Be careful with `three`, since the fur and lights depend on its details, and take new screenshots after.

## Still not perfect

- Bass, keys and vocals are estimates. Separating the instruments properly would need a large model.
- Songs that change tempo a lot, or have no clear beat, get a looser show.
- In very dense mixes, the singer may keep singing through an instrumental.
- The first load is about 17 MB, mostly the monsters and the bundled song.
