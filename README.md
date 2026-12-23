# Mesa Grand Prix: 3 laps, 6 karts, 4 items, 1 cactus shortcut

![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/adriansyahsc07/best-kart-racer-game-20261222-1600/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/adriansyahsc07/best-kart-racer-game-20261222-1600/reward.svg)

A top-down kart racer on a desert mesa circuit, built for the make.fun
bounty [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
New to make.fun? Join with [this referral link](https://make.fun/r/kj9js265).

You start on pole against five rival karts — Ruby, Azure, Jade, Violet and
Ember — and race 3 laps around red-and-white kerbs, past flat-top mesas
and cactus fields. Cross the checkered finish line first to win.

## How to play

| Input | Action |
|---|---|
| `W` / `↑` | drive |
| `S` / `↓` | brake and reverse |
| `A` `D` / `←` `→` | steer |
| `Shift` or hold mouse | drift (release to fire the mini-turbo) |
| `Space` / `E` / click | use held item |
| `Enter` / click | start the race |
| `R` | restart |
| `M` | mute |

- **Drift mini-turbo** — hold drift through a corner and the sparks turn
  yellow, blue, then orange. Release at blue or better for a speed burst.
- **Item boxes** — four glowing `?` rows per lap. Pickups are
  comeback-weighted: leaders draw defence, trailers draw speed.
  - **Boost** canister: a hard speed burst, even off-road.
  - **Shell**: homes on the kart ahead and spins it exactly once.
  - **Slick**: dropped behind you; whoever touches it spins once.
  - **Shield**: a bubble that eats one hit.
- **The cactus shortcut** — a signed dirt cut through the cactus field
  inside the west hairpin. It is genuinely shorter, but dirt is slow and
  the cacti bump you, so it only pays off crossed with a boost or a
  mini-turbo in hand. Sand off the racing surface is slower still.
- **Rivals** hold personal racing lines, brake for bends, dodge slicks,
  use their items, and rubber-band gently so the pack stays a race.
- HUD shows lap counter, position, race timer, best lap, held item,
  speed, drift charge and a live minimap. The finish brings confetti and
  a full results board with times.

## Running it

The game is static files under `game/` with no build step and no network
request: serve the folder with any static HTTP server and open
`game/index.html` in desktop Chrome. Locally:

```sh
node serve.ts        # then open http://localhost:8080
```

`main.ts` is the entry program: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`. Outside the grader,
`MAKEFUN_OUTPUT_DIR=out node main.ts` stands in for `/output`.
Deterministic screenshot states live at `?shot=1..4&seed=1` (see
`shots.json`).

## Layout

One job per file under `game/src/`:

- `track.js` — circuit geometry, checkpoints, shortcut zone, scenery
- `karts.js` — kart physics, drift and mini-turbo
- `ai.js` — rival racing lines and rubber-banding
- `items.js` — item boxes, boost / shell / slick / shield
- `hud.js` — lap, position, timer, item, minimap, results board
- `race.js` — race state machine: grid, laps, finish
- `render.js` — canvas drawing: desert, mesas, cacti, karts
- `audio.js` — WebAudio engine hum and jingles, no assets
- `shots.js` — deterministic screenshot states
- `main.js` — boot, keyboard + mouse input, game loop
