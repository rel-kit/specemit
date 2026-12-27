# CLI walkthrough

The HyperFrames composition behind the landing page's walkthrough video. `index.html` lays out four scenes (title, terminal session, the six preview views, closing line) and `walkthrough.js` animates them on one paused GSAP timeline. Everything on screen comes from `data.js` and `assets/`, which `bun run render:cli-walkthrough` generates from the repository's real transcripts and screenshots (both git-ignored). The video is silent by design.

```bash
bun run capture:cli-previews    # the screenshots it shows
bun run render:cli-walkthrough  # writes apps/docs/public/cli-preview/walkthrough.mp4 and walkthrough-poster.png
```

To work on it with a preview, run `bun run render:cli-walkthrough` once (it writes `data.js` and `assets/`), then `cd scripts/cli-walkthrough && npm run dev`. `npm run check` lints and audits the layout. `check` also leaves a background `hyperframes` process for five minutes; stop it with `pkill -f warmCheck.js` when you are done.
