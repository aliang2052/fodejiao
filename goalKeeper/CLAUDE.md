# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A real-time **3D** "save reel": goalkeeper Vozinha's seven saves (Cabo Verde 0–0 Spain, 2026 World Cup), rendered with Three.js and wrapped in an RPG-style game HUD. A real rigged human model dives across the goal mouth and catches the ball. No build step, no framework, no tests — three files plus image assets. UI chrome is English (game-style); nameplate/labels are Latin player names. Chinese is only in button labels and the title.

> History: this started as a flat SVG "broadcast" animation, then a photo slideshow. Both were rejected — the goal is a **realistic real-human 3D game look**, NOT compositing/cutting out the reference photos. The photos in `assets/` and `image/` are *reference only* (they define what each of the 7 saves looks like); they are not shown in the app.

## Running

Must be served over HTTP (ES module imports + CDN). Opening `index.html` via `file://` will fail.

```
python3 -m http.server 8000   # then open http://localhost:8000
```

The Soldier model, Three.js, and addons load from `cdn.jsdelivr.net` at runtime — **internet is required**. Controls: `▶ BEGIN` or `A`/`Space` plays all seven; `←`/`→` step; mouse drag orbits the camera.

## Architecture (all in `app.js`)

Three.js scene: PBR pitch/goal/net (procedural canvas textures), stadium-night lighting, `EffectComposer` post (bloom + a custom vignette/grain `ShaderPass`). `index.html` is just a `<canvas>` + the DOM HUD overlay; `style.css` is the HUD/title/RPG chrome.

- **The keeper is a real rigged GLTF human** (`Soldier.glb` from the three.js examples, loaded via jsDelivr). It is NOT built from primitives. Bones are found by name **`mixamorig`+Name** — three.js strips the colon, so it is `mixamorigHips`, not `mixamorig:Hips` (this bit us once). Don't auto-scale it from `Box3.setFromObject` — a skinned mesh's bbox is unreliable (it mis-measured ~5×); scale is set by eye (`1.0`) instead.

- **`SAVES` array** is the content+choreography source of truth. Each of the 7 entries has the shooter, threat label, a `dive` key, the shot origin `from` (metres) and rough aim `target`. The 7 saves correspond 1:1 to the reference photos in `image/` (filenames describe each action) — keep the dive type matching the real save.

- **Pose system.** `POSES` maps named poses (`ready`, `flyHiR`, `flyLoL`, `jumpHi`, `smother`, `blockLoR`, …) to per-bone **euler deltas in degrees applied on top of each bone's rest quaternion** (`apply()` does `rest * deltaQuat`). `BMAP` maps conceptual joints (`shL`,`elL`,`hipR`…) to mixamo bones. Left/right arms do **not** mirror under equal-and-opposite Z — tune by screenshot; symmetric X-axis rotations are mirror-safe. The whole-body dive (launch + tilt to horizontal) lives in `pose.root` (world position + rotation of the `keeper` group); the limbs are layered deltas.

- **Contact lock.** `predictHand()` snaps to the dive pose, reads the catching hand's world position, and sets the ball's end point there — so the ball always meets the fingertips regardless of pose tuning. This is why per-save geometry doesn't need to be pixel-perfect.

- **Playback.** `startShot(i)` → tween ready→dive (`tweenTo`/`stepTween`, rAF euler-lerp) while the ball arcs `from`→hand; at contact `onSaved()` fires the flash/`+1 SAVE` reward/quest tick, then the ball is parried clear. `playSequence()` chains all seven.

- **Debug hook:** `window.GK` exposes `startShot`, `snap(name)`, `seek(i,t)` (deterministically steps the sim to time `t` and renders — use this for screenshots; live rAF is throttled under headless capture), and `info`. The renderer uses `preserveDrawingBuffer:true` so `canvas.toDataURL()` works for captures.

## Conventions when editing

- All dive positions are **world metres**; the goal mouth is x ∈ [-3.66, 3.66], height 2.44, line at z=0, camera/field on +z.
- To retune a dive, edit its `POSES` entry and screenshot via `GK.snap('name')` or `GK.seek(i, t)` decoded from `toDataURL` — don't guess bone axes blindly.
- Adding/removing a save: keep `SAVES`, the `dive` key's `POSES` entry, and `SHOOT_POSE` in sync.
