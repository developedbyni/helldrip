# HELLDRIP

*Kill an angel. Steal its gifts.*

Browser-native retro pixel-art FPS built on a custom Uint32 software raycaster with 4 playable classes, 3 game modes, a character forge, procedural sprites and textures, synthesized stereo SFX, and an original 5-track instrumental score.

Play live at [developedbyni.github.io/helldrip](https://developedbyni.github.io/helldrip/).

[CrazyGames upload instructions](#crazygames-basic-launch)

## Modes

- **Survival** — Endless waves in the courtyard with escalating angel types and archangel boss encounters.
- **Defense** — Hold the Hellfire Convoy intact across waves with a mechanical supply slot roll between rounds.
- **Escort** — Push the pilgrim through the seal gates to extraction and survive the gate ambush.

## Combat

Slide into a jump to carry speed, then jump on landing to keep it. Reap an incoming shot to fire it back, or finish a marked angel up close for health and a fresh magazine. Hit with one weapon and switch within 1.6 seconds for a stronger opening shot.

The first kill grants a returning halo. Later gifts can give you a second jump, restore ammo when hit, raise an ally, call lightning or trade health for weapon power. Shoot glowing cracks to blast paths through cover. When a red lightning ring appears, move clear or Reap to send the strike back.

Choose one of three pacts between waves or at an escort checkpoint. Pacts last for that run. Pause to check your build.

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
| `C` | Slide |
| `Right click` / `V` | Reap |
| `X` | Spend 8 HP for 6 seconds of fury with Blasphemy |
| `1`–`3` during a pact | Choose an offer |
| `Mouse / LMB` | Aim & fire (click to lock pointer) |
| `R` | Reload |
| `E` / `F` | Buy weapon / shrine / open gate / revive |
| `Q` | Class ability |
| `G` | Roll supply slot (60 coins) |
| `1`–`5` | Switch weapon |
| `M` / `Tab` | Toggle automap |
| `Esc` / `P` | Pause |

Mobile landscape controls are enabled from device information or the primary pointing device. You can override this under Settings.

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

## CrazyGames Basic Launch

[Play the preview](https://htmlpreview.github.io/?https://raw.githubusercontent.com/developedbyni/helldrip/helldrip-preview/index.html). The preview branch hosts the standalone game and a separate CrazyGames download. The listing archive is available through nightly.link.

- [helldrip-crazygames.zip](https://raw.githubusercontent.com/developedbyni/helldrip/helldrip-preview/helldrip-crazygames.zip) contains the playable game.
- [helldrip-listing.zip](https://nightly.link/developedbyni/helldrip/workflows/listing/crazygames/helldrip-listing.zip) contains the listing materials.

If a download fails, sign in to GitHub and use the Artifacts section of the latest successful [CrazyGames branch build](https://github.com/developedbyni/helldrip/actions/workflows/deploy.yml?query=branch%3Acrazygames). Extract the game ZIP first. The upload folder should open directly to `index.html`, `favicon.svg`, `assets/` and `audio/`.

1. In the [Developer Portal](https://developer.crazygames.com/submit), select HTML5, single player and landscape. Upload the extracted game files together, preserving their directories. Leave fullscreen and rotation to CrazyGames.
2. Use [the description and controls](docs/crazygames.txt) for the listing. The GitHub fallback for **helldrip-listing** is the latest successful [listing media run](https://github.com/developedbyni/helldrip/actions/workflows/listing.yml). Upload the three PNG covers and two silent MP4 previews in their separate media fields. Run the workflow manually to refresh expired media.
3. In the portal preview, check mouse capture, pause with P, resume, touch aiming, and mute. Confirm gameplay starts on entering a mission and stops on pause, exit, death or victory. Review the fantasy violence and random supply rewards against the current content rules before submitting.

### Local builds

Use Node 22 and `npm ci`. The standard `npm run build` still produces the standalone site in `dist/`. The CrazyGames build loads SDK v3 asynchronously, supports host mute and device detection, and keeps working without the SDK. It has no ads, account requirement or cloud saves. Forged outfits use local storage when available.

```bash
npm run build:crazygames
npm run preview:crazygames
```

The build produces `build/crazygames/` and `build/helldrip-crazygames.zip`. Packaging uses zip and unzip on macOS/Linux or the included tar.exe on modern Windows. The script checks paths, required assets, file count and total uncompressed size.

### Browser and media checks

With Chrome installed, run `npm install --no-save --ignore-scripts playwright-core@1.55.0` after installing project dependencies. Run `node scripts/test-crazygames.mjs` after building to exercise all modes in an iframe with a simulated SDK and an offline fallback. Run `node scripts/test-combat.mjs` for movement, combat and pact checks. Verify the final build in the portal too.

With FFmpeg and ffprobe on PATH, `node scripts/capture-crazygames.mjs` writes covers and previews to `build/listing/`. The capture runs scripted encounters through the game's renderer and simulation at 30 fps. It never ships with the game.
