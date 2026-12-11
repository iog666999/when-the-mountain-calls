# When the Mountain Calls — An ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/iog666999/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/iog666999/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike that runs in a desktop browser from plain static
files — no build step, no network, no assets. One `@` adventurer crosses a
seeded mountain pass of nine connected regions, one keyboard turn at a time.
Each seed sets exactly one quest — recover the Sun Relic, break the Mountain
Curse, or drive out the Mountain Beast. A true clue points the way, the gear
you find gets you past the danger, and the pass changes behind you on the way
back. Death ends the run.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and play: Arrows / WASD / vi keys move, one
turn per keypress. Bump a foe to open the encounter menu — a real choice, not
an auto-attack: **1** Strike (it counterattacks), **2** Shove (2 stamina, no
counterattack), **3** Torch (scares wolves, sears wraiths), **4** Step back.
**H** chews herbs to heal, **P** pauses, **R** starts a new run.

## The mountain

- **Nine regions** (Base Camp, Pinewood, Wolf Den, Icefall, Old Shrine, The
  Crag, Old Mine, Storm Ridge, The Summit), generated from the seed
  (`?seed=N` fixes the mountain).
- **One quest per seed**, with a true clue carved on a stone in the Pinewood
  that names the goal and both ways up.
- **Gear gates danger**: Crampons cross the west ice bridge, Rope crosses the
  south chasm, Torch burns brambles and scares wolves, Lantern lights the
  dark Old Mine, the Mountain Sword strikes for 8 instead of 5.
- **The return journey changes the pass**: finishing the quest triggers an
  avalanche that seals both Summit approaches, opens a new crack below, wakes
  hungry things, and brings a storm that shrinks how far you can see. You win
  only by making it back to Base Camp.
- **Death ends the run**, and the run reports its outcome: turns, foes beaten,
  HP left.

## How it is built

- `game/src/world.js` — the mountain: seeded map, quest, gear gates, enemies,
  encounters, and the changed pass.
- `game/src/render.js` — everything drawn on one canvas: the ASCII map plus a
  side panel naming the seed, region (1–9), quest, clue and gear.
- `game/src/shots.js` — the deterministic screenshot scenes
  (`?shot=start|play|return|end`), played forward by an autopilot.
- `game/src/input.js`, `game/src/random.js`, `game/src/config.js` — input,
  seeded random, tuning.
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the kit's library.

Art is original ASCII drawn by the game's own code — no external assets, no
libraries vendored. The credits line is on screen in every view.

## Screenshots

`screenshots/` holds four real renders of the game's own code in a browser
(seed 7): `1-start.jpg` (title), `2-play.jpg` (an ordinary encounter with its
choice menu), `3-return.jpg` (the changed pass on the way back),
`4-end.jpg` (victory, with the run's outcome).

---

<sub>Entered on [make.fun](https://make.fun/?ref=7zz1jbmv&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
