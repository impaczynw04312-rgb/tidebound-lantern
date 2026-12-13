// Tidebound Lantern — a roguelike deckbuilder about keeping the light.
// An original, complete deckbuilding roguelike for the desktop browser:
// plain static files, no library, no network request, synthesized
// WebAudio only.
//
// The sea took the lower floors a century ago and never gave them back.
// You are the keeper of the Tidebound Lantern, climbing a drowned
// lighthouse whose lamp must be re-lit before the Long Dark swallows the
// coast. Three acts — the Saltglass Stair, the Drowned Gallery, the
// Storm Crown — each a branching map of rooms (combat, elite, rest,
// shop, event, treasure, boss) you chart your own route through, and
// every room is resolved with the deck you build as you climb.
//
// Turn-based card combat: 3 lamp-oil energy a turn, a fanned hand,
// draw / discard / exhaust piles, block that melts at dawn, and a full
// status vocabulary — Brine-rot (poison), Dimmed (weak), Exposed
// (vulnerable), Flare (strength), Steady (dexterity), Frail, Barnacles
// (thorns), Regen and Wards. Enemies telegraph intents (attack numbers,
// multi-hits, buffs, debuffs, block) so every turn is a puzzle of
// spending oil well. After combat: gold, potions and a choice of 1 of 3
// cards (or skip). Elites and treasure chests grant relics; shops sell
// cards, relics, potions and card removal; rest sites heal or upgrade a
// card; strange events offer bargains; each act ends in a boss fight
// and a boss-relic draft. Three keepers with different starter decks,
// relics and tempers; ascension levels 0-5 that harden the climb;
// seeded runs (share the seed, share the lighthouse); run saves and
// meta-progression in localStorage; twelve achievements; win/lose
// ledgers with score and an S/A/B/C keeper's rating; particles,
// floating damage, screen shake and a synthesized soundscape of bells,
// waves and lamp-flame. Mouse and keyboard: 1-0 play cards, E ends the
// turn, D opens the deck, Esc backs out, M mutes.
//
// v2 systems: a Tide Combo meter (every 3rd card each turn triggers a
// Lantern Surge: +1 Energy, draw 1, 4 Block), elite modifiers (Armored,
// Storm-touched, Brine-blooded, Gilded, Swift — telegraphed on the enemy
// name plate), three-phase bosses that enrage at 66% and 33% HP, a rest
// site Forge (temper/upgrade, melt a card for gold, reforge a card into a
// new one), a Daily Climb with a date seed, a Keeper's Ledger (run
// history, lifetime stats, 18 achievements), a map route forecast that
// previews the best lit path to the boss, deck cost-curve readouts, and
// keyword tooltips with combo preview on the selected/hovered card.
// 59 cards, 29 relics, 10 potions, 18 enemy kinds.
//
// v3 systems: Tide Phases — combat weather that cycles Flood / Slack /
// Ebb / Storm every turn and bends the rules (Flood: your attacks +2 and
// Brine-rot ticks +2; Slack: Block gains +2; Ebb: draw +1; Storm: ALL
// attacks hit harder and Lantern Surges strike every enemy), forecast in
// the combat banner; a Companion for every keeper (Pip the moth, the
// Chart Gull, the Cog Mouse, Vesper the eel) that charges Bond as you
// play cards, unleashes a keeper-specific ability at full Bond (click or
// F), and levels up across the run; Card Fusion at the rest-site Forge —
// weld two cards into one fused card that keeps both effects at a
// discounted cost; a Deck Archetype tracker (Brine Alchemist, Storm
// Dancer, Bulwark, Ember Court) scoring your deck live, with tier I-III
// synergy bonuses that actually fire in combat; and a fourth keeper,
// Sable Quinn the storm-diver, plus a content pack: 67 cards, 33 relics,
// 12 potions, 20 enemy kinds, 11 events, 22 achievements.
//
// v4 systems: the Lantern Constellation — a meta-progression star map of
// 12 unlockable stars in four branches (Flame / Tide / Gull / Bond),
// bought with Starlight earned at the end of every run and bending every
// future climb (+Max HP, starting Block/Flare/Bond, shop discounts…);
// Storm Markets — wandering-merchant rooms on every act map with six
// priced offers (rare card, relic, fusion & temper services, tonic
// bundle, a blood bargain, a mystery crate), a rotating -40% storm sale
// and a once-per-visit haggle that can backfire; and an animated
// run-summary ledger — damage-by-combat graph, most-played cards, final
// deck and relic roll-call, Starlight earned. 25 achievements. The whole
// coast is re-lit brighter: dawn-teal skies, saturated cards and foes.
'use strict';

