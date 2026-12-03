# CLASH WAR

A 2D real-time military card battler / tower defense game. Deploy troops, armor,
aircraft and strikes across a river battlefield, take down the enemy's cannon
towers and blow the opposing President out of his HQ.

Everything — art, animation, effects, music and sound — is generated
procedurally at load time. No external assets beyond two open-licensed fonts,
no dependencies, no API keys, no network access needed.

## Running

Requires Node.js 18+.

```bash
npm start
```

Then open <http://localhost:8080> in a desktop or mobile browser (portrait
works best; the game scales to any window size).

Any static file server also works, since the game is plain ES modules — e.g.
`python3 -m http.server` from the repo root.

## How to play

- **Drag** a card from your hand onto your half of the arena (or **tap** a card,
  then tap a spot). Spells and Paratroopers can be dropped anywhere.
- Cards cost **elixir** (max 10, +1 every 2.8 s, doubled in the last minute).
- You have **4 cards in hand** plus a **next** card preview; playing a card
  cycles the 8-card deck.
- Destroying an enemy cannon tower earns a **star** and opens a forward deploy
  pocket on that lane. Destroying the President's HQ earns **3 stars** and wins
  instantly.
- 3:00 regulation → most stars wins. Tied? **2:00 overtime** with sudden death,
  then a tiebreak on the lowest remaining tower HP.
- Keyboard: `1`–`4` select cards, `Esc` pauses.

The HQ ("King") tower sleeps until it is damaged or one of its cannon towers
falls. Air units can only be hit by troops that target air; tanks ignore troops
and drive straight for buildings; rocket troopers deal bonus damage to armor.

## Features

- **15 unit types / 19 cards**: riflemen, heavy gunner, sniper, rocket trooper,
  combat medic, flame trooper, paratroopers, light tank, main battle tank, APC
  (drops riflemen, spills out more when destroyed), artillery, attack
  helicopter, fighter jet flyover, drone swarm, sentry turret, plus Missile
  Strike, Airstrike and EMP Blast spells.
- Full combat simulation: lane / bridge pathfinding, ground & air targeting,
  aggro and retargeting, splash, cones, armor bonuses, minimum range, healing,
  stuns, death spawns, collision with mass.
- AI opponent with 4 difficulties (Recruit → Legend) that defends with
  counter-scoring, values spells, supports pushes and builds lane attacks.
- 6 arenas across woodland, desert and winter biomes, unlocked by trophies.
- Animated Presidents with expressions, poses, speech bubbles and a dramatic
  ejection when their HQ falls.
- Particle explosions, smoke columns, fire, tracers, muzzle flashes, scorch
  decals, wrecks, rubble, screen shake, spinning rotors, parachutes.
- Synthesized WebAudio SFX, reactive battle music, jingles.
- Menu, deck builder, card collection with details, shop (supply drops, gem
  exchange, card purchases), settings, battle HUD, results with rewards, XP,
  trophies and stats. Progress is saved to `localStorage`.

## Architecture

```
src/
  core/      config, seeded RNG, math, save data, audio engine
  data/      unit stats, cards, arenas & AI difficulties
  game/      headless deterministic simulation (battle, navigation, deck, towers, AI)
  art/       procedural sprite / texture / arena / UI art generation
  render/    battle renderer and particle effects
  ui/        widgets and scenes (menu, deck, shop, battle, results, settings)
  main.js    boot, scene manager, input routing, main loop
```

The simulation (`src/game`) has no rendering or DOM dependencies. It runs at a
fixed 60 Hz step with a seeded RNG, and every player action is a command passed
to `battle.issue({team, cardId, x, y})`. The renderer only consumes the
simulation state and emitted events. Because of this, lockstep multiplayer only
needs the command stream exchanged between clients (the same way the AI and the
local player already feed it).

## Development tools

```bash
npm test                     # headless AI-vs-AI matches: rules, legality, balance
node tools/simtest.mjs 100   # more matches
```

The `tools/*.mjs` Playwright scripts (`autoplay`, `battleshot`, `scenes`,
`destroy`) drive the real game in headless Chromium and capture screenshots;
each takes an output directory as its first argument.

## Credits

Fonts: Black Ops One and Russo One, SIL Open Font License (see `assets/fonts`).
All other content is original and generated in code.
