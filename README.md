# 🏮 Lentera Labirin — Lantern Maze

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/gamespan88/lentera-labirin/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/gamespan88/lentera-labirin/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Guide the lantern keeper through seeded procedural mazes to the glowing green **EXIT** gate before the lantern oil runs out.

## How to play

- **WASD / arrow keys** — move cell to cell (or **click a cell** to walk there)
- **C** — chalk mark: ink an arrow on this cell so you never loop twice
- **F** — flare: flood the area with light and ink it onto the minimap
- **R** — restart the level · **Enter** — next maze after reaching the EXIT

The minimap ghosts the whole maze as a faint charted outline and inks bright only where you have actually walked (or flared). Locked gates sit on route-cutting cells, so golden keys in dead ends force real detours. Thorn traps spill oil, shadow patrols stalk you by shortest path and snuff your lantern on touch, and every wrong turn burns oil. Each level grows the maze, adds gates and shadows, and rotates the palette — the EXIT stays green-gold so it is always findable. The compass always points at the gate; the route is the puzzle.

## Run locally

```sh
node serve.ts        # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the make.fun dossier
```

Vanilla canvas, ES modules, procedural WebAudio, no dependencies, works offline. Deterministic with `?seed=...`; screenshot staging via `?shot=cover|tools|deep|win`.

## Structure

`game/src/` — one clear job per file: `config` (levels/palettes/tuning), `random` (seeded RNG), `maze-gen` (backtracker + braiding + BFS), `world` (rules: oil, keys, traps, patrols), `input`, `render` (board + fog), `hud`, `minimap`, `audio`, `shots`, `main` (loop).

Built for the [make.fun best-maze-game bounty](https://make.fun/bounty/best-maze-game-20261212-1200). MIT licensed.
