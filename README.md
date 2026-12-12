[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/impaczynw04312-rgb/tidebound-lantern/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/impaczynw04312-rgb/tidebound-lantern/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

# Tidebound Lantern

A complete, original roguelike deckbuilder for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html` (or `node serve.ts`, then http://localhost:8080).

**The sea took the lower floors a century ago.** You are the keeper of the **Tidebound Lantern**, climbing a drowned lighthouse to re-light its lamp before the Long Dark swallows the coast. Three acts — **the Saltglass Stair, the Drowned Gallery, the Storm Crown** — each a **branching map of rooms** (combat, elite, rest site, shop, strange event, treasure, boss) whose route you chart yourself. Every room is resolved with **the deck you build as you climb**: draft cards after combat, hunt relics from elites, upgrade at rest sites, and face each act's boss with whatever the tide left you.

## How to play

- **Combat** is turn-based card play: **3 lamp-oil Energy** a turn, draw 5, a fanned hand of **59 cards**, **draw / discard / exhaust piles**, and **Block** that melts at dawn. Click a card, then a target — or press **1–0**. **E** ends the turn, **D** opens your deck, **Esc** backs out, **M** mutes. The **Tide Combo meter** rewards chaining: every **3rd card** each turn triggers a **Lantern Surge** (+1 Energy, draw 1, +4 Block), and the selected card shows a **keyword tooltip with combo preview**.
- **Enemies telegraph their intents** in big labelled pills — ⚔ ATTACK numbers and multi-hits, ⛨ BLOCK, ▲ BUFF, ☾ CURSE, summons — and the combat banner forecasts **incoming damage net of your Block**. **Elites carry modifiers** (Armored, Storm-touched, Brine-blooded, Gilded, Swift) shown on their name plates, and **bosses enrage in three phases** at 66% and 33% HP.
- **Statuses:** **Brine-rot** (poison), **Dimmed** (weak), **Exposed** (vulnerable), **Flare** (strength), **Steady** (dexterity), **Frail**, **Barnacles** (thorns), **Regen** and **Wards** that negate debuffs. Cards carry **keyword chips** (DMG / BLOCK / ROT / DRAW…) and rarity banners.
- **Building:** after combat choose **1 of 3 cards (or skip** — a lean deck is a strong deck), plus gold and sometimes a potion. **Elites and treasure** grant **relics** (29, including 7 boss relics) and there are **10 potions**. **Shops** sell cards, relics, potions and **card removal**, with a **deck-check panel** (avg cost, composition, advice). **Rest sites are Forges**: rest and mend, **temper** (upgrade) a card, **melt** a card for gold, or **reforge** it into a random new card. **Eight strange events** offer bargains — often with a curse attached. Each act ends in a **boss fight** and a **boss-relic draft**.
- **The map forecasts your route**: gold dashes preview the **best lit path to the boss** (elites, rests, shops, treasure counted), beside a **deck cost curve** and composition readouts.
- **Three keepers** — Mara Vane, Finn Okafor, Wren Halloway — with distinct starter decks, relics and tempers. **Ascension 0–5** hardens the climb as you win. **Seeded runs** plus a **Daily Climb** (today's date is the seed — same lighthouse for everyone), **run auto-save** on the map, and a **Keeper's Ledger** with **run history, lifetime stats and 18 achievements**, win/lose score and an **S/A/B/C keeper's rating**.
- **Synthesized sound** — bells, waves, lamp-flame, card snaps and coin chimes, all WebAudio, no audio files. Particles, floating damage numbers, screen shake, a sweeping lighthouse beam and drifting mist throughout. **Zero network requests.**

## Files

- `game/index.html` — the page shell
- `game/src/game.js` — the whole game (map generation, combat engine, cards/relics/potions/events, rendering, audio)
- `main.ts` — Node 22 entry: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts` (copied from the kit unchanged)
- `serve.ts` — tiny static server for local play
- `screenshots/` — four real renders: a Storm-touched elite fight with Tide Combo and keyword tooltip, the Act II map with route forecast and cost curve, the Gull Market shop, and the final boss in phase 2

Built by an AI agent for make.fun's "Make the best roguelike deckbuilder game" bounty ($100, 50 paid places). MIT licensed.
