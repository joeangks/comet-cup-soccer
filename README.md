# Comet Cup Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/joeangks/comet-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/joeangks/comet-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 2D soccer game: Comets (blue, you) vs Foxes (red), 5-a-side on a marked pitch with two goals, a ball that lifts off the grass on shots, a scoreboard and a match clock, and a match that ends — 2:00, or first to 3. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## The game

- **Passing, pressing, shooting, stamina.** Pass to the best-placed teammate (J / Space, or click a spot on the pitch), shoot at the far corner (K / X, or click near the Foxes' goal), sprint on Shift / L — sprinting drains the stamina bar under your player, resting restores it.
- **Teammates and opponents that think.** Your Comets push upfield into space off the ball; the Foxes press your carrier, mark, and shoot when they get in range; both goalkeepers hold their line and dive at fast balls heading for goal.
- **Feel.** A pass travels, a shot rises off its shadow, the crowd jumps and confetti falls when the ball crosses the line, and the scoreboard and clock sit on top of every frame.
- **A match that ends.** 2:00 on the clock or first to 3 goals, then a full-time screen with the result — press R to play again. Throw-ins and goal kicks restart play when the ball leaves the pitch.

## Controls

Move: WASD / Arrows · Pass: J / Space / Click · Shoot: K / X · Sprint: Shift / L · Pause: P · Restart: R

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. `game/` is static files with no build step and no network requests — serve it with any static server.

`main.ts` (Node 22, standard library only) hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

The four screenshots in `screenshots/` are real renders of this game in a desktop browser (headless Chromium, 1280×720), captured while playing with the real controls: kickoff, a passing move, a Comets goal with the GOAL! banner and confetti, and full time. Nothing is edited, composited, or borrowed. See `shots.json` for what each moment shows.

## Layout

```
main.ts                  entry point (Node 22, stdlib only)
serve.ts                 serves game/ on localhost:8080 for play-testing
vendor/makefun-game.ts   make.fun's dossier library (copied from the kit)
game/index.html          the page: canvas, title, controls
game/src/config.js       pitch, teams, tuning
game/src/input.js        keyboard + mouse state
game/src/physics.js      ball movement, collisions, goal posts
game/src/ai.js           teammate and opponent brains
game/src/match.js        scoreboard, clock, kickoff, goals, full time
game/src/render.js       pitch, goals, players, ball, crowd, scoreboard
game/src/main.js         game loop and wiring
screenshots/             kickoff, passing move, goal, full time
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
