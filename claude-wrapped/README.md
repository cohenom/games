# Claude Wrapped 2026

A 70-second vertical (1080×1920, 30 fps) motion-design video in the style of a
year-in-review "wrapped" story, about a year of using Claude. There are 11 scenes
and a synth soundtrack timed to the cuts.

**The stats are sample data.** Edit the `DATA` object at the top of `index.html`
to use your own numbers, then re-render.

| File | What it does |
|---|---|
| `index.html` | The whole animation on one canvas. Each frame is a pure function of `render(t)`. Open it in a browser to play it live: click to play or pause, ←/→ to scrub. |
| `music.py` | Synthesizes `music.wav` with numpy (120 BPM, A minor, scene cuts on the downbeat). |
| `render.cjs` | Renders every frame with headless Chromium and pipes them into ffmpeg to make `claude-wrapped.mp4`. |

```bash
uv venv .venv && uv pip install --python .venv numpy
.venv/bin/python music.py     # -> music.wav
node render.cjs               # -> claude-wrapped.mp4 (~2 min)
```

This is fan-made and not affiliated with Anthropic or Spotify.
