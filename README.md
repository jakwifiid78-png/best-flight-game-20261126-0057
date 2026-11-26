# Kestrel Skies — Island Ring Run

![Competition](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![Rank](https://make.fun/badge/best-flight-game-20261126-0057/jakwifiid78-png/best-flight-game-20261126-0057/rank.svg)
![Reward](https://make.fun/badge/best-flight-game-20261126-0057/jakwifiid78-png/best-flight-game-20261126-0057/reward.svg)

An original flight game built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057).
You are the harbour pilot of a five-island archipelago, flying the little
high-wing Kestrel on three sorties: thread the sky rings over Pelican
Harbour, hop the strait to Turtle Island, then bring her home and land on
the harbour strip — slow, gentle and lined up, or the gear will have words.

The game is plain static files under `game/` — open `game/index.html` in a
desktop browser and it plays fully offline, no build step, no network, no
libraries. Everything is drawn and sounded by its own code: the terrain is
projected from a seeded map, and the engine note, ring chimes and thumps are
synthesized with WebAudio.

## Flying

- **W / S** — throttle up / down (Shift / Ctrl work too)
- **Arrow keys** — pitch and roll · **A / D** — roll · **Mouse** — steer
- **P** — pause · **M** — mute · **R** — retry a lost sortie · **Enter** — confirm

The flight model has habits worth learning: thrust spools instead of
snapping, the wing stalls below 21 m/s, a steep bank bleeds lift so turns
must be flown, fuel burns with throttle, and the ground is only forgiving
on the runway. The panel is a full one — heading tape, altitude, speed and
vertical-speed readouts, an attitude indicator, altimeter and airspeed
dials, a compass, fuel and hull bars, and a guide arrow that always points
at the next ring or the strip.

## Layout

- `main.ts` — the hand-in program: stages `game/` and `screenshots/` and
  writes `dossier.json` with the kit's vendored library
- `game/index.html` — the page · `game/src/` — the game, one job per file:
  `config` (tuning), `world` (the archipelago), `flight` (the model),
  `rings` (the courses), `missions` (the sortie director), `render` (the
  chase view), `instruments` (panel and HUD), `input`, `audio`, `shots`
- `screenshots/` — three renders of the game itself, taken from its own
  deterministic `?shot=` scenes
- `serve.ts` — a tiny local server for play-testing (`node serve.ts`)

## Run it

```sh
node serve.ts          # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # stage an entry
```

MIT licensed — see `LICENSE`.