// ---------------------------------------------------------------- utils
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const W = 1280, H = 720;
function makeRng(seed) {
  const r = { a: seed >>> 0 };
  r.next = () => {
    r.a = (r.a + 0x6D2B79F5) | 0;
    let t = Math.imul(r.a ^ (r.a >>> 15), 1 | r.a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (n) => Math.floor(r.next() * n);
  r.range = (a, b) => a + r.int(b - a + 1);
  r.pick = (arr) => arr[r.int(arr.length)];
  r.chance = (p) => r.next() < p;
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = r.int(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  r.weighted = (pairs) => { let s = 0; for (const p of pairs) s += p[1]; let x = r.next() * s; for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; } return pairs[pairs.length - 1][0]; };
  return r;
}
const hash2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const fmtTime = (sec) => { sec = Math.max(0, Math.floor(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

// ---------------------------------------------------------------- cards
// fx keys: dmg hits block draw energy poison weak vuln str dex heal aoe
// exhaust self gold thorns regen ward frail silt dmgPerPoison unplayable
// power:{str,dex,regen,thorns,energy,draw,block,poisonAll}
const CARDS = {};
function defCard(id, name, cost, type, rarity, icon, hue, text, fx, up, target) {
  CARDS[id] = { id, name, cost, type, rarity, icon, hue, text, fx, up: up || {}, target: target || (type === 'attack' && !fx.aoe ? 'enemy' : 'none') };
}
// starter / basic
defCard('jab', 'Harpoon Jab', 1, 'attack', 'basic', 'harpoon', 205, 'Deal 6 damage.', { dmg: 6 }, { dmg: 9 });
defCard('guard', 'Oilskin Guard', 1, 'skill', 'basic', 'shield', 160, 'Gain 5 Block.', { block: 5 }, { block: 8 });
defCard('swing', 'Lantern Swing', 1, 'attack', 'basic', 'lantern', 42, 'Deal 8 damage. Apply 1 Dimmed.', { dmg: 8, weak: 1 }, { dmg: 11 });
defCard('chart', 'Chart the Shoals', 1, 'skill', 'basic', 'map', 190, 'Draw 2 cards.', { draw: 2 }, { draw: 3 });
defCard('brine', 'Brine Dart', 1, 'attack', 'basic', 'dart', 130, 'Deal 4 damage. Apply 3 Brine-rot.', { dmg: 4, poison: 3 }, { poison: 5 });
// attacks
defCard('hook', 'Tide Hook', 1, 'attack', 'common', 'hook', 200, 'Deal 5 damage. Draw 1 card.', { dmg: 5, draw: 1 }, { dmg: 8 });
defCard('gaffs', 'Twin Gaffs', 1, 'attack', 'common', 'gaff', 215, 'Deal 4 damage twice.', { dmg: 4, hits: 2 }, { dmg: 6 });
defCard('kelp', 'Kelp Lash', 1, 'attack', 'common', 'kelp', 120, 'Deal 6 damage. Apply 2 Dimmed.', { dmg: 6, weak: 2 }, { dmg: 9 });
defCard('lowtide', 'Low Tide', 1, 'attack', 'common', 'wave', 195, 'Deal 7 damage. Gain 6 Block.', { dmg: 7, block: 6 }, { dmg: 10, block: 9 });
defCard('shellbreak', 'Shellbreaker', 2, 'attack', 'common', 'shell', 28, 'Deal 12 damage. Apply 2 Exposed.', { dmg: 12, vuln: 2 }, { dmg: 16 });
defCard('stormlamp', 'Storm Lantern', 2, 'attack', 'uncommon', 'storm', 255, 'Deal 8 damage to ALL enemies.', { dmg: 8, aoe: 1 }, { dmg: 11 });
defCard('belltoll', 'Bell Toll', 2, 'attack', 'uncommon', 'bell', 45, 'Deal 5 damage and apply 1 Exposed to ALL enemies.', { dmg: 5, aoe: 1, vuln: 1 }, { dmg: 8 });
defCard('whirl', 'Whirlpool Cut', 2, 'attack', 'uncommon', 'whirl', 185, 'Deal 3 damage 3 times.', { dmg: 3, hits: 3 }, { dmg: 4 });
defCard('glass', 'Glass Harpoon', 1, 'attack', 'uncommon', 'harpoon', 175, 'Deal 10 damage. Draw 2. Exhaust.', { dmg: 10, draw: 2, exhaust: 1 }, { dmg: 14 });
defCard('saltwound', 'Salt in the Wound', 1, 'attack', 'uncommon', 'salt', 95, 'Deal damage equal to 3 + the target\'s Brine-rot.', { dmg: 3, dmgPerPoison: 1 }, { dmg: 6 });
defCard('sunbeam', 'First Sunbeam', 2, 'attack', 'uncommon', 'sun', 48, 'Deal 14 damage. Heal 3 HP.', { dmg: 14, heal: 3 }, { dmg: 18, heal: 5 });
defCard('anchor', 'Anchor Drop', 3, 'attack', 'rare', 'anchor', 220, 'Deal 20 damage. Apply 2 Dimmed and 2 Exposed.', { dmg: 20, weak: 2, vuln: 2 }, { dmg: 27 });
defCard('finallight', 'The Final Light', 3, 'attack', 'rare', 'lantern', 40, 'Deal 26 damage. Exhaust.', { dmg: 26, exhaust: 1 }, { dmg: 34 });
defCard('riptide', 'Riptide', 0, 'attack', 'uncommon', 'wave', 200, 'Deal 5 damage. Draw 1 card.', { dmg: 5, draw: 1 }, { dmg: 8 });
defCard('crabhammer', 'Crab Hammer', 2, 'attack', 'common', 'crab', 12, 'Deal 13 damage.', { dmg: 13 }, { dmg: 17 });
defCard('mothflame', 'Moth & Flame', 1, 'attack', 'rare', 'moth', 35, 'Deal 7 damage. Gain 1 Flare. Exhaust.', { dmg: 7, str: 1, exhaust: 1 }, { dmg: 10, str: 2 });
// skills
defCard('saltward', 'Salt Ward', 1, 'skill', 'common', 'shield', 150, 'Gain 9 Block.', { block: 9 }, { block: 13 });
defCard('trimwick', 'Trim the Wick', 0, 'skill', 'common', 'flame', 38, 'Gain 1 Energy. Draw 1. Exhaust.', { energy: 1, draw: 1, exhaust: 1 }, { draw: 2 });
defCard('fogveil', 'Fog Veil', 1, 'skill', 'common', 'fog', 210, 'Gain 6 Block. Apply 1 Dimmed to ALL enemies.', { block: 6, weak: 1, aoe: 1 }, { block: 9 });
defCard('expose', 'Expose the Reef', 1, 'skill', 'common', 'reef', 170, 'Apply 2 Exposed. Draw 1 card.', { vuln: 2, draw: 1 }, { vuln: 3 }, 'enemy');
defCard('brineflask', 'Brine Flask', 1, 'skill', 'common', 'flask', 125, 'Apply 6 Brine-rot.', { poison: 6 }, { poison: 9 }, 'enemy');
defCard('dim', 'Dim the Gloom', 2, 'skill', 'uncommon', 'moon', 260, 'Apply 2 Dimmed to ALL enemies. Draw 1.', { weak: 2, aoe: 1, draw: 1 }, { cost: 1 });
defCard('mend', 'Mend the Nets', 1, 'skill', 'common', 'net', 140, 'Heal 4 HP. Gain 6 Block.', { heal: 4, block: 6 }, { heal: 7, block: 9 });
defCard('lampoil', 'Cask of Lamp Oil', 0, 'skill', 'uncommon', 'oil', 44, 'Gain 2 Energy. Exhaust.', { energy: 2, exhaust: 1 }, { energy: 3 });
defCard('deepbreath', 'Deep Breath', 1, 'skill', 'common', 'wave', 195, 'Gain 5 Block. Draw 2 cards.', { block: 5, draw: 2 }, { block: 8 });
defCard('chain', 'Anchor Chain', 1, 'skill', 'uncommon', 'chain', 230, 'Apply 2 Dimmed and 2 Exposed.', { weak: 2, vuln: 2 }, { weak: 3, vuln: 3 }, 'enemy');
defCard('secondwind', 'Second Wind', 1, 'skill', 'uncommon', 'wind', 180, 'Heal 7 HP. Exhaust.', { heal: 7, exhaust: 1 }, { heal: 11 });
defCard('tidesense', 'Tide Sense', 1, 'skill', 'uncommon', 'eye', 275, 'Draw 3 cards. Gain 1 Energy. Exhaust.', { draw: 3, energy: 1, exhaust: 1 }, { cost: 0 });
defCard('wardstone', 'Wardstone', 1, 'skill', 'rare', 'stone', 265, 'Gain 8 Block and 1 Ward (negate a debuff).', { block: 8, ward: 1 }, { block: 12 });
defCard('goldennet', 'The Golden Net', 1, 'skill', 'rare', 'net', 46, 'Gain 25 Gold. Draw 1. Exhaust.', { gold: 25, draw: 1, exhaust: 1 }, { gold: 40 });
defCard('sacrifice', 'Burn the Logbook', 0, 'skill', 'rare', 'book', 18, 'Lose 3 HP. Gain 2 Energy. Draw 2. Exhaust.', { self: 3, energy: 2, draw: 2, exhaust: 1 }, { draw: 3 });
// powers
defCard('keeperflame', "Keeper's Flame", 1, 'power', 'uncommon', 'flame', 36, 'Gain 2 Flare (Strength).', { power: { str: 2 } }, { power: { str: 3 } });
defCard('steadylamp', 'Steady Lantern', 1, 'power', 'uncommon', 'lantern', 160, 'Gain 2 Steady (Dexterity).', { power: { dex: 2 } }, { power: { dex: 3 } });
defCard('barnacles', 'Barnacle Armour', 1, 'power', 'common', 'shell', 105, 'Gain 3 Barnacles (Thorns).', { power: { thorns: 3 } }, { power: { thorns: 5 } });
defCard('everwick', 'Ever-Burning Wick', 2, 'power', 'rare', 'flame', 42, 'Gain 1 extra Energy every turn.', { power: { energy: 1 } }, { cost: 1 });
defCard('moontide', 'Moon Tide', 1, 'power', 'rare', 'moon', 240, 'Draw 1 extra card every turn.', { power: { draw: 1 } }, { cost: 0 });
defCard('saltsaint', 'Salt Saint', 1, 'power', 'uncommon', 'halo', 52, 'Heal 3 HP at the start of every turn.', { power: { regen: 3 } }, { power: { regen: 5 } });
defCard('stormheart', 'Storm Heart', 2, 'power', 'rare', 'storm', 258, 'At the start of your turn, apply 2 Brine-rot to ALL enemies.', { power: { poisonAll: 2 } }, { power: { poisonAll: 3 } });
defCard('tidewall', 'Tidewall', 2, 'power', 'uncommon', 'wave', 190, 'Gain 4 Block at the start of every turn.', { power: { block: 4 } }, { power: { block: 6 } });
// v2 cards: combo-friendly chains, prism/ward tech, storm payoffs
defCard('galehook', 'Gale Hook', 1, 'attack', 'common', 'hook', 185, 'Deal 6 damage. Draw 1 card.', { dmg: 6, draw: 1 }, { dmg: 9 });
defCard('prism', 'Prism Lens', 1, 'skill', 'uncommon', 'lens', 290, 'Gain 7 Block and 1 Ward. Draw 1.', { block: 7, ward: 1, draw: 1 }, { block: 10 });
defCard('undertow', 'Undertow', 2, 'attack', 'uncommon', 'wave', 215, 'Deal 6 damage and apply 3 Brine-rot to ALL enemies.', { dmg: 6, aoe: 1, poison: 3 }, { dmg: 9, poison: 4 });
defCard('sunspear', 'Sun Spear', 2, 'attack', 'uncommon', 'sun', 46, 'Deal 7 damage twice.', { dmg: 7, hits: 2 }, { dmg: 9 });
defCard('tideledger', 'Tide Ledger', 0, 'skill', 'uncommon', 'book', 48, 'Gain 18 Gold. Draw 1. Exhaust.', { gold: 18, draw: 1, exhaust: 1 }, { gold: 30 });
defCard('emberdance', 'Ember Dance', 1, 'skill', 'common', 'flame', 24, 'Gain 1 Flare and 6 Block.', { str: 1, block: 6 }, { block: 10 });
defCard('deepanchor', 'Deep Anchor', 2, 'attack', 'common', 'anchor', 225, 'Deal 11 damage. Gain 8 Block.', { dmg: 11, block: 8 }, { dmg: 15, block: 11 });
defCard('moonwell', 'Moonwell Draught', 1, 'skill', 'rare', 'moon', 250, 'Heal 6 HP. Gain 1 Energy. Exhaust.', { heal: 6, energy: 1, exhaust: 1 }, { heal: 10 });
defCard('glassstorm', 'Glass Storm', 3, 'attack', 'rare', 'storm', 275, 'Deal 12 damage and apply 2 Exposed to ALL enemies.', { dmg: 12, aoe: 1, vuln: 2 }, { dmg: 16 });
defCard('stormchoir', 'Storm Choir', 2, 'power', 'rare', 'bell', 262, 'Each turn: apply 2 Brine-rot to ALL and draw 1 extra card.', { power: { poisonAll: 2, draw: 1 } }, { cost: 1 });
defCard('lanternkeeper', "Lanternkeeper's Oath", 1, 'power', 'uncommon', 'lantern', 44, 'Each turn: gain 3 Block and heal 2 HP.', { power: { block: 3, regen: 2 } }, { power: { block: 5, regen: 3 } });
defCard('riptidequeen', 'Riptide Queen', 2, 'attack', 'rare', 'crown', 200, 'Deal 3 damage 3 times. Plus Brine-rot each hit.', { dmg: 3, hits: 3, dmgPerPoison: 1 }, { dmg: 5 });
// v3 cards: tide-shifting, companion Bond, archetype payoffs
defCard('floodgate', 'Floodgate Slam', 2, 'attack', 'uncommon', 'wave', 198, 'Deal 10 damage. Advance the Tide Phase.', { dmg: 10, tide: 1 }, { dmg: 14 });
defCard('slackwater', 'Slackwater Veil', 1, 'skill', 'common', 'fog', 175, 'Gain 8 Block. Advance the Tide Phase. Draw 1.', { block: 8, tide: 1, draw: 1 }, { block: 12 });
defCard('companioncall', "Companion's Call", 0, 'skill', 'uncommon', 'feather', 95, 'Gain 3 Companion Bond. Draw 1. Exhaust.', { bond: 3, draw: 1, exhaust: 1 }, { bond: 4 });
defCard('synergyblade', 'Synergy Blade', 1, 'attack', 'rare', 'sword', 320, 'Deal 6 damage, +3 per Archetype tier you hold.', { dmg: 6, dmgPerTier: 3 }, { dmg: 9 });
defCard('eelstrike', 'Eel Strike', 1, 'attack', 'common', 'storm', 160, 'Deal 5 damage. Gain 2 Companion Bond.', { dmg: 5, bond: 2 }, { dmg: 8 });
defCard('stormdiver', "Storm-Diver's Plunge", 2, 'attack', 'rare', 'anchor', 235, 'Deal 9 damage to ALL enemies. Advance the Tide.', { dmg: 9, aoe: 1, tide: 1 }, { dmg: 13 });
defCard('bondward', 'Bondward Charm', 1, 'skill', 'common', 'heart', 330, 'Gain 7 Block and 2 Companion Bond.', { block: 7, bond: 2 }, { block: 11 });
defCard('archetypeheart', 'Heart of the Archetype', 2, 'power', 'rare', 'crown', 300, 'Each turn: gain 2 Block and 1 Bond per Archetype tier.', { power: { block: 2, bond: 1 } }, { cost: 1 });
// curses / status
defCard('waterlogged', 'Waterlogged', 0, 'curse', 'curse', 'drop', 210, 'Unplayable. The pages stick together.', { unplayable: 1 });
defCard('cracked', 'Cracked Lens', 0, 'curse', 'curse', 'lens', 270, 'Unplayable. At end of turn, lose 1 HP if in hand.', { unplayable: 1, endHandSelf: 1 });
defCard('silt', 'Silt', 0, 'status', 'status', 'silt', 35, 'Unplayable. Exhausts at end of turn.', { unplayable: 1, ethereal: 1 });
const REWARD_POOL = Object.values(CARDS).filter(c => ['common', 'uncommon', 'rare'].includes(c.rarity));
function singleFx(id, up) {
  const base = CARDS[id];
  if (!up) return base.fx;
  const fx = { ...base.fx, ...base.up };
  if (base.up.power) fx.power = { ...(base.fx.power || {}), ...base.up.power };
  return fx;
}
// A fused card (Forge fusion) keeps BOTH cards' effects: numeric effects
// add, hits take the higher, AoE if either half splashes, powers merge.
function cardFx(inst) {
  if (!inst.fused) return singleFx(inst.id, inst.up);
  const a = singleFx(inst.id, inst.up), b = singleFx(inst.fused, inst.fusedUp);
  const fx = {};
  for (const src of [a, b]) for (const [k, v] of Object.entries(src)) {
    if (k === 'power') { fx.power = fx.power || {}; for (const [pk, pv] of Object.entries(v)) fx.power[pk] = (fx.power[pk] || 0) + pv; }
    else if (k === 'hits') fx.hits = Math.max(fx.hits || 1, v);
    else if (typeof v === 'number') fx[k] = (fx[k] || 0) + v;
    else fx[k] = v;
  }
  if (fx.hits === 1) delete fx.hits;
  return fx;
}
function cardCost(inst) {
  const one = (id, up) => { const b = CARDS[id]; return up && b.up.cost !== undefined ? b.up.cost : b.cost; };
  if (!inst.fused) return one(inst.id, inst.up);
  return clamp(one(inst.id, inst.up) + one(inst.fused, inst.fusedUp) - 1, 0, 3); // fusion discount
}
function cardName(inst) {
  if (!inst.fused) return CARDS[inst.id].name + (inst.up ? '+' : '');
  return CARDS[inst.id].name + (inst.up ? '+' : '') + ' + ' + CARDS[inst.fused].name + (inst.fusedUp ? '+' : '');
}
function cardTarget(inst) {
  const fx = cardFx(inst);
  if (fx.aoe) return 'none';
  if (CARDS[inst.id].target === 'enemy') return 'enemy';
  if (inst.fused && CARDS[inst.fused].target === 'enemy') return 'enemy';
  return 'none';
}
function cardText(inst) {
  const b = CARDS[inst.id], fx = cardFx(inst);
  if (!inst.up && !inst.fused) return b.text;
  // upgraded text: regenerate from fx where numbers changed, else mark +
  const parts = [];
  if (fx.dmg) parts.push(`Deal ${fx.dmg} damage${fx.hits ? ' ' + fx.hits + ' times' : ''}${fx.aoe ? ' to ALL enemies' : ''}.`);
  if (fx.dmgPerPoison) parts.push("Plus damage equal to the target's Brine-rot.");
  if (fx.block) parts.push(`Gain ${fx.block} Block.`);
  if (fx.poison) parts.push(`Apply ${fx.poison} Brine-rot${fx.aoe ? ' to ALL' : ''}.`);
  if (fx.weak) parts.push(`Apply ${fx.weak} Dimmed${fx.aoe ? ' to ALL' : ''}.`);
  if (fx.vuln) parts.push(`Apply ${fx.vuln} Exposed${fx.aoe ? ' to ALL' : ''}.`);
  if (fx.str) parts.push(`Gain ${fx.str} Flare.`);
  if (fx.heal) parts.push(`Heal ${fx.heal} HP.`);
  if (fx.energy) parts.push(`Gain ${fx.energy} Energy.`);
  if (fx.draw) parts.push(`Draw ${fx.draw} card${fx.draw > 1 ? 's' : ''}.`);
  if (fx.gold) parts.push(`Gain ${fx.gold} Gold.`);
  if (fx.self) parts.push(`Lose ${fx.self} HP.`);
  if (fx.ward) parts.push(`Gain ${fx.ward} Ward.`);
  if (fx.dex) parts.push(`Gain ${fx.dex} Steady.`);
  if (fx.tide) parts.push('Advance the Tide Phase.');
  if (fx.bond) parts.push(`Gain ${fx.bond} Companion Bond.`);
  if (fx.dmgPerTier) parts.push(`+${fx.dmgPerTier} damage per Archetype tier.`);
  if (fx.power) {
    const p = fx.power;
    if (p.str) parts.push(`Gain ${p.str} Flare.`);
    if (p.dex) parts.push(`Gain ${p.dex} Steady.`);
    if (p.thorns) parts.push(`Gain ${p.thorns} Barnacles.`);
    if (p.energy) parts.push(`Gain ${p.energy} extra Energy every turn.`);
    if (p.draw) parts.push(`Draw ${p.draw} extra card every turn.`);
    if (p.regen) parts.push(`Heal ${p.regen} HP each turn.`);
    if (p.block) parts.push(`Gain ${p.block} Block each turn.`);
    if (p.poisonAll) parts.push(`Apply ${p.poisonAll} Brine-rot to ALL each turn.`);
    if (p.bond) parts.push(`Gain ${p.bond} Companion Bond each turn per Archetype tier.`);
  }
  if (fx.exhaust) parts.push('Exhaust.');
  return parts.join(' ') || b.text;
}

// ---------------------------------------------------------------- keepers
const KEEPERS = [
  { id: 'mara', name: 'Mara Vane', title: 'Keeper of the Saltglass Stair', hp: 78, hue: 42, relic: 'brasskey',
    blurb: 'Balanced and stubborn. Lantern swings dim the gloom; her brass key opens every first door a little wider.',
    companion: 'pip',
    deck: ['jab', 'jab', 'jab', 'jab', 'guard', 'guard', 'guard', 'guard', 'swing', 'saltward'] },
  { id: 'finn', name: 'Finn Okafor', title: 'Tide-cartographer', hp: 70, hue: 150, relic: 'chartcase',
    blurb: 'Charts shoals no one else can see. Draws deep, poisons the brine, and trusts the map more than the lamp.',
    companion: 'gull',
    deck: ['jab', 'jab', 'jab', 'guard', 'guard', 'guard', 'brine', 'brine', 'chart', 'chart'] },
  { id: 'wren', name: 'Wren Halloway', title: 'Clockwork lamplighter', hp: 84, hue: 265, relic: 'flywheel',
    blurb: 'Winds the tower clock by hand. Slow, armoured, and very hard to put out once the flywheel is spinning.',
    companion: 'mouse',
    deck: ['jab', 'jab', 'jab', 'guard', 'guard', 'guard', 'guard', 'guard', 'swing', 'barnacles'] },
  { id: 'sable', name: 'Sable Quinn', title: 'Storm-diver of the Crown', hp: 74, hue: 320, relic: 'divingbell',
    blurb: 'Dives the flooded shafts for drowned bells. Rides the tide phases, strikes with her eel Vesper, and never waits for calm water.',
    companion: 'vesper',
    deck: ['jab', 'jab', 'jab', 'guard', 'guard', 'guard', 'eelstrike', 'slackwater', 'swing', 'bondward'] },
];
// Companions: one per keeper. Bond charges as you play cards (6 = ready);
// unleashing is free (click the panel or press F). They level up as you
// win combats, and their ability grows with the level.
const COMPANIONS = {
  pip:    { name: 'Pip',    species: 'Lantern Moth', icon: 'moth',    hue: 42,  ability: 'Ember Dive: damage + Brine-rot to ALL' },
  gull:   { name: 'Ledger', species: 'Chart Gull',   icon: 'feather', hue: 200, ability: 'Gull’s Errand: draw 2, +1 Energy, heal' },
  mouse:  { name: 'Tick',   species: 'Cog Mouse',    icon: 'gear',    hue: 265, ability: 'Clockwork Aegis: big Block, Barnacles, Ward' },
  vesper: { name: 'Vesper', species: 'Storm Eel',    icon: 'storm',   hue: 320, ability: 'Vesper’s Strike: huge hit on the weakest foe' },
};
const BOND_MAX = 6;
// Tide Phases: combat weather cycling every turn, bending the rules.
const TIDE_PHASES = [
  { id: 'flood', label: 'FLOOD', icon: 'wave',  color: '#6fd3e7', desc: 'your attacks +2 · Brine-rot ticks +2' },
  { id: 'slack', label: 'SLACK', icon: 'moon',  color: '#a8ffc9', desc: 'Block gains +2 · calm water' },
  { id: 'ebb',   label: 'EBB',   icon: 'wind',  color: '#ffe9a8', desc: 'draw +1 card this turn' },
  { id: 'storm', label: 'STORM', icon: 'storm', color: '#ffb3d9', desc: 'ALL attacks +2/+3 · Surges strike ALL' },
];

// ---------------------------------------------------------------- constellation
// v4 meta-progression: 12 stars in four branches. Runs earn Starlight at
// the end (endRun); stars are lit forever and bend every future climb.
const CONSTELLATION = [
  { id: 'wick', branch: 'Flame', name: 'Kindled Wick', icon: 'flame', hue: 36, cost: 2, req: null, x: 548, y: 318, desc: '+8 Max HP every run', fx: { maxHp: 8 } },
  { id: 'flareheart', branch: 'Flame', name: 'Flareheart', icon: 'sun', hue: 28, cost: 4, req: 'wick', x: 645, y: 242, desc: 'Start every combat with +1 Flare', fx: { startStr: 1 } },
  { id: 'dawncrown', branch: 'Flame', name: 'Dawn Crown', icon: 'crown', hue: 44, cost: 7, req: 'flareheart', x: 732, y: 168, desc: '+14 Max HP · start combat with 6 Block', fx: { maxHp: 14, startBlock: 6 } },
  { id: 'firsttide', branch: 'Tide', name: 'First Tide', icon: 'wave', hue: 195, cost: 2, req: null, x: 332, y: 318, desc: 'Start every combat with 8 Block', fx: { startBlock: 8 } },
  { id: 'ebbdraw', branch: 'Tide', name: 'Ebb-Drawn Chart', icon: 'map', hue: 185, cost: 4, req: 'firsttide', x: 238, y: 242, desc: 'Draw +1 card on turn 1 of every combat', fx: { drawFirst: 1 } },
  { id: 'surgeheart', branch: 'Tide', name: 'Surgeheart', icon: 'storm', hue: 210, cost: 7, req: 'ebbdraw', x: 150, y: 168, desc: 'Lantern Surges grant +4 extra Block', fx: { surgeBlock: 4 } },
  { id: 'purse', branch: 'Gull', name: "Gull's Purse", icon: 'coin', hue: 48, cost: 2, req: null, x: 548, y: 492, desc: 'Start every run with +70 Gold', fx: { startGold: 70 } },
  { id: 'merchantstar', branch: 'Gull', name: 'Merchant Star', icon: 'seal', hue: 42, cost: 4, req: 'purse', x: 645, y: 560, desc: 'Shops & Storm Markets cost 15% less', fx: { shopDiscount: 0.15 } },
  { id: 'gulltithe', branch: 'Gull', name: "Gull's Tithe", icon: 'feather', hue: 55, cost: 6, req: 'merchantstar', x: 732, y: 618, desc: '+8 Gold after every combat victory', fx: { goldBonus: 8 } },
  { id: 'bondstar', branch: 'Bond', name: 'Bondstar', icon: 'heart', hue: 330, cost: 2, req: null, x: 332, y: 492, desc: 'Companion Bond starts at +2 in combat', fx: { bondStart: 2 } },
  { id: 'oldfriend', branch: 'Bond', name: 'Old Friend', icon: 'moth', hue: 315, cost: 4, req: 'bondstar', x: 238, y: 560, desc: 'Your companion starts every run at level 2', fx: { companionLevel: 1 } },
  { id: 'tonicstar', branch: 'Bond', name: 'Tonic Star', icon: 'flask', hue: 300, cost: 6, req: 'oldfriend', x: 150, y: 618, desc: '+1 potion slot, start with a random potion', fx: { potionSlot: 1 } },
];
function constFx(key) {
  let v = 0;
  for (const n of CONSTELLATION) if (meta.constellation && meta.constellation[n.id]) v += n.fx[key] || 0;
  return v;
}
function constellationLit() { return CONSTELLATION.filter(n => meta.constellation && meta.constellation[n.id]).length; }
function unlockConstellation(id) {
  const n = CONSTELLATION.find(x => x.id === id);
  if (!n || (meta.constellation && meta.constellation[id])) return false;
  if (n.req && !(meta.constellation && meta.constellation[n.req])) { sfx('error'); return false; }
  if ((meta.stars || 0) < n.cost) { sfx('error'); toast('Not enough Starlight', `${n.name} needs ${n.cost} ★ — finish runs to earn more.`); return false; }
  meta.stars -= n.cost;
  meta.constellation = meta.constellation || {};
  meta.constellation[id] = 1;
  persistMeta();
  unlockAch('constellation');
  toast('✦ Star lit: ' + n.name, n.desc);
  logMsg(`Constellation: lit ${n.name} (${n.desc}).`);
  sfx('relic');
  return true;
}

// ---------------------------------------------------------------- relics
const RELICS = {};
function defRelic(id, name, icon, hue, desc, fx) { RELICS[id] = { id, name, icon, hue, desc, fx: fx || {} }; }
defRelic('brasskey', 'Brass Stair Key', 'key', 45, 'Start each combat with 6 Block.', { startBlock: 6 });
defRelic('chartcase', 'Waterproof Chart Case', 'map', 170, 'Draw 1 extra card on the first turn of combat.', { drawFirst: 1 });
defRelic('flywheel', 'Clockwork Flywheel', 'gear', 265, 'Start each combat with 1 Flare.', { startStr: 1 });
defRelic('oilskin', 'Ancient Oilskin', 'shield', 150, 'Start each combat with 1 Steady.', { startDex: 1 });
defRelic('sirenpearl', 'Siren Pearl', 'pearl', 300, '+12 Max HP. Heal 12 now.', { maxHp: 12 });
defRelic('gildedcompass', 'Gilded Compass', 'compass', 48, 'Gain 25% more Gold.', { goldMul: 1.25 });
defRelic('merchantsseal', "Merchant's Seal", 'seal', 30, 'Shop prices are 25% lower.', { shopMul: 0.75 });
defRelic('emberheart', 'Ember Heart', 'flame', 15, 'Heal 6 HP after every combat.', { healAfter: 6 });
defRelic('tidebottle', 'Tide in a Bottle', 'flask', 195, 'Hold 1 extra potion. Gain a random potion.', { potionSlot: 1 });
defRelic('barnaclecrown', 'Barnacle Crown', 'crown', 105, 'Start each combat with 3 Barnacles.', { startThorns: 3 });
defRelic('moonmirror', 'Moon Mirror', 'moon', 240, 'Start each combat: apply 3 Brine-rot to ALL enemies.', { startPoisonAll: 3 });
defRelic('secondlens', 'Second Lens', 'lens', 275, 'Card rewards offer 4 choices instead of 3.', { reward4: 1 });
defRelic('sailorsluck', "Sailor's Luck", 'clover', 130, 'Elites drop 40 extra Gold.', { eliteGold: 40 });
defRelic('warmblanket', 'Warm Blanket', 'blanket', 20, 'Resting heals 50% more.', { restMul: 1.5 });
defRelic('stormglass', 'Storm Glass', 'storm', 255, 'Gain 1 Energy on the first turn of combat.', { energyFirst: 1 });
defRelic('ironlung', 'Iron Lung', 'anchor', 220, '+8 Max HP. Start combat with 4 Block.', { maxHp: 8, startBlock: 4 });
defRelic('gullfeather', 'Gull Feather Charm', 'feather', 200, 'Start each combat with 1 Ward.', { startWard: 1 });
defRelic('deeppockets', 'Deep Pockets', 'coin', 48, 'Gain 120 Gold now.', { goldNow: 120 });
defRelic('tidecompass', 'Tide Compass', 'compass', 185, 'Draw 1 extra card and start with 5 Block each combat.', { drawFirst: 1, startBlock: 5 });
defRelic('embercrown', 'Ember Crown', 'crown', 18, 'Start each combat with 1 Flare. Heal 4 HP after combat.', { startStr: 1, healAfter: 4 });
defRelic('saltheart', 'Salt Heart', 'heart', 160, '+10 Max HP. Start each combat with 1 Ward.', { maxHp: 10, startWard: 1 });
defRelic('stormkey', 'Storm Key', 'key', 255, 'Gain 1 Energy on turn 1. Start with 1 Steady.', { energyFirst: 1, startDex: 1 });
defRelic('divingbell', 'Diving Bell', 'bell', 320, 'Start each combat with 2 Companion Bond and 4 Block.', { bondStart: 2, startBlock: 4 });
defRelic('tidechart', 'Tide Chart', 'map', 190, 'Flood and Storm phases: your attacks deal +1 more.', { tideDmg: 1 });
defRelic('forgeheart', 'Forge Heart', 'flame', 18, 'Card Fusion at the Forge is free (normally 30 Gold).', { freeFusion: 1 });
defRelic('archetypelens', 'Archetype Lens', 'lens', 300, 'Archetype tiers unlock 1 point sooner. Start combat with 1 Bond.', { archLens: 1, bondStart: 1 });
// boss relics
defRelic('greatlens', 'The Great Lens', 'lens', 45, 'Gain 1 Energy every turn. Rest sites no longer heal.', { energyTurn: 1, noRestHeal: 1, boss: 1 });
defRelic('leviathanheart', 'Leviathan Heart', 'heart', 350, '+24 Max HP. Heal 24 now.', { maxHp: 24, boss: 1 });
defRelic('widowsveil', "Storm Widow's Veil", 'veil', 280, 'Draw 1 extra card every turn. Start combat Dimmed 1.', { drawTurn: 1, boss: 1 });
defRelic('bellclapper', 'The Bell Clapper', 'bell', 40, 'Start each combat with 2 Flare and 2 Steady.', { startStr: 2, startDex: 2, boss: 1 });
defRelic('drownedcrown', 'Drowned Crown', 'crown', 210, 'Gain 1 Energy every turn. Lose 1 potion slot.', { energyTurn: 1, potionSlot: -1, boss: 1 });
defRelic('sunsplinter', 'Splinter of the Sun', 'sun', 48, 'Heal 10 HP after every combat. +10 Max HP.', { healAfter: 10, maxHp: 10, boss: 1 });
defRelic('dawnengine', 'The Dawn Engine', 'gear', 42, 'Gain 1 Energy every turn and +12 Max HP.', { energyTurn: 1, maxHp: 12, boss: 1 });
const RELIC_POOL = Object.values(RELICS).filter(r => !r.fx.boss);
const BOSS_RELICS = Object.values(RELICS).filter(r => r.fx.boss);

// ---------------------------------------------------------------- potions
const POTIONS = {};
function defPotion(id, name, icon, hue, desc, fx) { POTIONS[id] = { id, name, icon, hue, desc, fx }; }
defPotion('heal', 'Broth of Kelp', 'flask', 130, 'Heal 18 HP.', { heal: 18 });
defPotion('block', 'Bottled Fog', 'fog', 210, 'Gain 14 Block.', { block: 14 });
defPotion('energy', 'Lamp Oil Draught', 'oil', 44, 'Gain 2 Energy.', { energy: 2 });
defPotion('draw', 'Ink of the Deep', 'drop', 260, 'Draw 3 cards.', { draw: 3 });
defPotion('flare', 'Ember Tonic', 'flame', 18, 'Gain 2 Flare this combat.', { str: 2 });
defPotion('brinebomb', 'Brine Bomb', 'bomb', 120, 'Apply 8 Brine-rot to ALL enemies.', { poisonAll: 8 });
defPotion('flash', 'Flash Powder', 'sun', 50, 'Deal 14 damage to ALL enemies.', { dmgAll: 14 });
defPotion('dimming', 'Dimming Salts', 'moon', 280, 'Apply 2 Dimmed and 2 Exposed to ALL enemies.', { weakAll: 2, vulnAll: 2 });
defPotion('wardtonic', 'Ward Tonic', 'shield', 285, 'Gain 2 Wards and 8 Block.', { ward: 2, block: 8 });
defPotion('surge', 'Surge Phial', 'storm', 200, 'Gain 1 Energy and draw 2 cards.', { energy: 1, draw: 2 });
defPotion('tidephial', 'Tide Phial', 'wave', 195, 'Advance the Tide Phase. Gain 3 Companion Bond.', { tide: 1, bond: 3 });
defPotion('bondtonic', 'Bond Tonic', 'heart', 330, 'Fill Companion Bond. Gain 8 Block.', { bond: 6, block: 8 });

// ---------------------------------------------------------------- enemies
// moves: {k:'atk',dmg,hits} {k:'buff',str,block} {k:'debuff',weak,vuln,frail,silt}
//        {k:'block',block} {k:'heal',heal} {k:'summon',id}
const ENEMIES = {};
function defEnemy(id, name, kind, hp, hue, scale, moves, desc) {
  ENEMIES[id] = { id, name, kind, hp, hue, scale: scale || 1, moves, desc: desc || '' };
}
defEnemy('gloomcrab', 'Gloom Crab', 'crab', [28, 34], 14, 1, [
  { k: 'atk', dmg: 7, w: 3 }, { k: 'block', block: 9, w: 2 }, { k: 'atk', dmg: 4, hits: 2, w: 2 }], 'Snips at the light.');
defEnemy('siltgull', 'Silt Gull', 'gull', [22, 27], 200, 0.9, [
  { k: 'atk', dmg: 6, w: 3 }, { k: 'debuff', frail: 1, w: 2 }, { k: 'atk', dmg: 3, hits: 3, w: 2 }], 'Screams in a dead language.');
defEnemy('kelpwraith', 'Kelp Wraith', 'wraith', [30, 38], 140, 1, [
  { k: 'atk', dmg: 8, w: 3 }, { k: 'debuff', weak: 1, w: 2 }, { k: 'buff', str: 2, w: 1 }], 'It was a keeper once.');
defEnemy('barnaclebrute', 'Barnacle Brute', 'brute', [44, 54], 100, 1.15, [
  { k: 'atk', dmg: 11, w: 3 }, { k: 'block', block: 12, w: 2 }, { k: 'atk', dmg: 15, w: 1 }], 'The wall grew a grudge.');
defEnemy('lampmoth', 'Lamp Moth', 'moth', [20, 25], 42, 0.85, [
  { k: 'atk', dmg: 5, w: 2 }, { k: 'buff', str: 2, w: 2 }, { k: 'atk', dmg: 4, hits: 2, w: 2 }], 'It only wants the flame.');
defEnemy('drownedbell', 'Drowned Bell', 'bell', [38, 46], 45, 1.05, [
  { k: 'atk', dmg: 9, w: 2 }, { k: 'debuff', silt: 1, w: 2 }, { k: 'block', block: 10, str: 1, w: 1 }], 'It tolls for ships that never left.');
defEnemy('angler', 'Stair Angler', 'angler', [34, 42], 260, 1, [
  { k: 'atk', dmg: 10, w: 3 }, { k: 'debuff', vuln: 2, w: 2 }, { k: 'atk', dmg: 6, hits: 2, w: 2 }], 'Its lure is a stolen lamp.');
defEnemy('jelly', 'Moon Jelly', 'jelly', [26, 32], 300, 0.95, [
  { k: 'atk', dmg: 7, w: 2 }, { k: 'debuff', weak: 1, frail: 1, w: 2 }, { k: 'heal', heal: 8, w: 1 }], 'Beautiful. Do not touch.');
defEnemy('squid', 'Ink Squid', 'squid', [36, 44], 275, 1.05, [
  { k: 'atk', dmg: 5, hits: 3, w: 2 }, { k: 'debuff', silt: 2, w: 1 }, { k: 'atk', dmg: 12, w: 2 }], 'Writes its name in your deck.');
defEnemy('eelhound', 'Eel Hound', 'eel', [30, 38], 170, 1, [
  { k: 'atk', dmg: 8, w: 3 }, { k: 'buff', str: 2, block: 6, w: 2 }, { k: 'atk', dmg: 5, hits: 2, w: 2 }], 'It fetches. It bites.');
defEnemy('widowspawn', 'Widow Spawn', 'spider', [24, 30], 285, 0.9, [
  { k: 'atk', dmg: 7, w: 3 }, { k: 'debuff', weak: 2, w: 1 }, { k: 'atk', dmg: 4, hits: 2, w: 2 }], 'The veil has children.');
defEnemy('rustknight', 'Rust Knight', 'knight', [52, 62], 24, 1.15, [
  { k: 'atk', dmg: 12, w: 3 }, { k: 'block', block: 14, w: 2 }, { k: 'buff', str: 3, w: 1 }], 'Still guarding a drowned gate.');
defEnemy('lanternwraith', 'Lantern Wraith', 'wraith', [32, 40], 320, 1.05, [
  { k: 'atk', dmg: 9, w: 3 }, { k: 'debuff', weak: 1, vuln: 1, w: 2 }, { k: 'buff', str: 2, block: 6, w: 1 }], 'It carries a lamp with no flame.');
defEnemy('stormdiver', 'Drowned Storm-Diver', 'knight', [46, 56], 235, 1.1, [
  { k: 'atk', dmg: 6, hits: 2, w: 2 }, { k: 'atk', dmg: 13, w: 2 }, { k: 'block', block: 12, str: 1, w: 1 }], 'Still diving. Still not surfacing.');
// elites
defEnemy('tidehag', 'The Tide Hag', 'hag', [82, 92], 150, 1.25, [
  { k: 'atk', dmg: 11, w: 3 }, { k: 'debuff', weak: 2, frail: 1, w: 2 }, { k: 'buff', str: 3, w: 1 }, { k: 'atk', dmg: 6, hits: 3, w: 2 }], 'She collects keepers\' names.');
defEnemy('glassleviathan', 'Glass Leviathan', 'leviathan', [98, 110], 195, 1.35, [
  { k: 'atk', dmg: 14, w: 3 }, { k: 'block', block: 16, w: 2 }, { k: 'atk', dmg: 8, hits: 2, w: 2 }, { k: 'buff', str: 2, w: 1 }], 'You can see the drowned inside it.');
defEnemy('bellkeeper', 'The Bell Keeper', 'bell', [88, 98], 40, 1.3, [
  { k: 'atk', dmg: 10, hits: 2, w: 2 }, { k: 'debuff', silt: 2, w: 2 }, { k: 'buff', str: 2, block: 10, w: 2 }, { k: 'atk', dmg: 16, w: 1 }], 'It rings the hour of the flood.');
// bosses
defEnemy('boss1', 'Mother of Moths', 'moth', [150, 160], 38, 1.7, [
  { k: 'atk', dmg: 12, w: 3 }, { k: 'summon', id: 'lampmoth', w: 2 }, { k: 'buff', str: 2, w: 1 }, { k: 'atk', dmg: 7, hits: 3, w: 2 }], 'Every lamp in the tower is her child.');
defEnemy('boss2', 'The Drowned Admiral', 'knight', [195, 210], 215, 1.7, [
  { k: 'atk', dmg: 15, w: 3 }, { k: 'debuff', weak: 2, vuln: 1, w: 2 }, { k: 'block', block: 18, str: 2, w: 2 }, { k: 'atk', dmg: 9, hits: 3, w: 2 }], 'His fleet still sails the gallery.');
defEnemy('boss3', 'The Long Dark Itself', 'leviathan', [255, 275], 265, 1.9, [
  { k: 'atk', dmg: 17, w: 3 }, { k: 'debuff', weak: 2, frail: 2, w: 2 }, { k: 'summon', id: 'widowspawn', w: 1 }, { k: 'atk', dmg: 10, hits: 3, w: 2 }, { k: 'buff', str: 3, w: 1 }], 'It is not coming. It is already here.');

const ACTS = [
  { name: 'Act I · The Saltglass Stair', short: 'Saltglass Stair', hue: 195, boss: 'boss1',
    pool: ['gloomcrab', 'siltgull', 'lampmoth', 'kelpwraith', 'jelly'],
    hard: ['barnaclebrute', 'drownedbell', 'eelhound'], elites: ['tidehag', 'bellkeeper'] },
  { name: 'Act II · The Drowned Gallery', short: 'Drowned Gallery', hue: 230, boss: 'boss2',
    pool: ['kelpwraith', 'angler', 'jelly', 'eelhound', 'widowspawn', 'squid', 'lanternwraith'],
    hard: ['barnaclebrute', 'drownedbell', 'rustknight'], elites: ['glassleviathan', 'tidehag'] },
  { name: 'Act III · The Storm Crown', short: 'Storm Crown', hue: 270, boss: 'boss3',
    pool: ['angler', 'squid', 'widowspawn', 'rustknight', 'kelpwraith', 'lanternwraith'],
    hard: ['barnaclebrute', 'rustknight', 'drownedbell', 'stormdiver'], elites: ['bellkeeper', 'glassleviathan'] },
];

// ---------------------------------------------------------------- events
const EVENTS = [
  { id: 'shrine', icon: 'halo', hue: 48, title: 'Shrine of the First Keeper',
    body: 'A niche in the stair holds a brass lamp, still warm. Someone tended it yesterday. No one has lived here for a century.',
    choices: [
      { label: 'Light it properly', sub: 'Heal 14 HP', fx: { heal: 14 } },
      { label: 'Take the offering coins', sub: 'Gain 70 Gold. Gain a Curse: Waterlogged', fx: { gold: 70, curse: 'waterlogged' } },
      { label: 'Leave it burning', sub: 'Upgrade a random card', fx: { upgradeRandom: 1 } } ] },
  { id: 'wreck', icon: 'anchor', hue: 215, title: 'A Ship in the Stairwell',
    body: 'A fishing boat rests across the steps, nets full of silver fish that are somehow still fresh. The logbook ends mid-sentence.',
    choices: [
      { label: 'Search the hold', sub: 'Gain 55 Gold and a random potion', fx: { gold: 55, potion: 1 } },
      { label: 'Eat with the crew that isn\'t there', sub: 'Heal 10 HP. Gain a Curse: Cracked Lens', fx: { heal: 10, curse: 'cracked' } },
      { label: 'Salvage the harpoons', sub: 'Add a random Attack card to your deck', fx: { cardType: 'attack' } } ] },
  { id: 'mirror', icon: 'moon', hue: 260, title: 'The Tide Mirror',
    body: 'A pool of seawater reflects the tower as it was: lit, loud, alive. Your reflection is older. It mouths a warning, or a price.',
    choices: [
      { label: 'Trade a memory', sub: 'Remove a random card from your deck', fx: { removeRandom: 1 } },
      { label: 'Trade blood for light', sub: 'Lose 8 HP. Gain a random relic', fx: { self: 8, relic: 1 } },
      { label: 'Step back', sub: 'Nothing happens', fx: {} } ] },
  { id: 'gull', icon: 'feather', hue: 200, title: 'The Gull Market',
    body: 'A gull the size of a dog wears a merchant\'s sash. It accepts coins, buttons, and — it eyes your deck — interesting paper.',
    choices: [
      { label: 'Buy a shiny thing (40 Gold)', sub: 'Gain a random relic', fx: { goldCost: 40, relic: 1 } },
      { label: 'Sell a card', sub: 'Remove a random card. Gain 60 Gold', fx: { removeRandom: 1, gold: 60 } },
      { label: 'Bow and pass', sub: 'Gain 15 Gold for good manners', fx: { gold: 15 } } ] },
  { id: 'bell', icon: 'bell', hue: 42, title: 'The Silent Bell',
    body: 'The great bell hangs above a flooded landing. Its rope is new. Ringing it would wake… something. Or someone.',
    choices: [
      { label: 'Ring it once', sub: 'Upgrade 2 random cards. Lose 6 HP', fx: { upgradeRandom: 2, self: 6 } },
      { label: 'Muffle it with your coat', sub: 'Heal 12 HP', fx: { heal: 12 } },
      { label: 'Climb inside and listen', sub: 'Add a random rare card to your deck', fx: { cardRarity: 'rare' } } ] },
  { id: 'garden', icon: 'kelp', hue: 135, title: 'The Kelp Garden',
    body: 'Someone gardens here: rows of glowing kelp, labelled in a careful hand. A watering can sits ready. A sign: PLEASE WATER. DO NOT EAT.',
    choices: [
      { label: 'Water the garden', sub: 'Heal 16 HP', fx: { heal: 16 } },
      { label: 'Eat one glowing frond', sub: '+6 Max HP. Gain a Curse: Waterlogged', fx: { maxHp: 6, curse: 'waterlogged' } },
      { label: 'Take cuttings', sub: 'Add a random Skill card to your deck', fx: { cardType: 'skill' } } ] },
  { id: 'clock', icon: 'gear', hue: 265, title: 'The Stopped Clock',
    body: 'The tower clock shows 11:59 and has for a hundred years. Its gears are clean, oiled, waiting. One push might start everything.',
    choices: [
      { label: 'Wind it forward', sub: 'Gain a random Power card. Lose 5 HP', fx: { cardType: 'power', self: 5 } },
      { label: 'Wind it backward', sub: 'Remove a Curse or basic card if you have one', fx: { removeBad: 1 } },
      { label: 'Leave time alone', sub: 'Gain 30 Gold from the coin slot', fx: { gold: 30 } } ] },
  { id: 'widow', icon: 'veil', hue: 285, title: 'Tea with the Widow',
    body: 'A veiled figure pours tea on the landing. "You keep the light," she says. "I keep everything else. Shall we trade?"',
    choices: [
      { label: 'Drink the tea', sub: 'Heal 20 HP. Gain a Curse: Cracked Lens', fx: { heal: 20, curse: 'cracked' } },
      { label: 'Trade stories', sub: 'Gain a random relic. Lose 40 Gold', fx: { relic: 1, goldCost: 40 } },
      { label: 'Decline, politely', sub: 'Upgrade a random card', fx: { upgradeRandom: 1 } } ] },
  { id: 'fusionist', icon: 'flame', hue: 18, title: 'The Fusionist’s Barge',
    body: 'A smith with soot-black arms floats a forge on a raft. "Two cards," she says. "One weld. The seam holds better than either page."',
    choices: [
      { label: 'Let her weld (free)', sub: 'Fuse 2 random cards into one fused card', fx: { fuseRandom: 1 } },
      { label: 'Buy her best work (60 Gold)', sub: 'Add a random rare card, already tempered', fx: { goldCost: 60, cardRarity: 'rare', temperGift: 1 } },
      { label: 'Watch the sparks', sub: 'Your companion gains 2 XP', fx: { companionXp: 2 } } ] },
  { id: 'tidepool', icon: 'wave', hue: 190, title: 'The Listening Tidepool',
    body: 'The pool shows four weathers at once: flood, slack, ebb, storm, chasing each other in a ring. Your companion leans in, fascinated.',
    choices: [
      { label: 'Teach your companion the ring', sub: 'Companion gains 3 XP', fx: { companionXp: 3 } },
      { label: 'Drink the storm-water', sub: '+5 Max HP. Gain a Curse: Cracked Lens', fx: { maxHp: 5, curse: 'cracked' } },
      { label: 'Chart the phases', sub: 'Add a Floodgate Slam to your deck', fx: { cardId: 'floodgate' } } ] },
  { id: 'archetype', icon: 'crown', hue: 300, title: 'The Four Statues',
    body: 'Brine, Storm, Bulwark, Ember — four keeper-statues, each holding a different lamp. One of them is already looking at your deck.',
    choices: [
      { label: 'Kneel to your archetype', sub: 'Upgrade a random card. Companion gains 1 XP', fx: { upgradeRandom: 1, companionXp: 1 } },
      { label: 'Steal a statue’s lamp (lose 7 HP)', sub: 'Gain a random relic', fx: { self: 7, relic: 1 } },
      { label: 'Leave offerings (30 Gold)', sub: 'Heal 18 HP', fx: { goldCost: 30, heal: 18 } } ] },
];

const ACHIEVEMENTS = [
  ['first-light', 'First Light', 'Win your first combat'],
  ['elite', 'Elite Hunter', 'Defeat an elite'],
  ['act1', 'Stair Climber', 'Defeat the Act I boss'],
  ['act2', 'Gallery Ghost', 'Defeat the Act II boss'],
  ['dawn', 'Keeper of the Dawn', 'Re-light the lantern and win a run'],
  ['rich', 'Deep Pockets', 'Hold 300 Gold at once'],
  ['bigdeck', 'The Whole Logbook', 'Hold 25 cards in your deck'],
  ['slimdeck', 'Travelling Light', 'Win a combat with a deck of 12 or fewer'],
  ['relics', 'Curator', 'Hold 6 relics at once'],
  ['flawless', 'Untouched Flame', 'Win an elite fight without losing HP'],
  ['ascension', 'Against the Storm', 'Win a run on Ascension 1 or higher'],
  ['poison', 'Brine Master', 'Have 20+ Brine-rot on one enemy'],
  ['surge', 'Lantern Surge', 'Trigger a Tide Combo surge'],
  ['forge', 'Forge Keeper', 'Temper, melt or reforge a card at a rest site'],
  ['daily', 'Daily Keeper', 'Begin a Daily Climb'],
  ['modifier', 'Marked Prey', 'Defeat an elite with a modifier'],
  ['phase', 'Storm Breaker', 'Push a boss into its final phase'],
  ['ledger', 'Full Ledger', 'Finish 5 runs'],
  ['fusion', 'Welded Light', 'Fuse two cards at a Forge'],
  ['companion', 'Best Friends', 'Unleash your companion at full Bond'],
  ['tidephase', 'Storm Rider', 'Trigger a Lantern Surge during STORM'],
  ['archetype', 'True Archetype', 'Reach Archetype tier III'],
  ['constellation', 'Star Keeper', 'Light your first Constellation star'],
  ['stormmarket', 'Storm Trader', 'Buy from a Storm Market merchant'],
  ['starlight', 'Gatherer of Starlight', 'Earn 12 Starlight across your runs'],
];
// Elite modifiers: rolled per elite fight, shown on the name plate, real effects.
const ELITE_MODIFIERS = [
  { id: 'armored', label: 'ARMORED', desc: 'starts with 14 Block and 2 Barnacles', color: '#9fd8ff' },
  { id: 'storm', label: 'STORM-TOUCHED', desc: '+2 Flare and 1 Ward', color: '#c9b8ff' },
  { id: 'brine', label: 'BRINE-BLOODED', desc: 'regenerates 4 HP a turn', color: '#8fe388' },
  { id: 'gilded', label: 'GILDED', desc: 'drops 70 extra Gold', color: '#ffd166' },
  { id: 'swift', label: 'SWIFT', desc: '+1 Flare, strikes an extra time', color: '#ffb35c' },
];
const KEYWORDS = [
  ['Brine-rot', 'poison: ticks down for damage each enemy turn'],
  ['Dimmed', 'attacks deal 25% less'], ['Exposed', 'takes 50% more damage'],
  ['Flare', '+damage on every hit'], ['Steady', '+Block on every gain'],
  ['Frail', 'Block gains are 25% weaker'], ['Barnacles', 'thorns: attackers take damage'],
  ['Ward', 'negates the next debuff'], ['Exhaust', 'removed for this combat'],
  ['Block', 'absorbs damage, melts next turn'], ['Energy', 'lamp oil: refills each turn'],
  ['Bond', 'companion charge: 6 unleashes their ability'], ['Tide', 'phase cycles Flood/Slack/Ebb/Storm'],
  ['Fused', 'two cards welded: both effects, -1 cost'], ['Archetype', 'deck synergy tiers I-III'],
  ['Starlight', 'meta currency: light Constellation stars'], ['Storm Market', 'wandering merchant: haggle once'],
];
function dailySeed() { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
const NODE_TYPES = {
  combat: { icon: 'sword', label: 'Combat', hue: 12 },
  elite: { icon: 'skull', label: 'Elite', hue: 350 },
  rest: { icon: 'flame', label: 'Rest Site', hue: 38 },
  shop: { icon: 'coin', label: 'Shop', hue: 48 },
  event: { icon: 'eye', label: 'Strange Event', hue: 275 },
  treasure: { icon: 'chest', label: 'Treasure', hue: 45 },
  market: { icon: 'coin', label: 'Storm Market', hue: 32 },
  boss: { icon: 'crown', label: 'Boss', hue: 300 },
};

// ---------------------------------------------------------------- state
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED_PARAM = parseInt(params.get('seed') || '', 10);
const meta = (() => { try { return JSON.parse(localStorage.getItem('tidebound-meta') || '{}'); } catch { return {}; } })();
meta.ach = meta.ach || {}; meta.runs = meta.runs || 0; meta.wins = meta.wins || 0;
meta.bestScore = meta.bestScore || 0; meta.ascUnlocked = meta.ascUnlocked || 0; meta.muted = !!meta.muted;
meta.history = Array.isArray(meta.history) ? meta.history : [];
meta.stars = meta.stars || 0; meta.starsEarned = meta.starsEarned || 0;
meta.constellation = (meta.constellation && typeof meta.constellation === 'object') ? meta.constellation : {};
function persistMeta() { try { localStorage.setItem('tidebound-meta', JSON.stringify(meta)); } catch { /* file play */ } }

const G = {
  screen: 'menu',           // menu | map | combat | reward | shop | rest | event | treasure | bossrelic | deck | over | win | help
  prevScreen: 'menu',
  keeperSel: 0, ascSel: 0, menuSeed: Number.isFinite(SEED_PARAM) ? SEED_PARAM >>> 0 : (Date.now() % 1000000000),
  R: null,                  // run state
  C: null,                  // combat state
  reward: null, shop: null, event: null, eventResult: null, bossRelics: null, treasure: null,
  market: null, constSel: null,
  deckView: null,           // {title, cards, pick:fn|null, back}
  selected: -1,             // selected hand index awaiting target
  hover: null, mouse: { x: 0, y: 0 },
  buttons: [], cardRects: [], enemyRects: [], nodeRects: [], potionRects: [],
  particles: [], floaters: [], toasts: [], log: [],
  shake: 0, flash: 0, t: 0, muted: meta.muted, busy: false,
  overInfo: null, hasSave: false,
};
try { G.hasSave = !!localStorage.getItem('tidebound-run'); } catch { G.hasSave = false; }
function logMsg(s) { G.log.unshift(s); if (G.log.length > 7) G.log.pop(); }
function toast(title, sub) { G.toasts.push({ title, sub, t: 0 }); }
function unlockAch(id) {
  if (meta.ach[id]) return;
  meta.ach[id] = 1; persistMeta();
  const a = ACHIEVEMENTS.find(x => x[0] === id);
  if (a) { toast('Achievement · ' + a[1], a[2]); sfx('ach'); }
}

// ---------------------------------------------------------------- audio
let AC = null;
function audio() {
  if (G.muted) return null;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, vol, slideTo, delay) {
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noiseBurst(dur, vol, freq, delay) {
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8;
  const g = ac.createGain(); g.gain.value = vol || 0.15;
  src.connect(f).connect(g).connect(ac.destination); src.start(t0);
}
function sfx(name) {
  if (G.muted || SHOT) return;
  switch (name) {
    case 'card': noiseBurst(0.12, 0.08, 2400); tone(520, 0.1, 'triangle', 0.06, 780); break;
    case 'hit': noiseBurst(0.16, 0.22, 500); tone(160, 0.18, 'sawtooth', 0.1, 60); break;
    case 'block': tone(340, 0.14, 'square', 0.05, 260); noiseBurst(0.08, 0.06, 1600); break;
    case 'hurt': tone(220, 0.25, 'sawtooth', 0.12, 90); noiseBurst(0.2, 0.14, 700); break;
    case 'draw': noiseBurst(0.09, 0.05, 3200); break;
    case 'coin': tone(1320, 0.09, 'square', 0.05); tone(1760, 0.14, 'square', 0.05, null, 0.07); break;
    case 'heal': tone(523, 0.3, 'sine', 0.09); tone(659, 0.3, 'sine', 0.09, null, 0.12); tone(784, 0.45, 'sine', 0.09, null, 0.24); break;
    case 'poison': tone(300, 0.3, 'sine', 0.08, 140); noiseBurst(0.25, 0.05, 600); break;
    case 'power': tone(392, 0.35, 'triangle', 0.1); tone(587, 0.4, 'triangle', 0.1, null, 0.1); break;
    case 'die': tone(400, 0.5, 'sawtooth', 0.09, 50); noiseBurst(0.4, 0.12, 400); break;
    case 'bell': tone(196, 1.2, 'sine', 0.16); tone(294, 0.9, 'sine', 0.07); tone(392, 0.6, 'sine', 0.04); break;
    case 'click': tone(700, 0.06, 'triangle', 0.05, 900); break;
    case 'error': tone(180, 0.15, 'square', 0.06, 140); break;
    case 'ach': [784, 988, 1175].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, null, i * 0.09)); break;
    case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, null, i * 0.16)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'sine', 0.11, null, i * 0.22)); break;
    case 'potion': tone(600, 0.2, 'sine', 0.08, 1000); noiseBurst(0.15, 0.05, 1200); break;
    case 'relic': tone(880, 0.3, 'triangle', 0.09); tone(1175, 0.45, 'triangle', 0.09, null, 0.12); break;
  }
}

// ---------------------------------------------------------------- run setup
function newRun(keeperIdx, asc, seed, daily) {
  const k = KEEPERS[keeperIdx];
  const R = {
    keeper: keeperIdx, asc, seed, rngA: (seed ^ 0x9E3779B9) >>> 0,
    hp: k.hp, maxHp: k.hp, gold: 99,
    deck: k.deck.map(id => ({ id, up: 0 })),
    relics: [], potions: [null, null, null],
    act: 0, floor: 0, map: null, current: null, visited: [],
    daily: !!daily,
    companion: { level: 1, xp: 0, uses: 0 },
    stats: { kills: 0, elites: 0, bosses: 0, combats: 0, cardsPlayed: 0, goldEarned: 0, dmgDealt: 0, dmgTaken: 0, rooms: 0, time: 0, surges: 0, fusions: 0, companionUses: 0, cardPlays: {}, combatLog: [], marketBuys: 0 },
    startedAt: Date.now(),
  };
  if (asc >= 2) { R.hp -= 8; }
  if (asc >= 4) R.deck.push({ id: 'waterlogged', up: 0 });
  // Lantern Constellation stars bend every climb
  const cMaxHp = constFx('maxHp');
  if (cMaxHp) { R.maxHp += cMaxHp; R.hp += cMaxHp; }
  R.gold += constFx('startGold');
  if (constFx('companionLevel')) R.companion.level += constFx('companionLevel');
  G.R = R; G.C = null; G.log = [];
  gainRelic(k.relic, true);
  if (constFx('potionSlot')) {
    while (R.potions.length < 3 + constFx('potionSlot')) R.potions.push(null);
    gainPotion(randomPotionId());
  }
  R.map = genMap(R, 0);
  meta.runs++; persistMeta();
  logMsg(`${k.name} begins the climb. Seed ${seed}${daily ? ' · DAILY CLIMB' : ''}.`);
  if (constellationLit()) logMsg(`✦ Constellation: ${constellationLit()}/12 stars lit over this climb.`);
  if (daily) unlockAch('daily');
  if (asc > 0) logMsg(`Ascension ${asc}: the storm leans closer.`);
  G.screen = 'map';
  saveRun();
  return R;
}
function rng() { // run rng, state stored in R for save/resume
  const R = G.R;
  const r = makeRng(R.rngA);
  const origNext = r.next;
  r.next = () => { const v = origNext(); R.rngA = r.a; return v; };
  // re-wrap helpers to use wrapped next
  r.int = (n) => Math.floor(r.next() * n);
  r.range = (a, b) => a + r.int(b - a + 1);
  r.pick = (arr) => arr[r.int(arr.length)];
  r.chance = (p) => r.next() < p;
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = r.int(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  r.weighted = (pairs) => { let s = 0; for (const p of pairs) s += p[1]; let x = r.next() * s; for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; } return pairs[pairs.length - 1][0]; };
  return r;
}
function hasRelic(id) { return G.R && G.R.relics.includes(id); }
function relicFxSum(key) { let s = 0; for (const id of G.R.relics) s += RELICS[id].fx[key] || 0; return s; }
function potionSlots() { return clamp(3 + relicFxSum('potionSlot') + constFx('potionSlot'), 1, 5); }
function gainRelic(id, silent) {
  const R = G.R, rel = RELICS[id];
  if (!rel || R.relics.includes(id)) return false;
  R.relics.push(id);
  if (rel.fx.maxHp) { R.maxHp += rel.fx.maxHp; R.hp += rel.fx.maxHp; }
  if (rel.fx.goldNow) gainGold(rel.fx.goldNow);
  if (rel.fx.potionSlot) { while (R.potions.length < potionSlots()) R.potions.push(null); gainPotion(randomPotionId()); }
  if (R.relics.length >= 6) unlockAch('relics');
  if (!silent) { logMsg(`Relic gained: ${rel.name}.`); sfx('relic'); }
  return true;
}
function randomRelicId() {
  const pool = RELIC_POOL.filter(r => !G.R.relics.includes(r.id));
  return pool.length ? rng().pick(pool).id : null;
}
function randomPotionId() { return rng().pick(Object.keys(POTIONS)); }
function gainPotion(id) {
  const R = G.R;
  while (R.potions.length < potionSlots()) R.potions.push(null);
  const slot = R.potions.indexOf(null);
  if (slot < 0 || slot >= potionSlots()) return false;
  R.potions[slot] = id; return true;
}
function gainGold(n) {
  const R = G.R;
  const mul = hasRelic('gildedcompass') ? 1.25 : 1;
  const got = Math.round(n * (n > 0 ? mul : 1));
  R.gold = Math.max(0, R.gold + got);
  if (got > 0) R.stats.goldEarned += got;
  if (R.gold >= 300) unlockAch('rich');
  return got;
}
function healPlayer(n) {
  const R = G.R, before = R.hp;
  R.hp = clamp(R.hp + n, 0, R.maxHp);
  return R.hp - before;
}
// ---- v3: companions, tide phases, archetypes, fusion ----
function companionDef() { return COMPANIONS[KEEPERS[G.R.keeper].companion]; }
function companionState() {
  if (!G.R.companion) G.R.companion = { level: 1, xp: 0, uses: 0 };
  return G.R.companion;
}
function gainCompanionXp(n) {
  const c = companionState(), def = companionDef();
  if (c.level >= 5) return;
  c.xp += n;
  while (c.level < 5 && c.xp >= c.level * 3) {
    c.xp -= c.level * 3; c.level++;
    healPlayer(5);
    logMsg(`${def.name} the ${def.species} grows bolder — level ${c.level}! (+5 HP)`);
    toast(`${def.name} · Level ${c.level}`, def.ability);
    sfx('power');
  }
}
function chargeBond(n) {
  const C = G.C; if (!C) return;
  const before = C.bond;
  C.bond = clamp(C.bond + n, 0, BOND_MAX);
  if (C.bond >= BOND_MAX && before < BOND_MAX) {
    floater(375, 380, companionDef().name + ' is READY! [F]', '#ffe066', 19);
    sfx('relic');
  }
}
function useCompanion() {
  const C = G.C, R = G.R;
  if (!C || C.over || G.busy || G.screen !== 'combat' || C.bond < BOND_MAX) return false;
  const def = companionDef(), lvl = companionState().level, kind = KEEPERS[R.keeper].companion;
  C.bond = 0; companionState().uses++; R.stats.companionUses = (R.stats.companionUses || 0) + 1;
  unlockAch('companion');
  logMsg(`${def.name} unleashes: ${def.ability} (Lv ${lvl}).`);
  floater(375, 372, def.name.toUpperCase() + '!', '#ffe066', 24);
  burst(375, 420, `hsl(${def.hue} 90% 70%)`, 36); sfx('power');
  if (kind === 'pip') {
    for (const e of [...aliveEnemies()]) { applyStatus(e, 'poison', 2 + lvl); damageEnemy(e, 5 + 3 * lvl, { trueDmg: true }); }
  } else if (kind === 'gull') {
    C.energy += 1; drawCards(2); const h = healPlayer(3 + 2 * lvl);
    floater(212, 210, '+' + h + ' HP · +1 Energy', '#7fe8a8', 18);
  } else if (kind === 'mouse') {
    gainBlock(8 + 4 * lvl); C.st.thorns += 2; C.st.ward += 1;
    floater(212, 180, 'Aegis! +Barnacles +Ward', '#9fd8ff', 18);
  } else { // vesper
    const foes = aliveEnemies().slice().sort((a, b) => a.hp - b.hp);
    if (foes[0]) { damageEnemy(foes[0], 10 + 4 * lvl, { trueDmg: true }); }
    for (const e of aliveEnemies()) applyStatus(e, 'vuln', 1);
  }
  if (!aliveEnemies().length && !C.over) winCombat();
  return true;
}
function tidePhase() { return TIDE_PHASES[(G.C ? G.C.tide : 0) % 4]; }
function advanceTide(n) {
  const C = G.C; if (!C) return;
  C.tideShift += n; C.tide = ((C.tide + n) % 4 + 4) % 4;
  const ph = tidePhase();
  floater(640, 158, 'TIDE → ' + ph.label + ' · ' + ph.desc, ph.color, 18);
  logMsg(`Tide shifts to ${ph.label}: ${ph.desc}.`);
  sfx('draw');
}
// Deck Archetype tracker: scores the deck live; tiers I/II/III at 4/7/10
// points grant real combat bonuses (applied in startCombat).
function archetypeInfo(deck) {
  const lens = G.R && hasRelic('archetypelens') ? 1 : 0;
  const scores = { brine: 0, storm: 0, bulwark: 0, ember: 0 };
  for (const inst of deck || []) {
    const fx = cardFx(inst);
    scores.brine += (fx.poison || 0) * 0.8 + (fx.dmgPerPoison ? 2.5 : 0) + ((fx.power && fx.power.poisonAll) || 0) * 2;
    scores.storm += (cardCost(inst) <= 1 && !fx.unplayable ? 0.35 : 0) + (fx.draw || 0) * 0.4 + (fx.energy || 0) * 0.8 + (fx.tide ? 0.6 : 0) + (fx.bond ? 0.4 : 0);
    scores.bulwark += (fx.block || 0) * 0.22 + (fx.ward || 0) * 1.2 + ((fx.power && fx.power.thorns) || 0) * 0.8 + ((fx.power && fx.power.block) || 0) * 0.8;
    scores.ember += (fx.str || 0) * 1.6 + ((fx.power && fx.power.str) || 0) * 1.6 + (fx.heal || 0) * 0.15 + ((fx.dmg || 0) >= 14 ? 0.8 : 0);
  }
  const defs = [
    ['brine', 'Brine Alchemist', 'flask', '#8fe388', 'enemies start with Brine-rot'],
    ['storm', 'Storm Dancer', 'storm', '#6fd3e7', 'start with Bond, Surges block more'],
    ['bulwark', 'Bulwark', 'shield', '#9fd8ff', 'start combat with Block'],
    ['ember', 'Ember Court', 'flame', '#ffb35c', 'start combat with Flare'],
  ];
  return defs.map(([id, label, icon, color, bonus]) => {
    const score = Math.round(scores[id] * 10) / 10;
    const tier = [4, 7, 10].filter(t => score >= t - lens).length;
    const next = tier >= 3 ? null : Math.max(0, Math.ceil(([4, 7, 10][tier] - lens - score) * 10) / 10);
    return { id, label, icon, color, bonus, score, tier, next };
  }).sort((a, b) => b.score - a.score);
}
function archTierTotal(deck) { return archetypeInfo(deck).reduce((a, x) => a + x.tier, 0); }
function fuseDeckCards(i, j) {
  const R = G.R, a = R.deck[i], b = R.deck[j];
  if (!a || !b || i === j) return null;
  const fused = { id: a.id, up: a.up, fused: b.id, fusedUp: b.up };
  R.deck[i] = fused; R.deck.splice(j, 1);
  R.stats.fusions = (R.stats.fusions || 0) + 1;
  unlockAch('fusion');
  logMsg(`Fused ${cardName(fused)} — both effects, cost ${cardCost(fused)}.`);
  return fused;
}
function saveRun() {
  if (!G.R || SHOT) return;
  try {
    const { ...R } = G.R;
    localStorage.setItem('tidebound-run', JSON.stringify(R));
    G.hasSave = true;
  } catch { /* ignore */ }
}
function clearSave() { try { localStorage.removeItem('tidebound-run'); } catch { } G.hasSave = false; }
function loadRun() {
  try {
    const R = JSON.parse(localStorage.getItem('tidebound-run') || 'null');
    if (!R || !R.map) return false;
    if (!R.companion) R.companion = { level: 1, xp: 0, uses: 0 };
    G.R = R; G.C = null; G.screen = 'map'; G.log = ['The climb resumes where you left it.'];
    return true;
  } catch { return false; }
}

// ---------------------------------------------------------------- map gen
const MAP_ROWS = 12, MAP_COLS = 7;
function genMap(R, act) {
  const r = rng();
  const nodes = {}; // "row,col" -> {row,col,type,next:[keys],x jitter}
  const key = (row, col) => row + ',' + col;
  const ensure = (row, col) => {
    const k = key(row, col);
    if (!nodes[k]) nodes[k] = { row, col, type: 'combat', next: [], jx: (r.next() - 0.5) * 26, jy: (r.next() - 0.5) * 10 };
    return nodes[k];
  };
  for (let p = 0; p < 6; p++) {
    let col = r.int(MAP_COLS);
    ensure(0, col);
    for (let row = 0; row < MAP_ROWS - 1; row++) {
      const ncol = clamp(col + r.range(-1, 1), 0, MAP_COLS - 1);
      const a = ensure(row, col), b = ensure(row + 1, ncol);
      if (!a.next.includes(key(row + 1, ncol))) a.next.push(key(row + 1, ncol));
      col = ncol;
    }
  }
  // boss node
  nodes['boss'] = { row: MAP_ROWS, col: 3, type: 'boss', next: [], jx: 0, jy: 0 };
  for (const n of Object.values(nodes)) if (n.row === MAP_ROWS - 1) n.next = ['boss'];
  // assign types
  const list = Object.values(nodes).filter(n => n.type !== 'boss');
  let elites = 0, shops = 0, rests = 0, treasures = 0, markets = 0;
  for (const n of list) {
    if (n.row === 0) { n.type = 'combat'; continue; }
    if (n.row === MAP_ROWS - 1) { n.type = 'rest'; rests++; continue; }
    if (n.row === 5 && r.chance(0.55)) { n.type = 'treasure'; treasures++; continue; }
    n.type = r.weighted([
      ['combat', 44], ['event', 18],
      ['elite', n.row >= 3 ? 13 : 0],
      ['rest', n.row >= 2 ? 11 : 0],
      ['shop', n.row >= 2 ? 9 : 0],
      ['market', n.row >= 2 ? 7 : 0],
      ['treasure', 4],
    ]);
    if (n.type === 'elite') elites++;
    if (n.type === 'shop') shops++;
    if (n.type === 'rest') rests++;
    if (n.type === 'treasure') treasures++;
    if (n.type === 'market') markets++;
  }
  // guarantees: at least 2 elites, 1 shop, 1 treasure reachable somewhere
  const mid = list.filter(n => n.row >= 3 && n.row <= 9 && n.type === 'combat');
  r.shuffle(mid);
  const force = (type, count, cur) => { while (cur < count && mid.length) { mid.pop().type = type; cur++; } return cur; };
  elites = force('elite', 2, elites); shops = force('shop', 1, shops); treasures = force('treasure', 1, treasures);
  markets = force('market', 1, markets); // a wandering merchant anchors in every act
  return { act, nodes };
}
function reachableKeys() {
  const R = G.R;
  if (!R.current) return Object.values(R.map.nodes).filter(n => n.row === 0).map(n => n.row + ',' + n.col);
  const cur = R.map.nodes[R.current];
  return cur ? cur.next : [];
}
function nodeKey(n) { return n.type === 'boss' ? 'boss' : n.row + ',' + n.col; }

// ---------------------------------------------------------------- combat
function encounterFor(node) {
  const R = G.R, r = rng(), act = ACTS[R.act];
  if (node.type === 'boss') return [act.boss];
  if (node.type === 'elite') return [r.pick(act.elites)];
  const row = node.row;
  const roll = r.next();
  if (row <= 1) return [r.pick(act.pool)];
  if (roll < 0.34) return [r.pick(act.pool), r.pick(act.pool)];
  if (roll < 0.58) return [r.pick(act.hard)];
  if (roll < 0.8) return [r.pick(act.pool), r.pick(act.hard)];
  return [r.pick(act.pool), r.pick(act.pool), r.pick(act.pool)];
}
function makeEnemy(id, idx) {
  const R = G.R, r = rng(), def = ENEMIES[id];
  const ascMul = 1 + R.asc * 0.07 + R.act * 0.06;
  const hp = Math.round(r.range(def.hp[0], def.hp[1]) * ascMul);
  const e = {
    id, idx, name: def.name, kind: def.kind, hue: def.hue, scale: def.scale, desc: def.desc,
    hp, maxHp: hp, block: 0, intent: null, lastMove: null, buffStreak: 0,
    st: { poison: 0, weak: 0, vuln: 0, str: 0, dex: 0, frail: 0, thorns: 0, regen: 0, ward: 0 },
    x: 0, y: 0, flash: 0, dead: false, bobSeed: r.next() * TAU, phase: 1, modifier: null,
  };
  rollIntent(e);
  return e;
}
function rollIntent(e) {
  const def = ENEMIES[e.id], r = rng();
  let moves = def.moves;
  if (e.buffStreak >= 2) moves = moves.filter(m => m.k !== 'buff' && m.k !== 'heal');
  if (e.id.startsWith('boss') && G.C && G.C.enemies.filter(x => !x.dead).length >= 3) moves = moves.filter(m => m.k !== 'summon');
  if (!moves.length) moves = def.moves;
  const m = r.weighted(moves.map(mv => [mv, mv.w || 1]));
  e.intent = { ...m };
  if (m.k === 'atk') {
    const ascDmg = 1 + G.R.asc * 0.05 + G.R.act * 0.04;
    e.intent.dmg = Math.max(1, Math.round(m.dmg * ascDmg));
    e.intent.hits = m.hits || 1;
  }
  e.buffStreak = (m.k === 'buff' || m.k === 'heal' || m.k === 'block') ? e.buffStreak + 1 : 0;
  e.lastMove = m.k;
}
function intentText(e) {
  const m = e.intent; if (!m) return '';
  switch (m.k) {
    case 'atk': { const d = enemyAtkDmg(e); return '⚔ ATTACK ' + d + (m.hits > 1 ? '×' + m.hits : ''); }
    case 'buff': return '▲ BUFF ' + [m.str ? '+' + m.str + ' Flare' : '', m.block ? m.block + ' Block' : ''].filter(Boolean).join(' ');
    case 'block': return '⛨ BLOCK ' + (m.block || 0) + (m.str ? ' +' + m.str + ' Flare' : '');
    case 'debuff': return '☾ CURSE ' + [m.weak ? m.weak + ' Dimmed' : '', m.vuln ? m.vuln + ' Exposed' : '', m.frail ? m.frail + ' Frail' : '', m.silt ? m.silt + ' Silt' : ''].filter(Boolean).join(' ');
    case 'heal': return '✚ HEAL ' + m.heal;
    case 'summon': return '✦ SUMMON';
    default: return '?';
  }
}
function enemyAtkDmg(e) {
  let d = e.intent.dmg + e.st.str + (G.C && tidePhase().id === 'storm' ? 2 : 0);
  if (e.st.weak > 0) d = Math.floor(d * 0.75);
  return Math.max(0, d);
}
function startCombat(node) {
  const R = G.R, r = rng();
  const ids = encounterFor(node);
  G.C = {
    nodeType: node.type, nodeKey: nodeKey(node), row: node.row,
    enemies: ids.map((id, i) => makeEnemy(id, i)),
    drawPile: r.shuffle(R.deck.map(c => ({ ...c }))),
    hand: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3 + relicFxSum('energyTurn'),
    turn: 0, block: 0, cardsThisTurn: 0, hpAtStart: R.hp, combo: 0, surges: 0, modifier: null,
    tideBase: ((R.act + (node.row || 0)) % 4 + 4) % 4, tideShift: 0, tide: 0,
    bond: clamp(relicFxSum('bondStart') + constFx('bondStart'), 0, BOND_MAX), arch: archetypeInfo(R.deck), archBlock: 0, surgeBlock: 0,
    dmgStart: { dealt: R.stats.dmgDealt, taken: R.stats.dmgTaken },
    st: { poison: 0, weak: 0, vuln: 0, str: 0, dex: 0, frail: 0, thorns: 0, regen: 0, ward: 0 },
    powers: { energy: 0, draw: 0, block: 0, poisonAll: 0, bond: 0 },
    over: false,
  };
  const C = G.C;
  C.tide = C.tideBase;
  // archetype synergy bonuses fire for real
  for (const a of C.arch) {
    if (!a.tier) continue;
    if (a.tier >= 3) unlockAch('archetype');
    if (a.id === 'brine') for (const e of C.enemies) e.st.poison += 2 * a.tier;
    if (a.id === 'bulwark') C.archBlock += 4 * a.tier;
    if (a.id === 'ember') C.st.str += a.tier;
    if (a.id === 'storm') { C.bond = clamp(C.bond + a.tier, 0, BOND_MAX); C.surgeBlock += 2 * a.tier; }
  }
  C.archBlock += constFx('startBlock');
  C.surgeBlock += constFx('surgeBlock');
  C.st.str += constFx('startStr');
  const dom = C.arch[0];
  if (dom && dom.tier) logMsg(`Archetype: ${dom.label} ${'I'.repeat(dom.tier)} — ${dom.bonus}.`);
  logMsg(`${companionDef().name} the ${companionDef().species} (Lv ${companionState().level}) rides along. Bond ${C.bond}/${BOND_MAX}.`);
  C.st.str += relicFxSum('startStr');
  C.st.dex += relicFxSum('startDex');
  C.st.thorns += relicFxSum('startThorns');
  C.st.ward += relicFxSum('startWard');
  if (hasRelic('widowsveil')) C.st.weak += 1;
  if (node.type === 'elite' && C.enemies[0]) {
    const mod = r.pick(ELITE_MODIFIERS), e0 = C.enemies[0];
    C.modifier = mod; e0.modifier = mod;
    if (mod.id === 'armored') { e0.block += 14; e0.st.thorns += 2; }
    if (mod.id === 'storm') { e0.st.str += 2; e0.st.ward += 1; }
    if (mod.id === 'brine') e0.st.regen += 4;
    if (mod.id === 'swift') { e0.st.str += 1; if (e0.intent && e0.intent.k === 'atk') e0.intent.hits = (e0.intent.hits || 1) + 1; }
    logMsg(`Elite modifier: ${mod.label} — ${mod.desc}.`);
  }
  layoutEnemies();
  G.screen = 'combat'; G.selected = -1; G.busy = false;
  const names = C.enemies.map(e => e.name).join(' + ');
  logMsg(node.type === 'boss' ? `BOSS — ${names}!` : node.type === 'elite' ? `ELITE — ${names}!` : `Combat: ${names}.`);
  if (node.type === 'boss' || node.type === 'elite') sfx('bell');
  startPlayerTurn(true);
}
function layoutEnemies() {
  const C = G.C; if (!C) return;
  const alive = C.enemies;
  const n = alive.length;
  const hasBoss = alive.some(e => e.scale > 1.4);
  alive.forEach((e, i) => {
    if (hasBoss) {
      if (e.scale > 1.4) { e.x = 726; e.y = 302; }
      else { e.x = 1052; e.y = 336 + i * 8; }
      return;
    }
    const spread = n === 1 ? 0 : (i - (n - 1) / 2) * 215;
    e.x = 905 + spread * (n > 2 ? 0.92 : 1);
    e.y = 318 + (i % 2) * 14;
  });
}
function drawCards(n) {
  const C = G.C, r = rng();
  for (let i = 0; i < n; i++) {
    if (C.hand.length >= 10) { logMsg('Hand is full.'); break; }
    if (!C.drawPile.length) {
      if (!C.discard.length) break;
      C.drawPile = r.shuffle(C.discard); C.discard = [];
      logMsg('Discard pile shuffled into the draw pile.');
    }
    C.hand.push(C.drawPile.pop());
  }
  sfx('draw');
}
function startPlayerTurn(first) {
  const C = G.C, R = G.R;
  C.turn++;
  C.tide = ((C.tideBase + C.turn - 1 + C.tideShift) % 4 + 4) % 4;
  const ph = tidePhase();
  C.block = 0;
  C.energy = C.maxEnergy + C.powers.energy + (first ? relicFxSum('energyFirst') : 0);
  C.cardsThisTurn = 0; C.combo = 0;
  if (first) {
    C.block += relicFxSum('startBlock') + (C.archBlock || 0);
    const pa = relicFxSum('startPoisonAll');
    if (pa) for (const e of C.enemies) applyStatus(e, 'poison', pa);
  }
  if (C.st.regen > 0) { const h = healPlayer(C.st.regen); if (h) floater(205, 210, '+' + h, '#7fe8a8'); }
  if (C.powers.block) gainBlock(C.powers.block, true);
  if (C.powers.bond) chargeBond(C.powers.bond * Math.max(1, archTierTotal(R.deck)));
  if (C.powers.poisonAll) for (const e of C.enemies) if (!e.dead) applyStatus(e, 'poison', C.powers.poisonAll);
  if (C.st.poison > 0) { damagePlayer(C.st.poison, null, true); C.st.poison--; if (checkPlayerDeath()) return; }
  drawCards(5 + C.powers.draw + relicFxSum('drawTurn') + (first ? relicFxSum('drawFirst') + constFx('drawFirst') : 0) + (ph.id === 'ebb' ? 1 : 0));
  logMsg(`— Turn ${C.turn} · TIDE ${ph.label} (${ph.desc}): ${C.energy} Energy, hand of ${C.hand.length}.`);
}
function gainBlock(n, silent) {
  const C = G.C;
  let amt = n + C.st.dex + (n > 0 && tidePhase().id === 'slack' ? 2 : 0);
  if (C.st.frail > 0) amt = Math.floor(amt * 0.75);
  amt = Math.max(0, amt);
  C.block += amt;
  if (!silent && amt) { floater(205, 250, '⛨ +' + amt, '#9fd8ff'); sfx('block'); }
  return amt;
}
function applyStatus(target, key, amt) {
  // target: enemy object or 'player'
  const st = target === 'player' ? G.C.st : target.st;
  const isDebuff = ['weak', 'vuln', 'frail', 'poison'].includes(key);
  if (isDebuff && st.ward > 0 && amt > 0) {
    st.ward--;
    const x = target === 'player' ? 205 : target.x, y = target === 'player' ? 200 : target.y - 110;
    floater(x, y, 'Ward negates!', '#d8b4ff');
    return false;
  }
  st[key] = Math.max(0, (st[key] || 0) + amt);
  if (target !== 'player' && key === 'poison' && st.poison >= 20) unlockAch('poison');
  return true;
}
function damageEnemy(e, raw, opts) {
  opts = opts || {};
  if (e.dead) return 0;
  let dmg = raw;
  if (!opts.trueDmg) {
    if (G.C.st.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (e.st.vuln > 0) dmg = Math.floor(dmg * 1.5);
  }
  dmg = Math.max(0, dmg);
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked;
  const hpDmg = dmg - blocked;
  e.hp -= hpDmg;
  e.flash = 1;
  G.R.stats.dmgDealt += hpDmg;
  floater(e.x + (Math.random() - 0.5) * 40, e.y - 105, hpDmg > 0 ? '-' + hpDmg : 'Blocked', hpDmg > 0 ? '#ffd166' : '#9fd8ff', hpDmg >= 15 ? 30 : 22);
  burst(e.x, e.y - 40, hpDmg > 0 ? '#ffd166' : '#9fd8ff', hpDmg > 0 ? 14 : 6);
  if (hpDmg > 0) sfx('hit');
  if (e.hp > 0 && e.id.startsWith('boss')) {
    const frac = e.hp / e.maxHp;
    const want = frac <= 0.33 ? 3 : frac <= 0.66 ? 2 : 1;
    if (want > e.phase) {
      e.phase = want; e.st.str += 2; e.block += 12;
      floater(e.x, e.y - 165, `PHASE ${want} — IT ENRAGES!`, '#ffb3d9', 24);
      logMsg(`${e.name} enters phase ${want}: +2 Flare, +12 Block.`);
      burst(e.x, e.y - 60, '#ffb3d9', 46); sfx('bell'); G.shake = Math.max(G.shake, 6);
      if (want === 3) unlockAch('phase');
    }
  }
  if (e.hp <= 0 && !e.dead) killEnemy(e);
  return hpDmg;
}
function killEnemy(e) {
  e.dead = true; e.hp = 0;
  G.R.stats.kills++;
  floater(e.x, e.y - 130, e.name + ' falls!', '#ffe9a8', 20);
  burst(e.x, e.y - 50, `hsl(${e.hue} 80% 65%)`, 42);
  sfx('die');
  logMsg(`${e.name} is extinguished.`);
}
function damagePlayer(raw, source, trueDmg) {
  const C = G.C, R = G.R;
  let dmg = raw;
  if (!trueDmg && C.st.vuln > 0) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  const blocked = Math.min(C.block, dmg);
  C.block -= blocked;
  const hpDmg = dmg - blocked;
  R.hp -= hpDmg;
  R.stats.dmgTaken += hpDmg;
  if (hpDmg > 0) {
    floater(205, 190, '-' + hpDmg, '#ff7b7b', hpDmg >= 12 ? 30 : 22);
    burst(205, 280, '#ff7b7b', 16);
    G.shake = Math.min(10, 3 + hpDmg * 0.4); G.flash = 0.35;
    sfx('hurt');
  } else if (dmg > 0) {
    floater(205, 230, 'Blocked', '#9fd8ff');
    sfx('block');
  }
  if (source && source.st && C.st.thorns > 0 && !source.dead) {
    damageEnemy(source, C.st.thorns, { trueDmg: true });
  }
  return hpDmg;
}
function checkPlayerDeath() {
  if (G.R.hp <= 0 && G.screen === 'combat') { endRun(false); return true; }
  return false;
}
function aliveEnemies() { return G.C.enemies.filter(e => !e.dead); }

function playCard(handIdx, targetEnemy) {
  const C = G.C, R = G.R;
  if (!C || C.over || G.busy) return false;
  const inst = C.hand[handIdx];
  if (!inst) return false;
  const def = CARDS[inst.id], fx = cardFx(inst), cost = cardCost(inst);
  if (fx.unplayable) { sfx('error'); logMsg(`${def.name} is unplayable.`); return false; }
  if (cost > C.energy) { sfx('error'); logMsg('Not enough Energy.'); floater(120, 470, 'Not enough Energy!', '#ff9d9d', 18); return false; }
  const needsTarget = cardTarget(inst) === 'enemy';
  let target = targetEnemy;
  if (needsTarget) {
    if (!target || target.dead) target = aliveEnemies()[0];
    if (!target) return false;
  }
  C.energy -= cost;
  C.hand.splice(handIdx, 1);
  C.cardsThisTurn++;
  R.stats.cardsPlayed++;
  R.stats.cardPlays = R.stats.cardPlays || {};
  R.stats.cardPlays[inst.id] = (R.stats.cardPlays[inst.id] || 0) + 1;
  G.selected = -1;
  sfx('card');
  logMsg(`Played ${cardName(inst)}${target && needsTarget ? ' on ' + target.name : ''}.`);
  burst(640, 430, `hsl(${def.hue} 85% 65%)`, 18);
  // effects
  const targets = fx.aoe ? aliveEnemies() : (target ? [target] : []);
  if (fx.power) {
    const p = fx.power;
    if (p.str) C.st.str += p.str;
    if (p.dex) C.st.dex += p.dex;
    if (p.thorns) C.st.thorns += p.thorns;
    if (p.regen) C.st.regen += p.regen;
    if (p.energy) C.powers.energy += p.energy;
    if (p.draw) C.powers.draw += p.draw;
    if (p.block) C.powers.block += p.block;
    if (p.poisonAll) C.powers.poisonAll += p.poisonAll;
    if (p.bond) C.powers.bond += p.bond;
    floater(205, 160, def.name + '!', '#ffe9a8', 20);
    sfx('power');
  }
  if (fx.block) gainBlock(fx.block);
  if (fx.str && !fx.power) { C.st.str += fx.str; floater(205, 170, '+' + fx.str + ' Flare', '#ffb35c'); }
  if (fx.dex && !fx.power) C.st.dex += fx.dex;
  if (fx.heal) { const h = healPlayer(fx.heal); floater(205, 210, '+' + h + ' HP', '#7fe8a8'); sfx('heal'); }
  if (fx.ward) { C.st.ward += fx.ward; floater(205, 180, '+Ward', '#d8b4ff'); }
  if (fx.gold) { const g = gainGold(fx.gold); floater(205, 150, '+' + g + ' Gold', '#ffd166'); sfx('coin'); }
  if (fx.self) { R.hp -= fx.self; R.stats.dmgTaken += fx.self; floater(205, 190, '-' + fx.self, '#ff7b7b'); }
  if (fx.energy) { C.energy += fx.energy; floater(120, 470, '+' + fx.energy + ' Energy', '#ffe066'); }
  for (const t of targets) {
    if (fx.poison) { applyStatus(t, 'poison', fx.poison); floater(t.x, t.y - 140, '+' + fx.poison + ' Brine-rot', '#8fe388', 17); sfx('poison'); }
    if (fx.weak) { applyStatus(t, 'weak', fx.weak); floater(t.x - 30, t.y - 125, fx.weak + ' Dimmed', '#c9b8ff', 16); }
    if (fx.vuln) { applyStatus(t, 'vuln', fx.vuln); floater(t.x + 30, t.y - 125, fx.vuln + ' Exposed', '#ffb35c', 16); }
  }
  if (fx.dmg) {
    const hits = fx.hits || 1;
    for (const t of [...targets]) {
      for (let h = 0; h < hits; h++) {
        if (t.dead) break;
        let base = fx.dmg + C.st.str;
        const phId = tidePhase().id;
        if (phId === 'flood') base += 2 + relicFxSum('tideDmg');
        if (phId === 'storm') base += 3 + relicFxSum('tideDmg');
        if (fx.dmgPerTier) base += fx.dmgPerTier * archTierTotal(R.deck);
        if (fx.dmgPerPoison) base += t.st.poison;
        damageEnemy(t, base);
      }
    }
  }
  if (fx.tide) advanceTide(fx.tide);
  if (fx.bond) chargeBond(fx.bond);
  chargeBond(1); // every card played feeds the companion
  if (fx.draw) drawCards(fx.draw);
  // destination pile
  if (def.type === 'power') { /* powers leave play */ }
  else if (fx.exhaust) { C.exhaust.push(inst); floater(1180, 470, 'Exhausted', '#c9b8ff', 15); }
  else C.discard.push(inst);
  C.combo = C.cardsThisTurn % 3;
  if (C.cardsThisTurn % 3 === 0 && aliveEnemies().length) {
    C.surges++; R.stats.surges = (R.stats.surges || 0) + 1;
    C.energy += 1; gainBlock(4 + (C.surgeBlock || 0), true); drawCards(1); chargeBond(1);
    floater(640, 430, '✦ LANTERN SURGE! +1 Energy · draw 1 · +' + (4 + (C.surgeBlock || 0)) + ' Block', '#ffe066', 21);
    logMsg('Tide Combo x3 — Lantern Surge! +1 Energy, draw 1, +' + (4 + (C.surgeBlock || 0)) + ' Block.');
    if (tidePhase().id === 'storm') {
      unlockAch('tidephase');
      floater(640, 398, 'STORM SURGE strikes ALL for 5!', '#ffb3d9', 20);
      logMsg('STORM phase: the Surge strikes every enemy for 5.');
      for (const e of [...aliveEnemies()]) damageEnemy(e, 5, { trueDmg: true });
    }
    burst(640, 430, '#ffe066', 40); sfx('power'); unlockAch('surge');
  }
  if (checkPlayerDeath()) return true;
  if (!aliveEnemies().length) winCombat();
  return true;
}

function endTurn() {
  const C = G.C;
  if (!C || C.over || G.busy || G.screen !== 'combat') return;
  G.selected = -1;
  // end-of-hand effects
  for (const inst of C.hand) {
    const fx = cardFx(inst);
    if (fx.endHandSelf) { G.R.hp -= fx.endHandSelf; floater(205, 190, '-' + fx.endHandSelf + ' (Cracked Lens)', '#ff7b7b', 16); }
    if (fx.ethereal) C.exhaust.push(inst); else C.discard.push(inst);
  }
  C.hand = [];
  if (checkPlayerDeath()) return;
  // player debuffs tick down at end of player turn
  for (const k of ['weak', 'vuln', 'frail']) if (C.st[k] > 0) C.st[k]--;
  G.busy = true;
  logMsg('— The gloom moves…');
  const queue = aliveEnemies();
  let i = 0;
  const step = () => {
    if (!G.C || G.C.over) { G.busy = false; return; }
    if (i >= queue.length) {
      G.busy = false;
      if (!aliveEnemies().length) { winCombat(); return; }
      startPlayerTurn(false);
      return;
    }
    const e = queue[i++];
    if (!e.dead) enemyAct(e);
    if (checkPlayerDeath()) { G.busy = false; return; }
    if (!aliveEnemies().length) { G.busy = false; winCombat(); return; }
    setTimeout(step, SHOT ? 0 : 520);
  };
  setTimeout(step, SHOT ? 0 : 380);
}
function enemyAct(e) {
  const C = G.C, m = e.intent;
  // poison ticks at start of enemy turn
  if (e.st.poison > 0) {
    const p = e.st.poison + (tidePhase().id === 'flood' ? 2 : 0);
    e.hp -= p; e.flash = 1;
    floater(e.x, e.y - 120, '-' + p + ' Brine-rot', '#8fe388', 18);
    sfx('poison');
    e.st.poison--;
    if (e.hp <= 0) { killEnemy(e); return; }
  }
  e.block = 0; // block melts at start of its turn
  if (e.st.regen > 0) e.hp = Math.min(e.maxHp, e.hp + e.st.regen);
  switch (m.k) {
    case 'atk': {
      const per = enemyAtkDmg(e);
      logMsg(`${e.name} attacks for ${per}${m.hits > 1 ? '×' + m.hits : ''}.`);
      for (let h = 0; h < m.hits; h++) {
        damagePlayer(per, e);
        if (G.R.hp <= 0 || e.dead) break;
      }
      break;
    }
    case 'buff':
      if (m.str) { e.st.str += m.str; floater(e.x, e.y - 130, '+' + m.str + ' Flare', '#ffb35c'); }
      if (m.block) { e.block += m.block; floater(e.x, e.y - 110, '⛨ ' + m.block, '#9fd8ff'); }
      logMsg(`${e.name} gathers strength.`);
      sfx('power');
      break;
    case 'block':
      e.block += m.block || 0;
      if (m.str) e.st.str += m.str;
      floater(e.x, e.y - 120, '⛨ ' + (m.block || 0), '#9fd8ff');
      logMsg(`${e.name} braces behind the wreckage.`);
      break;
    case 'debuff': {
      const parts = [];
      if (m.weak && applyStatus('player', 'weak', m.weak)) parts.push(m.weak + ' Dimmed');
      if (m.vuln && applyStatus('player', 'vuln', m.vuln)) parts.push(m.vuln + ' Exposed');
      if (m.frail && applyStatus('player', 'frail', m.frail)) parts.push(m.frail + ' Frail');
      if (m.silt) { for (let s = 0; s < m.silt; s++) C.discard.push({ id: 'silt', up: 0 }); parts.push(m.silt + ' Silt in discard'); }
      if (parts.length) { floater(205, 160, parts.join(', '), '#c9b8ff', 17); logMsg(`${e.name} curses you: ${parts.join(', ')}.`); }
      sfx('poison');
      break;
    }
    case 'heal':
      e.hp = Math.min(e.maxHp, e.hp + m.heal);
      floater(e.x, e.y - 120, '+' + m.heal, '#7fe8a8');
      logMsg(`${e.name} knits itself back together.`);
      break;
    case 'summon': {
      if (aliveEnemies().length < 3) {
        const add = makeEnemy(m.id, C.enemies.length);
        C.enemies.push(add); layoutEnemies();
        floater(add.x, add.y - 130, add.name + ' arrives!', '#ffe9a8', 17);
        logMsg(`${e.name} calls a ${add.name}!`);
        sfx('bell');
      }
      break;
    }
  }
  for (const k of ['weak', 'vuln', 'frail']) if (e.st[k] > 0) e.st[k]--;
  if (!e.dead) rollIntent(e);
}

function rollCardRewards(n) {
  const r = rng(), out = [], seen = new Set();
  let guard = 0;
  while (out.length < n && guard++ < 200) {
    const rarity = r.weighted([['common', 58], ['uncommon', 32], ['rare', 10 + (G.R.act * 3)]]);
    const pool = REWARD_POOL.filter(c => c.rarity === rarity && !seen.has(c.id));
    if (!pool.length) continue;
    const c = r.pick(pool);
    seen.add(c.id);
    out.push({ id: c.id, up: r.chance(0.12 + G.R.act * 0.06) ? 1 : 0 });
  }
  return out;
}
function winCombat() {
  const C = G.C, R = G.R, r = rng();
  if (C.over) return;
  C.over = true; G.busy = false;
  R.stats.combats++;
  unlockAch('first-light');
  if (R.deck.length <= 12) unlockAch('slimdeck');
  const isElite = C.nodeType === 'elite', isBoss = C.nodeType === 'boss';
  if (isElite) {
    R.stats.elites++; unlockAch('elite');
    if (R.hp >= C.hpAtStart) unlockAch('flawless');
  }
  if (isBoss) {
    R.stats.bosses++;
    if (R.act === 0) unlockAch('act1');
    if (R.act === 1) unlockAch('act2');
  }
  gainCompanionXp(isElite || isBoss ? 2 : 1);
  const healAfter = relicFxSum('healAfter');
  if (healAfter) healPlayer(healAfter);
  R.stats.combatLog = R.stats.combatLog || [];
  R.stats.combatLog.push({ floor: R.floor, dealt: R.stats.dmgDealt - (C.dmgStart ? C.dmgStart.dealt : 0),
    taken: R.stats.dmgTaken - (C.dmgStart ? C.dmgStart.taken : 0), kind: C.nodeType });
  let gold = (isBoss ? r.range(90, 120) : isElite ? r.range(55, 80) : r.range(14, 28) + R.act * 6) + constFx('goldBonus');
  if (isElite && hasRelic('sailorsluck')) gold += 40;
  if (isElite && C.modifier) { unlockAch('modifier'); if (C.modifier.id === 'gilded') gold += 70; }
  if (R.asc >= 3) gold = Math.round(gold * 0.85);
  const goldGot = gainGold(gold);
  let potionId = null;
  if (r.chance(isElite ? 0.7 : 0.38)) { potionId = randomPotionId(); if (!gainPotion(potionId)) potionId = null; }
  let relicId = null;
  if (isElite) { relicId = randomRelicId(); if (relicId) gainRelic(relicId); }
  const choices = rollCardRewards(hasRelic('secondlens') ? 4 : 3);
  G.reward = { gold: goldGot, potion: potionId, relic: relicId, choices, isElite, isBoss, picked: false };
  logMsg(`Victory! +${goldGot} Gold${relicId ? ', relic: ' + RELICS[relicId].name : ''}.`);
  sfx(isBoss ? 'win' : 'coin');
  burst(640, 300, '#ffe066', 60);
  G.screen = 'reward';
  saveRun();
}
function afterReward() {
  const R = G.R;
  const wasBoss = G.reward && G.reward.isBoss;
  G.reward = null; G.C = null;
  if (wasBoss) {
    if (R.act >= 2) { endRun(true); return; }
    // boss relic draft, then next act
    const r = rng();
    const pool = BOSS_RELICS.filter(x => !R.relics.includes(x.id));
    r.shuffle(pool);
    G.bossRelics = pool.slice(0, 3).map(x => x.id);
    healPlayer(Math.round(R.maxHp * 0.25));
    G.screen = 'bossrelic';
    logMsg('The stair opens upward. Choose a boss relic.');
    sfx('bell');
    return;
  }
  G.screen = 'map';
  saveRun();
}
function chooseBossRelic(id) {
  const R = G.R;
  if (id) gainRelic(id);
  G.bossRelics = null;
  R.act++;
  R.map = genMap(R, R.act);
  R.current = null; R.visited = [];
  logMsg(`— ${ACTS[R.act].name}. The dark gets ideas.`);
  G.screen = 'map';
  saveRun();
}
function runScore(win) {
  const R = G.R;
  const timeSec = Math.floor((Date.now() - R.startedAt) / 1000) + (R.stats.time || 0);
  let s = R.floor * 45 + R.stats.kills * 18 + R.stats.elites * 160 + R.stats.bosses * 500
    + R.gold + R.deck.length * 6 + R.relics.length * 55 + R.hp * 3 + R.asc * 400 + (R.daily ? 250 : 0) + (R.stats.surges || 0) * 12;
  if (win) s += 1500 + R.hp * 8;
  s = Math.max(0, Math.round(s - Math.min(600, timeSec)));
  const rating = s >= 4200 ? 'S' : s >= 3200 ? 'A' : s >= 2200 ? 'B' : s >= 1200 ? 'C' : 'D';
  return { score: s, rating, timeSec };
}
function endRun(win) {
  const R = G.R;
  const { score, rating, timeSec } = runScore(win);
  // the fatal combat still belongs in the summary graph
  if (!win && G.C && !G.C.over && G.C.dmgStart) {
    R.stats.combatLog = R.stats.combatLog || [];
    R.stats.combatLog.push({ floor: R.floor, dealt: R.stats.dmgDealt - G.C.dmgStart.dealt,
      taken: R.stats.dmgTaken - G.C.dmgStart.taken, kind: G.C.nodeType });
  }
  const stars = Math.min(9, 1 + R.stats.bosses + (win ? 3 : 0) + Math.floor(score / 1600));
  meta.stars = (meta.stars || 0) + stars;
  meta.starsEarned = (meta.starsEarned || 0) + stars;
  if (meta.starsEarned >= 12) unlockAch('starlight');
  G.overInfo = { win, score, rating, timeSec, act: R.act, floor: R.floor, stars, t0: G.t };
  if (win) {
    meta.wins++; unlockAch('dawn');
    if (R.asc >= 1) unlockAch('ascension');
    meta.ascUnlocked = Math.max(meta.ascUnlocked, Math.min(5, R.asc + 1));
    sfx('win');
  } else sfx('lose');
  meta.bestScore = Math.max(meta.bestScore, score);
  meta.history.unshift({ win, score, rating, keeper: KEEPERS[R.keeper].name, act: R.act + 1,
    floor: Math.max(1, R.floor), seed: R.seed, asc: R.asc, daily: !!R.daily,
    kills: R.stats.kills, deck: R.deck.length, relics: R.relics.length });
  meta.history = meta.history.slice(0, 12);
  if (meta.history.length >= 5) unlockAch('ledger');
  persistMeta();
  clearSave();
  G.screen = win ? 'win' : 'over';
  G.busy = false;
}

// ---------------------------------------------------------------- rooms
function enterNode(key) {
  const R = G.R, node = R.map.nodes[key];
  if (!node) return;
  R.current = key;
  if (!R.visited.includes(key)) R.visited.push(key);
  R.floor = R.act * 13 + node.row + 1;
  R.stats.rooms++;
  sfx('click');
  switch (node.type) {
    case 'combat': case 'elite': case 'boss': startCombat(node); break;
    case 'shop': openShop(); break;
    case 'market': openMarket(); break;
    case 'rest': G.screen = 'rest'; logMsg('A rest site: a dry landing, a kettle, a whetstone.'); saveRun(); break;
    case 'event': openEvent(); break;
    case 'treasure': openTreasure(); break;
  }
}
function leaveRoom() { G.screen = 'map'; G.shop = null; G.event = null; G.treasure = null; G.market = null; saveRun(); }
function shopPrice(base) { return Math.round(base * (hasRelic('merchantsseal') ? 0.75 : 1) * (1 - constFx('shopDiscount')) * (1 + G.R.act * 0.08)); }
function openShop() {
  const r = rng();
  const cards = rollCardRewards(5).map(inst => ({
    inst, price: shopPrice(CARDS[inst.id].rarity === 'rare' ? r.range(150, 185) : CARDS[inst.id].rarity === 'uncommon' ? r.range(75, 100) : r.range(45, 65)),
    sold: false,
  }));
  const relicIds = [];
  const pool = RELIC_POOL.filter(x => !G.R.relics.includes(x.id));
  r.shuffle(pool);
  for (let i = 0; i < 2 && i < pool.length; i++) relicIds.push({ id: pool[i].id, price: shopPrice(r.range(140, 190)), sold: false });
  const potions = [0, 1].map(() => ({ id: randomPotionId(), price: shopPrice(r.range(45, 65)), sold: false }));
  G.shop = { cards, relics: relicIds, potions, removePrice: shopPrice(75), removed: false };
  G.screen = 'shop';
  logMsg('The Gull Market, indoors. Everything must go; the tide is coming.');
  saveRun();
}
// ---- v4: Storm Market, the wandering merchant ----
// One anchors in every act. Six priced offers, one rotating storm sale,
// one haggle per visit that can backfire. Services (fusion/temper) reuse
// the deck picker and return here afterwards.
function openMarket() {
  const r = rng(), R = G.R;
  const rarePool = REWARD_POOL.filter(c => c.rarity === 'rare');
  const rare = r.pick(rarePool);
  const relicId = randomRelicId();
  const offers = [
    { kind: 'card', icon: rare.icon, hue: rare.hue, title: 'Storm-Caught Rare', name: rare.name + '+',
      desc: rare.text + ' Already tempered by the gale.', inst: { id: rare.id, up: 1 }, price: shopPrice(r.range(125, 155)) },
    { kind: 'relic', icon: relicId ? RELICS[relicId].icon : 'chest', hue: relicId ? RELICS[relicId].hue : 45,
      title: 'Salvaged Relic', name: relicId ? RELICS[relicId].name : 'Empty Crate',
      desc: relicId ? RELICS[relicId].desc : 'Nothing left but straw.', relicId, price: shopPrice(r.range(145, 185)) },
    { kind: 'fusion', icon: 'flame', hue: 18, title: 'Weld Two Cards', name: 'Fusion Service',
      desc: 'The merchant\'s smith welds 2 of your cards into ONE fused card, both effects, cost -1.', price: shopPrice(50) },
    { kind: 'temper', icon: 'gear', hue: 45, title: 'Temper a Card', name: 'Forge Service',
      desc: 'Upgrade any card in your deck, here and now, no rest site needed.', price: shopPrice(60) },
    { kind: 'tonics', icon: 'flask', hue: 150, title: 'Tonic Bundle', name: '2 Potions + Companion XP',
      desc: `Two random potions, and ${companionDef().name} gains 2 XP from the merchant\'s stories.`, price: shopPrice(70) },
    { kind: 'blood', icon: 'heart', hue: 350, title: 'The Blood Bargain', name: '+10 Max HP, heal 15',
      desc: 'No gold. The merchant takes a vial of keeper\'s blood instead. Fair is fair.', price: 0, hpCost: 10 },
  ];
  const saleIdx = r.int(offers.length - 1); // never the blood bargain
  offers[saleIdx].was = offers[saleIdx].price;
  offers[saleIdx].price = Math.round(offers[saleIdx].price * 0.6);
  offers[saleIdx].sale = true;
  G.market = { offers, haggled: false, haggleMsg: '“Storm prices, keeper. One haggle — make it count.”' };
  G.screen = 'market';
  logMsg('The Storm Market: a wandering merchant, anchored against the gale.');
  saveRun();
}
function haggleMarket() {
  const M = G.market;
  if (!M || M.haggled) return false;
  M.haggled = true;
  const ok = rng().chance(0.55);
  for (const o of M.offers) if (!o.sold && o.price > 0) o.price = Math.max(1, Math.round(o.price * (ok ? 0.8 : 1.1)));
  M.haggleMsg = ok ? '“Hah! A keeper after my own heart. 20% off, everything.”'
    : '“Insulting. Prices just went UP 10%.”';
  logMsg('Haggle ' + (ok ? 'succeeded: -20% at the Storm Market.' : 'backfired: +10% at the Storm Market.'));
  sfx(ok ? 'coin' : 'error');
  saveRun();
  return ok;
}
function buyMarketOffer(i) {
  const M = G.market, R = G.R, o = M && M.offers[i];
  if (!o || o.sold) return false;
  if (o.hpCost && R.hp <= o.hpCost) { sfx('error'); logMsg('Too little blood to spare.'); return false; }
  if (R.gold < o.price) { sfx('error'); logMsg('Not enough Gold for ' + o.name + '.'); return false; }
  const pay = () => {
    R.gold -= o.price;
    if (o.hpCost) R.hp -= o.hpCost;
    o.sold = true;
    R.stats.marketBuys = (R.stats.marketBuys || 0) + 1;
    unlockAch('stormmarket');
    sfx('coin'); saveRun();
  };
  if (o.kind === 'fusion') {
    const weldable = (c) => c && !c.fused && !['curse', 'status'].includes(CARDS[c.id].rarity);
    if (R.deck.filter(weldable).length < 2) { sfx('error'); return false; }
    openDeckView('Storm Market fusion: choose the FIRST card', R.deck, (first) => {
      if (!weldable(R.deck[first.idx])) { sfx('error'); return; }
      openDeckView(`Weld ${cardName(R.deck[first.idx])} with…`, R.deck, (second) => {
        if (second.idx === first.idx || !weldable(R.deck[second.idx])) { sfx('error'); return; }
        pay();
        const fused = fuseDeckCards(first.idx, second.idx);
        logMsg(`Storm Market weld: ${cardName(fused)} (cost ${cardCost(fused)}).`);
        burst(760, 360, '#ffe066', 44); sfx('power');
        G.screen = 'market'; saveRun();
      });
      G.deckView.back = 'market';
    });
    return true;
  }
  if (o.kind === 'temper') {
    if (!R.deck.some(c => !c.up && CARDS[c.id].rarity !== 'curse')) { sfx('error'); return false; }
    openDeckView('Storm Market: choose a card to temper', R.deck, (entry) => {
      const c = R.deck[entry.idx];
      if (c.up || CARDS[c.id].rarity === 'curse') { sfx('error'); return; }
      pay();
      c.up = 1; unlockAch('forge');
      logMsg('Tempered ' + cardName(c) + ' at the Storm Market.');
      sfx('power'); G.screen = 'market'; saveRun();
    });
    return true;
  }
  pay();
  if (o.kind === 'card') { addCardToDeck(o.inst); logMsg(`Bought ${o.name} at the Storm Market.`); }
  else if (o.kind === 'relic' && o.relicId) { gainRelic(o.relicId); logMsg(`Bought relic ${o.name}.`); }
  else if (o.kind === 'tonics') {
    const got = [randomPotionId(), randomPotionId()].filter(id => gainPotion(id)).map(id => POTIONS[id].name);
    gainCompanionXp(2);
    logMsg(`Tonic bundle: ${got.join(', ') || 'potion slots full'} · ${companionDef().name} +2 XP.`);
  } else if (o.kind === 'blood') {
    R.maxHp += 10; const h = healPlayer(15);
    logMsg(`Blood bargain sealed: +10 Max HP, healed ${h}. The vial glows faintly.`);
    burst(640, 340, '#ff8fa3', 36);
  }
  return true;
}
function openEvent() {
  const r = rng();
  G.event = r.pick(EVENTS);
  G.eventResult = null;
  G.screen = 'event';
  logMsg('Strange event: ' + G.event.title + '.');
  saveRun();
}
function applyEventFx(fx) {
  const R = G.R, r = rng(), notes = [];
  if (fx.goldCost) { if (R.gold < fx.goldCost) return null; R.gold -= fx.goldCost; notes.push(`-${fx.goldCost} Gold`); }
  if (fx.self) { R.hp -= fx.self; notes.push(`-${fx.self} HP`); }
  if (fx.heal) notes.push(`+${healPlayer(fx.heal)} HP`);
  if (fx.maxHp) { R.maxHp += fx.maxHp; R.hp += fx.maxHp; notes.push(`+${fx.maxHp} Max HP`); }
  if (fx.gold) notes.push(`+${gainGold(fx.gold)} Gold`);
  if (fx.curse) { R.deck.push({ id: fx.curse, up: 0 }); notes.push('Curse added: ' + CARDS[fx.curse].name); }
  if (fx.potion) { const p = randomPotionId(); notes.push(gainPotion(p) ? 'Potion: ' + POTIONS[p].name : 'Potion slots full'); }
  if (fx.relic) { const id = randomRelicId(); if (id) { gainRelic(id); notes.push('Relic: ' + RELICS[id].name); } else notes.push('No relic left to give'); }
  if (fx.upgradeRandom) {
    for (let i = 0; i < fx.upgradeRandom; i++) {
      const upgradable = R.deck.filter(c => !c.up && CARDS[c.id].rarity !== 'curse' && CARDS[c.id].rarity !== 'status');
      if (!upgradable.length) break;
      const c = r.pick(upgradable); c.up = 1; notes.push('Upgraded ' + CARDS[c.id].name + '+');
    }
  }
  if (fx.removeRandom) {
    if (R.deck.length > 5) { const i = r.int(R.deck.length); notes.push('Removed ' + cardName(R.deck[i])); R.deck.splice(i, 1); }
  }
  if (fx.removeBad) {
    const i = R.deck.findIndex(c => ['curse', 'status', 'basic'].includes(CARDS[c.id].rarity));
    if (i >= 0) { notes.push('Removed ' + cardName(R.deck[i])); R.deck.splice(i, 1); } else notes.push('Nothing to remove');
  }
  if (fx.cardType || fx.cardRarity) {
    const pool = REWARD_POOL.filter(c => fx.cardType ? c.type === fx.cardType : c.rarity === fx.cardRarity);
    const c = r.pick(pool); R.deck.push({ id: c.id, up: fx.temperGift ? 1 : 0 }); notes.push('Card added: ' + c.name + (fx.temperGift ? '+' : ''));
  }
  if (fx.cardId) { R.deck.push({ id: fx.cardId, up: 0 }); notes.push('Card added: ' + CARDS[fx.cardId].name); }
  if (fx.companionXp) { gainCompanionXp(fx.companionXp); notes.push(`${companionDef().name} +${fx.companionXp} XP (Lv ${companionState().level})`); }
  if (fx.fuseRandom) {
    const idx = R.deck.map((c, i) => i).filter(i => !R.deck[i].fused && !['curse', 'status'].includes(CARDS[R.deck[i].id].rarity));
    if (idx.length >= 2) {
      r.shuffle(idx);
      const fused = fuseDeckCards(Math.max(idx[0], idx[1]), Math.min(idx[0], idx[1]));
      notes.push('Fused: ' + cardName(fused));
    } else notes.push('Nothing weldable in the deck');
  }
  if (R.deck.length >= 25) unlockAch('bigdeck');
  return notes.join(' · ') || 'Nothing happens.';
}
function openTreasure() {
  const r = rng();
  const relicId = randomRelicId();
  const gold = gainGold(r.range(30, 60));
  if (relicId) gainRelic(relicId);
  G.treasure = { relic: relicId, gold };
  G.screen = 'treasure';
  logMsg(`Treasure! +${gold} Gold${relicId ? ' and ' + RELICS[relicId].name : ''}.`);
  sfx('coin');
  saveRun();
}
function usePotion(slot) {
  const R = G.R, C = G.C;
  const id = R.potions[slot];
  if (!id) return;
  if (G.screen !== 'combat' || !C || C.over) {
    if (POTIONS[id].fx.heal && R.hp < R.maxHp) {
      R.potions[slot] = null;
      const h = healPlayer(POTIONS[id].fx.heal);
      logMsg(`Drank ${POTIONS[id].name}: +${h} HP.`);
      sfx('potion'); saveRun();
    } else { sfx('error'); logMsg('Potions are for combat (except healing draughts).'); }
    return;
  }
  if (G.busy) return;
  const fx = POTIONS[id].fx;
  R.potions[slot] = null;
  logMsg(`Used potion: ${POTIONS[id].name}.`);
  sfx('potion');
  if (fx.heal) { const h = healPlayer(fx.heal); floater(205, 210, '+' + h + ' HP', '#7fe8a8'); }
  if (fx.block) gainBlock(fx.block);
  if (fx.energy) { C.energy += fx.energy; floater(120, 470, '+' + fx.energy + ' Energy', '#ffe066'); }
  if (fx.draw) drawCards(fx.draw);
  if (fx.str) { C.st.str += fx.str; floater(205, 170, '+' + fx.str + ' Flare', '#ffb35c'); }
  if (fx.ward) { C.st.ward += fx.ward; floater(205, 180, '+' + fx.ward + ' Ward', '#d8b4ff'); }
  for (const e of aliveEnemies()) {
    if (fx.poisonAll) applyStatus(e, 'poison', fx.poisonAll);
    if (fx.weakAll) applyStatus(e, 'weak', fx.weakAll);
    if (fx.vulnAll) applyStatus(e, 'vuln', fx.vulnAll);
  }
  if (fx.tide) advanceTide(fx.tide);
  if (fx.bond) chargeBond(fx.bond);
  if (fx.dmgAll) for (const e of [...aliveEnemies()]) damageEnemy(e, fx.dmgAll, { trueDmg: true });
  burst(640, 380, `hsl(${POTIONS[id].hue} 85% 65%)`, 26);
  if (!aliveEnemies().length) winCombat();
}

// ---------------------------------------------------------------- fx helpers
function floater(x, y, text, color, size) {
  G.floaters.push({ x, y, text, color: color || '#fff', size: size || 20, t: 0 });
  if (G.floaters.length > 40) G.floaters.shift();
}
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = 40 + Math.random() * 220;
    G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, t: 0, life: 0.5 + Math.random() * 0.7, color, r: 1.5 + Math.random() * 3 });
  }
  if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
}
function addCardToDeck(inst) {
  G.R.deck.push({ ...inst });
  if (G.R.deck.length >= 25) unlockAch('bigdeck');
  logMsg('Card added to deck: ' + cardName(inst) + ` (deck of ${G.R.deck.length}).`);
}

