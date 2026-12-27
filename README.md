# Monster Band

A fuzzy four-piece monster band playing a full song in Three.js (WebGPU, WebGL 2 fallback) with live fur, IK, lasers, fog and camera cuts.

![Monster Band](docs/screenshot.png)

## Play

Open **Dayglow.html** in Chrome. It's fully self-contained and works offline. Press **Space** to play.

**Keys:** Space play/pause · H hide controls · W wide view · 0 music-video cuts · 1–4 solo a player. Click characters to bounce them and drag to brush their fur.

**URL options:** `?stats` · `?quality=low|full` · `?gl` · `?clean` · `?time=40.2` · `?shot=0` · `?intro=0`

## Use your own song

1. Press **Use your song**, or drop a file on the stage (MP3, WAV, M4A, FLAC, OGG, or a video with sound).
2. Wait a few seconds while it listens. Nothing is uploaded.
3. Press **Make video**, pick a shape and length, and save the MP4.

The page finds the tempo, downbeat, sections, drum hits, bass notes, chords and vocal line. The players, lasers, fog, colors and camera cuts all follow from those. **Try a new edit** keeps the performance and changes the cuts and colors. Lights › Colors and Beat flash adjust the look, and any camera view you pick is used in the video.

Videos are drawn frame by frame at full quality, so a slow computer takes longer but the result is the same. Use Chrome or Edge on Mac or Windows for H.264.

There is no stem separation, so parts are estimates. Drums and tempo are the most reliable. Vocals are read best when the singer sits in the middle of the stereo mix.

| File | What it does |
| --- | --- |
| `src/analysis/dsp.js` | Spectrum, loudness and pitch every 10 ms |
| `src/analysis/beats.js` | Tempo and beat grid |
| `src/analysis/score.js` | Each player's part |
| `src/analysis/stage.js` | Sections, lights, colors and camera cuts |
| `src/palette.js` | Color sets |
| `src/maker.js`, `src/export.js` | Upload and video panel, MP4 export |
| `src/demo*.js` | The hand-made show for the bundled song |

## Develop

Node 20.19+.

```sh
npm ci
npm run dev        # dev server
npm test           # quality, camera, show, song, analysis and contact tests
npm run portable   # build dist/ and Dayglow.html
npm run bake       # resample performance, songs and camera for Blender
```

Blender scene: **Dayglow.blend**. To rebuild it, run `studio/build.py`. Audio-analysis details are in `studio/analysis/README.md`.
