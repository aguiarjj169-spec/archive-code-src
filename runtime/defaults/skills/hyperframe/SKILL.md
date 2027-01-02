---
name: hyperframe
description: Use when generating MP4 video from HTML/CSS/JS compositions with HeyGen HyperFrames — scaffolding, previewing, or rendering "video as code" with GSAP/Lottie/CSS animations.
---

# HyperFrames

## Overview

HyperFrames (HeyGen, open source) turns HTML + CSS + media + seekable animations
into deterministic MP4s. You write a normal HTML document with animations; the
CLI captures it frame-by-frame in a headless Chrome and encodes the frames with
FFmpeg. No React, no DSL, no proprietary timeline — if you can build a web page,
you can build a video.

**Core principle:** rendering is seek-driven, not wall-clock driven —
`frame = floor(time * fps)`, each frame captured via Chrome's `beginFrame`. Same
input → identical output (good for CI and batch).

## When to use

- Agent-driven or templated video where HTML/CSS is the natural authoring format.
- You want determinism (regression tests, batch renders, CI).
- You want to bring GSAP, CSS keyframes, Lottie, Three.js, Anime.js, or WAAPI.

**Not for:** interactive timeline editing, or when you specifically want React
components as frames (use Remotion instead).

## Prerequisites

- **Node.js 22+** (`node --version`)
- **FFmpeg** (`ffmpeg -version`) — encodes captured frames to MP4

## Setup

Install the skills so your agent knows HyperFrames conventions, then describe the
video:

```bash
npx skills add heygen-com/hyperframes
```

Or scaffold a project manually (non-interactive flags make it agent/CI-safe):

```bash
npx hyperframes init my-video --non-interactive --example blank
```

Generated structure:

```
my-video/
  meta.json          # project metadata (name, id, created)
  index.html         # root composition
  compositions/      # additional scenes (intro.html, captions.html, ...)
  assets/            # media (video.mp4, images, audio, fonts)
```

## Quick reference

| Command | Purpose |
| --- | --- |
| `npx hyperframes init <name>` | Scaffold a project (`--non-interactive --example <name>` for CI/agents) |
| `npx hyperframes preview` | Local dev server with live reload |
| `npx hyperframes lint` | Validate compositions (catch timing/markup issues) |
| `npx hyperframes render` | Capture frames → encode MP4 |
| `--human-friendly` | Verbose, formatted output (default is plain/agent-friendly) |

## Composition conventions

These are HyperFrames-specific and not in generic web docs — get them wrong and
timing breaks:

- **Timed elements need `class="clip"`.** Anything that appears/disappears or
  animates on a schedule must carry the `clip` class so the renderer tracks it.
- **`data-*` attributes carry semantics** — start/duration/scene metadata live in
  data attributes on elements, not in a separate config file.
- **GSAP timelines must be registered** so the renderer can seek them; CSS/WAAPI
  animations are seeked natively.
- **Animation-library adapters** expose a registry on `window` (e.g.
  `window.__hfLottie`) so the seek-driven pipeline can drive them per frame.

## Core pattern (sketch)

```html
<!-- index.html — a composition is just HTML the renderer screenshots per frame -->
<section class="clip" data-start="0" data-duration="3">
  <h1 id="title" class="clip">Stories that sell</h1>
</section>
<script>
  // GSAP timeline; HyperFrames seeks it frame-by-frame (no wall-clock).
  const tl = gsap.timeline();
  tl.from("#title", { opacity: 0, y: 40, duration: 1 });
  window.__hfTimeline = tl;   // register so the renderer can seek
</script>
```

Iterate by talking to the agent like a video editor: *"make the title 2x bigger,
swap to dark mode, add a fade-out at the end"*, *"add a lower third at 0:03"*.

## Common mistakes

- **Driving animation off wall-clock time** (`setTimeout`, real `Date`). The
  pipeline seeks by frame — use seekable animations (GSAP/CSS/WAAPI/Lottie).
- **Forgetting `class="clip"` on timed elements** → they won't be tracked/timed.
- **Skipping FFmpeg install** → render fails at the encode step.
- **Running `init` interactively in an agent/CI context** → it prompts. Pass
  `--non-interactive`.
