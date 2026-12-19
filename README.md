# Golden Archipelago — 12 Sorties, 18 Stages, 4 Aircraft, 18 Refits, 20 Feats, 12-Gate Ring Course

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/KembangPasir-dot/golden-archipelago-flight/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/KembangPasir-dot/golden-archipelago-flight/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

An HD golden-hour flight simulator over a living archipelago — coastal towns,
mountains, runways, lighthouses and boat traffic under a setting sun. Entry for
[make.fun](https://make.fun)'s "Make the best flight game" bounty.

## The campaign

- **12 sorties / 18 stages** across 12 named islands, in three mission kinds:
  - 🎁 **Food-aid drops** — parachute crates into glowing village rings (green predictor shows the landing spot)
  - 🛟 **Rescues** — water-land or beach-land beside the flare, load survivors, take off again
  - 💥 **Base strikes** — homing missiles against huts, depots and SAM posts that shoot back
  - every sortie ends with a graded runway landing (S / A / B / C)
- **Dynamic weather** that shifts mid-mission: golden clear, sea breeze, overcast
  dusk, monsoon rain, hard crosswind — and a wandering **tornado** you must break
  away from. **Turbulence shakes the aircraft and turns the cockpit warning lamps
  red** until you fly out of it.
- **4 aircraft** (bush seaplane, twin hauler, strike jet, golden flagship),
  **18 refits** (fit up to 4), **20 pilot feats**, a persistent pilot career,
  and a free-flight mode.
- **Ring Course** bonus mode: a 12-gate slalom of glowing target rings over
  the islands — thread the gold ring, chase the clock, dead-centre passes
  pay double. A pure-flying time trial beside the campaign.
- Chase and cockpit cameras with lit instruments, compass tape, speed/altitude
  tapes, objective marker, minimap with tornado tracking, SAM warnings.
- Original generated audio (engine, wind, chimes, booms) — no samples, no network.

## Controls

| Key | Action |
|---|---|
| W / S | Throttle |
| ↑ ↓ ← → | Pitch and bank (A / D rudder) |
| B / Space | Drop aid crate |
| X / click | Fire missile |
| G / F | Gear / flaps |
| C | Cockpit ⇄ chase camera |
| P / M / Esc | Pause / mute / menu |

## Run it

Open `game/index.html` in a desktop browser — fully offline, no build step.
The make.fun program is `main.ts` (Node 22): `MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` out and writes the judge dossier via the
vendored `vendor/makefun-game.ts` from the kit, unchanged.

MIT licensed. All art is drawn in code; all names and sounds are original.
