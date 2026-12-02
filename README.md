# arcade-game-20261202

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/mumun110795/arcade-game-20261202/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/mumun110795/arcade-game-20261202/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**VOIDSTORM — twin-stick arena: 6 enemy classes with on-screen intent labels,
a named Dreadnought every 5 waves, 8 priced upgrades with numeric trade-offs
chosen between waves, combo ×9, endless escalation.** An original neon arena
shooter that runs entirely from static files in a desktop browser: no build
step, no network, no assets to load. One ship against endless escalating waves
of neon raiders — Mites that swarm, Darts that telegraph and lunge, Wisps that
orbit, Blooms that split, Sickles that weave, and Dreadnought Vex every fifth
wave firing radial bursts, each threat labelled in-game with its intent and
its counter. Kills feed a combo multiplier up to ×9; flying close enough to
enemy fire to *graze* it pays bonus score, gold cores pay out more, and a rare
shield pickup forgives one hit. Every cleared wave ends in a priced choice:
two upgrades, each with its gain and its cost in numbers, picked with 1/2 or a
click. Three lives, a dash with invincibility frames, synthesised WebAudio
effects and music, a codex of the whole cast (C), and an instant restart when
the storm wins.

- **Fly:** WASD or arrow keys (or drag the left half of the screen)
- **Aim & fire:** mouse (or drag the right half) — **Dash:** Space / Shift
- **Choose upgrade:** 1 / 2 or click · **Codex:** C · **Pause:** P or Esc
- **Mute:** M · **Instant restart:** R

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve the `game/` folder with any static file server and open
`game/index.html`. The hand-in program for the bounty is `main.ts`
(`MAKEFUN_OUTPUT_DIR=out node main.ts`), which delivers `game/` and
`screenshots/` with the judge's dossier.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vdsf53gd&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
