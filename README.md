# Crossy Sprint

Crossy Sprint is an original lane-crossing arcade game built for desktop browsers, iPhone Safari, and GitHub Pages. Guide an arctic fox across winter roads, train tracks, rivers, and blocked safe lanes while the camera pushes forward.

## Play

Desktop:

- Arrow keys or WASD: move one tile
- Space or Enter: start and retry
- Escape: pause
- M: mute

iPhone and touch devices:

- Swipe up, down, left, or right: move one tile
- Tap the on-screen controls to start, retry, pause, and change settings

## Features

- Fixed-step deterministic game simulation
- Endless seeded lane generation
- Cars, trucks, trains, rivers, and moving logs
- Collectible winter stars
- Logical collision bounds independent of sprite size
- Bounded procedural lane chunks for stable long runs
- Keyboard and touch controls
- Best-score and settings persistence
- Reduced-motion and mute preferences
- Installable offline PWA
- Original generated voxel-inspired production art
- No backend or runtime network dependency

## Run locally

```bash
npm run serve
```

Open [http://localhost:8000](http://localhost:8000).

## Test

```bash
npm test
```

The test suite covers deterministic generation, movement, scoring, input
classification, every hazard family, pickups, bounded world cleanup, storage,
and the PWA cache manifest.

## Architecture

- `src/game/core.js`: deterministic simulation and procedural lane model
- `src/rendering/renderer.js`: device-pixel-ratio Canvas renderer and sprite atlases
- `src/input/inputs.js`: keyboard, tap, and directional swipe classification
- `src/ui/ui.js`: menu, HUD, pause, help, settings, and game-over state
- `src/platform/`: synthesized audio and local persistence
- `service-worker.js`: versioned offline cache with network-first navigation

## GitHub Pages

The repository is a static site. Publish from the `main` branch and repository root. All runtime URLs are relative so the game also works below a repository subpath.

After deployment, verify:

- `index.html`
- `src/main.js`
- `manifest.webmanifest`
- `service-worker.js`
- all sprite atlases and icons
- keyboard play
- iPhone swipe play
- Add to Home Screen and offline relaunch

## Art

The mascot, vehicle, hazard, prop, concept, and icon images were generated for Crossy Sprint. They are original project assets. Crossy Road assets, logos, characters, and screenshots are not included in the shipped game.
