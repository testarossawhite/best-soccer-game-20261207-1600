# Golden Hour Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/testarossawhite/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/testarossawhite/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Golden Hour Derby** — a top-down 2D soccer game for the make.fun
competition [best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600).
Ember FC (orange) vs Tide FC (blue) in a neighbourhood final played as
the sun goes down. 6v6, two-minute matches shown as 0' → 90'.

## Play

Serve `game/` with any static server and open `index.html` in a desktop
browser — no build step, no network requests:

```sh
node serve.ts   # http://localhost:8080
```

- **Move:** WASD or arrow keys — you control the ringed Ember player
  (auto-switches to the teammate nearest the ball)
- **Sprint:** Shift (drains stamina; a tired player runs slower and
  shoots weaker)
- **Shoot:** Space (aim with the mouse or your movement direction;
  shots rise off the grass)
- **Pass:** X or left-click (toward a teammate upfield)

Opponents press the ball carrier and hold their shape, goalkeepers track
the ball and dive at shots, and the crowd jumps and cheers when a goal
goes in. First to the final whistle wins.

## Files

- `game/index.html` — the page; `game/src/` holds one file per job:
  `config.js` (constants), `random.js` (seeded RNG), `input.js`
  (keyboard + mouse), `world.js` (state, physics, AI, goals, clock,
  stamina), `render.js` (pitch, players, ball, crowd, HUD, banners),
  `audio.js` (WebAudio synth SFX), `main.js` (loop, states, autoplay,
  screenshot hooks), `shots.js` (deterministic screenshot scenes).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four stills of the game itself: kickoff, a pass in
  flight, a goal, and full time.
- `?autoplay=1` runs an AI-vs-AI playthrough to full time (sets
  `document.title` to `PLAYTEST OK`); `?shot=N` stages one frozen
  screenshot scene.

## Credits

Original game, art, sounds and names — made for the make.fun bounty.
No commercial names, art, or music are used.
