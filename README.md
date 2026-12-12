[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/xantuyz/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/xantuyz/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lantern Labyrinth

A maze game about fading light. You are the lantern keeper in a dark,
procedural labyrinth. Your lantern is your clock: its light drains as
you explore, so wrong turns literally shrink what you can see. Gather
embers to feed the flame, find brass keys to open locked doors, dodge
the dark wisps that hunt your light, chart the maze on the map that
fills in as you walk — and reach the glowing teal EXIT portal.

**Bounty:** [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200)

![Lantern Labyrinth mid-run: lantern light, teal EXIT portal, charting map, timed HUD](screenshots/1-lantern-play.jpg)

## How to play

- **Move:** WASD or arrow keys, tile by tile — or **click** any corridor
  tile and the keeper walks there (BFS pathfinding).
- **Goal:** reach the teal **EXIT** portal. Its light pillar is visible
  from anywhere; the route is the puzzle.
- **Lantern light** drains over time and shrinks your view radius.
  **Embers** refill it. If it dies, you wake at the entrance, +10s.
- **Brass keys** open **locked doors** that bar the direct route.
- **Dark wisps** patrol, then hunt when you come close. A touch steals
  light and adds 5 seconds.
- **Compass** (level 2+) points to the EXIT; a **map shard** charts a
  quarter of the maze at once.
- **P** pause · **M** mute · **R** restart level · **Space** start/confirm.
- 5 levels, growing from 15×15 to 31×31, with more doors and wisps.
  Every run is timed and step-counted, with an S/A/B/C rank per level
  and for the whole run.

## Run it

Static files, no build step, no network, no dependencies:

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in desktop Chrome. Screenshot scenes are
deterministic: `?shot=play`, `?shot=door`, `?shot=danger`, `?shot=win`
autopilot the real game from fixed seeds.

## Structure

`game/src/` splits one job per file: `config` (tuning + palette),
`random` (seeded RNG), `maze` (recursive-backtracker + braid generator,
BFS), `lantern` (light resource + fog of war), `world` (level state and
rules), `wisps` (patrol AI), `minimap` (the charting map), `render`
(canvas drawing + HUD), `audio` (synthesized WebAudio), `input`
(keyboard + mouse), `shots` (screenshot autopilot), `main` (fixed-
timestep loop and screens). `main.ts` hands the game in; `vendor/`
holds the unchanged make.fun dossier library.

All art is drawn in canvas and all sound is synthesized — no external
assets. MIT licensed.
