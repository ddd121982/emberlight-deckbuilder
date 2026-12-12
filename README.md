# Emberlight

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/ddd121982/emberlight-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/ddd121982/emberlight-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

**Emberlight** is a roguelike deckbuilder that plays offline in a desktop browser.
You are Wren, the last lantern-keeper, climbing the haunted lighthouse to relight
its great lamp. Every run is a new branching map of rooms — fights, elites, rest
landings, a peddler's shop — ending in the lamp room, where the Hollow Keeper waits.

## How to play

- **Map:** click a glowing room to enter it. The road ahead is always visible.
- **Combat:** turn-based card battles. You draw 5 cards and get 3 energy each turn.
  Attacks, blocks, Burn, Weak and card-draw combine into plans — `Douse` hits
  twice as hard against a Burning enemy, `Kindle` sets the fire, `Wildfire` spreads it.
- **Enemies show their intent** above them before they act: attack, block, buff or
  weaken — plan around what is coming.
- **Rewards:** win a fight to pick one of three new cards and take gold. Rest
  landings heal or upgrade a card; the shop sells cards, removes one, or sells a
  healing draught.
- **Run ends** when you beat the Hollow Keeper (victory) or your health reaches 0.

Mouse and keyboard: click cards and rooms, or use keys `1–7` to play cards,
`E` to end your turn, `Enter` to begin, `R` to climb again.

## Play it

Serve `game/` with any static server and open `game/index.html`, or run:

```sh
node serve.ts
# open http://localhost:8080
```

No network requests, no build step — every file the game loads lives under `game/`.

## Screenshots

The scenes in `screenshots/` are real renders of the game's own code, staged
deterministically with `?shot=map|combat|reward|victory&seed=7` (see `shots.json`
and `game/src/shots.js`).

## Layout

- `game/index.html` — the page, one canvas
- `game/src/main.js` — entry point, loop, canvas fitting
- `game/src/run.js` — the run state machine and combat rules
- `game/src/cards.js` — the 17 flame cards
- `game/src/enemies.js` — the lighthouse's haunts and their intents
- `game/src/mapgen.js` — the branching climb
- `game/src/render.js` — every screen, drawn on canvas
- `game/src/input.js` — mouse and keyboard
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/random.js` — seeded random numbers
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json`

## License

MIT — see [LICENSE](LICENSE).
