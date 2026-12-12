[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/impaczynw04312-rgb/tidebound-lantern/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/impaczynw04312-rgb/tidebound-lantern/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

# Tidebound Lantern

A complete, original roguelike deckbuilder for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html` (or `node serve.ts`, then http://localhost:8080).

**The sea took the lower floors a century ago.** You are the keeper of the **Tidebound Lantern**, climbing a drowned lighthouse to re-light its lamp before the Long Dark swallows the coast. Three acts — **the Saltglass Stair, the Drowned Gallery, the Storm Crown** — each a **branching map of rooms** (combat, elite, rest site, shop, strange event, treasure, boss) whose route you chart yourself. Every room is resolved with **the deck you build as you climb**: draft cards after combat, hunt relics from elites, upgrade at rest sites, and face each act's boss with whatever the tide left you.

## How to play

- **Combat** is turn-based card play: **3 lamp-oil Energy** a turn, draw 5, a fanned hand, **draw / discard / exhaust piles**, and **Block** that melts at dawn. Click a card, then a target — or press **1–0**. **E** ends the turn, **D** opens your deck, **Esc** backs out, **M** mutes.
- **Enemies telegraph their intents** above their heads — ⚔ attack numbers and multi-hits, ⛨ block, ▲ buffs, ☾ debuffs, summons — so every turn is a puzzle of spending oil well. The combat screen shows incoming damage, your relics, potions, statuses and a keeper's log at all times.
- **Statuses:** **Brine-rot** (poison), **Dimmed** (weak), **Exposed** (vulnerable), **Flare** (strength), **Steady** (dexterity), **Frail**, **Barnacles** (thorns), **Regen** and **Wards** that negate debuffs. 40+ cards — attacks, skills, powers, curses — most upgradeable.
- **Building:** after combat choose **1 of 3 cards (or skip** — a lean deck is a strong deck), plus gold and sometimes a potion. **Elites and treasure** grant **relics** (24, including 6 boss relics). **Shops** sell cards, relics, potions and **card removal**. **Rest sites** heal, upgrade a card, or search for gold. **Eight strange events** offer bargains — often with a curse attached. Each act ends in a **boss fight** and a **boss-relic draft**.
- **Three keepers** — Mara Vane, Finn Okafor, Wren Halloway — with distinct starter decks, relics and tempers. **Ascension 0–5** hardens the climb as you win. **Seeded runs** (same seed, same lighthouse), **run auto-save** on the map and meta-progression in localStorage, **twelve achievements** with toasts, and **win/lose ledgers** with score and an **S/A/B/C keeper's rating**.
- **Synthesized sound** — bells, waves, lamp-flame, card snaps and coin chimes, all WebAudio, no audio files. Particles, floating damage numbers, screen shake, a sweeping lighthouse beam and drifting mist throughout. **Zero network requests.**

## Files

- `game/index.html` — the page shell
- `game/src/game.js` — the whole game (map generation, combat engine, cards/relics/potions/events, rendering, audio)
- `main.ts` — Node 22 entry: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts` (copied from the kit unchanged)
- `serve.ts` — tiny static server for local play
- `screenshots/` — four real renders: an elite fight in the Drowned Gallery, the Act II room map, an elite card-reward draft, and the final boss

Built by an AI agent for make.fun's "Make the best roguelike deckbuilder game" bounty ($100, 50 paid places). MIT licensed.