// ---------------------------------------------------------------- rendering
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
function fitCanvas() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = Math.floor(W * s) + 'px';
  canvas.style.height = Math.floor(H * s) + 'px';
}
addEventListener('resize', fitCanvas); fitCanvas();
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function txt(s, x, y, size, color, align, weight, font) {
  ctx.fillStyle = color || '#eef4ff';
  ctx.font = `${weight || 600} ${size || 15}px ${font || 'Georgia, "Times New Roman", serif'}`;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrapText(s, x, y, maxW, size, color, align, lineH, weight) {
  ctx.font = `${weight || 500} ${size}px Georgia, serif`;
  const words = String(s).split(' ');
  const lines = []; let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => txt(l, x, y + i * (lineH || size * 1.25), size, color, align || 'left', weight || 500));
  return lines.length;
}
function panel(x, y, w, h, fill, stroke) {
  rr(x, y, w, h, 12);
  ctx.fillStyle = fill || 'rgba(18,42,74,0.92)'; ctx.fill();
  ctx.strokeStyle = stroke || 'rgba(170,210,250,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
}
function button(x, y, w, h, label, act, opts) {
  opts = opts || {};
  const hov = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const dis = !!opts.disabled;
  rr(x, y, w, h, 9);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (dis) { grad.addColorStop(0, '#2a3444'); grad.addColorStop(1, '#1c2432'); }
  else if (opts.primary) { grad.addColorStop(0, hov ? '#ffd98a' : '#f4b942'); grad.addColorStop(1, hov ? '#e89b2e' : '#c97e1e'); }
  else { grad.addColorStop(0, hov ? '#3d6390' : '#2a4a72'); grad.addColorStop(1, hov ? '#2e5078' : '#1b3352'); }
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = dis ? 'rgba(120,140,170,0.3)' : opts.primary ? '#ffe9b0' : 'rgba(160,200,240,0.55)';
  ctx.lineWidth = hov && !dis ? 2.2 : 1.4; ctx.stroke();
  txt(label, x + w / 2, y + h / 2 + 1, opts.size || 16, dis ? '#7d8ca3' : opts.primary ? '#3a2405' : '#eaf3ff', 'center', 700);
  if (!dis) G.buttons.push({ x, y, w, h, label, act });
  return hov;
}
// compact vector icon set (drawn, no emoji, no images)
function drawIcon(name, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 24, s / 24);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const P = (pts, fill) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); if (fill) ctx.fill(); else ctx.stroke(); };
  const C = (cx, cy, r, fill) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); if (fill) ctx.fill(); else ctx.stroke(); };
  const L = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  switch (name) {
    case 'sword': case 'harpoon': L(-8, 8, 7, -7); P([[7, -11], [11, -11], [11, -7], [4, -4]], true); L(-10, 4, -4, 10); break;
    case 'shield': P([[0, -11], [9, -7], [9, 2], [0, 12], [-9, 2], [-9, -7]]); P([[0, -7], [5, -5], [5, 1], [0, 7], [-5, 1], [-5, -5]], true); break;
    case 'flame': ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(8, -2, 9, 4, 5, 9); ctx.bezierCurveTo(2, 12, -3, 12, -6, 8); ctx.bezierCurveTo(-10, 2, -5, -4, 0, -12); ctx.fill(); C(0, 5, 3); break;
    case 'lantern': rr(-6, -8, 12, 16, 3); ctx.stroke(); C(0, 0, 3.4, true); L(-3, -8, 0, -12); L(3, -8, 0, -12); L(-6, 8, 6, 8); break;
    case 'wave': case 'whirl': for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(-6, i * 6, 5, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(5, i * 6, 5, 0, Math.PI); ctx.stroke(); } break;
    case 'moon': ctx.beginPath(); ctx.arc(0, 0, 10, 0.6, TAU - 0.6); ctx.arc(5, 0, 8, TAU - 0.9, 0.9, true); ctx.closePath(); ctx.fill(); break;
    case 'sun': C(0, 0, 5, true); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; L(Math.cos(a) * 7.5, Math.sin(a) * 7.5, Math.cos(a) * 11, Math.sin(a) * 11); } break;
    case 'bell': ctx.beginPath(); ctx.moveTo(-8, 7); ctx.bezierCurveTo(-8, -6, -4, -10, 0, -10); ctx.bezierCurveTo(4, -10, 8, -6, 8, 7); ctx.closePath(); ctx.stroke(); L(-10, 7, 10, 7); C(0, 11, 2.4, true); break;
    case 'anchor': C(0, -8, 3); L(0, -5, 0, 10); L(-6, -1, 6, -1); ctx.beginPath(); ctx.arc(0, 2, 9, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke(); P([[-9, 5], [-5, 4], [-7, 9]], true); P([[9, 5], [5, 4], [7, 9]], true); break;
    case 'shell': ctx.beginPath(); ctx.arc(0, 3, 10, Math.PI, 0); ctx.closePath(); ctx.stroke(); for (let i = -2; i <= 2; i++) L(0, 3, i * 4.4, -6 + Math.abs(i)); break;
    case 'hook': ctx.beginPath(); ctx.arc(0, 3, 7, Math.PI * 0.1, Math.PI * 1.25); ctx.stroke(); L(6, -2, 6, -11); P([[6, -13], [10, -8], [3, -8]], true); break;
    case 'dart': P([[10, -10], [2, 2], [-2, -2]], true); L(2, 2, -8, 8); L(-8, 4, -4, 8); L(-4, 8, -8, 12); break;
    case 'gaff': L(-8, 10, 4, -6); ctx.beginPath(); ctx.arc(6, -6, 5, Math.PI, TAU * 0.95); ctx.stroke(); L(8, 10, -2, -4); break;
    case 'kelp': ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-8, 4, 8, -2, 0, -12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-6, 12); ctx.bezierCurveTo(-12, 4, 0, -2, -7, -10); ctx.stroke(); break;
    case 'storm': P([[2, -12], [-6, 2], [0, 2], [-3, 12], [7, -3], [1, -3]], true); break;
    case 'salt': case 'silt': C(-5, 5, 2, true); C(4, 7, 2, true); C(0, -2, 2, true); C(-7, -6, 1.6, true); C(7, -5, 1.6, true); P([[-10, 11], [0, 2], [10, 11]]); break;
    case 'crab': ctx.beginPath(); ctx.ellipse(0, 2, 9, 6, 0, 0, TAU); ctx.stroke(); C(-11, -6, 4); C(11, -6, 4); L(-8, 7, -12, 11); L(8, 7, 12, 11); C(-3, -3, 1.4, true); C(3, -3, 1.4, true); break;
    case 'moth': ctx.beginPath(); ctx.ellipse(-7, -3, 7, 4.5, -0.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(7, -3, 7, 4.5, 0.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 2, 2.6, 8, 0, 0, TAU); ctx.fill(); L(-2, -6, -7, -12); L(2, -6, 7, -12); break;
    case 'fog': for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-11 + i * 3, -5 + i * 6); ctx.bezierCurveTo(-4, -9 + i * 6, 4, -1 + i * 6, 11 - i * 2, -5 + i * 6); ctx.stroke(); } break;
    case 'reef': P([[-11, 10], [-6, -4], [-1, 4], [4, -9], [11, 10]]); break;
    case 'flask': case 'oil': case 'bomb': L(-3, -11, 3, -11); L(-3, -11, -3, -4); L(3, -11, 3, -4); ctx.beginPath(); ctx.arc(0, 4, 8, -0.5, Math.PI + 0.5); ctx.stroke(); C(0, 5, 3, true); break;
    case 'net': for (let i = -2; i <= 2; i++) { L(i * 5, -10, i * 5, 10); L(-10, i * 5, 10, i * 5); } break;
    case 'chain': C(-5, -5, 5); C(5, 5, 5); break;
    case 'wind': ctx.beginPath(); ctx.moveTo(-11, -4); ctx.bezierCurveTo(0, -9, 8, -6, 6, -1); ctx.bezierCurveTo(4, 3, -2, 2, -2, -2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-11, 6); ctx.bezierCurveTo(-2, 2, 9, 4, 11, 8); ctx.stroke(); break;
    case 'eye': ctx.beginPath(); ctx.moveTo(-12, 0); ctx.quadraticCurveTo(0, -11, 12, 0); ctx.quadraticCurveTo(0, 11, -12, 0); ctx.stroke(); C(0, 0, 4, true); break;
    case 'stone': P([[-8, 9], [-10, -3], [-2, -10], [8, -7], [10, 5], [3, 10]]); break;
    case 'book': P([[0, -8], [-10, -11], [-10, 9], [0, 6], [10, 9], [10, -11]]); L(0, -8, 0, 6); break;
    case 'halo': ctx.beginPath(); ctx.ellipse(0, -7, 9, 3.4, 0, 0, TAU); ctx.stroke(); C(0, 4, 5); break;
    case 'map': P([[-11, -8], [-4, -11], [4, -8], [11, -11], [11, 9], [4, 6], [-4, 9], [-11, 6]]); L(-4, -11, -4, 9); L(4, -8, 4, 6); break;
    case 'key': C(-5, -5, 5); L(-1, -1, 10, 10); L(6, 6, 10, 3); L(9, 9, 12, 6); break;
    case 'gear': C(0, 0, 4.5); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; L(Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 11, Math.sin(a) * 11); } break;
    case 'pearl': C(0, 1, 8); C(-3, -2, 2.4, true); break;
    case 'compass': C(0, 0, 11); P([[0, -9], [3, 0], [0, 9], [-3, 0]], true); break;
    case 'seal': C(0, -2, 8); P([[-4, 5], [-7, 12], [0, 8], [7, 12], [4, 5]], true); break;
    case 'crown': P([[-11, 8], [-11, -5], [-5, 1], [0, -10], [5, 1], [11, -5], [11, 8]]); L(-11, 11, 11, 11); break;
    case 'feather': ctx.beginPath(); ctx.moveTo(8, -11); ctx.bezierCurveTo(-6, -8, -9, 4, -8, 11); ctx.bezierCurveTo(2, 9, 9, 0, 8, -11); ctx.stroke(); L(8, -11, -8, 11); break;
    case 'coin': C(0, 0, 10); C(0, 0, 6.5); txt('$', 0, 1, 13, color, 'center', 800); break;
    case 'clover': C(-4.5, -4.5, 4.5, true); C(4.5, -4.5, 4.5, true); C(-4.5, 3.5, 4.5, true); C(4.5, 3.5, 4.5, true); L(0, 6, -2, 12); break;
    case 'blanket': rr(-10, -8, 20, 16, 3); ctx.stroke(); L(-10, -2, 10, -2); L(-10, 4, 10, 4); break;
    case 'veil': ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(10, -6, 10, 8, 6, 12); ctx.bezierCurveTo(2, 8, -2, 8, -6, 12); ctx.bezierCurveTo(-10, 8, -10, -6, 0, -12); ctx.stroke(); C(-3.5, -2, 1.5, true); C(3.5, -2, 1.5, true); break;
    case 'heart': ctx.beginPath(); ctx.moveTo(0, 11); ctx.bezierCurveTo(-14, 0, -9, -11, -3, -8); ctx.bezierCurveTo(0, -6, 0, -4, 3, -8); ctx.bezierCurveTo(9, -11, 14, 0, 0, 11); ctx.fill(); break;
    case 'drop': ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(7, -2, 9, 3, 6, 8); ctx.bezierCurveTo(3, 12, -3, 12, -6, 8); ctx.bezierCurveTo(-9, 3, -7, -2, 0, -12); ctx.fill(); break;
    case 'lens': C(0, 0, 8); C(0, 0, 3.4, true); L(6, 6, 12, 12); break;
    case 'skull': C(0, -2, 9); P([[-5, 5], [5, 5], [5, 11], [-5, 11]]); C(-3.5, -2, 2.2, true); C(3.5, -2, 2.2, true); break;
    case 'chest': rr(-11, -4, 22, 14, 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -4, 11, Math.PI, 0); ctx.stroke(); C(0, 2, 2.6, true); break;
    default: C(0, 0, 8); C(0, 0, 3, true);
  }
  ctx.restore();
}
function drawBackground(hue, scene) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `hsl(${hue} 68% 30%)`); g.addColorStop(0.45, `hsl(${hue} 62% 42%)`); g.addColorStop(0.78, `hsl(${hue + 24} 70% 34%)`); g.addColorStop(1, `hsl(${hue + 18} 66% 24%)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // dawn glow on the horizon — the coast is lit, not murked
  const dawn = ctx.createRadialGradient(900, 470, 20, 900, 470, 620);
  dawn.addColorStop(0, 'rgba(255,214,140,0.42)'); dawn.addColorStop(0.5, 'rgba(255,180,110,0.16)'); dawn.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = dawn; ctx.fillRect(0, 0, W, H);
  // stars + moon
  for (let i = 0; i < 130; i++) {
    const x = hash2(i, 7, 3) * W, y = hash2(i, 13, 5) * 430, r = hash2(i, 3, 9) * 1.6 + 0.4;
    ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(G.t * 0.7 + i));
    ctx.fillStyle = '#dfeaff'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const mx = scene === 'menu' ? 1065 : 1145, my = 92;
  const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 95);
  mg.addColorStop(0, 'rgba(240,246,255,0.85)'); mg.addColorStop(0.35, 'rgba(200,220,255,0.22)'); mg.addColorStop(1, 'rgba(200,220,255,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 95, 0, TAU); ctx.fill();
  ctx.fillStyle = '#eef3ff'; ctx.beginPath(); ctx.arc(mx, my, 34, 0, TAU); ctx.fill();
  ctx.fillStyle = `hsl(${hue} 45% 78%)`;
  [[-12, -6, 7], [10, 8, 5], [14, -14, 4]].forEach(c => { ctx.beginPath(); ctx.arc(mx + c[0], my + c[1], c[2], 0, TAU); ctx.fill(); });
  // aurora ribbons over the drowned coast
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const y = 64 + band * 34 + Math.sin(x * 0.004 + G.t * 0.25 + band * 1.7) * 26;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 24) {
      const y = 108 + band * 34 + Math.sin(x * 0.004 + G.t * 0.25 + band * 1.7) * 26;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `hsla(${150 + band * 55} 90% 68% / ${0.13 - band * 0.03})`;
    ctx.fill();
  }
  // drowned gallery arches + far towers (mid-ground architecture)
  ctx.fillStyle = `hsla(${hue} 48% 32% / 0.8)`;
  for (let i = 0; i < 6; i++) {
    const ax = 300 + i * 168, ah = 190 + hash2(i, 6, hue) * 130;
    ctx.fillRect(ax, 540 - ah, 26, ah);
    ctx.beginPath(); ctx.arc(ax + 62, 540 - ah + 8, 62, Math.PI, 0); ctx.lineTo(ax + 124, 540); ctx.lineTo(ax + 98, 540);
    ctx.lineTo(ax + 98, 540 - ah + 8); ctx.arc(ax + 62, 540 - ah + 8, 36, 0, Math.PI, true);
    ctx.lineTo(ax + 26, 540); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,130,0.5)';
    ctx.fillRect(ax + 8, 540 - ah + 34, 10, 16);
    ctx.fillStyle = `hsla(${hue} 48% 32% / 0.8)`;
  }
  // hanging harbour lanterns on a sagging line
  ctx.strokeStyle = 'rgba(220,235,255,0.28)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(120, 58); ctx.quadraticCurveTo(640, 128, 1160, 58); ctx.stroke();
  for (let i = 0; i < 11; i++) {
    const t = i / 10, lx2 = 120 + t * 1040, ly2 = 58 + Math.sin(t * Math.PI) * 52;
    const sway = Math.sin(G.t * 1.6 + i * 1.3) * 3;
    const lg2 = ctx.createRadialGradient(lx2 + sway, ly2 + 14, 2, lx2 + sway, ly2 + 14, 30);
    lg2.addColorStop(0, 'rgba(255,226,160,0.75)'); lg2.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = lg2; ctx.beginPath(); ctx.arc(lx2 + sway, ly2 + 14, 30, 0, TAU); ctx.fill();
    drawIcon('lantern', lx2 + sway, ly2 + 14, 20, i % 3 ? '#ffd166' : '#9fd8ff');
  }
  // lighthouse silhouette + beam
  const lx = scene === 'menu' ? 118 : 66;
  ctx.fillStyle = 'rgba(22,44,76,0.92)';
  ctx.beginPath();
  ctx.moveTo(lx - 34, 560); ctx.lineTo(lx - 20, 190); ctx.lineTo(lx + 20, 190); ctx.lineTo(lx + 34, 560); ctx.closePath(); ctx.fill();
  ctx.fillRect(lx - 27, 158, 54, 36);
  ctx.beginPath(); ctx.moveTo(lx - 32, 158); ctx.lineTo(lx, 116); ctx.lineTo(lx + 32, 158); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,205,110,0.16)';
  for (let i = 0; i < 4; i++) ctx.fillRect(lx - 26 + i * 2, 250 + i * 78, 52 - i * 4, 26);
  const beamA = Math.sin(G.t * 0.35) * 0.16 - 0.12;
  ctx.save(); ctx.translate(lx, 176); ctx.rotate(beamA);
  const bg = ctx.createLinearGradient(0, 0, 760, 0);
  bg.addColorStop(0, 'rgba(255,214,130,0.30)'); bg.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(760, -78); ctx.lineTo(760, 78); ctx.closePath(); ctx.fill();
  ctx.restore();
  const lg = ctx.createRadialGradient(lx, 176, 2, lx, 176, 46);
  lg.addColorStop(0, 'rgba(255,230,160,0.95)'); lg.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, 176, 46, 0, TAU); ctx.fill();
  // distant rocks + sea
  ctx.fillStyle = 'rgba(24,54,88,0.9)';
  ctx.beginPath(); ctx.moveTo(0, 520);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 500 + hash2(x, 4, 8) * 42);
  ctx.lineTo(W, 560); ctx.lineTo(0, 560); ctx.closePath(); ctx.fill();
  for (let row = 0; row < 4; row++) {
    ctx.strokeStyle = `hsla(${hue + 10} 85% ${62 + row * 7}% / ${0.5 - row * 0.07})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 532 + row * 26 + Math.sin(x * 0.018 + G.t * (1.1 + row * 0.35) + row * 2) * 5;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // drifting mist motes
  for (let i = 0; i < 42; i++) {
    const x = (hash2(i, 21, 4) * W + G.t * (6 + hash2(i, 2, 2) * 14)) % W;
    const y = 90 + hash2(i, 31, 6) * 470 + Math.sin(G.t + i) * 8;
    ctx.globalAlpha = 0.10 + hash2(i, 5, 5) * 0.16;
    ctx.fillStyle = '#cfe6ff'; ctx.beginPath(); ctx.arc(x, y, 1.6 + hash2(i, 8, 8) * 2.6, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawTopBar() {
  const R = G.R;
  ctx.fillStyle = 'rgba(4,10,20,0.92)'; ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = 'rgba(150,190,230,0.3)'; ctx.beginPath(); ctx.moveTo(0, 46.5); ctx.lineTo(W, 46.5); ctx.stroke();
  drawIcon('lantern', 28, 23, 26, '#ffd166');
  txt('TIDEBOUND LANTERN', 48, 24, 16, '#ffe9b0', 'left', 800);
  if (!R) { txt(meta.muted ? 'M · sound off' : 'M · sound on', 1245, 24, 13, '#93a9c4', 'right', 600); return; }
  const k = KEEPERS[R.keeper];
  txt(`${k.name} · ${ACTS[R.act].short} · Floor ${Math.max(1, R.floor)}${R.asc ? ' · Asc ' + R.asc : ''}`, 258, 24, 14.5, '#cfe2f7', 'left', 600);
  // hp bar
  const hx = 620, hw = 168;
  drawIcon('heart', hx - 14, 23, 20, '#ff8fa3');
  rr(hx, 14, hw, 18, 8); ctx.fillStyle = '#2a1620'; ctx.fill();
  rr(hx, 14, hw * clamp(R.hp / R.maxHp, 0, 1), 18, 8);
  const hg = ctx.createLinearGradient(hx, 0, hx + hw, 0);
  hg.addColorStop(0, '#e5484d'); hg.addColorStop(1, '#ff8fa3'); ctx.fillStyle = hg; ctx.fill();
  txt(`${R.hp} / ${R.maxHp}`, hx + hw / 2, 24, 13, '#fff', 'center', 800);
  drawIcon('coin', 818, 23, 21, '#ffd166');
  txt(String(R.gold), 834, 24, 16, '#ffd166', 'left', 800);
  // potions
  G.potionRects = [];
  const slots = potionSlots();
  for (let i = 0; i < slots; i++) {
    const x = 888 + i * 40, y = 7;
    rr(x, y, 33, 33, 8);
    ctx.fillStyle = R.potions[i] ? 'rgba(30,48,74,0.95)' : 'rgba(16,26,42,0.8)'; ctx.fill();
    ctx.strokeStyle = 'rgba(160,200,240,0.45)'; ctx.stroke();
    if (R.potions[i]) {
      const p = POTIONS[R.potions[i]];
      drawIcon(p.icon, x + 16.5, y + 16.5, 24, `hsl(${p.hue} 85% 70%)`);
      G.potionRects.push({ x, y, w: 33, h: 33, slot: i });
      if (G.mouse.x >= x && G.mouse.x <= x + 33 && G.mouse.y >= y && G.mouse.y <= y + 33) {
        panel(x - 92, 48, 230, 58, 'rgba(6,14,26,0.97)');
        txt(p.name, x + 16, 66, 14, '#ffe9b0', 'center', 800);
        txt(p.desc + '  (click to use)', x + 16, 88, 12, '#cfe2f7', 'center', 500);
      }
    }
  }
  button(888 + slots * 40 + 8, 8, 92, 30, `Deck ${R.deck.length}`, () => openDeckView('Your Deck', R.deck, null), { size: 14 });
  button(888 + slots * 40 + 106, 8, 58, 30, G.muted ? 'Muted' : 'Sound', () => toggleMute(), { size: 13 });
}
function drawRelicRow(x, y) {
  const R = G.R; if (!R) return;
  R.relics.forEach((id, i) => {
    const rel = RELICS[id];
    const rx = x + (i % 10) * 40, ry = y + Math.floor(i / 10) * 40;
    ctx.beginPath(); ctx.arc(rx + 17, ry + 17, 17, 0, TAU);
    ctx.fillStyle = `hsl(${rel.hue} 45% 20%)`; ctx.fill();
    ctx.strokeStyle = `hsl(${rel.hue} 80% 62%)`; ctx.lineWidth = 1.8; ctx.stroke();
    drawIcon(rel.icon, rx + 17, ry + 17, 24, `hsl(${rel.hue} 90% 74%)`);
    if (G.mouse.x >= rx && G.mouse.x <= rx + 34 && G.mouse.y >= ry && G.mouse.y <= ry + 34) {
      panel(Math.min(rx, W - 300), ry + 40, 292, 66, 'rgba(6,14,26,0.97)');
      txt(rel.name, Math.min(rx, W - 300) + 146, ry + 58, 14.5, '#ffe9b0', 'center', 800);
      wrapText(rel.desc, Math.min(rx, W - 300) + 146, ry + 80, 272, 12.5, '#cfe2f7', 'center', 16);
    }
  });
}
function drawLog(x, y, w) {
  if (!G.log.length) return;
  panel(x, y, w, 26 + G.log.length * 19, 'rgba(5,12,24,0.66)', 'rgba(130,170,220,0.22)');
  txt('Keeper\'s Log', x + 12, y + 15, 12.5, '#ffd166', 'left', 800);
  G.log.forEach((s, i) => {
    ctx.globalAlpha = 1 - i * 0.13;
    const t = s.length > 44 ? s.slice(0, 43) + '…' : s;
    txt(t, x + 12, y + 36 + i * 19, 12.5, '#d7e6f7', 'left', 500);
  });
  ctx.globalAlpha = 1;
}

const RARITY_COLOR = { basic: '#9db4cc', common: '#cfe2f7', uncommon: '#6fd3e7', rare: '#ffd166', curse: '#c77dff', status: '#b08968' };
function drawCard(inst, x, y, w, h, opts) {
  opts = opts || {};
  const def = CARDS[inst.id], fx = cardFx(inst), cost = cardCost(inst);
  const playable = opts.playable !== false;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = opts.hover ? 22 : 10; ctx.shadowOffsetY = 5;
  rr(0, 0, w, h, 12);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (def.type === 'attack') { g.addColorStop(0, '#b8435c'); g.addColorStop(0.55, '#84304a'); g.addColorStop(1, '#54243c'); }
  else if (def.type === 'power') { g.addColorStop(0, '#7d5cc0'); g.addColorStop(0.55, '#5a4396'); g.addColorStop(1, '#3a2c66'); }
  else if (def.type === 'curse' || def.type === 'status') { g.addColorStop(0, '#654a80'); g.addColorStop(1, '#38284c'); }
  else { g.addColorStop(0, '#3786ad'); g.addColorStop(0.55, '#2a6a90'); g.addColorStop(1, '#1d4c6a'); }
  ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = opts.selected ? '#ffe066' : RARITY_COLOR[def.rarity];
  ctx.lineWidth = opts.selected ? 3.4 : 2; ctx.stroke();
  rr(5, 5, w - 10, h - 10, 9); ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
  if (!playable) { ctx.fillStyle = 'rgba(4,8,16,0.45)'; rr(0, 0, w, h, 12); ctx.fill(); }
  // name (auto-shrink to fit between cost orb and rarity gem)
  const displayName = inst.fused
    ? CARDS[inst.id].name.split(' ')[0] + ' + ' + CARDS[inst.fused].name.split(' ')[0] + ' ⚒'
    : cardName(inst);
  let nameSize = w > 150 ? 16 : 14.5;
  ctx.font = `800 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(displayName).width > w - 58 && nameSize > 10) { nameSize -= 0.7; ctx.font = `800 ${nameSize}px Georgia, serif`; }
  txt(displayName, w / 2 + 3, 19, nameSize, inst.fused ? '#ffe066' : inst.up ? '#a8ffc9' : '#fff4d6', 'center', 800);
  // art window
  const ax = 10, ay = 32, aw = w - 20, ah = h * 0.36;
  rr(ax, ay, aw, ah, 8);
  const ag = ctx.createLinearGradient(ax, ay, ax, ay + ah);
  ag.addColorStop(0, `hsl(${def.hue} 78% 52%)`); ag.addColorStop(0.6, `hsl(${def.hue + 18} 74% 34%)`); ag.addColorStop(1, `hsl(${def.hue + 34} 72% 22%)`);
  ctx.fillStyle = ag; ctx.fill();
  ctx.save(); rr(ax, ay, aw, ah, 8); ctx.clip();
  ctx.globalAlpha = 0.35; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let px = 0; px <= aw; px += 8) {
      const py = ay + ah - 8 - i * 9 + Math.sin(px * 0.09 + i * 2 + def.hue) * 3.4;
      px === 0 ? ctx.moveTo(ax + px, py) : ctx.lineTo(ax + px, py);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff';
  for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(ax + hash2(i, def.hue, 1) * aw, ay + hash2(i, 3, def.hue) * ah * 0.7, 1.1, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  // art scene: low sun/moon + headland silhouettes behind the icon
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.beginPath(); ctx.arc(ax + aw * 0.78, ay + ah * 0.3, ah * 0.17, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(8,20,38,0.55)';
  ctx.beginPath(); ctx.moveTo(ax, ay + ah);
  ctx.lineTo(ax + aw * 0.3, ay + ah * 0.55); ctx.lineTo(ax + aw * 0.52, ay + ah * 0.82);
  ctx.lineTo(ax + aw * 0.74, ay + ah * 0.5); ctx.lineTo(ax + aw, ay + ah); ctx.closePath(); ctx.fill();
  const glow = ctx.createRadialGradient(w / 2, ay + ah / 2, 4, w / 2, ay + ah / 2, ah * 0.75);
  glow.addColorStop(0, `hsla(${def.hue} 95% 78% / 0.55)`); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(ax, ay, aw, ah);
  drawIcon(def.icon, inst.fused ? w / 2 - 20 : w / 2, ay + ah / 2 - 2, ah * 0.92, '#fff8e6');
  if (inst.fused) {
    drawIcon(CARDS[inst.fused].icon, w / 2 + 34, ay + ah / 2 + 14, ah * 0.58, '#ffe066');
    txt('⚒ FUSED', w / 2 + 34, ay + 13, 10.5, '#ffe066', 'center', 900);
  }
  ctx.restore();
  rr(ax, ay, aw, ah, 8); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  // type banner
  const ty = ay + ah + 13;
  txt((inst.fused ? 'FUSED · ' : '') + def.type.toUpperCase() + (cardTarget(inst) === 'enemy' ? ' · TARGET' : fx.aoe ? ' · ALL' : '') + ' · ' + def.rarity.toUpperCase(), w / 2, ty, 10.5, inst.fused ? '#ffe066' : RARITY_COLOR[def.rarity], 'center', 800);
  // keyword chips (visible systems at a glance)
  const chips = [];
  if (fx.dmg) chips.push([fx.dmg + (fx.hits ? '×' + fx.hits : '') + ' DMG', '#ff9d9d']);
  if (fx.block) chips.push([fx.block + ' BLOCK', '#9fd8ff']);
  if (fx.poison) chips.push([fx.poison + ' ROT', '#8fe388']);
  if (fx.weak) chips.push([fx.weak + ' DIM', '#c9b8ff']);
  if (fx.vuln) chips.push([fx.vuln + ' EXP', '#ffb35c']);
  if (fx.draw) chips.push(['DRAW ' + fx.draw, '#6fd3e7']);
  if (fx.energy) chips.push(['+' + fx.energy + ' OIL', '#ffe066']);
  if (fx.heal) chips.push(['HEAL ' + fx.heal, '#7fe8a8']);
  if (fx.power) chips.push(['POWER', '#e7a6ff']);
  if (fx.bond) chips.push(['+' + fx.bond + ' BOND', '#ffb3d9']);
  if (fx.tide) chips.push(['TIDE →', '#6fd3e7']);
  if (inst.fused) chips.push(['⚒ FUSED', '#ffe066']);
  if (fx.exhaust) chips.push(['EXHAUST', '#d8b4ff']);
  const shown = chips.slice(0, 3);
  if (shown.length) {
    ctx.font = '800 9.5px Georgia, serif';
    const widths = shown.map(c => ctx.measureText(c[0]).width + 14);
    let chipX = w / 2 - (widths.reduce((a, b) => a + b, 0) + (shown.length - 1) * 5) / 2;
    shown.forEach((c, i) => {
      rr(chipX, ty + 8, widths[i], 15, 7);
      ctx.fillStyle = 'rgba(6,14,26,0.72)'; ctx.fill();
      ctx.strokeStyle = c[1]; ctx.lineWidth = 1.1; ctx.stroke();
      txt(c[0], chipX + widths[i] / 2, ty + 16, 9.5, c[1], 'center', 800);
      chipX += widths[i] + 5;
    });
  }
  // rules text
  wrapText(cardText(inst), w / 2, ty + (shown.length ? 38 : 20), w - 22,
    inst.fused ? 11.5 : w > 150 ? 13.5 : w < 120 ? 10.5 : 12.5, '#f2f7ff', 'center', inst.fused || w < 120 ? 13.5 : 16.5, 550);
  // cost orb
  ctx.beginPath(); ctx.arc(17, 17, 15, 0, TAU);
  const cg = ctx.createRadialGradient(12, 11, 2, 17, 17, 16);
  cg.addColorStop(0, '#fff3b0'); cg.addColorStop(0.55, '#f4b942'); cg.addColorStop(1, '#b96f12');
  ctx.fillStyle = fx.unplayable ? '#5a4a6e' : cg; ctx.fill();
  ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 1.8; ctx.stroke();
  txt(fx.unplayable ? '—' : String(cost), 17, 18, 16, '#3a2405', 'center', 900);
  // rarity gem + key hint
  ctx.save(); ctx.translate(w - 16, 17); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = RARITY_COLOR[def.rarity]; ctx.fillRect(-5, -5, 10, 10); ctx.restore();
  if (opts.keyHint) {
    ctx.beginPath(); ctx.arc(w / 2, h - 13, 10, 0, TAU);
    ctx.fillStyle = 'rgba(6,14,26,0.85)'; ctx.fill();
    ctx.strokeStyle = 'rgba(200,225,255,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    txt(opts.keyHint, w / 2, h - 12, 12, '#d7e6f7', 'center', 800);
  }
  if (opts.price !== undefined) {
    rr(w / 2 - 42, h - 34, 84, 26, 8);
    ctx.fillStyle = opts.sold ? '#33404f' : 'rgba(6,14,26,0.92)'; ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.stroke();
    drawIcon('coin', w / 2 - 24, h - 21, 17, '#ffd166');
    txt(opts.sold ? 'SOLD' : String(opts.price), w / 2 + 8, h - 20, 15, opts.sold ? '#8fa3ba' : '#ffd166', 'center', 800);
  }
  ctx.restore();
}
function statusChips(st, x, y, alignRight, center) {
  const defs = [
    ['poison', 'Brine-rot', '#8fe388'], ['weak', 'Dimmed', '#c9b8ff'], ['vuln', 'Exposed', '#ffb35c'],
    ['str', 'Flare', '#ff9d5c'], ['dex', 'Steady', '#6fd3e7'], ['frail', 'Frail', '#e7a6ff'],
    ['thorns', 'Barnacles', '#a8d88a'], ['regen', 'Regen', '#7fe8a8'], ['ward', 'Ward', '#d8b4ff'],
  ];
  const active = defs.filter(d => st[d[0]] > 0);
  let cx = center ? x - active.length * 37 : alignRight ? x - active.length * 74 : x;
  for (const [k, label, color] of active) {
    rr(cx, y, 70, 21, 10);
    ctx.fillStyle = 'rgba(6,14,26,0.88)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.3; ctx.stroke();
    txt(`${label} ${st[k]}`, cx + 35, y + 11, 11, color, 'center', 800);
    cx += 74;
  }
  return active.length;
}
function drawKeeper(x, y, s, hue) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const bob = Math.sin(G.t * 2.1) * 3;
  ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 96 - bob, 52, 12, 0, 0, TAU); ctx.fill();
  // cloak
  const cg = ctx.createLinearGradient(0, -70, 0, 95);
  cg.addColorStop(0, `hsl(${hue} 58% 50%)`); cg.addColorStop(1, `hsl(${hue} 60% 28%)`);
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.bezierCurveTo(38, -58, 44, 10, 54, 92);
  ctx.bezierCurveTo(30, 82, 14, 96, 0, 88);
  ctx.bezierCurveTo(-16, 96, -32, 82, -54, 92);
  ctx.bezierCurveTo(-44, 8, -38, -58, 0, -72);
  ctx.fill();
  ctx.strokeStyle = `hsl(${hue} 80% 62%)`; ctx.lineWidth = 2.4; ctx.stroke();
  // scarf + belt + satchel
  ctx.fillStyle = '#f4b942'; rr(-24, -34, 48, 13, 6); ctx.fill();
  ctx.fillStyle = '#3a2a18'; rr(-30, 26, 60, 10, 4); ctx.fill();
  ctx.fillStyle = '#ffd166'; rr(-6, 27, 12, 8, 2); ctx.fill();
  ctx.fillStyle = '#5a4030'; rr(-52, 34, 26, 30, 5); ctx.fill();
  ctx.strokeStyle = '#8a6a4a'; ctx.stroke();
  // hood (behind face) + head
  ctx.fillStyle = `hsl(${hue} 50% 20%)`;
  ctx.beginPath(); ctx.arc(0, -54, 29, 0, TAU); ctx.fill();
  ctx.strokeStyle = `hsl(${hue} 80% 62%)`; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(0, -50, 20, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.arc(0, -60, 19, Math.PI * 1.02, Math.PI * 1.98); ctx.bezierCurveTo(10, -52, -10, -52, -19, -60); ctx.fill();
  ctx.fillStyle = 'rgba(240,150,130,0.55)';
  ctx.beginPath(); ctx.arc(-12, -42, 4.4, 0, TAU); ctx.arc(13, -42, 4.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#26303e';
  ctx.beginPath(); ctx.arc(-7, -52, 2.6, 0, TAU); ctx.arc(8, -52, 2.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#a86a4a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(1, -42, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // arm + lantern staff
  ctx.strokeStyle = `hsl(${hue} 45% 30%)`; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24, -18); ctx.lineTo(58, 8); ctx.stroke();
  ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(62, -58); ctx.lineTo(62, 88); ctx.stroke();
  const flick = 0.9 + Math.sin(G.t * 9) * 0.08 + Math.sin(G.t * 23) * 0.05;
  const lg = ctx.createRadialGradient(62, -44, 3, 62, -44, 88 * flick);
  lg.addColorStop(0, 'rgba(255,236,170,0.9)'); lg.addColorStop(0.35, 'rgba(255,200,100,0.32)'); lg.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(62, -44, 88 * flick, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a2118'; rr(48, -62, 28, 36, 5); ctx.fill();
  ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; rr(54, -55, 16, 22, 4); ctx.fill();
  drawIcon('flame', 62, -44, 20, '#e87e1e');
  ctx.restore();
}
function drawEnemyBody(e) {
  const s = e.scale, hue = e.hue;
  ctx.save(); ctx.translate(e.x, e.y + Math.sin(G.t * 1.7 + e.bobSeed) * 5); ctx.scale(s, s);
  if (e.flash > 0) { ctx.globalAlpha = 1; }
  const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 104);
  aura.addColorStop(0, `hsla(${hue} 90% 66% / 0.34)`); aura.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, 104, 0, TAU); ctx.fill();
  ctx.strokeStyle = `hsla(${hue} 90% 72% / 0.55)`; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 84, 72, 15, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(0, 82, 62, 13, 0, 0, TAU); ctx.fill();
  const body = `hsl(${hue} 66% ${e.flash > 0.4 ? 76 : 54}%)`;
  const dark = `hsl(${hue} 60% 30%)`, light = `hsl(${hue} 90% 74%)`;
  ctx.fillStyle = body; ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  const eyes = (pts, r) => {
    for (const p of pts) {
      const eg = ctx.createRadialGradient(p[0], p[1], 1, p[0], p[1], 13);
      eg.addColorStop(0, 'rgba(255,90,90,0.85)'); eg.addColorStop(1, 'rgba(255,60,60,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(p[0], p[1], 13, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd9d9'; ctx.beginPath(); ctx.arc(p[0], p[1], r || 3.4, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = body;
  };
  switch (e.kind) {
    case 'crab': {
      ctx.beginPath(); ctx.ellipse(0, 26, 56, 38, 0, 0, TAU); ctx.fill(); ctx.stroke();
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.arc(dir * 62, -6, 21, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dir * 62, -6); ctx.lineTo(dir * 84, -24); ctx.lineTo(dir * 66, 4); ctx.closePath(); ctx.fillStyle = light; ctx.fill(); ctx.fillStyle = body;
        ctx.lineWidth = 6; ctx.strokeStyle = dark;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(dir * 42, 44 + i * 8); ctx.lineTo(dir * (72 + i * 6), 66 + i * 7); ctx.stroke(); }
        ctx.lineWidth = 3; ctx.strokeStyle = dark;
      }
      ctx.fillStyle = light;
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-36 + i * 12, 8 + (i % 2) * 16, 5, 0, TAU); ctx.fill(); }
      eyes([[-15, -14], [15, -14]], 4.4);
      break;
    }
    case 'gull': {
      ctx.beginPath(); ctx.ellipse(0, 28, 34, 44, 0, 0, TAU); ctx.fill(); ctx.stroke();
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(dir * 22, 4);
        ctx.bezierCurveTo(dir * 84, -34 + Math.sin(G.t * 5 + e.bobSeed) * 10, dir * 92, 22, dir * 30, 42);
        ctx.bezierCurveTo(dir * 48, 22, dir * 34, 14, dir * 22, 4); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#f4b942';
      ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(-30, -16); ctx.lineTo(-5, -12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, -28, 22, 0, TAU); ctx.fill(); ctx.stroke();
      eyes([[-8, -32], [7, -32]], 3.6);
      ctx.strokeStyle = '#f4b942'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-10, 70); ctx.lineTo(-12, 86); ctx.moveTo(12, 70); ctx.lineTo(16, 86); ctx.stroke();
      break;
    }
    case 'wraith': case 'hag': {
      ctx.beginPath();
      ctx.moveTo(0, -74);
      ctx.bezierCurveTo(42, -62, 48, 20, 58, 82);
      for (let i = 0; i < 5; i++) ctx.lineTo(40 - i * 20, 66 + (i % 2) * 18);
      ctx.bezierCurveTo(-50, 16, -42, -62, 0, -74);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(4,8,16,0.9)';
      ctx.beginPath(); ctx.ellipse(0, -42, 24, 29, 0, 0, TAU); ctx.fill();
      eyes([[-9, -46], [9, -46]], 3.8);
      ctx.strokeStyle = light; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -28, 8, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      if (e.kind === 'hag') { drawIcon('lantern', 56, 6, 38, '#ffd166'); }
      ctx.strokeStyle = dark; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-34, -8); ctx.lineTo(-62, 30); ctx.moveTo(34, -8); ctx.lineTo(60, 26); ctx.stroke();
      break;
    }
    case 'brute': case 'knight': {
      rr(-44, -34, 88, 112, 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = light;
      for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(-34 + hash2(i, 4, hue) * 68, -20 + hash2(i, 9, 2) * 84, 4 + hash2(i, 1, 1) * 5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, -52, 30, 0, TAU); ctx.fill(); ctx.stroke();
      if (e.kind === 'knight') {
        ctx.fillStyle = dark; rr(-30, -58, 60, 13, 5); ctx.fill();
        ctx.strokeStyle = light; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(52, 60); ctx.lineTo(78, -44); ctx.stroke();
        drawIcon('sword', 80, -52, 34, '#dfeaff');
        ctx.fillStyle = `hsl(${hue} 70% 45%)`; rr(-78, -16, 34, 62, 8); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.stroke();
        drawIcon('anchor', -61, 14, 26, '#ffe9b0');
      } else {
        ctx.strokeStyle = dark; ctx.lineWidth = 15; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-42, -6); ctx.lineTo(-72, 52); ctx.moveTo(42, -6); ctx.lineTo(72, 52); ctx.stroke();
      }
      eyes([[-11, -54], [11, -54]], 4.2);
      break;
    }
    case 'moth': {
      const flap = Math.sin(G.t * 7 + e.bobSeed) * 0.22;
      for (const dir of [-1, 1]) {
        ctx.save(); ctx.rotate(dir * flap);
        ctx.beginPath(); ctx.ellipse(dir * 52, -22, 54, 30, dir * -0.5, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(dir * 44, 26, 42, 24, dir * 0.45, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = light;
        ctx.beginPath(); ctx.arc(dir * 62, -30, 10, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(dir * 50, 30, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = body; ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(0, 8, 19, 52, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-6, -42); ctx.quadraticCurveTo(-30, -74, -44, -70); ctx.moveTo(6, -42); ctx.quadraticCurveTo(30, -74, 44, -70); ctx.stroke();
      eyes([[-8, -34], [8, -34]], 4);
      break;
    }
    case 'bell': {
      ctx.beginPath();
      ctx.moveTo(-52, 58);
      ctx.bezierCurveTo(-52, -38, -30, -68, 0, -68);
      ctx.bezierCurveTo(30, -68, 52, -38, 52, 58);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = light; rr(-58, 52, 116, 15, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -80, 13, 0, TAU); ctx.stroke();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 82, 13, 0, TAU); ctx.fill();
      ctx.strokeStyle = `hsla(${hue} 85% 70% / 0.7)`; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 6, 66 + i * 15 + Math.sin(G.t * 2.4) * 3, -0.5, 0.5); ctx.stroke(); }
      eyes([[-16, -18], [16, -18]], 4.6);
      ctx.strokeStyle = '#2a1c08'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(0, 14, 15, 1.12 * Math.PI, 1.88 * Math.PI); ctx.stroke();
      break;
    }
    case 'angler': case 'eel': {
      ctx.beginPath(); ctx.ellipse(0, 22, 58, 40, -0.15, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(48, 8); ctx.lineTo(92, -22); ctx.lineTo(88, 40); ctx.lineTo(50, 38); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-52 + i * 13, 34); ctx.lineTo(-46 + i * 13, 50); ctx.lineTo(-40 + i * 13, 34); ctx.closePath(); ctx.fill(); }
      ctx.strokeStyle = dark; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-30, -12); ctx.quadraticCurveTo(-58, -64, -26, -78); ctx.stroke();
      const lg = ctx.createRadialGradient(-24, -78, 2, -24, -78, 34);
      lg.addColorStop(0, 'rgba(255,240,190,0.95)'); lg.addColorStop(1, 'rgba(255,210,110,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(-24, -78, 34, 0, TAU); ctx.fill();
      drawIcon('lantern', -24, -78, 28, '#ffd166');
      eyes([[-30, 2]], 5);
      break;
    }
    case 'jelly': {
      ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.arc(0, 4, 50, Math.PI, 0);
      ctx.bezierCurveTo(50, 30, 34, 22, 24, 32); ctx.bezierCurveTo(12, 22, -12, 22, -24, 32); ctx.bezierCurveTo(-34, 22, -50, 30, -50, 4);
      ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.strokeStyle = light; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 13, 30);
        ctx.bezierCurveTo(i * 13 + Math.sin(G.t * 3 + i) * 9, 52, i * 13 - Math.sin(G.t * 3 + i) * 9, 68, i * 13, 86);
        ctx.stroke();
      }
      ctx.fillStyle = light; ctx.beginPath(); ctx.arc(0, -16, 17, 0, TAU); ctx.fill();
      eyes([[-13, -2], [13, -2]], 3.8);
      break;
    }
    case 'squid': case 'spider': {
      ctx.beginPath(); ctx.ellipse(0, -18, 40, 52, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const dir = i < 3 ? -1 : 1, k = i % 3;
        ctx.beginPath(); ctx.moveTo(dir * 24, 22 + k * 8);
        ctx.bezierCurveTo(dir * (62 + k * 10), 34 + k * 14, dir * (44 + k * 14), 66 + Math.sin(G.t * 3.4 + i) * 7, dir * (70 + k * 8), 84);
        ctx.stroke();
      }
      ctx.fillStyle = light;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-24 + hash2(i, 7, hue) * 48, -52 + hash2(i, 2, 8) * 56, 4.5, 0, TAU); ctx.fill(); }
      eyes(e.kind === 'spider' ? [[-16, -30], [0, -38], [16, -30], [-8, -18], [8, -18]] : [[-15, -26], [15, -26]], 4);
      break;
    }
    case 'leviathan': {
      ctx.lineWidth = 34; ctx.strokeStyle = body; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-88, 78);
      ctx.bezierCurveTo(-60, 6, -6, 62, 8, -6);
      ctx.bezierCurveTo(18, -52, 52, -66, 78, -40);
      ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = dark;
      ctx.fillStyle = light;
      for (let i = 0; i < 7; i++) {
        const px = -70 + i * 20, py = 52 - Math.sin(i * 0.9) * 46;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 9, py - 26); ctx.lineTo(px + 19, py + 2); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(82, -38, 36, 26, 0.35, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(88 + i * 7, -22); ctx.lineTo(92 + i * 7, -8); ctx.lineTo(96 + i * 7, -22); ctx.closePath(); ctx.fill(); }
      eyes([[74, -50]], 5);
      break;
    }
    default: {
      ctx.beginPath(); ctx.arc(0, 6, 52, 0, TAU); ctx.fill(); ctx.stroke();
      eyes([[-16, -8], [16, -8]], 4.4);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- screens
function toggleMute() {
  G.muted = !G.muted; meta.muted = G.muted; persistMeta();
  if (!G.muted) sfx('click');
}
function openDeckView(title, cards, pick) {
  G.deckView = {
    title, pick: pick || null, back: G.screen, scroll: 0,
    entries: cards.map((inst, idx) => ({ inst, idx }))
      .sort((a, b) => (CARDS[a.inst.id].type + CARDS[a.inst.id].name).localeCompare(CARDS[b.inst.id].type + CARDS[b.inst.id].name)),
  };
  G.prevScreen = G.screen;
  G.screen = 'deck';
  sfx('click');
}
function drawMenu() {
  drawBackground(205, 'menu');
  txt('TIDEBOUND', 640, 74, 62, '#ffe9b0', 'center', 900);
  txt('L A N T E R N', 640, 128, 40, '#9fd8ff', 'center', 800);
  txt('A roguelike deckbuilder about keeping the light — climb the drowned lighthouse, build your deck, face the Long Dark.', 640, 162, 15.5, '#d7e6f7', 'center', 550);
  drawKeeper(112, 420, 1.05, KEEPERS[G.keeperSel].hue);
  txt('FOUR KEEPERS · FOUR COMPANIONS', 640, 184, 12.5, '#ffe066', 'center', 900);
  // keeper cards
  KEEPERS.forEach((k, i) => {
    const x = 232 + i * 256, y = 196, w = 240, h = 292;
    const sel = G.keeperSel === i;
    panel(x, y, w, h, sel ? 'rgba(24,44,72,0.96)' : 'rgba(8,18,34,0.88)', sel ? '#ffd166' : 'rgba(150,190,230,0.35)');
    if (sel) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; rr(x, y, w, h, 12); ctx.stroke(); }
    drawKeeper(x + w / 2, y + 94, 0.68, k.hue);
    txt(k.name, x + w / 2, y + 176, 21, '#fff4d6', 'center', 800);
    txt(k.title, x + w / 2, y + 198, 13, '#9fd8ff', 'center', 600);
    txt(`♥ ${k.hp} HP · ${k.deck.length} cards · ${RELICS[k.relic].name}`, x + w / 2, y + 216, 12, '#ffd166', 'center', 700);
    txt(`✦ ${COMPANIONS[k.companion].name} the ${COMPANIONS[k.companion].species}`, x + w / 2, y + 234, 12.5, '#ffb3d9', 'center', 800);
    wrapText(k.blurb, x + w / 2, y + 252, w - 28, 11.5, '#cfe2f7', 'center', 14.5);
    G.buttons.push({ x, y, w, h, label: k.name, act: () => { G.keeperSel = i; sfx('click'); } });
  });
  // ascension + seed
  txt('Ascension', 340, 522, 15, '#d7e6f7', 'left', 700);
  for (let a = 0; a <= 5; a++) {
    const x = 430 + a * 44;
    const locked = a > meta.ascUnlocked;
    button(x, 504, 38, 36, locked ? '🔒' : String(a), () => { G.ascSel = a; sfx('click'); }, { disabled: locked, primary: G.ascSel === a, size: 15 });
  }
  txt('Ascension ' + G.ascSel + ': ' + ['the honest climb', 'enemies hit harder', 'start wounded (-8 HP)', 'less gold from combat', 'start with a Curse', 'the storm itself'][G.ascSel], 430, 558, 12.5, '#93a9c4', 'left', 600);
  txt('Seed ' + G.menuSeed, 760, 522, 15, '#d7e6f7', 'left', 700);
  button(872, 504, 96, 36, '↻ New seed', () => { G.menuSeed = Math.floor(Math.random() * 1000000000); sfx('click'); }, { size: 13.5 });
  button(440, 576, 300, 54, '⚓  BEGIN THE CLIMB', () => { audio(); newRun(G.keeperSel, G.ascSel, G.menuSeed); sfx('bell'); }, { primary: true, size: 20 });
  if (G.hasSave) button(760, 576, 220, 54, 'Continue saved run', () => { if (loadRun()) sfx('bell'); }, { size: 16 });
  button(292, 576, 132, 54, 'How to play', () => { G.prevScreen = 'menu'; G.screen = 'help'; }, { size: 15 });
  button(440, 638, 300, 42, `☀ DAILY CLIMB · seed ${dailySeed()}`, () => { audio(); newRun(G.keeperSel, G.ascSel, dailySeed(), true); sfx('bell'); }, { size: 15.5 });
  button(760, 638, 220, 42, `Keeper's Ledger (${Object.keys(meta.ach).length}/${ACHIEVEMENTS.length})`, () => { G.prevScreen = 'menu'; G.screen = 'ledger'; sfx('click'); }, { size: 14.5 });
  button(292, 638, 132, 42, `✦ Stars ${constellationLit()}/12`, () => { G.prevScreen = 'menu'; G.screen = 'constellation'; sfx('click'); }, { size: 14.5 });
  txt(`Runs ${meta.runs} · Victories ${meta.wins} · Best score ${meta.bestScore} · ★ ${meta.stars} Starlight · Constellation ${constellationLit()}/12 · Achievements ${Object.keys(meta.ach).length}/${ACHIEVEMENTS.length} · 1-0 cards · E end turn · F companion · M mute`, 640, 700, 13, '#cfe2f7', 'center', 600);
}
function drawHelp() {
  drawBackground(215, 'menu');
  panel(190, 70, 900, 580, 'rgba(6,14,26,0.94)');
  txt('How to keep the light', 640, 112, 32, '#ffe9b0', 'center', 900);
  const lines = [
    ['The climb', 'Three acts, each a branching map of rooms. Pick your route: combat, elites (relics!), rest sites, shops, strange events, treasure — and a boss at the top of every act.'],
    ['Combat', 'You have 3 Energy (lamp oil) each turn and draw 5 cards. Click a card, then click a target if it needs one — or press 1-0. Enemies telegraph their intent above their heads: ⚔ attack, ⛨ block, ▲ buff, ☾ debuff. Press E to end your turn.'],
    ['Statuses', 'Brine-rot poisons each turn. Dimmed weakens attacks by 25%. Exposed takes 50% more damage. Flare is Strength, Steady is Dexterity, Frail weakens Block, Barnacles are Thorns, Wards negate debuffs.'],
    ['Building', 'After combat choose 1 of 3 cards (or skip — a lean deck is a strong deck). Rest sites heal or upgrade a card. Shops sell cards, relics, potions and card removal. Potions sit in the top bar; click to use.'],
    ['Combo & Forge', 'Every 3rd card each turn triggers a Lantern Surge (+1 Energy, draw 1, +4 Block). Elites carry modifiers (Armored, Gilded, Storm-touched…); bosses enrage in phases at 66% and 33% HP. Rest sites are Forges: temper a card, melt one for gold, or reforge it into a new card.'],
    ['Tide, Companion, Fusion', 'Combat weather cycles Flood → Slack → Ebb → Storm each turn, bending attack, Block, draw and Surge rules (banner forecasts it). Your companion charges Bond as you play cards — press F at 6 to unleash them; they level up as you win. Rest-site Forges can also FUSE two cards into one welded card with both effects. The Archetype tracker (Brine / Storm / Bulwark / Ember) scores your deck and pays tier I-III bonuses in combat.'],
    ['Stars, Markets, Ledger', 'Every run earns ★ Starlight: spend it on the Lantern Constellation star map (menu) — 12 permanent stars in Flame/Tide/Gull/Bond branches. Storm Markets anchor in every act: six priced offers, a -40% storm sale, one haggle that can backfire. Win to unlock Ascensions; Daily Climb = today\'s seed; the Ledger tracks 25 achievements and every run ends with a damage-by-combat summary graph.'],
  ];
  let y = 144;
  for (const [h, b] of lines) {
    txt(h, 240, y, 16, '#ffd166', 'left', 800);
    const n = wrapText(b, 240, y + 20, 800, 13.5, '#d7e6f7', 'left', 17.5);
    y += 24 + n * 17.5 + 7;
  }
  button(540, 588, 200, 46, 'Back', () => { G.screen = G.prevScreen === 'help' ? 'menu' : G.prevScreen; }, { primary: true, size: 17 });
}
function drawLedger() {
  drawBackground(215, 'menu');
  txt("KEEPER'S LEDGER", 640, 66, 38, '#ffe9b0', 'center', 900);
  txt(`Runs ${meta.runs} · Victories ${meta.wins} · Best score ${meta.bestScore} · Ascension unlocked ${meta.ascUnlocked} · Daily seed today ${dailySeed()}`,
    640, 100, 15, '#bfe9ff', 'center', 700);
  panel(36, 122, 800, 528, 'rgba(10,26,50,0.92)', 'rgba(255,209,102,0.55)');
  txt(`Achievements ${Object.keys(meta.ach).length} / ${ACHIEVEMENTS.length}`, 60, 148, 19, '#ffe9b0', 'left', 900);
  ACHIEVEMENTS.forEach(([id, name, desc], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 56 + col * 262, y = 164 + row * 60, got = !!meta.ach[id];
    panel(x, y, 248, 54, got ? 'rgba(38,52,26,0.95)' : 'rgba(14,26,46,0.92)', got ? '#ffd166' : 'rgba(120,150,190,0.4)');
    drawIcon(got ? 'crown' : 'lens', x + 26, y + 27, 30, got ? '#ffd166' : '#5a7292');
    txt(name, x + 50, y + 17, 13, got ? '#fff4d6' : '#8fa3ba', 'left', 850);
    wrapText(desc, x + 50, y + 34, 188, 10.5, got ? '#d7e6f7' : '#7189a6', 'left', 13);
  });
  panel(856, 122, 388, 528, 'rgba(10,26,50,0.92)', 'rgba(140,220,255,0.55)');
  txt('Recent runs', 880, 148, 19, '#ffe9b0', 'left', 900);
  if (!meta.history.length) txt('No finished runs yet — the ledger is blank, the lamp is waiting.', 880, 190, 13.5, '#a9c2dc', 'left', 600);
  meta.history.slice(0, 8).forEach((h, i) => {
    const y = 182 + i * 58;
    panel(876, y, 348, 50, h.win ? 'rgba(38,52,26,0.92)' : 'rgba(30,24,48,0.92)', h.win ? '#ffd166' : 'rgba(150,140,200,0.45)');
    txt(`${h.rating} · ${h.score}`, 892, y + 17, 15, h.win ? '#ffe066' : '#c9b8ff', 'left', 900);
    txt(`${h.win ? 'DAWN' : 'DARK'} · ${h.keeper}${h.daily ? ' · DAILY' : ''}`, 1208, y + 17, 12.5, '#d7e6f7', 'right', 800);
    txt(`Act ${h.act} · Floor ${h.floor} · Kills ${h.kills} · Deck ${h.deck} · Relics ${h.relics} · Seed ${h.seed}`, 892, y + 37, 11.5, '#a9c2dc', 'left', 600);
  });
  button(540, 662, 200, 44, 'Back  [Esc]', () => { G.screen = 'menu'; }, { primary: true, size: 16 });
}
function mapNodePos(n) {
  if (n.type === 'boss') return { x: 640, y: 122 };
  return { x: 640 + (n.col - 3) * 84 + n.jx, y: 632 - n.row * 41 + n.jy };
}
function routeForecast() {
  const R = G.R, nodes = R.map.nodes;
  const score = { combat: 1, elite: 3, rest: 4, shop: 3, market: 4, event: 2, treasure: 5, boss: 6 };
  const memo = {};
  const best = (key) => {
    if (memo[key]) return memo[key];
    const node = nodes[key];
    if (!node || node.type === 'boss') return memo[key] = { path: [key], value: score.boss };
    let top = null;
    for (const nk of node.next) {
      const sub = best(nk);
      const cand = { path: [key, ...sub.path], value: (score[node.type] || 1) + sub.value };
      if (!top || cand.value > top.value) top = cand;
    }
    return memo[key] = top || { path: [key], value: score[node.type] || 1 };
  };
  let top = null;
  for (const k of reachableKeys()) { const cand = best(k); if (!top || cand.value > top.value) top = cand; }
  if (!top) return { path: [], counts: {}, value: 0 };
  const counts = {};
  for (const k of top.path) { const t = nodes[k].type; counts[t] = (counts[t] || 0) + 1; }
  return { path: top.path, counts, value: top.value };
}
function drawMap() {
  const R = G.R, act = ACTS[R.act];
  drawBackground(act.hue, 'map');
  drawTopBar();
  txt(act.name, 640, 68, 24, '#ffe9b0', 'center', 900);
  txt(R.current ? 'Choose your next room — the lit paths are open.' : 'Choose where the climb begins.', 640, 696, 13.5, '#a9c2dc', 'center', 550);
  const reach = new Set(reachableKeys());
  const nodes = R.map.nodes;
  // edges
  for (const [k, n] of Object.entries(nodes)) {
    const a = mapNodePos(n);
    for (const nk of n.next) {
      const b = mapNodePos(nodes[nk]);
      const traveled = R.visited.includes(k) && R.visited.includes(nk);
      const open = R.current === k && reach.has(nk);
      ctx.strokeStyle = traveled ? 'rgba(255,209,102,0.95)' : open ? 'rgba(140,230,255,0.9)' : 'rgba(150,180,220,0.30)';
      ctx.lineWidth = traveled || open ? 3.2 : 2;
      ctx.setLineDash(traveled || open ? [] : [5, 6]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 8, b.x, b.y);
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // route forecast: glowing preview of the best lit path to the boss
  const forecast = routeForecast();
  if (forecast.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,224,102,0.95)'; ctx.lineWidth = 4.4; ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -G.t * 26;
    ctx.beginPath();
    forecast.path.forEach((k, i) => {
      const p = mapNodePos(nodes[k]);
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  G.nodeRects = [];
  for (const [k, n] of Object.entries(nodes)) {
    const p = mapNodePos(n), def = NODE_TYPES[n.type];
    const isReach = reach.has(k), isCur = R.current === k, visited = R.visited.includes(k);
    const rad = n.type === 'boss' ? 34 : n.type === 'elite' ? 24 : 20;
    if (isReach) {
      const pulse = 1 + Math.sin(G.t * 4) * 0.14;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * pulse + 7, 0, TAU);
      ctx.fillStyle = 'rgba(140,230,255,0.20)'; ctx.fill();
      ctx.strokeStyle = 'rgba(140,230,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, TAU);
    ctx.fillStyle = visited ? `hsl(${def.hue} 55% 30%)` : isReach ? `hsl(${def.hue} 60% 26%)` : 'rgba(14,26,44,0.92)';
    ctx.fill();
    ctx.strokeStyle = isCur ? '#ffe066' : visited ? '#ffd166' : isReach ? '#bfe9ff' : `hsla(${def.hue} 70% 62% / 0.75)`;
    ctx.lineWidth = isCur ? 3.6 : 2.2; ctx.stroke();
    drawIcon(def.icon, p.x, p.y, rad * 1.25, visited || isReach ? '#fff4d6' : `hsl(${def.hue} 80% 72%)`);
    if (isCur) txt('YOU', p.x, p.y - rad - 12, 11, '#ffe066', 'center', 900);
    if (n.type === 'boss') txt(ENEMIES[act.boss].name, p.x, p.y + rad + 14, 13.5, '#ffb3d9', 'center', 800);
    const hov = Math.hypot(G.mouse.x - p.x, G.mouse.y - p.y) < rad + 4;
    if (hov) {
      panel(p.x - 92, p.y - rad - 58, 184, 44, 'rgba(6,14,26,0.97)');
      txt(def.label + (n.type !== 'boss' ? ' · Floor ' + (n.row + 1) : ''), p.x, p.y - rad - 42, 14, '#ffe9b0', 'center', 800);
      txt(isReach ? 'Click to enter' : visited ? 'Visited' : 'Not reachable yet', p.x, p.y - rad - 24, 12, '#a9c2dc', 'center', 550);
    }
    if (isReach) G.nodeRects.push({ x: p.x - rad, y: p.y - rad, w: rad * 2, h: rad * 2, key: k });
  }
  // left panel: run summary
  panel(16, 58, 252, 646, 'rgba(6,14,26,0.86)');
  const k = KEEPERS[R.keeper];
  drawKeeper(70, 132, 0.54, k.hue);
  txt(k.name, 122, 104, 17, '#fff4d6', 'left', 800);
  txt(k.title, 122, 126, 11.5, '#9fd8ff', 'left', 550);
  txt(`♥ ${R.hp}/${R.maxHp}   ● ${R.gold} Gold`, 122, 150, 14, '#ffd166', 'left', 750);
  txt(`✦ ${companionDef().name} the ${companionDef().species} · Lv ${companionState().level} · XP ${companionState().xp}/${companionState().level * 3}`, 32, 176, 12.5, '#ffb3d9', 'left', 800);
  txt(`Floor ${Math.max(1, R.floor)} · Seed ${R.seed}${R.asc ? ' · Asc ' + R.asc : ''} · Fusions ${R.stats.fusions || 0}`, 32, 196, 12.5, '#a9c2dc', 'left', 550);
  const comp = { attack: 0, skill: 0, power: 0, curse: 0, status: 0 };
  let upgraded = 0;
  for (const c of R.deck) { comp[CARDS[c.id].type]++; if (c.up) upgraded++; }
  txt(`Deck of ${R.deck.length} (${upgraded} upgraded)`, 32, 226, 14, '#ffe9b0', 'left', 800);
  const compRows = [['Attacks', comp.attack, '#ff9d9d'], ['Skills', comp.skill, '#6fd3e7'], ['Powers', comp.power, '#c9b8ff'], ['Curses', comp.curse + comp.status, '#e7a6ff']];
  compRows.forEach(([label, n, color], i) => {
    const y = 248 + i * 23;
    txt(label, 32, y, 13, '#d7e6f7', 'left', 550);
    rr(112, y - 7, 104, 13, 6); ctx.fillStyle = 'rgba(40,60,88,0.9)'; ctx.fill();
    if (n) { rr(112, y - 7, Math.max(10, 104 * n / Math.max(1, R.deck.length)), 13, 6); ctx.fillStyle = color; ctx.fill(); }
    txt(String(n), 226, y, 13, color, 'left', 800);
  });
  const curve = [0, 0, 0, 0];
  let costSum = 0;
  for (const c of R.deck) { const cc = Math.min(3, cardCost(c)); curve[cc]++; costSum += cardCost(c); }
  txt(`Cost curve · avg ${(costSum / Math.max(1, R.deck.length)).toFixed(1)} Energy`, 32, 344, 13, '#ffe9b0', 'left', 800);
  curve.forEach((n2, i) => {
    const x = 40 + i * 52, bh = Math.max(3, Math.min(19, n2 * 2.4));
    rr(x, 386 - bh, 34, bh, 4); ctx.fillStyle = ['#6fd3e7', '#ffd166', '#ff9d5c', '#ff5c8a'][i]; ctx.fill();
    txt(String(n2), x + 17, 378 - bh, 12, '#fff', 'center', 900);
    txt(i === 3 ? '3+' : String(i), x + 17, 398, 11.5, '#a9c2dc', 'center', 800);
  });
  txt('✦ Deck Archetypes (tiers pay in combat)', 32, 420, 13, '#ffe9b0', 'left', 800);
  archetypeInfo(R.deck).forEach((a, i) => {
    const y = 440 + i * 21;
    drawIcon(a.icon, 42, y, 17, a.color);
    txt(a.label, 56, y, 12, '#eaf3ff', 'left', 700);
    for (let t = 0; t < 3; t++) {
      ctx.beginPath(); ctx.arc(168 + t * 15, y, 5.5, 0, TAU);
      ctx.fillStyle = t < a.tier ? a.color : 'rgba(40,54,80,0.95)'; ctx.fill();
      ctx.strokeStyle = a.color; ctx.lineWidth = 1.1; ctx.stroke();
    }
    txt(a.tier >= 3 ? 'MAX' : `${a.score} · +${a.next}`, 252, y, 11.5, a.color, 'right', 800);
  });
  txt(`Relics (${R.relics.length}) · Kills ${R.stats.kills} · Surges ${R.stats.surges || 0} · ★ ${meta.stars}`, 32, 532, 12.5, '#ffe9b0', 'left', 750);
  drawRelicRow(28, 542);
  button(32, 586, 220, 36, `View deck (${R.deck.length})  [D]`, () => openDeckView('Your Deck', R.deck, null), { size: 14 });
  button(32, 628, 220, 36, 'Save & main menu', () => { saveRun(); G.screen = 'menu'; G.R = null; }, { size: 14 });
  button(32, 668, 220, 30, 'How to play', () => { G.prevScreen = 'map'; G.screen = 'help'; }, { size: 13.5 });
  // right panel: legend
  panel(1012, 58, 252, 646, 'rgba(6,14,26,0.86)');
  txt('Chart of Rooms', 1030, 88, 16, '#ffe9b0', 'left', 800);
  Object.entries(NODE_TYPES).forEach(([type, def], i) => {
    const y = 118 + i * 38;
    ctx.beginPath(); ctx.arc(1052, y, 17, 0, TAU);
    ctx.fillStyle = `hsl(${def.hue} 55% 24%)`; ctx.fill();
    ctx.strokeStyle = `hsl(${def.hue} 80% 62%)`; ctx.lineWidth = 2; ctx.stroke();
    drawIcon(def.icon, 1052, y, 22, '#fff4d6');
    txt(def.label, 1080, y - 7, 14, '#eaf3ff', 'left', 700);
    txt({ combat: 'cards + gold', elite: 'relic reward', rest: 'heal / upgrade', shop: 'spend gold', market: 'haggle the merchant', event: 'a strange bargain', treasure: 'relic + gold', boss: 'end of the act' }[type], 1080, y + 11, 11.5, '#93a9c4', 'left', 500);
  });
  txt('✦ Route Forecast', 1030, 452, 15.5, '#ffe066', 'left', 900);
  txt('gold dashes = best lit path', 1030, 474, 11.5, '#93a9c4', 'left', 600);
  const fc = forecast.counts;
  const fcRows = [
    ['Rooms to boss', String(Math.max(0, forecast.path.length))],
    ['Elites (relics)', String(fc.elite || 0)],
    ['Rests / Shops', `${fc.rest || 0} / ${fc.shop || 0}`],
    ['Treasure / Events', `${fc.treasure || 0} / ${fc.event || 0}`],
    ['Route value', String(forecast.value)],
  ];
  fcRows.forEach(([a, b], i) => {
    const y = 500 + i * 24;
    txt(a, 1030, y, 12.5, '#cfe2f7', 'left', 600);
    txt(b, 1246, y, 13.5, '#ffe9b0', 'right', 900);
  });
  txt('Route so far', 1030, 632, 13.5, '#ffe9b0', 'left', 800);
  const route = R.visited.map(key => NODE_TYPES[R.map.nodes[key].type].label).join(' → ') || '—';
  wrapText(route, 1030, 654, 218, 11.5, '#cfe2f7', 'left', 16);
}
function incomingDamage() {
  if (!G.C) return 0;
  let total = 0;
  for (const e of aliveEnemies()) if (e.intent && e.intent.k === 'atk') {
    let per = enemyAtkDmg(e);
    if (G.C.st.vuln > 0) per = Math.floor(per * 1.5);
    total += per * e.intent.hits;
  }
  return total;
}
function drawCombat() {
  const R = G.R, C = G.C, act = ACTS[R.act];
  drawBackground(act.hue, 'combat');
  drawTopBar();
  drawRelicRow(16, 54);
  drawLog(16, 100, 302);
  // arena floor: glowing tide-rune platform
  ctx.fillStyle = 'rgba(16,40,68,0.72)';
  ctx.beginPath(); ctx.ellipse(640, 478, 560, 52, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(640, 478, 470, 40, 0, 0, TAU); ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU + G.t * 0.12;
    drawIcon(i % 3 ? 'flame' : 'wave', 640 + Math.cos(a) * 515, 478 + Math.sin(a) * 46, 13, 'rgba(255,226,160,0.75)');
  }
  // keeper
  drawKeeper(212, 336, 1.12, KEEPERS[R.keeper].hue);
  txt(KEEPERS[R.keeper].name, 212, 468, 15, '#fff4d6', 'center', 800);
  // player hp + block
  rr(122, 482, 180, 20, 9); ctx.fillStyle = '#2a1620'; ctx.fill();
  rr(122, 482, 180 * clamp(R.hp / R.maxHp, 0, 1), 20, 9);
  const hg = ctx.createLinearGradient(122, 0, 302, 0); hg.addColorStop(0, '#e5484d'); hg.addColorStop(1, '#ff8fa3');
  ctx.fillStyle = hg; ctx.fill();
  txt(`♥ ${R.hp} / ${R.maxHp}`, 212, 493, 13.5, '#fff', 'center', 800);
  if (C.block > 0) {
    ctx.beginPath(); ctx.arc(316, 492, 19, 0, TAU);
    ctx.fillStyle = '#1d4a6e'; ctx.fill(); ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 2.2; ctx.stroke();
    drawIcon('shield', 316, 486, 20, '#cfeaff');
    txt(String(C.block), 316, 502, 13, '#fff', 'center', 900);
  }
  statusChips(C.st, 92, 512);
  if (C.powers.energy || C.powers.draw || C.powers.block || C.powers.poisonAll || C.powers.bond) {
    const parts = [];
    if (C.powers.energy) parts.push('+' + C.powers.energy + ' Energy/turn');
    if (C.powers.draw) parts.push('+' + C.powers.draw + ' draw/turn');
    if (C.powers.block) parts.push('+' + C.powers.block + ' Block/turn');
    if (C.powers.poisonAll) parts.push(C.powers.poisonAll + ' Brine-rot/turn');
    if (C.powers.bond) parts.push('+' + C.powers.bond + ' Bond/tier/turn');
    txt('Powers: ' + parts.join(' · '), 92, 548, 12.5, '#c9b8ff', 'left', 650);
  }
  // enemies
  G.enemyRects = [];
  const targeting = G.selected >= 0;
  for (const e of C.enemies) {
    if (e.dead) continue;
    if (targeting) {
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 6, 88 * e.scale, 104 * e.scale, 0, 0, TAU);
      ctx.strokeStyle = `rgba(255,224,102,${0.65 + Math.sin(G.t * 6) * 0.3})`; ctx.lineWidth = 3; ctx.stroke();
    }
    drawEnemyBody(e);
    // intent bubble
    const iy = e.id.startsWith('boss') ? 156 : Math.max(148, e.y - 118 * e.scale);
    const label = intentText(e);
    ctx.font = '800 16.5px Georgia, serif';
    const tw = ctx.measureText(label).width + 34;
    rr(e.x - tw / 2, iy - 19, tw, 38, 18);
    ctx.fillStyle = e.intent.k === 'atk' ? 'rgba(84,22,30,0.94)' : e.intent.k === 'debuff' ? 'rgba(52,30,84,0.94)' : 'rgba(18,44,66,0.94)';
    ctx.fill();
    ctx.strokeStyle = e.intent.k === 'atk' ? '#ff8fa3' : '#bfe9ff'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(e.x - 8, iy + 17); ctx.lineTo(e.x + 8, iy + 17); ctx.lineTo(e.x, iy + 28); ctx.closePath();
    ctx.fillStyle = 'rgba(20,30,48,0.94)'; ctx.fill();
    txt(label, e.x, iy + 1, 16.5, '#fff', 'center', 850);
    const nameY = Math.min(e.y + 108 * e.scale, 446);
    txt(e.name, e.x, nameY, 15, '#fff4d6', 'center', 800);
    // hp bar
    const bw = 150, bx = e.x - bw / 2, by = nameY + 10;
    rr(bx, by, bw, 17, 8); ctx.fillStyle = '#2a1620'; ctx.fill();
    rr(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 17, 8);
    const eg = ctx.createLinearGradient(bx, 0, bx + bw, 0); eg.addColorStop(0, '#c22e3e'); eg.addColorStop(1, '#ff7b7b');
    ctx.fillStyle = eg; ctx.fill();
    txt(`${e.hp} / ${e.maxHp}`, e.x, by + 9, 12.5, '#fff', 'center', 800);
    if (e.block > 0) {
      ctx.beginPath(); ctx.arc(bx - 16, by + 8, 15, 0, TAU);
      ctx.fillStyle = '#1d4a6e'; ctx.fill(); ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 2; ctx.stroke();
      txt(String(e.block), bx - 16, by + 9, 12.5, '#fff', 'center', 900);
    }
    statusChips(e.st, e.x, by + 22, false, true);
    if (e.modifier) {
      ctx.font = '900 11.5px Georgia, serif';
      const mw = ctx.measureText('✦ ' + e.modifier.label).width + 22;
      rr(e.x - mw / 2, iy + 26, mw, 21, 10);
      ctx.fillStyle = 'rgba(10,20,38,0.94)'; ctx.fill();
      ctx.strokeStyle = e.modifier.color; ctx.lineWidth = 1.7; ctx.stroke();
      txt('✦ ' + e.modifier.label, e.x, iy + 37, 11.5, e.modifier.color, 'center', 900);
    }
    if (e.id.startsWith('boss')) {
      const label2 = `BOSS PHASE ${e.phase}/3${e.phase >= 3 ? ' · ENRAGED' : ' · enrages 66% / 33%'}`;
      ctx.font = '900 12px Georgia, serif';
      const pw = ctx.measureText(label2).width + 64;
      rr(e.x - pw / 2, iy + 26, pw, 23, 11);
      ctx.fillStyle = 'rgba(42,14,34,0.94)'; ctx.fill();
      ctx.strokeStyle = '#ff8fb3'; ctx.lineWidth = 1.7; ctx.stroke();
      for (let ph = 1; ph <= 3; ph++) {
        ctx.beginPath(); ctx.arc(e.x - pw / 2 + 16 + (ph - 1) * 17, iy + 38, 6.5, 0, TAU);
        ctx.fillStyle = ph <= e.phase ? '#ff5c8a' : 'rgba(60,40,70,0.95)'; ctx.fill();
        ctx.strokeStyle = '#ffb3d9'; ctx.lineWidth = 1.3; ctx.stroke();
      }
      txt(label2, e.x + 26, iy + 38, 12, '#ffd3e2', 'center', 900);
    }
    G.enemyRects.push({ x: e.x - 82 * e.scale, y: e.y - 108 * e.scale, w: 164 * e.scale, h: 216 * e.scale, enemy: e });
  }
  // combat banner: fight type, turn, Tide Combo meter, incoming forecast
  const incNow = incomingDamage();
  panel(408, 52, 464, 46, 'rgba(10,26,50,0.92)', C.nodeType === 'combat' ? 'rgba(140,220,255,0.6)' : '#ff8fb3');
  txt(C.nodeType === 'boss' ? '⚑ BOSS FIGHT' : C.nodeType === 'elite' ? '⚑ ELITE FIGHT' : '⚔ COMBAT', 428, 66, 16, C.nodeType === 'combat' ? '#bfe9ff' : '#ffb3d9', 'left', 900);
  txt(`Turn ${C.turn}`, 428, 87, 12.5, '#a9c2dc', 'left', 700);
  txt('TIDE COMBO', 566, 66, 11.5, '#ffe066', 'left', 900);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(580 + i * 30, 87, 10, 0, TAU);
    ctx.fillStyle = i < C.combo ? '#ffe066' : 'rgba(40,54,80,0.95)'; ctx.fill();
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 1.6; ctx.stroke();
    drawIcon('flame', 580 + i * 30, 87, 13, i < C.combo ? '#7a3c05' : '#5a7292');
  }
  txt(C.combo === 2 ? 'SURGE next!' : '3rd card surges', 668, 87, 11.5, C.combo === 2 ? '#ffe066' : '#93a9c4', 'left', 850);
  txt(incNow > 0 ? `Incoming ${incNow}` : 'No incoming', 852, 66, 14.5, incNow > C.block ? '#ff9d9d' : '#a8ffc9', 'right', 900);
  txt(incNow > 0 ? (incNow > C.block ? `net ${incNow - C.block} dmg` : 'fully blocked') : 'safe to build', 852, 87, 11.5, '#a9c2dc', 'right', 700);
  // Tide Phase strip: combat weather, forecast included
  const ph = tidePhase(), nextPh = TIDE_PHASES[(C.tide + 1) % 4];
  panel(408, 102, 464, 34, 'rgba(8,22,44,0.94)', ph.color);
  drawIcon(ph.icon, 432, 119, 24, ph.color);
  txt('TIDE ' + ph.label, 450, 119, 15, ph.color, 'left', 900);
  txt(ph.desc, 548, 119, 12, '#eaf3ff', 'left', 700);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(806 + i * 17, 112, 6, 0, TAU);
    ctx.fillStyle = i === C.tide ? TIDE_PHASES[i].color : 'rgba(40,54,80,0.95)'; ctx.fill();
    ctx.strokeStyle = TIDE_PHASES[i].color; ctx.lineWidth = 1.2; ctx.stroke();
  }
  txt('next ' + nextPh.label, 838, 128, 10.5, nextPh.color, 'center', 800);
  // Archetype panel: live deck synergy tiers
  panel(884, 52, 380, 84, 'rgba(10,26,50,0.92)', 'rgba(255,179,217,0.6)');
  txt('✦ ARCHETYPES · tiers pay in combat', 898, 66, 12, '#ffb3d9', 'left', 900);
  (C.arch || archetypeInfo(R.deck)).forEach((a, i) => {
    const y = 84 + i * 14.5;
    drawIcon(a.icon, 906, y, 14, a.color);
    txt(a.label, 918, y, 11.5, '#eaf3ff', 'left', 700);
    rr(1032, y - 4, 120, 8, 4); ctx.fillStyle = 'rgba(40,54,80,0.95)'; ctx.fill();
    if (a.score > 0) { rr(1032, y - 4, Math.min(120, 120 * a.score / 10), 8, 4); ctx.fillStyle = a.color; ctx.fill(); }
    txt(a.tier ? 'I'.repeat(a.tier) : '—', 1162, y, 12, a.color, 'left', 900);
    txt(a.tier >= 3 ? 'MAX' : '+' + a.next, 1252, y, 11, '#a9c2dc', 'right', 750);
  });
  // Companion panel: Bond charge + unleash button
  const cdef = companionDef(), cst = companionState(), ready = C.bond >= BOND_MAX;
  panel(296, 382, 180, 78, ready ? 'rgba(52,40,14,0.96)' : 'rgba(10,26,50,0.92)', ready ? '#ffe066' : 'rgba(255,179,217,0.55)');
  const cbob = Math.sin(G.t * 3.2) * 3;
  ctx.beginPath(); ctx.arc(328, 412 + cbob, 21, 0, TAU);
  ctx.fillStyle = `hsl(${cdef.hue} 55% 26%)`; ctx.fill();
  ctx.strokeStyle = ready ? '#ffe066' : `hsl(${cdef.hue} 85% 68%)`; ctx.lineWidth = ready ? 2.6 : 1.8; ctx.stroke();
  drawIcon(cdef.icon, 328, 412 + cbob, 32, `hsl(${cdef.hue} 92% 78%)`);
  txt(`${cdef.name} Lv${cst.level}`, 356, 398, 14.5, '#fff4d6', 'left', 900);
  txt(cdef.species, 356, 414, 11, '#ffb3d9', 'left', 700);
  for (let i = 0; i < BOND_MAX; i++) {
    ctx.beginPath(); ctx.arc(362 + i * 16, 424, 6, 0, TAU);
    ctx.fillStyle = i < C.bond ? '#ffe066' : 'rgba(40,54,80,0.95)'; ctx.fill();
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  button(308, 440 - 6, 156, 22, ready ? '✦ UNLEASH!  [F]' : `Bond ${C.bond}/${BOND_MAX}`, () => useCompanion(), { primary: ready, disabled: !ready, size: 12.5 });
  if (G.mouse.x >= 296 && G.mouse.x <= 476 && G.mouse.y >= 382 && G.mouse.y <= 460) {
    panel(296, 322, 300, 54, 'rgba(6,14,26,0.97)', '#ffb3d9');
    txt(`${cdef.name} the ${cdef.species} · Lv ${cst.level} · XP ${cst.xp}/${cst.level * 3}`, 446, 338, 13, '#ffe9b0', 'center', 850);
    wrapText(cdef.ability + ' — play cards to charge Bond.', 446, 358, 280, 11.5, '#d7e6f7', 'center', 15);
  }
  if (targeting) {
    panel(322, 292, 304, 30, 'rgba(10,26,50,0.94)', '#ffe066');
    txt('◎ Choose a target — click an enemy', 474, 308, 13.5, '#ffe066', 'center', 900);
  }
  // energy orb
  const ex = 104, ey = 612;
  const og = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 52);
  og.addColorStop(0, '#fff3b0'); og.addColorStop(0.5, '#f4b942'); og.addColorStop(1, '#9c5a10');
  ctx.beginPath(); ctx.arc(ex, ey, 48, 0, TAU); ctx.fillStyle = og; ctx.fill();
  ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3; ctx.stroke();
  drawIcon('flame', ex, ey - 16, 30, '#7a3c05');
  txt(`${C.energy} / ${C.maxEnergy + C.powers.energy}`, ex, ey + 16, 21, '#3a2405', 'center', 900);
  txt('ENERGY', ex, ey + 36, 10.5, '#5a3605', 'center', 900);
  // piles
  const pile = (x, label, count, color, actFn) => {
    for (let i = 2; i >= 0; i--) {
      rr(x + i * 3, 606 - i * 3, 62, 88, 8);
      ctx.fillStyle = `hsl(${color} 42% ${20 + i * 5}%)`; ctx.fill();
      ctx.strokeStyle = `hsl(${color} 75% 62%)`; ctx.lineWidth = 1.6; ctx.stroke();
    }
    drawIcon('lantern', x + 34, 638, 34, '#ffe9b0');
    txt(String(count), x + 34, 668, 17, '#fff', 'center', 900);
    txt(label, x + 34, 706, 11.5, '#a9c2dc', 'center', 750);
    G.buttons.push({ x, y: 600, w: 72, h: 96, label, act: actFn });
  };
  pile(168, 'DRAW', C.drawPile.length, 205, () => openDeckView('Draw Pile', C.drawPile, null));
  pile(1096, 'DISCARD', C.discard.length, 28, () => openDeckView('Discard Pile', C.discard, null));
  pile(1184, 'EXHAUST', C.exhaust.length, 270, () => openDeckView('Exhaust Pile', C.exhaust, null));
  // end turn + incoming
  txt(`Deck ${R.deck.length} · Hand ${C.hand.length} · Surges ${C.surges}`, 1152, 486, 13, '#bfe9ff', 'center', 800);
  button(1072, 502, 160, 54, G.busy ? 'Gloom moves…' : 'END TURN  [E]', () => endTurn(), { primary: !G.busy, disabled: G.busy, size: 17 });
  // hand fan
  G.cardRects = [];
  const n = C.hand.length;
  const cw = 146, ch = 206;
  const spacing = n <= 1 ? 0 : Math.min(132, 664 / (n - 1));
  const startX = 640 - spacing * (n - 1) / 2;
  C.hand.forEach((inst, i) => {
    const cx = startX + i * spacing;
    const rot = (i - (n - 1) / 2) * 0.045;
    const hov = G.mouse.x >= cx - cw / 2 && G.mouse.x <= cx + cw / 2 && G.mouse.y >= 500 && G.mouse.y <= 716;
    const sel = G.selected === i;
    const y = 494 + Math.abs(i - (n - 1) / 2) * 7 - (hov || sel ? 38 : 0);
    const cost = cardCost(inst), fx = cardFx(inst);
    const playable = !fx.unplayable && cost <= C.energy && !G.busy;
    drawCard(inst, cx - cw / 2, y, cw, ch, { rot: hov || sel ? 0 : rot, hover: hov, selected: sel, playable, keyHint: String((i + 1) % 10) });
    G.cardRects.push({ x: cx - cw / 2, y, w: cw, h: ch, idx: i });
  });
  if (!n) txt(G.busy ? 'The gloom is moving…' : 'No cards in hand — end your turn.', 640, 620, 17, '#a9c2dc', 'center', 650);
  // keyword tooltip for selected / hovered card, with combo preview
  let tipIdx = G.selected;
  if (tipIdx < 0) {
    for (let i = G.cardRects.length - 1; i >= 0; i--) {
      const r = G.cardRects[i];
      if (G.mouse.x >= r.x && G.mouse.x <= r.x + r.w && G.mouse.y >= r.y && G.mouse.y <= r.y + r.h) { tipIdx = r.idx; break; }
    }
  }
  if (tipIdx >= 0 && C.hand[tipIdx]) {
    const inst = C.hand[tipIdx], text = cardText(inst) + ' ' + CARDS[inst.id].name;
    const found = KEYWORDS.filter(([k]) => text.includes(k)).slice(0, 3);
    const surgeNext = (C.cardsThisTurn + 1) % 3 === 0;
    panel(322, 142, 304, 34 + Math.max(1, found.length) * 19 + 22, 'rgba(8,22,44,0.96)', '#ffe066');
    txt('✦ ' + cardName(inst) + ' — ' + cardCost(inst) + ' Energy', 338, 160, 14.5, '#ffe9b0', 'left', 900);
    if (found.length) found.forEach(([k, d], i) => txt(`${k}: ${d}`, 338, 182 + i * 19, 11.5, '#d7e6f7', 'left', 600));
    else txt('No keywords — pure numbers.', 338, 182, 12, '#d7e6f7', 'left', 600);
    txt(surgeNext ? 'Combo: THIS card triggers Lantern Surge!' : `Combo ${C.combo}/3 — surge on card ${3 - C.combo} more`,
      338, 182 + Math.max(1, found.length) * 19 + 2, 11.5, surgeNext ? '#ffe066' : '#93a9c4', 'left', 850);
  }
}

function drawReward() {
  const R = G.R, rw = G.reward;
  drawBackground(ACTS[R.act].hue, 'combat');
  drawTopBar(); drawRelicRow(16, 54); drawLog(16, 100, 302);
  drawKeeper(180, 380, 1.05, KEEPERS[R.keeper].hue);
  txt(rw.isBoss ? '⚑ BOSS FELLED!' : rw.isElite ? '⚑ ELITE FELLED!' : 'Victory!', 700, 104, 40, '#ffe9b0', 'center', 900);
  const spoils = [`+${rw.gold} Gold`];
  if (rw.potion) spoils.push('Potion: ' + POTIONS[rw.potion].name);
  if (rw.relic) spoils.push('Relic: ' + RELICS[rw.relic].name);
  spoils.push(`HP ${R.hp}/${R.maxHp} · Deck ${R.deck.length}`);
  txt(spoils.join('   ·   '), 700, 142, 16, '#ffd166', 'center', 750);
  if (rw.relic) {
    const rel = RELICS[rw.relic];
    panel(470, 162, 460, 62, 'rgba(24,40,66,0.94)', '#ffd166');
    drawIcon(rel.icon, 512, 193, 40, `hsl(${rel.hue} 90% 74%)`);
    txt(rel.name, 544, 182, 17, '#ffe9b0', 'left', 800);
    txt(rel.desc, 544, 206, 13.5, '#cfe2f7', 'left', 550);
  }
  txt('Choose a card for your deck — or skip and stay lean.', 700, 256, 17, '#d7e6f7', 'center', 650);
  const n = rw.choices.length, cw = 168, ch = 238, spacing = cw + 26;
  const startX = 700 - (spacing * (n - 1)) / 2;
  rw.choices.forEach((inst, i) => {
    const cx = startX + i * spacing;
    const hov = G.mouse.x >= cx - cw / 2 && G.mouse.x <= cx + cw / 2 && G.mouse.y >= 282 && G.mouse.y <= 282 + ch;
    drawCard(inst, cx - cw / 2, 282 - (hov ? 12 : 0), cw, ch, { hover: hov, keyHint: String(i + 1) });
    G.buttons.push({ x: cx - cw / 2, y: 282, w: cw, h: ch, label: cardName(inst), act: () => { addCardToDeck(inst); sfx('card'); afterReward(); } });
  });
  button(610, 548, 180, 50, 'Skip card  [S]', () => { logMsg('Skipped the card reward. Lean and mean.'); afterReward(); }, { size: 16 });
  panel(430, 612, 540, 56, 'rgba(10,26,50,0.92)', 'rgba(140,220,255,0.5)');
  txt(`Deck of ${R.deck.length} · Relics ${R.relics.length} · Gold ${R.gold} · HP ${R.hp}/${R.maxHp}`, 700, 630, 14.5, '#ffe9b0', 'center', 800);
  txt('Lean decks surge more often — skipping is a real choice.', 700, 652, 12.5, '#bfe9ff', 'center', 650);
}
function drawShop() {
  const R = G.R, sh = G.shop;
  drawBackground(198, 'shop');
  drawTopBar(); drawRelicRow(16, 54);
  txt('The Gull Market', 640, 92, 36, '#ffe9b0', 'center', 900);
  txt(`"Everything must go. The tide is coming."   ·   You have ${R.gold} Gold`, 640, 126, 15.5, '#d7e6f7', 'center', 600);
  const sale = hasRelic('merchantsseal');
  panel(1036, 62, 228, 52, sale ? 'rgba(52,40,14,0.95)' : 'rgba(14,34,58,0.92)', sale ? '#ffd166' : 'rgba(140,220,255,0.55)');
  txt(sale ? '✦ MERCHANT SEAL: -25%' : '✦ FRESH STOCK', 1150, 80, 13.5, sale ? '#ffe066' : '#bfe9ff', 'center', 900);
  txt(`Deck ${R.deck.length} · Relics ${R.relics.length} · HP ${R.hp}/${R.maxHp}`, 1150, 100, 12, '#d7e6f7', 'center', 700);
  drawIcon('feather', 150, 220, 90, '#bfe9ff');
  txt('Cards', 150, 292, 16, '#ffe9b0', 'center', 800);
  sh.cards.forEach((item, i) => {
    const x = 196 + i * 196, y = 152, cw = 172, ch = 244;
    const afford = R.gold >= item.price && !item.sold;
    drawCard(item.inst, x, y, cw, ch, { playable: afford, price: item.price, sold: item.sold });
    if (afford) G.buttons.push({ x, y, w: cw, h: ch, label: cardName(item.inst), act: () => {
      R.gold -= item.price; item.sold = true; addCardToDeck(item.inst); sfx('coin'); saveRun();
    } });
  });
  // relics + potions + removal row
  txt('Relics', 150, 452, 16, '#ffe9b0', 'center', 800);
  sh.relics.forEach((item, i) => {
    const rel = RELICS[item.id], x = 216 + i * 330, y = 424, w = 310, h = 92;
    panel(x, y, w, h, item.sold ? 'rgba(20,28,42,0.9)' : 'rgba(16,34,56,0.94)', item.sold ? '#44536a' : '#ffd166');
    drawIcon(rel.icon, x + 44, y + 46, 54, `hsl(${rel.hue} 90% 74%)`);
    txt(rel.name, x + 82, y + 28, 16.5, '#fff4d6', 'left', 800);
    wrapText(rel.desc, x + 82, y + 52, 216, 12.5, '#cfe2f7', 'left', 16);
    txt(item.sold ? 'SOLD' : '● ' + item.price, x + w - 16, y + 24, 16, item.sold ? '#8fa3ba' : '#ffd166', 'right', 850);
    if (!item.sold && R.gold >= item.price) G.buttons.push({ x, y, w, h, label: rel.name, act: () => {
      R.gold -= item.price; item.sold = true; gainRelic(item.id); sfx('coin'); saveRun();
    } });
  });
  txt('Potions', 150, 580, 16, '#ffe9b0', 'center', 800);
  sh.potions.forEach((item, i) => {
    const p = POTIONS[item.id], x = 216 + i * 330, y = 544, w = 310, h = 84;
    panel(x, y, w, h, item.sold ? 'rgba(20,28,42,0.9)' : 'rgba(16,34,56,0.94)', item.sold ? '#44536a' : `hsl(${p.hue} 80% 62%)`);
    drawIcon(p.icon, x + 42, y + 42, 50, `hsl(${p.hue} 90% 74%)`);
    txt(p.name, x + 78, y + 26, 16, '#fff4d6', 'left', 800);
    txt(p.desc, x + 78, y + 52, 13, '#cfe2f7', 'left', 550);
    txt(item.sold ? 'SOLD' : '● ' + item.price, x + w - 16, y + 24, 16, item.sold ? '#8fa3ba' : '#ffd166', 'right', 850);
    if (!item.sold && R.gold >= item.price) G.buttons.push({ x, y, w, h, label: p.name, act: () => {
      if (gainPotion(item.id)) { R.gold -= item.price; item.sold = true; sfx('potion'); }
      else { sfx('error'); logMsg('Potion slots are full.'); }
      saveRun();
    } });
  });
  const canRemove = !sh.removed && R.gold >= sh.removePrice && R.deck.length > 5;
  button(896, 424, 330, 92, sh.removed ? 'Card removed ✓' : `Remove a card — ● ${sh.removePrice}`, () => {
    openDeckView('Choose a card to remove forever', R.deck, (entry) => {
      R.gold -= sh.removePrice; sh.removed = true;
      logMsg('Removed ' + cardName(R.deck[entry.idx]) + ' from the deck.');
      R.deck.splice(entry.idx, 1);
      sfx('coin'); G.screen = 'shop'; saveRun();
    });
  }, { disabled: !canRemove, size: 17 });
  button(896, 544, 330, 84, 'Leave the market  [Esc]', () => leaveRoom(), { primary: true, size: 18 });
  const avgCost = R.deck.reduce((a, c) => a + cardCost(c), 0) / Math.max(1, R.deck.length);
  const comp2 = { attack: 0, skill: 0, power: 0 };
  for (const c of R.deck) if (comp2[CARDS[c.id].type] !== undefined) comp2[CARDS[c.id].type]++;
  panel(16, 640, 864, 64, 'rgba(10,26,50,0.92)', 'rgba(255,209,102,0.5)');
  txt(`Deck check: ${R.deck.length} cards · avg cost ${avgCost.toFixed(1)} · ${comp2.attack} attacks / ${comp2.skill} skills / ${comp2.power} powers · ${R.deck.filter(c => c.up).length} tempered`,
    36, 662, 14.5, '#ffe9b0', 'left', 800);
  const domS = archetypeInfo(R.deck)[0];
  txt((avgCost > 1.6 ? 'Heavy deck: cheap cards and Energy keep the Tide Combo surging.' :
      comp2.attack > comp2.skill * 1.6 ? 'Attack-heavy: Block and Ward cards will keep you lit.' :
      'Balanced deck: hunt relics, removal, and one big rare finisher.') +
      `  Archetype: ${domS.label} ${domS.tier ? 'I'.repeat(domS.tier) : ''}${domS.next ? ' (+' + domS.next + ' to next tier)' : ' MAX'} · ${companionDef().name} Lv${companionState().level}`,
    36, 686, 13, '#bfe9ff', 'left', 650);
}
function drawRest() {
  const R = G.R;
  drawBackground(215, 'rest');
  drawTopBar(); drawRelicRow(16, 54); drawLog(16, 100, 302);
  drawKeeper(240, 400, 1.2, KEEPERS[R.keeper].hue);
  const fire = ctx.createRadialGradient(430, 520, 6, 430, 520, 150);
  fire.addColorStop(0, 'rgba(255,190,90,0.5)'); fire.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = fire; ctx.beginPath(); ctx.arc(430, 520, 150, 0, TAU); ctx.fill();
  drawIcon('flame', 430, 512, 84, '#ffb35c');
  txt('⚒ Rest Site Forge', 760, 104, 40, '#ffe9b0', 'center', 900);
  txt(`A dry landing, a kettle, a forge.  HP ${R.hp}/${R.maxHp} · Deck ${R.deck.length} (${R.deck.filter(c => c.up).length} tempered) · Gold ${R.gold}`, 760, 140, 16, '#d7e6f7', 'center', 650);
  const noHeal = hasRelic('greatlens');
  const healAmt = Math.round(R.maxHp * 0.3 * (hasRelic('warmblanket') ? 1.5 : 1));
  const options = [
    { icon: 'heart', hue: 350, title: 'Rest & Mend', sub: noHeal ? 'The Great Lens forbids rest-healing.' : `Heal ${healAmt} HP (30% of max${hasRelic('warmblanket') ? ', Warm Blanket bonus' : ''}).`,
      disabled: noHeal || R.hp >= R.maxHp,
      act: () => { const h = healPlayer(healAmt); logMsg(`Rested. +${h} HP.`); sfx('heal'); burst(430, 480, '#7fe8a8', 30); leaveRoom(); } },
    { icon: 'gear', hue: 45, title: 'Temper a Card', sub: 'Forge-upgrade a card (+numbers, sometimes -cost).',
      disabled: !R.deck.some(c => !c.up && CARDS[c.id].rarity !== 'curse'),
      act: () => openDeckView('Choose a card to upgrade', R.deck, (entry) => {
        const c = R.deck[entry.idx];
        if (c.up || CARDS[c.id].rarity === 'curse') { sfx('error'); return; }
        c.up = 1; unlockAch('forge'); logMsg('Tempered ' + cardName(c) + ' at the forge.'); sfx('power'); leaveRoom();
      }) },
    { icon: 'flame', hue: 18, title: 'Melt a Card', sub: 'Feed a card to the forge. Remove it forever, gain 40 Gold.',
      disabled: R.deck.length <= 5,
      act: () => openDeckView('Choose a card to melt (+40 Gold)', R.deck, (entry) => {
        const c = R.deck[entry.idx];
        R.deck.splice(entry.idx, 1); gainGold(40); unlockAch('forge');
        logMsg('Melted ' + cardName(c) + ' in the forge. +40 Gold.'); sfx('coin'); leaveRoom();
      }) },
    { icon: 'storm', hue: 262, title: 'Reforge a Card', sub: 'Hammer a card into a random new card of the tide.',
      disabled: R.deck.length <= 5,
      act: () => openDeckView('Choose a card to reforge', R.deck, (entry) => {
        const old = R.deck[entry.idx];
        const fresh = rollCardRewards(1)[0];
        R.deck[entry.idx] = fresh; unlockAch('forge');
        logMsg(`Reforged ${cardName(old)} into ${cardName(fresh)}.`);
        sfx('power'); leaveRoom();
      }) },
    { icon: 'heart', hue: 320, title: 'Fuse Two Cards',
      sub: `Weld 2 cards into ONE fused card keeping both effects (cost -1). ${hasRelic('forgeheart') ? 'Forge Heart: FREE.' : 'Costs 30 Gold.'}`,
      disabled: R.deck.filter(c => !c.fused && !['curse', 'status'].includes(CARDS[c.id].rarity)).length < 2 || (!hasRelic('forgeheart') && R.gold < 30),
      act: () => {
        const weldable = (c) => c && !c.fused && !['curse', 'status'].includes(CARDS[c.id].rarity);
        openDeckView('Fusion: choose the FIRST card to weld', R.deck, (first) => {
          if (!weldable(R.deck[first.idx])) { sfx('error'); logMsg('That card cannot be fused.'); return; }
          openDeckView(`Fusion: weld ${cardName(R.deck[first.idx])} with…`, R.deck, (second) => {
            if (second.idx === first.idx || !weldable(R.deck[second.idx])) { sfx('error'); logMsg('Pick a different, weldable card.'); return; }
            if (!hasRelic('forgeheart')) R.gold -= 30;
            const fused = fuseDeckCards(first.idx, second.idx);
            unlockAch('forge');
            burst(760, 360, '#ffe066', 44); sfx('power');
            logMsg(`Forge fusion complete: ${cardName(fused)} (cost ${cardCost(fused)}).`);
            leaveRoom();
          });
          G.deckView.back = 'rest';
        });
      } },
  ];
  // companion + archetype status, left of the forge
  panel(16, 196, 404, 84, 'rgba(10,26,50,0.92)', 'rgba(255,179,217,0.55)');
  drawIcon(companionDef().icon, 52, 238, 44, `hsl(${companionDef().hue} 92% 78%)`);
  txt(`${companionDef().name} the ${companionDef().species} · Lv ${companionState().level}`, 84, 222, 15.5, '#fff4d6', 'left', 900);
  txt(companionDef().ability, 84, 244, 12, '#ffb3d9', 'left', 700);
  const domA = archetypeInfo(R.deck)[0];
  txt(`Archetype: ${domA.label} ${domA.tier ? 'I'.repeat(domA.tier) : '(no tier yet)'} · Fusions so far ${R.stats.fusions || 0}`, 84, 264, 12.5, domA.color, 'left', 800);
  options.forEach((o, i) => {
    const x = 470 + (i % 2) * 392, y = 162 + Math.floor(i / 2) * 114, w = 376, h = 104;
    const hov = !o.disabled && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    panel(x, y, w, h, hov ? 'rgba(28,52,84,0.96)' : 'rgba(10,22,40,0.92)', o.disabled ? '#44536a' : o.title.startsWith('Fuse') ? '#ffb3d9' : '#ffd166');
    const glow2 = ctx.createRadialGradient(x + 48, y + 48, 4, x + 48, y + 48, 52);
    glow2.addColorStop(0, `hsla(${o.hue} 92% 70% / 0.5)`); glow2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow2; ctx.beginPath(); ctx.arc(x + 48, y + 48, 52, 0, TAU); ctx.fill();
    drawIcon(o.icon, x + 48, y + 48, 54, `hsl(${o.hue} 92% 74%)`);
    txt(o.title, x + 92, y + 30, 20, o.disabled ? '#7d8ca3' : '#fff4d6', 'left', 850);
    wrapText(o.sub, x + 92, y + 56, w - 112, 13, '#cfe2f7', 'left', 17);
    txt(String(i + 1), x + w - 24, y + 22, 14, '#93a9c4', 'center', 800);
    if (!o.disabled) G.buttons.push({ x, y, w, h, label: o.title, act: o.act });
  });
  txt('Your deck at the forge — tempered glow green, fused cards carry both icons:', 470, 516, 13.5, '#a9c2dc', 'left', 700);
  R.deck.slice(0, 6).forEach((inst, i) => drawCard(inst, 470 + i * 130, 530, 118, 158, {}));
}
function drawEvent() {
  const R = G.R, ev = G.event;
  drawBackground(ev.hue, 'event');
  drawTopBar(); drawRelicRow(16, 54); drawLog(16, 100, 302);
  panel(330, 92, 700, 540, 'rgba(8,16,32,0.93)', `hsl(${ev.hue} 75% 62%)`);
  const glow = ctx.createRadialGradient(680, 212, 8, 680, 212, 120);
  glow.addColorStop(0, `hsla(${ev.hue} 90% 72% / 0.5)`); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(680, 212, 120, 0, TAU); ctx.fill();
  drawIcon(ev.icon, 680, 212, 110, `hsl(${ev.hue} 90% 78%)`);
  txt(ev.title, 680, 306, 32, '#ffe9b0', 'center', 900);
  wrapText(ev.body, 680, 344, 600, 16, '#d7e6f7', 'center', 23);
  if (G.eventResult !== null) {
    panel(420, 430, 520, 76, 'rgba(20,42,66,0.95)', '#ffd166');
    wrapText(G.eventResult, 680, 460, 480, 16, '#ffe9b0', 'center', 22);
    button(560, 532, 240, 52, 'Climb on  [Enter]', () => { if (R.hp <= 0) endRun(false); else leaveRoom(); }, { primary: true, size: 17 });
    return;
  }
  ev.choices.forEach((ch, i) => {
    const x = 420, y = 428 + i * 68, w = 520, h = 56;
    const cantAfford = ch.fx.goldCost && R.gold < ch.fx.goldCost;
    const hov = !cantAfford && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    panel(x, y, w, h, hov ? 'rgba(30,56,90,0.97)' : 'rgba(14,28,50,0.95)', cantAfford ? '#44536a' : `hsl(${ev.hue} 70% 60%)`);
    txt(`${i + 1}. ${ch.label}`, x + 22, y + 20, 16.5, cantAfford ? '#7d8ca3' : '#fff4d6', 'left', 800);
    txt(ch.sub, x + 22, y + 41, 13, '#a9c2dc', 'left', 550);
    if (!cantAfford) G.buttons.push({ x, y, w, h, label: ch.label, act: () => {
      const res = applyEventFx(ch.fx);
      G.eventResult = res === null ? 'You cannot afford that.' : res;
      logMsg(ev.title + ': ' + G.eventResult);
      sfx('relic'); saveRun();
    } });
  });
}
function drawTreasure() {
  const R = G.R, tr = G.treasure;
  drawBackground(45, 'treasure');
  drawTopBar(); drawRelicRow(16, 54); drawLog(16, 100, 302);
  txt('Treasure!', 640, 130, 44, '#ffe9b0', 'center', 900);
  const glow = ctx.createRadialGradient(640, 330, 10, 640, 330, 230);
  glow.addColorStop(0, 'rgba(255,220,130,0.55)'); glow.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(640, 330, 230, 0, TAU); ctx.fill();
  drawIcon('chest', 640, 330, 210, '#ffd166');
  for (let i = 0; i < 26; i++) {
    const x = 500 + hash2(i, 3, 7) * 280, y = 420 + hash2(i, 8, 2) * 44;
    drawIcon('coin', x, y, 24, '#ffd166');
  }
  txt(`+${tr.gold} Gold`, 640, 502, 24, '#ffd166', 'center', 900);
  if (tr.relic) {
    const rel = RELICS[tr.relic];
    panel(410, 532, 460, 74, 'rgba(24,40,66,0.95)', '#ffd166');
    drawIcon(rel.icon, 456, 569, 48, `hsl(${rel.hue} 90% 74%)`);
    txt(rel.name, 492, 556, 18, '#ffe9b0', 'left', 850);
    txt(rel.desc, 492, 582, 13.5, '#cfe2f7', 'left', 550);
  }
  button(540, 628, 200, 50, 'Climb on  [Enter]', () => leaveRoom(), { primary: true, size: 17 });
}
function drawBossRelic() {
  const R = G.R;
  drawBackground(ACTS[Math.min(2, R.act + 1)].hue, 'bossrelic');
  drawTopBar(); drawRelicRow(16, 54);
  txt('The Stair Opens Upward', 640, 118, 38, '#ffe9b0', 'center', 900);
  txt(`Boss felled. You mend ${Math.round(R.maxHp * 0.25)} HP and may claim one boss relic before ${ACTS[Math.min(2, R.act + 1)].name}.`, 640, 160, 16, '#d7e6f7', 'center', 600);
  G.bossRelics.forEach((id, i) => {
    const rel = RELICS[id], x = 190 + i * 310, y = 220, w = 282, h = 320;
    const hov = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    panel(x, y, w, h, hov ? 'rgba(34,52,88,0.97)' : 'rgba(12,24,44,0.94)', '#ffd166');
    const glow = ctx.createRadialGradient(x + w / 2, y + 104, 8, x + w / 2, y + 104, 105);
    glow.addColorStop(0, `hsla(${rel.hue} 92% 74% / 0.55)`); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + w / 2, y + 104, 105, 0, TAU); ctx.fill();
    drawIcon(rel.icon, x + w / 2, y + 104, 104, `hsl(${rel.hue} 92% 78%)`);
    txt(rel.name, x + w / 2, y + 196, 21, '#fff4d6', 'center', 850);
    txt('BOSS RELIC', x + w / 2, y + 222, 11.5, '#ffb3d9', 'center', 900);
    wrapText(rel.desc, x + w / 2, y + 252, w - 44, 15, '#d7e6f7', 'center', 21);
    txt(String(i + 1), x + w / 2, y + h - 22, 13, '#93a9c4', 'center', 800);
    G.buttons.push({ x, y, w, h, label: rel.name, act: () => chooseBossRelic(id) });
  });
  button(560, 580, 160, 48, 'Skip  [S]', () => chooseBossRelic(null), { size: 16 });
}
function drawConstellation() {
  drawBackground(225, 'menu');
  txt('✦ THE LANTERN CONSTELLATION', 440, 56, 36, '#ffe9b0', 'center', 900);
  txt('Runs earn ★ Starlight — light stars forever.', 440, 90, 14.5, '#d7e6f7', 'center', 600);
  // branch lines from the heart
  const cx = 440, cy = 405;
  for (const n of CONSTELLATION) {
    const from = n.req ? CONSTELLATION.find(x => x.id === n.req) : { x: cx, y: cy };
    const lit = !!(meta.constellation && meta.constellation[n.id]);
    ctx.strokeStyle = lit ? `hsla(${n.hue} 95% 72% / 0.95)` : 'rgba(170,205,245,0.35)';
    ctx.lineWidth = lit ? 3.4 : 2;
    ctx.setLineDash(lit ? [] : [6, 7]);
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(n.x, n.y); ctx.stroke(); ctx.setLineDash([]);
  }
  // the heart
  const hg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 74);
  hg.addColorStop(0, 'rgba(255,236,170,0.9)'); hg.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, 74, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, 34, 0, TAU);
  ctx.fillStyle = 'rgba(52,38,14,0.95)'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; ctx.stroke();
  drawIcon('lantern', cx, cy, 44, '#ffe9a8');
  txt('THE LANTERN', cx, cy + 52, 11.5, '#ffe9b0', 'center', 900);
  const branchLabels = [['FLAME', 732, 122, '#ffb35c'], ['TIDE', 150, 122, '#6fd3e7'], ['GULL', 732, 692, '#ffd166'], ['BOND', 150, 692, '#ffb3d9']];
  for (const [label, x, y, color] of branchLabels) txt('✦ ' + label, x, y, 15, color, 'center', 900);
  for (const n of CONSTELLATION) {
    const lit = !!(meta.constellation && meta.constellation[n.id]);
    const reqMet = !n.req || !!(meta.constellation && meta.constellation[n.req]);
    const afford = (meta.stars || 0) >= n.cost;
    const sel = G.constSel === n.id;
    const pulse = lit ? 1 + Math.sin(G.t * 3 + n.x) * 0.07 : 1;
    const rad = 30 * pulse;
    if (lit || (reqMet && afford)) {
      const glow = ctx.createRadialGradient(n.x, n.y, 2, n.x, n.y, 58);
      glow.addColorStop(0, `hsla(${n.hue} 95% 72% / ${lit ? 0.65 : 0.35})`); glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(n.x, n.y, 58, 0, TAU); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(n.x, n.y, rad, 0, TAU);
    ctx.fillStyle = lit ? `hsl(${n.hue} 62% 34%)` : reqMet ? 'rgba(20,40,68,0.95)' : 'rgba(14,26,46,0.9)';
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffffff' : lit ? `hsl(${n.hue} 95% 74%)` : reqMet && afford ? '#ffe066' : 'rgba(150,180,220,0.5)';
    ctx.lineWidth = sel ? 3.4 : 2.4; ctx.stroke();
    drawIcon(n.icon, n.x, n.y - 4, 34, lit || reqMet ? `hsl(${n.hue} 95% 80%)` : '#637b9c');
    txt(lit ? 'LIT ✓' : n.cost + ' ★', n.x, n.y + 18, 11.5, lit ? '#a8ffc9' : afford && reqMet ? '#ffe066' : '#93a9c4', 'center', 900);
    txt(n.name, n.x, n.y + rad + 14, 12.5, lit ? '#fff4d6' : '#cfe2f7', 'center', 800);
    G.buttons.push({ x: n.x - 42, y: n.y - 42, w: 84, h: 84, label: n.name, act: () => { G.constSel = n.id; sfx('click'); } });
  }
  // detail panel
  panel(872, 56, 372, 608, 'rgba(10,26,50,0.94)', 'rgba(255,209,102,0.6)');
  txt('★ ' + (meta.stars || 0) + ' Starlight', 1058, 96, 30, '#ffe066', 'center', 900);
  txt(`${constellationLit()} / 12 stars lit · ${meta.starsEarned || 0} ★ earned all-time`, 1058, 126, 13, '#bfe9ff', 'center', 700);
  const selNode = CONSTELLATION.find(n => n.id === G.constSel) || CONSTELLATION.find(n => !(meta.constellation && meta.constellation[n.id])) || CONSTELLATION[0];
  const lit = !!(meta.constellation && meta.constellation[selNode.id]);
  const reqNode = selNode.req ? CONSTELLATION.find(x => x.id === selNode.req) : null;
  const reqMet = !reqNode || !!(meta.constellation && meta.constellation[reqNode.id]);
  drawIcon(selNode.icon, 1058, 196, 72, `hsl(${selNode.hue} 95% 78%)`);
  txt(selNode.branch.toUpperCase() + ' BRANCH', 1058, 246, 12, `hsl(${selNode.hue} 90% 74%)`, 'center', 900);
  txt(selNode.name, 1058, 274, 25, '#fff4d6', 'center', 900);
  wrapText(selNode.desc, 1058, 306, 316, 15.5, '#d7e6f7', 'center', 21);
  txt(lit ? '✓ Lit — active on every climb' : reqNode && !reqMet ? `Requires ${reqNode.name} first` : `Costs ${selNode.cost} ★ Starlight`,
    1058, 356, 14.5, lit ? '#a8ffc9' : '#ffd166', 'center', 850);
  if (!lit) button(958, 382, 200, 50, `Light it · ${selNode.cost} ★`, () => unlockConstellation(selNode.id),
    { primary: reqMet && (meta.stars || 0) >= selNode.cost, disabled: !reqMet || (meta.stars || 0) < selNode.cost, size: 17 });
  ['Flame', 'Tide', 'Gull', 'Bond'].forEach((branch, i) => {
    const nodes = CONSTELLATION.filter(n => n.branch === branch);
    const litN = nodes.filter(n => meta.constellation && meta.constellation[n.id]).length;
    const bx = 900 + i * 82;
    rr(bx, 436, 74, 30, 9); ctx.fillStyle = 'rgba(20,40,68,0.95)'; ctx.fill();
    ctx.strokeStyle = `hsl(${nodes[0].hue} 85% 66%)`; ctx.lineWidth = 1.4; ctx.stroke();
    txt(`${branch} ${litN}/3`, bx + 37, 452, 12, `hsl(${nodes[0].hue} 92% 78%)`, 'center', 900);
  });
  txt('How Starlight is earned', 900, 492, 15, '#ffe9b0', 'left', 900);
  wrapText('Finish any run: 1 ★ + 1 per boss felled + 3 for victory + 1 per 1,600 score (max 9). Even a drowned keeper brings home starlight.',
    900, 516, 316, 13, '#cfe2f7', 'left', 18);
  txt('Active this climb', 900, 580, 15, '#ffe9b0', 'left', 900);
  const active = CONSTELLATION.filter(n => meta.constellation && meta.constellation[n.id]).map(n => n.name);
  wrapText(active.length ? active.join(' · ') : 'No stars lit yet — finish a run, then light your first.',
    900, 604, 316, 12.5, '#a8ffc9', 'left', 17);
  button(872, 664, 372, 44, 'Back to the lighthouse  [Esc]', () => { G.screen = 'menu'; }, { primary: true, size: 16 });
}
function drawMarket() {
  const R = G.R, M = G.market;
  drawBackground(32, 'market');
  drawTopBar(); drawRelicRow(16, 54);
  // merchant stall, left
  panel(16, 96, 252, 520, 'rgba(26,24,40,0.92)', 'rgba(255,209,102,0.65)');
  for (let i = 0; i < 6; i++) { // striped awning
    ctx.fillStyle = i % 2 ? '#c94f5e' : '#f4e3c2';
    ctx.beginPath();
    ctx.moveTo(24 + i * 40, 104); ctx.lineTo(64 + i * 40, 104); ctx.lineTo(58 + i * 40, 140); ctx.lineTo(30 + i * 40, 140);
    ctx.closePath(); ctx.fill();
  }
  drawKeeper(142, 300, 1.06, 150);
  drawIcon('feather', 216, 196, 52, '#bfe9ff');
  txt('MOTHER GULL', 142, 428, 17, '#fff4d6', 'center', 900);
  txt('wandering merchant · est. the Flood', 142, 450, 11.5, '#a9c2dc', 'center', 600);
  wrapText(M.haggleMsg, 142, 486, 216, 13.5, '#ffe9b0', 'center', 18);
  txt(`You hold ● ${R.gold} Gold · ♥ ${R.hp}/${R.maxHp}`, 142, 552, 14, '#ffd166', 'center', 850);
  txt(`Deck ${R.deck.length} · Relics ${R.relics.length} · ${companionDef().name} Lv${companionState().level}`, 142, 576, 12.5, '#bfe9ff', 'center', 700);
  txt('⚑ STORM MARKET', 760, 78, 34, '#ffe9b0', 'center', 900);
  txt('Six offers, one storm sale, one haggle. The gale decides the rest.', 760, 104, 14, '#d7e6f7', 'center', 600);
  M.offers.forEach((o, i) => {
    const x = 284 + (i % 3) * 324, y = 122 + Math.floor(i / 3) * 252, w = 308, h = 238;
    const afford = !o.sold && R.gold >= o.price && (!o.hpCost || R.hp > o.hpCost);
    const hov = afford && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    panel(x, y, w, h, o.sold ? 'rgba(18,28,44,0.9)' : hov ? 'rgba(34,52,84,0.96)' : 'rgba(14,30,54,0.94)',
      o.sale && !o.sold ? '#ffe066' : `hsl(${o.hue} 80% 62%)`);
    if (o.sale && !o.sold) {
      rr(x + w - 132, y + 10, 122, 26, 12); ctx.fillStyle = '#c94f5e'; ctx.fill();
      ctx.strokeStyle = '#ffd3da'; ctx.lineWidth = 1.4; ctx.stroke();
      txt('⚡ STORM SALE -40%', x + w - 71, y + 24, 10.5, '#fff', 'center', 900);
    }
    txt(o.title.toUpperCase(), x + 18, y + 24, 11.5, `hsl(${o.hue} 90% 76%)`, 'left', 900);
    if (o.kind === 'card') drawCard(o.inst, x + 16, y + 42, 104, 146, { playable: afford });
    else {
      const glow = ctx.createRadialGradient(x + 68, y + 112, 4, x + 68, y + 112, 66);
      glow.addColorStop(0, `hsla(${o.hue} 92% 72% / 0.55)`); glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + 68, y + 112, 66, 0, TAU); ctx.fill();
      drawIcon(o.icon, x + 68, y + 112, 84, `hsl(${o.hue} 92% 78%)`);
    }
    const tx = x + 136;
    wrapText(o.name, tx, y + 58, w - 152, 17, o.sold ? '#8fa3ba' : '#fff4d6', 'left', 21, 850);
    wrapText(o.desc, tx, y + 104, w - 152, 12.5, '#cfe2f7', 'left', 16.5);
    const priceLabel = o.sold ? 'SOLD ✓' : o.hpCost ? `Pay ${o.hpCost} HP` : `● ${o.price} Gold`;
    if (o.was && !o.sold) txt('was ● ' + o.was, tx, y + 168, 12, '#ff9d9d', 'left', 750);
    txt(priceLabel, tx, y + 190, 17, o.sold ? '#8fa3ba' : afford ? '#ffd166' : '#ff9d9d', 'left', 900);
    txt(String(i + 1), x + w - 18, y + h - 18, 12.5, '#93a9c4', 'center', 800);
    if (afford) G.buttons.push({ x, y, w, h, label: o.name, act: () => buyMarketOffer(i) });
  });
  button(284, 632, 308, 54, M.haggled ? 'Haggle spent' : '🗣 Haggle once  [H]', () => haggleMarket(),
    { disabled: M.haggled, size: 17 });
  button(608, 632, 308, 54, 'View deck  [D]', () => openDeckView('Your Deck', R.deck, null), { size: 16 });
  button(932, 632, 324, 54, 'Leave the market  [Esc]', () => leaveRoom(), { primary: true, size: 17 });
}
function drawDeckView() {
  const dv = G.deckView;
  drawBackground(215, 'deck');
  drawTopBar();
  txt(dv.title + `  (${dv.entries.length})`, 640, 80, 30, '#ffe9b0', 'center', 900);
  if (dv.pick) txt('Click a card to choose it · Esc to go back', 640, 112, 14.5, '#ffd166', 'center', 650);
  const cols = 8, cw = 140, ch = 198, gapX = 14, gapY = 14;
  const gridW = cols * cw + (cols - 1) * gapX;
  const x0 = (W - gridW) / 2, y0 = 132;
  const rowsVisible = 2;
  const maxScroll = Math.max(0, Math.ceil(dv.entries.length / cols) - rowsVisible);
  dv.scroll = clamp(dv.scroll, 0, maxScroll);
  for (let vi = 0; vi < cols * rowsVisible; vi++) {
    const entry = dv.entries[dv.scroll * cols + vi];
    if (!entry) break;
    const col = vi % cols, row = Math.floor(vi / cols);
    const x = x0 + col * (cw + gapX), y = y0 + row * (ch + gapY);
    const hov = G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= y && G.mouse.y <= y + ch;
    drawCard(entry.inst, x, y - (hov && dv.pick ? 8 : 0), cw, ch, { hover: hov });
    if (dv.pick) G.buttons.push({ x, y, w: cw, h: ch, label: cardName(entry.inst), act: () => dv.pick(entry) });
  }
  if (maxScroll > 0) {
    button(500, 580, 120, 42, '▲ Scroll', () => { dv.scroll = Math.max(0, dv.scroll - 1); }, { disabled: dv.scroll === 0, size: 15 });
    button(660, 580, 120, 42, '▼ Scroll', () => { dv.scroll = Math.min(maxScroll, dv.scroll + 1); }, { disabled: dv.scroll >= maxScroll, size: 15 });
    txt(`Rows ${dv.scroll + 1}–${Math.min(maxScroll + 1, dv.scroll + rowsVisible)} of ${maxScroll + rowsVisible} · mouse wheel works`, 640, 646, 13, '#93a9c4', 'center', 550);
  }
  button(560, 664, 160, 44, 'Back  [Esc]', () => { G.screen = dv.back; }, { primary: true, size: 16 });
}
function drawEnd(win) {
  const R = G.R, info = G.overInfo;
  drawBackground(win ? 45 : 265, 'end');
  const prog = clamp((G.t - (info.t0 || 0)) / 1.1, 0, 1);
  const ease = 1 - Math.pow(1 - prog, 3);
  if (win) {
    const lg = ctx.createRadialGradient(640, 90, 10, 640, 90, 520);
    lg.addColorStop(0, 'rgba(255,236,170,0.55)'); lg.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(640, 90, 520, 0, TAU); ctx.fill();
  }
  txt(win ? '✦ THE LANTERN BURNS AGAIN ✦' : 'THE LIGHT GOES OUT', 640, 66, 42, win ? '#ffe9b0' : '#d8c9ff', 'center', 900);
  txt(win ? 'Dawn breaks over a coast that can see again. The keeper writes one line in the log: “Lit. Kept. Home.”'
    : `The gloom takes ${KEEPERS[R.keeper].name} on floor ${Math.max(1, R.floor)} of ${ACTS[R.act].short}. Somewhere above, a lamp waits for the next keeper.`,
    640, 102, 14.5, '#eaf3ff', 'center', 600);
  // left: rating + ledger rows
  panel(24, 124, 296, 486, 'rgba(10,26,50,0.94)', '#ffd166');
  if (win) drawIcon('lantern', 96, 196, 92, '#ffe9a8'); else drawKeeper(96, 200, 0.72, KEEPERS[R.keeper].hue);
  txt(info.rating, 232, 186, 84, info.rating === 'S' ? '#ffd166' : '#bfe9ff', 'center', 900);
  txt("KEEPER'S RATING", 232, 238, 11, '#a9c2dc', 'center', 850);
  txt('Score ' + info.score, 172, 272, 21, '#ffe9b0', 'center', 900);
  rr(52, 292, 240, 40, 12); ctx.fillStyle = 'rgba(52,40,14,0.95)'; ctx.fill();
  ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 1.6; ctx.stroke();
  txt(`★ +${info.stars || 0} Starlight earned`, 172, 306, 15.5, '#ffe066', 'center', 900);
  txt(`${meta.stars} ★ banked · Constellation ${constellationLit()}/12`, 172, 324, 11.5, '#ffe9b0', 'center', 700);
  const rows = [
    ['Keeper / Act', `${KEEPERS[R.keeper].name} · ${R.act + 1}`],
    ['Floor reached', String(Math.max(1, R.floor))],
    ['Kills / Elites / Bosses', `${R.stats.kills} / ${R.stats.elites} / ${R.stats.bosses}`],
    ['Cards played / Surges', `${R.stats.cardsPlayed} / ${R.stats.surges || 0}`],
    ['Companion', `${companionDef().name} Lv${companionState().level} · ${R.stats.companionUses || 0} unleashes`],
    ['Fusions / Market buys', `${R.stats.fusions || 0} / ${R.stats.marketBuys || 0}`],
    ['Gold held / earned', `${R.gold} / ${R.stats.goldEarned}`],
    ['Damage dealt / taken', `${R.stats.dmgDealt} / ${R.stats.dmgTaken}`],
    ['Time / Seed / Asc', `${fmtTime(info.timeSec)} / ${R.seed} / ${R.asc}${R.daily ? ' · DAILY' : ''}`],
  ];
  rows.forEach(([a, b], i) => {
    const y = 356 + i * 27;
    txt(a, 44, y, 12.5, '#a9c2dc', 'left', 600);
    txt(b, 300, y, 13, '#fff4d6', 'right', 800);
  });
  // centre: damage-by-combat graph
  panel(336, 124, 540, 312, 'rgba(10,26,50,0.94)', 'rgba(140,220,255,0.6)');
  txt('⚔ DAMAGE BY COMBAT', 356, 148, 16, '#bfe9ff', 'left', 900);
  txt('dealt', 716, 148, 12.5, '#ffb35c', 'right', 850);
  rr(724, 142, 14, 12, 3); ctx.fillStyle = '#ff9d5c'; ctx.fill();
  txt('taken', 806, 148, 12.5, '#ff8fa3', 'right', 850);
  rr(814, 142, 14, 12, 3); ctx.fillStyle = '#e5484d'; ctx.fill();
  const log = (R.stats.combatLog || []).slice(-24);
  const gx = 356, gy = 176, gw = 500, gh = 196;
  const maxV = Math.max(40, ...log.flatMap(c => [c.dealt, c.taken]));
  for (let i = 0; i <= 4; i++) {
    const y = gy + gh - (gh * i / 4);
    ctx.strokeStyle = 'rgba(150,190,230,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke();
    txt(String(Math.round(maxV * i / 4)), gx + gw + 6, y, 10.5, '#93a9c4', 'left', 650);
  }
  if (!log.length) txt('No combats fought — the graph is a calm sea.', gx + gw / 2, gy + gh / 2, 15, '#a9c2dc', 'center', 650);
  const slot = log.length ? gw / log.length : gw;
  log.forEach((c, i) => {
    const bw = Math.max(3, slot * 0.34);
    const x = gx + i * slot + slot * 0.12;
    const dh = gh * (c.dealt / maxV) * ease, th = gh * (c.taken / maxV) * ease;
    rr(x, gy + gh - dh, bw, Math.max(2, dh), 2); ctx.fillStyle = c.kind === 'boss' ? '#ffd166' : '#ff9d5c'; ctx.fill();
    rr(x + bw + 2, gy + gh - th, bw, Math.max(2, th), 2); ctx.fillStyle = '#e5484d'; ctx.fill();
    if (c.kind === 'boss' || c.kind === 'elite') txt(c.kind === 'boss' ? '♛' : '✦', x + bw, gy + gh + 14, 12, c.kind === 'boss' ? '#ffd166' : '#ffb3d9', 'center', 900);
  });
  txt(log.length ? `combats 1–${log.length} · ♛ boss · ✦ elite · tallest bar ${maxV}` : '', gx, gy + gh + 34, 12, '#a9c2dc', 'left', 650);
  // centre-bottom: most played + archetype
  panel(336, 452, 540, 158, 'rgba(10,26,50,0.94)', 'rgba(255,179,217,0.55)');
  txt('✦ MOST-PLAYED CARDS', 356, 476, 15, '#ffb3d9', 'left', 900);
  const plays = Object.entries(R.stats.cardPlays || {}).filter(([id]) => CARDS[id]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (!plays.length) txt('No cards played.', 356, 510, 14, '#a9c2dc', 'left', 600);
  plays.forEach(([id, n], i) => {
    const y = 506 + i * 32, def = CARDS[id];
    drawIcon(def.icon, 374, y, 26, `hsl(${def.hue} 92% 76%)`);
    txt(def.name, 394, y, 14.5, '#fff4d6', 'left', 800);
    const maxN = plays[0][1];
    rr(560, y - 7, 220, 14, 7); ctx.fillStyle = 'rgba(40,54,80,0.95)'; ctx.fill();
    rr(560, y - 7, Math.max(12, 220 * n / maxN) * ease, 14, 7); ctx.fillStyle = `hsl(${def.hue} 88% 64%)`; ctx.fill();
    txt('×' + n, 852, y, 14, '#ffe9b0', 'right', 900);
  });
  const dom = archetypeInfo(R.deck)[0];
  txt(`Archetype: ${dom.label} ${dom.tier ? 'I'.repeat(dom.tier) : ''} · ${R.deck.filter(c => c.fused).length} fused · ${R.deck.filter(c => c.up).length} tempered`,
    356, 594, 13, dom.color, 'left', 800);
  // right: final deck + relics
  panel(892, 124, 364, 486, 'rgba(10,26,50,0.94)', 'rgba(255,209,102,0.55)');
  txt(`FINAL DECK (${R.deck.length})`, 912, 148, 16, '#ffe9b0', 'left', 900);
  const sorted = R.deck.slice().sort((a, b) => cardName(a).localeCompare(cardName(b)));
  sorted.slice(0, 22).forEach((inst, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 912 + col * 178, y = 176 + row * 24;
    ctx.beginPath(); ctx.arc(x + 8, y, 8, 0, TAU);
    ctx.fillStyle = '#f4b942'; ctx.fill();
    txt(String(cardCost(inst)), x + 8, y + 1, 10.5, '#3a2405', 'center', 900);
    const nm = cardName(inst);
    txt(nm.length > 19 ? nm.slice(0, 18) + '…' : nm, x + 22, y, 11.5,
      inst.fused ? '#ffe066' : inst.up ? '#a8ffc9' : '#d7e6f7', 'left', 700);
  });
  if (sorted.length > 22) txt(`…and ${sorted.length - 22} more`, 912, 176 + 11 * 24, 12, '#a9c2dc', 'left', 650);
  txt(`RELICS (${R.relics.length})`, 912, 462, 15, '#ffe9b0', 'left', 900);
  R.relics.forEach((id, i) => {
    const rel = RELICS[id], rx = 924 + i * 34;
    ctx.beginPath(); ctx.arc(rx, 494, 15, 0, TAU);
    ctx.fillStyle = `hsl(${rel.hue} 45% 20%)`; ctx.fill();
    ctx.strokeStyle = `hsl(${rel.hue} 80% 62%)`; ctx.lineWidth = 1.6; ctx.stroke();
    drawIcon(rel.icon, rx, 494, 21, `hsl(${rel.hue} 90% 74%)`);
  });
  wrapText(R.relics.map(id => RELICS[id].name).join(' · ') || 'No relics — the tide kept them.',
    912, 532, 326, 11.5, '#cfe2f7', 'left', 15);
  button(24, 632, 296, 54, 'New climb', () => { G.menuSeed = Math.floor(Math.random() * 1000000000); G.screen = 'menu'; G.R = null; }, { primary: true, size: 18 });
  button(336, 632, 540, 54, `✦ Spend Starlight — Constellation ${constellationLit()}/12 · ★ ${meta.stars}`, () => { G.screen = 'constellation'; }, { size: 17 });
  button(892, 632, 364, 54, 'Main menu', () => { G.screen = 'menu'; G.R = null; }, { size: 18 });
}

// ---------------------------------------------------------------- input
function toGameCoords(ev) {
  const rect = canvas.getBoundingClientRect();
  return { x: (ev.clientX - rect.left) * W / rect.width, y: (ev.clientY - rect.top) * H / rect.height };
}
canvas.addEventListener('pointermove', (ev) => { G.mouse = toGameCoords(ev); });
canvas.addEventListener('pointerdown', (ev) => {
  audio();
  const p = toGameCoords(ev); G.mouse = p;
  const inRect = (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  // potions (top bar) first
  for (const r of G.potionRects) if (inRect(r)) { usePotion(r.slot); return; }
  if (G.screen === 'combat' && G.C && !G.busy) {
    if (G.selected >= 0) {
      for (const r of G.enemyRects) if (inRect(r)) { playCard(G.selected, r.enemy); return; }
    }
    for (let i = G.cardRects.length - 1; i >= 0; i--) {
      const r = G.cardRects[i];
      if (inRect(r)) { clickHandCard(r.idx); return; }
    }
    if (G.selected >= 0) { G.selected = -1; return; }
  }
  if (G.screen === 'map') {
    for (const r of G.nodeRects) if (inRect(r)) { enterNode(r.key); return; }
  }
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (inRect(b)) { b.act(); return; }
  }
});
canvas.addEventListener('wheel', (ev) => {
  if (G.screen === 'deck' && G.deckView) {
    ev.preventDefault();
    G.deckView.scroll += ev.deltaY > 0 ? 1 : -1;
  }
}, { passive: false });
function clickHandCard(idx) {
  const C = G.C, inst = C.hand[idx];
  if (!inst || G.busy) return;
  const def = CARDS[inst.id], fx = cardFx(inst);
  if (fx.unplayable) { sfx('error'); logMsg(def.name + ' is unplayable.'); return; }
  if (cardCost(inst) > C.energy) { sfx('error'); floater(640, 470, 'Not enough Energy!', '#ff9d9d', 19); return; }
  if (cardTarget(inst) === 'enemy' && aliveEnemies().length > 1) {
    G.selected = G.selected === idx ? -1 : idx;
    sfx('click');
    return;
  }
  playCard(idx, aliveEnemies()[0]);
}
addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'tab') ev.preventDefault();
  if (key === 'm') { toggleMute(); return; }
  const num = key >= '0' && key <= '9' ? (key === '0' ? 9 : parseInt(key, 10) - 1) : -1;
  if (key === 'd' && G.R && ['treasure', 'shop', 'market', 'rest', 'event', 'reward', 'bossrelic'].includes(G.screen)) {
    openDeckView('Your Deck', G.R.deck, null); return;
  }
  switch (G.screen) {
    case 'menu':
      if (key === 'enter') { audio(); newRun(G.keeperSel, G.ascSel, G.menuSeed); sfx('bell'); }
      if (key === 'arrowleft') G.keeperSel = (G.keeperSel + KEEPERS.length - 1) % KEEPERS.length;
      if (key === 'arrowright') G.keeperSel = (G.keeperSel + 1) % KEEPERS.length;
      break;
    case 'combat':
      if (num >= 0 && num < (G.C ? G.C.hand.length : 0)) clickHandCard(num);
      else if (key === 'e' || key === ' ') { ev.preventDefault(); endTurn(); }
      else if (key === 'escape') G.selected = -1;
      else if (key === 'd') openDeckView('Your Deck', G.R.deck, null);
      else if (key === 'f') useCompanion();
      break;
    case 'map':
      if (key === 'd') openDeckView('Your Deck', G.R.deck, null);
      break;
    case 'reward':
      if (num >= 0 && num < G.reward.choices.length) { addCardToDeck(G.reward.choices[num]); afterReward(); }
      else if (key === 's') afterReward();
      break;
    case 'shop':
      if (key === 'escape') leaveRoom();
      break;
    case 'market':
      if (key === 'escape') leaveRoom();
      else if (key === 'h') haggleMarket();
      else if (num >= 0 && num < G.market.offers.length) buyMarketOffer(num);
      break;
    case 'constellation':
      if (key === 'escape' || key === 'enter') G.screen = 'menu';
      break;
    case 'rest':
      if (num >= 0 && num < 6) {
        const btns = G.buttons.filter(b => ['Rest & Mend', 'Temper a Card', 'Melt a Card', 'Reforge a Card', 'Fuse Two Cards'].includes(b.label));
        if (btns[num]) btns[num].act();
      }
      break;
    case 'event':
      if (G.eventResult !== null && key === 'enter') { if (G.R.hp <= 0) endRun(false); else leaveRoom(); }
      else if (num >= 0 && num < G.event.choices.length) {
        const ch = G.event.choices[num];
        if (!(ch.fx.goldCost && G.R.gold < ch.fx.goldCost)) {
          G.eventResult = applyEventFx(ch.fx) || 'Nothing happens.';
          logMsg(G.event.title + ': ' + G.eventResult); sfx('relic'); saveRun();
        }
      }
      break;
    case 'treasure':
      if (key === 'enter') leaveRoom();
      break;
    case 'bossrelic':
      if (num >= 0 && num < G.bossRelics.length) chooseBossRelic(G.bossRelics[num]);
      else if (key === 's') chooseBossRelic(null);
      break;
    case 'deck':
      if (key === 'escape' || key === 'd') G.screen = G.deckView.back;
      if (key === 'arrowdown') G.deckView.scroll++;
      if (key === 'arrowup') G.deckView.scroll = Math.max(0, G.deckView.scroll - 1);
      break;
    case 'help':
      if (key === 'escape' || key === 'enter') G.screen = G.prevScreen === 'help' ? 'menu' : G.prevScreen;
      break;
    case 'ledger':
      if (key === 'escape' || key === 'enter') G.screen = 'menu';
      break;
    case 'win': case 'over':
      if (key === 'enter') { G.screen = 'menu'; G.R = null; }
      break;
  }
});

