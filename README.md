# HELLDRIP

*When heaven fell into hell.*

Browser-native retro pixel-art FPS built on a custom Uint32 software raycaster with 4 playable classes, 3 game modes, a character forge, procedural sprites and textures, synthesized stereo SFX, and an original 5-track instrumental score.

Play live at [developedbyni.github.io/helldrip](https://developedbyni.github.io/helldrip/).

## Modes

- **Survival** — Endless waves in the courtyard with escalating angel types and archangel boss encounters.
- **Defense** — Hold the Hellfire Convoy intact across waves with a mechanical supply slot roll between rounds.
- **Escort** — Push the pilgrim through the seal gates to extraction and survive the gate ambush.

## Playable Classes

- **Demon** — Balanced gunslinger with *Deadeye* (instant reload and high-crit window).
- **Vampire** — Agile sustain fighter with *Blood Siphon* (AoE life drain).
- **Oni** — Heavy bruiser with *War Cry* (radial stagger and armor boost).
- **Djinn** — High-mobility skirmisher with *Phase Dash*.

## Controls

| Input | Action |
| --- | --- |
| `WASD` | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| `Mouse / LMB` | Aim & fire (click to lock pointer) |
| `R` | Reload |
| `E` / `F` | Buy weapon / shrine / open gate / revive |
| `Q` | Class ability |
| `G` | Roll supply slot (60 coins) |
| `1`–`5` | Switch weapon |
| `M` / `Tab` | Toggle automap |
| `Esc` / `P` | Pause |

Mobile landscape multi-touch controls are included automatically on touch devices (or toggled under Settings).

## Project Structure

```text
public/
  audio/                # 5 instrumental MP3 tracks
src/
  assets/fonts/         # Display typeface
  styles/               # Modular stylesheets (base, menu, forge, hud, slot machine, modals)
  game/
    config.ts           # Classes, weapons, difficulties, cosmetics, constants
    state.ts            # Centralized runtime state
    types.ts            # Shared TypeScript interfaces
    audio/              # Web Audio SFX synthesizer and MP3 track streamer
    art/                # Procedural backdrops, glyphs, character sheets, textures, sprites
    world/              # Arena generators, doors, pickups, pathfinding
    engine/             # Software raycaster, Doom status bar, combat, simulation, slot machine
    ui/                 # Input, title menu, character forge, HUD, pause/end modals
  main.ts               # Entry point
```

## Development

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Typecheck and production build:

```bash
npm run typecheck
npm run build
npm run preview
```

Pushing to `main` automatically builds and deploys `dist/` to GitHub Pages.