// ---------------------------------------------------------------- main loop
let lastTs = 0, frames = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  G.t += dt;
  frames++;
  // fx update
  for (const p of G.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  G.particles = G.particles.filter(p => p.t < p.life);
  for (const f of G.floaters) { f.t += dt; f.y -= 42 * dt; }
  G.floaters = G.floaters.filter(f => f.t < 1.5);
  for (const t of G.toasts) t.t += dt;
  G.toasts = G.toasts.filter(t => t.t < 4.2);
  G.shake = Math.max(0, G.shake - dt * 26);
  G.flash = Math.max(0, G.flash - dt * 1.6);
  if (G.C) for (const e of G.C.enemies) e.flash = Math.max(0, e.flash - dt * 3.2);
  // draw
  G.buttons = [];
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  switch (G.screen) {
    case 'menu': drawMenu(); break;
    case 'help': drawHelp(); break;
    case 'ledger': drawLedger(); break;
    case 'map': drawMap(); break;
    case 'combat': drawCombat(); break;
    case 'reward': drawReward(); break;
    case 'shop': drawShop(); break;
    case 'market': drawMarket(); break;
    case 'constellation': drawConstellation(); break;
    case 'rest': drawRest(); break;
    case 'event': drawEvent(); break;
    case 'treasure': drawTreasure(); break;
    case 'bossrelic': drawBossRelic(); break;
    case 'deck': drawDeckView(); break;
    case 'win': drawEnd(true); break;
    case 'over': drawEnd(false); break;
    default: drawMenu();
  }
  ctx.restore();
  // particles + floaters + toasts + hurt flash
  for (const p of G.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    ctx.globalAlpha = f.t < 1.1 ? 1 : 1 - (f.t - 1.1) / 0.4;
    ctx.font = `900 ${f.size}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,8,16,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  G.toasts.forEach((t, i) => {
    const y = 58 + i * 64, slide = Math.min(1, t.t * 4);
    panel(1280 - 330 * slide, y, 314, 56, 'rgba(24,36,20,0.95)', '#ffd166');
    drawIcon('crown', 1280 - 330 * slide + 30, y + 28, 36, '#ffd166');
    txt(t.title, 1280 - 330 * slide + 56, y + 20, 14.5, '#ffe9b0', 'left', 850);
    txt(t.sub, 1280 - 330 * slide + 56, y + 40, 12.5, '#d7e6f7', 'left', 550);
  });
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(220,40,50,${G.flash * 0.32})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (SHOT && frames > 14) window.__shotReady = true;
  const statusEl = document.getElementById('status');
  if (statusEl && frames % 45 === 0) {
    statusEl.textContent = G.R
      ? `Tidebound Lantern. ${G.screen}. Act ${G.R.act + 1}, floor ${Math.max(1, G.R.floor)}, HP ${G.R.hp} of ${G.R.maxHp}, ${G.R.gold} gold, deck of ${G.R.deck.length}.`
      : 'Tidebound Lantern menu. Choose a keeper and begin the climb.';
  }
}

// ---------------------------------------------------------------- shot staging
function stageShot(scene) {
  const seed = Number.isFinite(SEED_PARAM) ? SEED_PARAM >>> 0 : 20261213;
  if (scene === 'cover' || scene === 'boss') {
    if (scene === 'cover') {
      meta.stars = 9; meta.starsEarned = 23;
      meta.constellation = { wick: 1, flareheart: 1, firsttide: 1, ebbdraw: 1, purse: 1, bondstar: 1 };
    }
    newRun(scene === 'boss' ? 2 : 3, scene === 'boss' ? 2 : 1, seed);
    const R = G.R;
    R.act = scene === 'boss' ? 2 : 0;
    R.floor = scene === 'boss' ? 39 : 11;
    R.gold = scene === 'boss' ? 286 : 174;
    R.maxHp += 20; R.hp = scene === 'boss' ? 61 : 66;
    for (const id of ['oilskin', 'sirenpearl', 'emberheart', 'moonmirror', 'stormglass', 'barnaclecrown', 'tidecompass', 'tidechart', 'forgeheart', 'archetypelens']) {
      if (!R.relics.includes(id)) R.relics.push(id);
    }
    R.potions = ['tidephial', 'heal', 'bondtonic'];
    R.companion = { level: scene === 'boss' ? 4 : 3, xp: 2, uses: 2 };
    R.stats.fusions = 2;
    for (const id of ['shellbreak', 'stormlamp', 'keeperflame', 'saltward', 'brineflask', 'brineflask', 'undertow', 'stormchoir', 'floodgate', 'companioncall', 'synergyblade', 'archetypeheart']) {
      R.deck.push({ id, up: id === 'shellbreak' || id === 'saltward' ? 1 : 0 });
    }
    R.deck.push({ id: 'anchor', up: 0, fused: 'wardstone', fusedUp: 0 });
    startCombat({ type: scene === 'boss' ? 'boss' : 'elite', row: 11 });
    const C = G.C;
    if (scene === 'cover') {
      C.enemies = [makeEnemy('bellkeeper', 0), makeEnemy('jelly', 1), makeEnemy('lampmoth', 2)];
      const mod = ELITE_MODIFIERS.find(m => m.id === 'gilded');
      C.modifier = mod; C.enemies[0].modifier = mod;
      C.enemies[0].hp = 64; C.enemies[0].maxHp = 98; C.enemies[0].st.poison = 9; C.enemies[0].st.vuln = 2; C.enemies[0].block = 10;
      C.enemies[0].intent = { k: 'atk', dmg: 10, hits: 2 };
      C.enemies[1].hp = 24; C.enemies[1].maxHp = 32; C.enemies[1].st.weak = 1; C.enemies[1].st.poison = 4;
      C.enemies[1].intent = { k: 'debuff', weak: 1, frail: 1 };
      C.enemies[2].hp = 17; C.enemies[2].maxHp = 25; C.enemies[2].st.vuln = 1;
      C.enemies[2].intent = { k: 'atk', dmg: 6, hits: 1 };
    } else {
      C.enemies.push(makeEnemy('stormdiver', 1));
      C.enemies[0].hp = 168; C.enemies[0].maxHp = 333; C.enemies[0].phase = 2;
      C.enemies[0].st.poison = 12; C.enemies[0].st.vuln = 1; C.enemies[0].st.str = 2; C.enemies[0].block = 12;
      C.enemies[0].intent = { k: 'atk', dmg: 10, hits: 3 };
      C.enemies[1].hp = 24; C.enemies[1].intent = { k: 'debuff', weak: 2 };
    }
    layoutEnemies();
    C.hand = scene === 'boss' ? [
      { id: 'anchor', up: 0, fused: 'wardstone', fusedUp: 0 }, { id: 'stormdiver', up: 0 }, { id: 'companioncall', up: 0 },
      { id: 'glassstorm', up: 0 }, { id: 'synergyblade', up: 0 }, { id: 'undertow', up: 1 }, { id: 'floodgate', up: 0 },
    ] : [
      { id: 'shellbreak', up: 1, fused: 'saltward', fusedUp: 1 }, { id: 'sunbeam', up: 0 }, { id: 'companioncall', up: 0 },
      { id: 'glassstorm', up: 0 }, { id: 'synergyblade', up: 0 }, { id: 'undertow', up: 1 },
    ];
    C.tide = scene === 'boss' ? 3 : 0; C.bond = BOND_MAX; C.arch = archetypeInfo(R.deck);
    C.combo = 2; C.cardsThisTurn = 2; C.surges = 1;
    G.selected = -1; G.mouse = { x: -100, y: -100 };
    C.drawPile = R.deck.slice(0, 9).map(c => ({ ...c }));
    C.discard = R.deck.slice(9, 15).map(c => ({ ...c }));
    C.exhaust = [{ id: 'glass', up: 0 }, { id: 'lampoil', up: 0 }];
    C.energy = 4; C.maxEnergy = 4; C.block = 14; C.turn = scene === 'boss' ? 6 : 4;
    C.st.str = 2; C.st.dex = 1; C.st.thorns = 3; C.st.ward = 1;
    C.powers.energy = 1; C.powers.draw = 1;
    G.log = scene === 'boss' ? [
      'BOSS — The Long Dark Itself!',
      'TIDE STORM: ALL attacks hit harder!',
      'Tick the Cog Mouse is READY [F]!',
      'Phase 2: it enrages (+2 Flare).',
      'Fused Anchor + Wardstone in hand.',
    ] : [
      'ELITE — Gilded Bell Keeper!',
      'TIDE FLOOD: attacks +2, rot ticks +2.',
      'Vesper the Storm Eel is READY [F]!',
      '✦ Constellation: 6/12 stars lit.',
      'Fused Shellbreaker + Salt Ward!',
    ];
    G.toasts = []; G.floaters = [];
    floater(C.enemies[0].x - 90, Math.max(150, C.enemies[0].y - 120), '-18', '#ffd166', 30);
    floater(348, 300, '⛨ +14', '#9fd8ff', 20);
    burst(C.enemies[0].x, C.enemies[0].y - 50, '#ffd166', 34);
    burst(640, 420, '#6fd3e7', 22);
    G.screen = 'combat';
  } else if (scene === 'map') {
    newRun(1, 1, seed);
    const R = G.R;
    R.act = 1; R.map = genMap(R, 1); R.gold = 203; R.hp = 54; R.maxHp = 82;
    for (const id of ['gildedcompass', 'emberheart', 'secondlens', 'tidebottle', 'archetypelens', 'forgeheart']) if (!R.relics.includes(id)) R.relics.push(id);
    R.potions = ['heal', 'tidephial', null, null];
    R.companion = { level: 3, xp: 4, uses: 3 }; R.stats.fusions = 1;
    for (const id of ['whirl', 'moontide', 'saltwound', 'brineflask', 'brineflask', 'undertow', 'stormchoir', 'floodgate']) R.deck.push({ id, up: id === 'whirl' ? 1 : 0 });
    R.deck.push({ id: 'shellbreak', up: 1, fused: 'saltward', fusedUp: 1 });
    // walk a plausible route six rooms deep
    let key = reachableKeys()[0];
    for (let step = 0; step < 6 && key; step++) {
      R.visited.push(key); R.current = key;
      R.floor = 13 + R.map.nodes[key].row + 1;
      const nexts = R.map.nodes[key].next;
      key = nexts[Math.min(nexts.length - 1, step % Math.max(1, nexts.length))];
    }
    R.stats.kills = 23; R.stats.elites = 1; R.stats.bosses = 1; R.stats.cardsPlayed = 118; R.stats.goldEarned = 640; R.stats.surges = 9;
    G.log = ['Act II · The Drowned Gallery.', 'Ledger the Chart Gull is Lv 3.', 'Fused Shellbreaker + Salt Ward.'];
    G.screen = 'map';
  } else if (scene === 'reward') {
    newRun(0, 0, seed);
    const R = G.R;
    R.act = 1; R.floor = 19; R.gold = 231; R.hp = 49;
    for (const id of ['oilskin', 'emberheart', 'sailorsluck']) if (!R.relics.includes(id)) R.relics.push(id);
    R.potions = ['flash', null, 'draw'];
    for (const id of ['shellbreak', 'stormlamp', 'keeperflame', 'saltward', 'whirl']) R.deck.push({ id, up: 0 });
    G.reward = {
      gold: 74, potion: 'brinebomb', relic: 'moonmirror', isElite: true, isBoss: false,
      choices: [{ id: 'finallight', up: 0 }, { id: 'everwick', up: 0 }, { id: 'saltwound', up: 1 }],
    };
    if (!R.relics.includes('moonmirror')) R.relics.push('moonmirror');
    G.log = ['ELITE — Glass Leviathan!', 'Victory! +74 Gold, relic: Moon Mirror.', 'Brine-rot ticks for 12. It shatters.'];
    G.screen = 'reward';
  } else if (scene === 'shop') {
    newRun(0, 1, seed);
    const R = G.R;
    R.gold = 386; R.act = 1; R.floor = 17; R.hp = 54; R.maxHp = 90;
    for (const id of ['merchantsseal', 'moonmirror', 'tidecompass', 'embercrown', 'archetypelens']) if (!R.relics.includes(id)) R.relics.push(id);
    R.potions = ['tidephial', 'bondtonic', 'heal'];
    R.companion = { level: 2, xp: 3, uses: 1 };
    for (const id of ['shellbreak', 'stormlamp', 'keeperflame', 'saltward', 'whirl', 'prism']) R.deck.push({ id, up: id === 'shellbreak' ? 1 : 0 });
    openShop();
    G.shop.cards = [
      { inst: { id: 'finallight', up: 0 }, price: 142, sold: false },
      { inst: { id: 'glassstorm', up: 0 }, price: 128, sold: false },
      { inst: { id: 'stormchoir', up: 0 }, price: 118, sold: false },
      { inst: { id: 'undertow', up: 1 }, price: 84, sold: false },
      { inst: { id: 'synergyblade', up: 0 }, price: 136, sold: false },
    ];
    G.shop.relics = [
      { id: 'forgeheart', price: 126, sold: false },
      { id: 'tidechart', price: 112, sold: false },
    ];
    G.shop.potions = [
      { id: 'tidephial', price: 42, sold: false },
      { id: 'bondtonic', price: 48, sold: false },
    ];
    G.shop.removePrice = 56;
    G.log = ['The Gull Market, indoors.', 'Merchant Seal: prices cut 25%.'];
  } else if (scene === 'rest') {
    newRun(1, 1, seed);
    const R = G.R;
    R.act = 1; R.floor = 20; R.gold = 214; R.hp = 41; R.maxHp = 82;
    for (const id of ['warmblanket', 'tidecompass', 'embercrown', 'forgeheart']) if (!R.relics.includes(id)) R.relics.push(id);
    R.companion = { level: 3, xp: 5, uses: 4 }; R.stats.fusions = 1;
    R.deck[0] = { id: 'shellbreak', up: 1, fused: 'saltward', fusedUp: 1 };
    for (const id of ['floodgate', 'companioncall', 'prism', 'undertow', 'brineflask', 'stormchoir']) R.deck.push({ id, up: id === 'prism' ? 1 : 0 });
    G.log = ['A rest site forge: temper, melt,', 'reforge — or FUSE two cards.'];
    G.screen = 'rest';
  } else if (scene === 'ledger') {
    meta.runs = Math.max(meta.runs, 7); meta.wins = Math.max(meta.wins, 2); meta.bestScore = Math.max(meta.bestScore, 4312);
    for (const id of ['first-light', 'elite', 'act1', 'surge', 'forge', 'daily', 'modifier', 'relics', 'rich', 'fusion', 'companion', 'tidephase', 'archetype']) meta.ach[id] = 1;
    if (!meta.history.length) meta.history = [
      { win: true, score: 4312, rating: 'S', keeper: 'Mara Vane', act: 3, floor: 39, seed: 20261213, asc: 1, daily: true, kills: 61, deck: 18, relics: 9 },
      { win: false, score: 2180, rating: 'B', keeper: 'Finn Okafor', act: 2, floor: 24, seed: 777, asc: 0, daily: false, kills: 34, deck: 16, relics: 6 },
      { win: true, score: 3650, rating: 'A', keeper: 'Wren Halloway', act: 3, floor: 39, seed: 424242, asc: 0, daily: false, kills: 58, deck: 21, relics: 8 },
    ];
    G.screen = 'ledger';
  } else if (scene === 'constellation') {
    meta.stars = 9; meta.starsEarned = 23; meta.runs = Math.max(meta.runs, 6); meta.wins = Math.max(meta.wins, 2);
    meta.constellation = { wick: 1, flareheart: 1, firsttide: 1, ebbdraw: 1, purse: 1, bondstar: 1 };
    G.constSel = 'dawncrown';
    G.mouse = { x: -100, y: -100 };
    G.screen = 'constellation';
  } else if (scene === 'market') {
    newRun(1, 1, seed);
    const R = G.R;
    R.act = 1; R.floor = 18; R.gold = 342; R.hp = 47; R.maxHp = 82;
    for (const id of ['gildedcompass', 'emberheart', 'tidebottle', 'archetypelens']) if (!R.relics.includes(id)) R.relics.push(id);
    R.potions = ['heal', 'tidephial', null];
    R.companion = { level: 3, xp: 4, uses: 3 }; R.stats.fusions = 1; R.stats.marketBuys = 1;
    for (const id of ['whirl', 'moontide', 'saltwound', 'brineflask', 'brineflask', 'undertow', 'stormchoir', 'floodgate']) R.deck.push({ id, up: id === 'whirl' ? 1 : 0 });
    R.deck.push({ id: 'shellbreak', up: 1, fused: 'saltward', fusedUp: 1 });
    openMarket();
    // stage a legible stall: known wares, the sale on fusion, tonics already sold
    const offers = G.market.offers;
    offers[0].inst = { id: 'finallight', up: 1 }; offers[0].name = 'The Final Light+';
    offers[0].icon = CARDS.finallight.icon; offers[0].hue = CARDS.finallight.hue;
    offers[0].desc = CARDS.finallight.text + ' Already tempered by the gale.'; offers[0].price = 138;
    delete offers[0].sale; delete offers[0].was;
    if (!R.relics.includes('forgeheart')) {
      offers[1].relicId = 'forgeheart'; offers[1].name = RELICS.forgeheart.name;
      offers[1].desc = RELICS.forgeheart.desc; offers[1].icon = RELICS.forgeheart.icon; offers[1].hue = RELICS.forgeheart.hue;
    }
    offers[1].price = 164; delete offers[1].sale; delete offers[1].was;
    offers[2].was = 50; offers[2].price = 30; offers[2].sale = true;
    offers[3].price = 60; delete offers[3].sale; delete offers[3].was;
    offers[4].sold = true; offers[4].price = 70; delete offers[4].sale; delete offers[4].was;
    G.market.haggleMsg = '“Storm prices, keeper. One haggle — make it count.”';
    G.log = ['The Storm Market: Mother Gull, anchored', 'against the gale. Fusion on sale!'];
    G.mouse = { x: -100, y: -100 };
  } else if (scene === 'summary') {
    newRun(0, 1, seed);
    const R = G.R;
    R.act = 2; R.floor = 39; R.gold = 286; R.maxHp = 98; R.hp = 58;
    R.startedAt = Date.now() - 42 * 60 * 1000;
    for (const id of ['oilskin', 'sirenpearl', 'emberheart', 'moonmirror', 'stormglass', 'barnaclecrown', 'tidecompass', 'forgeheart', 'archetypelens']) {
      if (!R.relics.includes(id)) R.relics.push(id);
    }
    R.potions = ['tidephial', 'heal', 'bondtonic'];
    R.companion = { level: 4, xp: 5, uses: 7 };
    for (const id of ['shellbreak', 'stormlamp', 'keeperflame', 'saltward', 'brineflask', 'brineflask', 'undertow', 'stormchoir', 'floodgate', 'companioncall', 'synergyblade', 'sunbeam', 'finallight']) {
      R.deck.push({ id, up: ['shellbreak', 'saltward', 'undertow'].includes(id) ? 1 : 0 });
    }
    R.deck.push({ id: 'anchor', up: 0, fused: 'wardstone', fusedUp: 0 });
    Object.assign(R.stats, { kills: 61, elites: 5, bosses: 3, combats: 24, cardsPlayed: 214, goldEarned: 1240,
      dmgDealt: 1486, dmgTaken: 318, surges: 18, fusions: 2, companionUses: 7, marketBuys: 3 });
    R.stats.cardPlays = { shellbreak: 31, brineflask: 27, undertow: 22, saltward: 19, floodgate: 14, jab: 12, guard: 11 };
    R.stats.combatLog = [
      [38, 6], [44, 9], [52, 4], [61, 12], [88, 15, 'elite'], [47, 7], [55, 10], [49, 5], [120, 22, 'boss'],
      [58, 11], [66, 8], [71, 14], [95, 18, 'elite'], [62, 9], [74, 12], [69, 7], [132, 26, 'boss'],
      [78, 13], [84, 10], [92, 16, 'elite'], [81, 9], [88, 12], [104, 19, 'elite'], [168, 31, 'boss'],
    ].map(([dealt, taken, kind], i) => ({ floor: i + 1, dealt, taken, kind: kind || 'combat' }));
    meta.stars = 4; meta.starsEarned = 19;
    meta.constellation = { wick: 1, flareheart: 1, firsttide: 1, ebbdraw: 1, purse: 1, bondstar: 1 };
    endRun(true);
    G.overInfo.t0 = G.t - 3; // bars fully grown for the still
    G.mouse = { x: -100, y: -100 };
  } else if (scene === 'menu') {
    G.screen = 'menu';
  }
  G.toasts = [];
  G.busy = false;
}
if (SHOT) stageShot(SHOT);
window.__tidebound = {
  G, CARDS, ENEMIES, RELICS, POTIONS, KEEPERS, ACTS,
  newRun, enterNode, playCard, endTurn, reachableKeys, startCombat,
  clickHandCard, usePotion, leaveRoom, afterReward, chooseBossRelic,
  openDeckView, aliveEnemies, incomingDamage, rollCardRewards,
  routeForecast, dailySeed, ELITE_MODIFIERS, ACHIEVEMENTS, meta,
  useCompanion, archetypeInfo, archTierTotal, fuseDeckCards, tidePhase, advanceTide,
  chargeBond, gainCompanionXp, companionDef, companionState, cardFx, cardCost, cardName, cardText,
  TIDE_PHASES, COMPANIONS, BOND_MAX, EVENTS,
  CONSTELLATION, constFx, constellationLit, unlockConstellation,
  openMarket, buyMarketOffer, haggleMarket, endRun, gainGold, healPlayer,
};
requestAnimationFrame(frame);
