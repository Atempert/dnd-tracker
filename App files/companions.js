/* Companions (familiars, beast companions, mounts, Steel Defender, Wildfire Spirit, Homunculus…) and Wild Shape.
   Beast statistics are from the System Reference Document 5.1 (CC-BY-4.0). For non-SRD features only the numbers
   are stored; trait notes are short summaries written for this app.
   c.companions = [{id, tpl, beast, name, hp: {current, temp}, notes, open, custom?}]   (custom = a full stat block)
   c.wildShape  = {on, wild (used a Wild Shape), form (stat block copy), hp: {max, current}, dur (timer, see encounter.js)}
   While in a form, its STR / DEX / CON, AC and speed replace yours (see mod(), Combat.acInfo, effSpeed) and its HP take damage first.
   Uses Encounter, Combat, ClassRules and globals from index.html. */
const Companions = (() => {
// [name, CR, size, AC, HP, speed, [STR, DEX, CON, INT, WIS, CHA], attacks [[name, to-hit, damage, type, extra]], senses, traits]
const B = [
  ['Bat', 0, 'Tiny', 12, 1, '5 ft., fly 30 ft.', [2, 15, 8, 2, 12, 4], [['Bite', 0, '1', 'piercing']], 'blindsight 60 ft.', 'Echolocation (no blindsight while deafened); keen hearing.'],
  ['Cat', 0, 'Tiny', 12, 2, '40 ft., climb 30 ft.', [3, 15, 10, 3, 12, 7], [['Claws', 0, '1', 'slashing']], 'Perception +3, Stealth +4', 'Keen smell.'],
  ['Crab', 0, 'Tiny', 11, 2, '20 ft., swim 20 ft.', [2, 11, 10, 1, 8, 2], [['Claw', 0, '1', 'bludgeoning']], 'blindsight 30 ft.', 'Amphibious.'],
  ['Frog', 0, 'Tiny', 11, 1, '20 ft., swim 20 ft.', [1, 13, 8, 1, 8, 3], [], 'darkvision 30 ft.', 'Amphibious; standing leap 10 ft. long, 5 ft. high.'],
  ['Hawk', 0, 'Tiny', 13, 1, '10 ft., fly 60 ft.', [5, 16, 8, 2, 14, 6], [['Talons', 5, '1', 'slashing']], 'Perception +4', 'Keen sight.'],
  ['Lizard', 0, 'Tiny', 10, 2, '20 ft., climb 20 ft.', [2, 11, 10, 1, 8, 3], [['Bite', 0, '1', 'piercing']], 'darkvision 30 ft.', ''],
  ['Octopus', 0, 'Small', 12, 3, '5 ft., swim 30 ft.', [4, 15, 11, 3, 10, 4], [['Tentacles', 4, '1', 'bludgeoning', 'grappled (escape DC 10)']], 'darkvision 30 ft., Stealth +4', 'Holds its breath 30 min out of water; underwater camouflage; ink cloud once per rest.'],
  ['Owl', 0, 'Tiny', 11, 1, '5 ft., fly 60 ft.', [3, 13, 8, 2, 12, 7], [['Talons', 3, '1', 'slashing']], 'darkvision 120 ft., Perception +3, Stealth +3', 'Flyby (no opportunity attacks when flying out of reach); keen hearing and sight.'],
  ['Rat', 0, 'Tiny', 10, 1, '20 ft.', [2, 11, 9, 2, 10, 4], [['Bite', 0, '1', 'piercing']], 'darkvision 30 ft.', 'Keen smell.'],
  ['Raven', 0, 'Tiny', 12, 1, '10 ft., fly 50 ft.', [2, 14, 8, 2, 12, 6], [['Beak', 4, '1', 'piercing']], 'Perception +3', 'Mimics simple sounds and voices.'],
  ['Sea Horse', 0, 'Tiny', 11, 1, '0 ft., swim 20 ft.', [1, 12, 8, 1, 10, 2], [], '', 'Breathes only water.'],
  ['Spider', 0, 'Tiny', 12, 1, '20 ft., climb 20 ft.', [2, 14, 8, 1, 10, 2], [['Bite', 4, '1', 'piercing', 'DC 9 CON save or 1d4 poison']], 'darkvision 30 ft., Stealth +4', 'Spider climb; senses and walks on webs.'],
  ['Weasel', 0, 'Tiny', 13, 1, '30 ft.', [3, 16, 8, 2, 12, 3], [['Bite', 5, '1', 'piercing']], 'Perception +3, Stealth +5', 'Keen hearing and smell.'],
  ['Flying Snake', 0.125, 'Tiny', 14, 5, '30 ft., fly 60 ft., swim 30 ft.', [4, 18, 11, 2, 12, 5], [['Bite', 6, '1', 'piercing', 'plus 3d4 poison']], 'blindsight 10 ft.', 'Flyby.'],
  ['Mastiff', 0.125, 'Medium', 12, 5, '40 ft.', [13, 14, 12, 3, 12, 7], [['Bite', 3, '1d6+1', 'piercing', 'DC 11 STR save or prone']], 'Perception +3', 'Keen hearing and smell.'],
  ['Poisonous Snake', 0.125, 'Tiny', 13, 2, '30 ft., swim 30 ft.', [2, 16, 11, 1, 10, 3], [['Bite', 5, '1', 'piercing', 'DC 10 CON save: 2d4 poison, half on success']], 'blindsight 10 ft.', ''],
  ['Pony', 0.125, 'Medium', 10, 11, '40 ft.', [15, 10, 13, 2, 11, 6], [['Hooves', 4, '2d4+2', 'bludgeoning']], '', ''],
  ['Boar', 0.25, 'Medium', 11, 11, '40 ft.', [13, 11, 12, 2, 9, 5], [['Tusk', 3, '1d6+1', 'slashing']], '', 'Charge (+1d6 after moving 20 ft. straight, DC 11 STR or prone); Relentless (once per rest, drops to 1 HP instead of 0 from 7 damage or less).'],
  ['Constrictor Snake', 0.25, 'Large', 12, 13, '30 ft., swim 30 ft.', [15, 14, 12, 1, 10, 3], [['Bite', 4, '1d6+2', 'piercing'], ['Constrict', 4, '1d8+2', 'bludgeoning', 'grappled and restrained (escape DC 14)']], 'blindsight 10 ft.', ''],
  ['Elk', 0.25, 'Large', 10, 13, '50 ft.', [16, 10, 12, 2, 10, 6], [['Ram', 5, '1d6+3', 'bludgeoning'], ['Hooves', 5, '2d4+3', 'bludgeoning', 'prone creatures only']], '', 'Charge (+2d6 after moving 20 ft. straight, DC 13 STR or prone).'],
  ['Giant Badger', 0.25, 'Medium', 10, 13, '30 ft., burrow 10 ft.', [13, 10, 15, 2, 12, 5], [['Bite', 3, '1d6+1', 'piercing'], ['Claws', 3, '2d4+1', 'slashing']], 'darkvision 30 ft.', 'Keen smell; multiattack (bite and claws).'],
  ['Giant Frog', 0.25, 'Medium', 11, 18, '30 ft., swim 30 ft.', [12, 13, 11, 2, 10, 3], [['Bite', 3, '1d6+1', 'piercing', 'grappled (escape DC 11)']], 'darkvision 30 ft.', 'Amphibious; standing leap 20 ft. long, 10 ft. high; swallows small grappled creatures.'],
  ['Giant Owl', 0.25, 'Large', 12, 19, '5 ft., fly 60 ft.', [13, 15, 12, 8, 13, 10], [['Talons', 3, '2d6+1', 'slashing']], 'darkvision 120 ft., Perception +5, Stealth +4', 'Flyby; keen hearing and sight.'],
  ['Giant Poisonous Snake', 0.25, 'Medium', 14, 11, '30 ft., swim 30 ft.', [10, 18, 13, 2, 10, 3], [['Bite', 6, '1d4+4', 'piercing', 'DC 11 CON save: 3d6 poison, half on success']], 'blindsight 10 ft.', ''],
  ['Giant Wolf Spider', 0.25, 'Medium', 13, 11, '40 ft., climb 40 ft.', [12, 16, 13, 3, 12, 4], [['Bite', 3, '1d6+1', 'piercing', 'DC 11 CON save: 2d6 poison, half on success']], 'blindsight 10 ft., darkvision 60 ft.', 'Spider climb; web sense and web walker.'],
  ['Panther', 0.25, 'Medium', 12, 13, '50 ft., climb 40 ft.', [14, 15, 10, 3, 14, 7], [['Bite', 4, '1d6+2', 'piercing'], ['Claw', 4, '1d4+2', 'slashing']], 'Perception +4, Stealth +6', 'Keen smell; Pounce (after 20 ft. straight, claw hit: DC 12 STR or prone, then a bonus-action bite).'],
  ['Riding Horse', 0.25, 'Large', 10, 13, '60 ft.', [16, 10, 12, 2, 11, 7], [['Hooves', 2, '2d4+3', 'bludgeoning']], '', ''],
  ['Wolf', 0.25, 'Medium', 13, 11, '40 ft.', [12, 15, 12, 3, 12, 6], [['Bite', 4, '2d4+2', 'piercing', 'DC 11 STR save or prone']], 'Perception +3, Stealth +4', 'Keen hearing and smell; Pack Tactics (advantage when an ally is within 5 ft. of the target).'],
  ['Ape', 0.5, 'Medium', 12, 19, '30 ft., climb 30 ft.', [16, 14, 14, 6, 12, 7], [['Fist', 5, '1d6+3', 'bludgeoning'], ['Rock (25/50 ft.)', 5, '1d6+3', 'bludgeoning']], 'Athletics +5, Perception +3', 'Multiattack (two fists).'],
  ['Black Bear', 0.5, 'Medium', 11, 19, '40 ft., climb 30 ft.', [15, 10, 14, 2, 12, 7], [['Bite', 3, '1d6+2', 'piercing'], ['Claws', 3, '2d4+2', 'slashing']], 'Perception +3', 'Keen smell; multiattack (bite and claws).'],
  ['Crocodile', 0.5, 'Large', 12, 19, '20 ft., swim 30 ft.', [15, 10, 13, 2, 10, 5], [['Bite', 4, '1d10+2', 'piercing', 'grappled (escape DC 12)']], 'Stealth +2', 'Holds its breath 15 minutes.'],
  ['Giant Goat', 0.5, 'Large', 11, 19, '40 ft.', [17, 11, 12, 3, 12, 6], [['Ram', 5, '2d4+3', 'bludgeoning']], '', 'Charge (+2d4 after 20 ft. straight, DC 13 STR or prone); sure-footed.'],
  ['Giant Wasp', 0.5, 'Medium', 12, 13, '10 ft., fly 50 ft.', [10, 14, 10, 1, 10, 3], [['Sting', 4, '1d6+2', 'piercing', 'DC 11 CON save: 3d6 poison, half on success']], '', ''],
  ['Reef Shark', 0.5, 'Medium', 12, 22, '0 ft., swim 40 ft.', [14, 13, 13, 1, 10, 4], [['Bite', 4, '1d8+2', 'piercing']], 'blindsight 30 ft., Perception +2', 'Pack Tactics; breathes only water.'],
  ['Warhorse', 0.5, 'Large', 11, 19, '60 ft.', [18, 12, 13, 2, 12, 7], [['Hooves', 6, '2d6+4', 'bludgeoning']], '', 'Trampling Charge (after 20 ft. straight: DC 14 STR or prone, then a bonus-action hooves attack).'],
  ['Brown Bear', 1, 'Large', 11, 34, '40 ft., climb 30 ft.', [19, 10, 16, 2, 13, 7], [['Bite', 6, '1d8+4', 'piercing'], ['Claws', 6, '2d6+4', 'slashing']], 'Perception +3', 'Keen smell; multiattack (bite and claws).'],
  ['Dire Wolf', 1, 'Large', 14, 37, '50 ft.', [17, 15, 15, 3, 12, 7], [['Bite', 5, '2d6+3', 'piercing', 'DC 13 STR save or prone']], 'Perception +3, Stealth +4', 'Keen hearing and smell; Pack Tactics.'],
  ['Giant Eagle', 1, 'Large', 13, 26, '10 ft., fly 80 ft.', [16, 17, 13, 8, 14, 10], [['Beak', 5, '1d6+3', 'piercing'], ['Talons', 5, '2d6+3', 'slashing']], 'Perception +4', 'Keen sight; multiattack (beak and talons).'],
  ['Giant Hyena', 1, 'Large', 12, 45, '50 ft.', [16, 14, 14, 2, 12, 7], [['Bite', 5, '2d6+3', 'piercing']], 'Perception +3', 'Rampage (after dropping a creature to 0 HP, move half speed and bite as a bonus action).'],
  ['Giant Spider', 1, 'Large', 14, 26, '30 ft., climb 30 ft.', [14, 16, 12, 2, 11, 4], [['Bite', 5, '1d8+3', 'piercing', 'DC 11 CON save: 2d8 poison, half on success'], ['Web (30/60 ft., recharge 5–6)', 5, '0', 'none', 'restrained (DC 12 STR to escape)']], 'blindsight 10 ft., darkvision 60 ft., Stealth +7', 'Spider climb; web sense and web walker.'],
  ['Giant Toad', 1, 'Large', 11, 39, '20 ft., swim 40 ft.', [15, 13, 13, 2, 10, 3], [['Bite', 4, '1d10+2', 'piercing', 'plus 1d10 poison; grappled (escape DC 13)']], 'darkvision 30 ft.', 'Amphibious; standing leap; swallows Medium or smaller grappled creatures.'],
  ['Lion', 1, 'Large', 12, 26, '50 ft.', [17, 15, 13, 3, 12, 8], [['Bite', 5, '1d8+3', 'piercing'], ['Claw', 5, '1d6+3', 'slashing']], 'Perception +3, Stealth +6', 'Keen smell; Pack Tactics; Pounce (DC 13 STR or prone); running leap 25 ft.'],
  ['Tiger', 1, 'Large', 12, 37, '40 ft.', [17, 15, 14, 3, 12, 8], [['Bite', 5, '1d10+3', 'piercing'], ['Claw', 5, '1d8+3', 'slashing']], 'darkvision 60 ft., Perception +3, Stealth +6', 'Keen smell; Pounce (DC 13 STR or prone).'],
  ['Polar Bear', 2, 'Large', 12, 42, '40 ft., swim 30 ft.', [20, 10, 16, 2, 13, 7], [['Bite', 7, '1d8+5', 'piercing'], ['Claws', 7, '2d6+5', 'slashing']], 'Perception +3', 'Keen smell; multiattack (bite and claws).'],
  ['Rhinoceros', 2, 'Large', 11, 45, '40 ft.', [21, 8, 15, 2, 12, 6], [['Gore', 7, '2d8+5', 'bludgeoning']], '', 'Charge (+2d8 after 20 ft. straight, DC 15 STR or prone).'],
  ['Saber-Toothed Tiger', 2, 'Large', 12, 52, '40 ft.', [18, 14, 15, 3, 12, 8], [['Bite', 6, '1d10+5', 'piercing'], ['Claw', 6, '2d6+5', 'slashing']], 'Perception +3, Stealth +6', 'Keen smell; Pounce (DC 14 STR or prone).'],
  ['Giant Scorpion', 3, 'Large', 15, 52, '40 ft.', [15, 13, 15, 1, 9, 3], [['Claw', 4, '1d8+2', 'bludgeoning', 'grappled (escape DC 12)'], ['Sting', 4, '1d10+2', 'piercing', 'DC 12 CON save: 4d10 poison, half on success']], 'blindsight 60 ft.', 'Multiattack (two claws and a sting).'],
  ['Killer Whale', 3, 'Huge', 12, 90, '0 ft., swim 60 ft.', [19, 10, 13, 3, 12, 7], [['Bite', 6, '5d6+4', 'piercing']], 'blindsight 120 ft., Perception +3', 'Echolocation; holds its breath 30 minutes; keen hearing.'],
  ['Elephant', 4, 'Huge', 12, 76, '40 ft.', [22, 9, 17, 3, 11, 6], [['Gore', 8, '3d8+6', 'piercing'], ['Stomp', 8, '3d10+6', 'bludgeoning', 'prone creatures only']], '', 'Trampling Charge (after 20 ft. straight: DC 12 STR or prone, then a bonus-action stomp).'],
];
const BEASTS = B.map(([name, cr, size, ac, hp, speed, abil, atk, senses, traits]) =>
  ({name, cr, size, ac, hp, speed, abil, senses, traits, attacks: atk.map(([n, hit, dmg, type, extra]) => ({n, hit, dmg, type, extra: extra || ''}))}));
const beast = name => BEASTS.find(b => b.name.toLowerCase() === String(name || '').trim().toLowerCase());
const crText = cr => cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr);
const clone = x => JSON.parse(JSON.stringify(x));
const amod = v => Math.floor((num(v) - 10) / 2);
// "2d4+2" plus 3 → "2d4+5"
function addDmg(d, p) {
  const s = String(d).replace(/\s+/g, ''), m = s.match(/^(\d*d\d+)([+-]\d+)?$/);
  if (/^\d+$/.test(s)) return String(+s + p);
  if (!m) return s;
  const n = num(m[2]) + p;
  return m[1] + (n ? fmt(n) : '');
}

/* ---------- templates: stat blocks that scale with your level ---------- */
const lvlOf = (c, cls) => num(ClassRules.classes(c).find(k => k.name === cls)?.level);
const spellAtk = (c, a) => pb(c) + mod(c, a);
const spellDc = (c, a) => 8 + pb(c) + mod(c, a);
const block = (name, size, ac, hp, speed, abil, attacks, senses, traits) => ({name, size, ac, hp, speed, abil, senses, traits, attacks: attacks.map(([n, hit, dmg, type, extra]) => ({n, hit, dmg, type, extra: extra || ''}))});
const primal = (c, kind) => {
  const lv = lvlOf(c, 'Ranger') || num(c.level), p = pb(c), hit = spellAtk(c, 'wis'), dc = spellDc(c, 'wis');
  const note = 'Acts on your turn; it Dodges unless you use a bonus action to command it (or give up one of your attacks from level 5).';
  if (kind === 'sky') return block('Beast of the Sky', 'Small', 13 + p, 4 + 4 * lv, '10 ft., fly 60 ft.', [6, 16, 13, 8, 14, 11], [['Shred', hit, `1d4+${3 + p}`, 'slashing']], 'darkvision 60 ft.', `Flyby. ${note}`);
  if (kind === 'sea') return block('Beast of the Sea', 'Medium', 13 + p, 5 + 5 * lv, '5 ft., swim 60 ft.', [14, 14, 15, 8, 14, 11], [['Binding Strike', hit, `1d6+${2 + p}`, 'piercing or bludgeoning', `grappled (escape DC ${dc})`]], 'darkvision 60 ft.', `Amphibious. ${note}`);
  return block('Beast of the Land', 'Medium', 13 + p, 5 + 5 * lv, '40 ft., climb 40 ft.', [14, 14, 15, 8, 14, 11], [['Maul', hit, `1d8+${2 + p}`, 'slashing']], 'darkvision 60 ft.', `Charge (after 20 ft. straight, a Maul hit adds 1d6 and the target makes a DC ${dc} STR save or falls prone). ${note}`);
};
const TPL = {
  beast: {label: 'Beast (familiar, mount, pet…)', beast: true},
  ranger: {label: "Ranger's Companion (Beast Master)", beast: true, maxCr: 0.25},
  land: {label: 'Primal Companion: Land', make: c => primal(c, 'land')},
  sea: {label: 'Primal Companion: Sea', make: c => primal(c, 'sea')},
  sky: {label: 'Primal Companion: Sky', make: c => primal(c, 'sky')},
  steel: {label: 'Steel Defender', make: c => {
    const lv = lvlOf(c, 'Artificer') || num(c.level), p = pb(c);
    return block('Steel Defender', 'Medium', 15, 2 + mod(c, 'int') + 5 * lv, '40 ft.', [14, 12, 14, 4, 10, 6],
      [['Force-Empowered Rend', spellAtk(c, 'int'), `1d8+${p}`, 'force']], 'darkvision 60 ft.',
      `Repair (3/day): heals itself or a construct 2d8+${p}. Deflect Attack (reaction): disadvantage on one attack against a creature within 5 ft. Immune to poison, charmed, exhausted. Acts after you; Dodges unless you command it with a bonus action.`);
  }},
  wildfire: {label: 'Wildfire Spirit', make: c => {
    const lv = lvlOf(c, 'Druid') || num(c.level), p = pb(c);
    return block('Wildfire Spirit', 'Small', 13, 5 + 5 * lv, '30 ft., fly 30 ft. (hover)', [10, 14, 14, 13, 15, 11],
      [['Flame Seed (60 ft.)', spellAtk(c, 'wis'), `1d6+${p}`, 'fire']], 'darkvision 60 ft.',
      `Fiery Teleportation: it and willing creatures next to it teleport up to 15 ft.; creatures within 10 ft. of where it left make a DC ${spellDc(c, 'wis')} DEX save or take 1d6+${p} fire. Immune to fire, charmed, frightened, grappled, prone, restrained. Lasts 1 hour.`);
  }},
  homunculus: {label: 'Homunculus Servant', make: c => {
    const lv = lvlOf(c, 'Artificer') || num(c.level), p = pb(c);
    return block('Homunculus Servant', 'Tiny', 13, 1 + mod(c, 'int') + lv, '20 ft., fly 30 ft.', [4, 15, 12, 10, 10, 7],
      [['Force Strike (30 ft.)', spellAtk(c, 'int'), `1d4+${p}`, 'force']], 'darkvision 60 ft.',
      'Evasion. Channel Magic (reaction): delivers a touch spell you cast. Immune to poison, exhaustion, poisoned.');
  }},
  custom: {label: 'Custom creature'},
};
// The live stat block for a companion
function stats(c, x) {
  if (x.custom) return x.custom;
  const t = TPL[x.tpl] || TPL.custom;
  if (t.make) return t.make(c);
  const b = beast(x.beast);
  if (!b) return block(x.name || 'Creature', 'Medium', 10, 1, '30 ft.', [10, 10, 10, 10, 10, 10], [], '', '');
  const s = clone(b);
  if (x.tpl === 'ranger') {
    // PHB Beast Master: add your proficiency bonus to AC, attacks and damage; HP max is the higher of its own or 4 × ranger level
    const p = pb(c), lv = lvlOf(c, 'Ranger') || num(c.level);
    s.ac += p; s.hp = Math.max(s.hp, 4 * lv);
    s.attacks.forEach(a => { a.hit += p; a.dmg = addDmg(a.dmg, p); });
    s.traits = `${s.traits} Adds your proficiency bonus (${fmt(p)}) to AC, attacks, damage and its proficient saves and skills. Acts on your turn when you command it.`.trim();
  }
  return s;
}

/* ---------- Wild Shape ---------- */
const druidLv = c => lvlOf(c, 'Druid');
const moon = c => ClassRules.classes(c).some(k => k.name === 'Druid' && /moon/i.test(k.subclass || ''));
function limits(c) {
  const lv = druidLv(c);
  if (!lv) return null;
  const cr = moon(c) ? (lv >= 6 ? Math.floor(lv / 3) : 1) : lv >= 8 ? 1 : lv >= 4 ? 0.5 : 0.25;
  return {lv, cr, swim: lv >= 4, fly: lv >= 8, hours: Math.floor(lv / 2)};
}
const usesLeft = c => {
  const r = ClassActions.list(c).find(a => a.key === 'Druid:Wild Shape');
  return !r ? 0 : r.uses === Infinity ? Infinity : Math.max(0, num(r.uses) - num(c.resUsed?.['Druid:Wild Shape']));
};
function allowed(c, b) {
  const l = limits(c); if (!l) return '';
  if (b.cr > l.cr) return `CR ${crText(b.cr)} is above your limit (CR ${crText(l.cr)})`;
  if (!l.fly && /fly/.test(b.speed)) return 'flying forms need druid level 8';
  if (!l.swim && /swim/.test(b.speed)) return 'swimming forms need druid level 4';
  return '';
}
const shaped = c => !!(c.wildShape?.on && c.wildShape.form);
function transform(c, name) {
  const b = beast(name) || (c.companions || []).map(x => stats(c, x)).find(s => s.name.toLowerCase() === String(name).trim().toLowerCase());
  if (!b) return toast('Pick a beast from the list');
  const l = limits(c), why = allowed(c, b);
  if (why && !confirm(`${b.name}: ${why}. Transform anyway?`)) return;
  let wild = false;
  if (l) {
    const left = usesLeft(c);
    if (left > 0) { if (left !== Infinity) (c.resUsed ||= {})['Druid:Wild Shape'] = num(c.resUsed['Druid:Wild Shape']) + 1; wild = true; }
    else if (!confirm('No Wild Shape uses left. Transform anyway (e.g. Polymorph)?')) return;
  }
  c.wildShape = {on: true, wild, form: clone(b), hp: {max: b.hp, current: b.hp}, dur: wild && l.hours ? {left: l.hours * 600, ends: 'start'} : null};
  c.wsRecent = [b.name, ...(c.wsRecent || []).filter(n => n !== b.name)].slice(0, 6);
  Encounter.spend(c, moon(c) ? '1 bonus action' : '1 action');
  logLine(`🐾 ${c.name} becomes a ${b.name} (${b.hp} HP)`, '🐾');
}
function revert(c, why) {
  if (!shaped(c)) return;
  const n = c.wildShape.form.name;
  c.wildShape = {on: false};
  logLine(`🐾 ${c.name} returns from ${n} form${why ? ` (${why})` : ''}`, '🐾');
  toast(`Back to normal form${why ? `: ${why}` : ''}`);
}
// Damage in beast form: the form's HP go first; returns what carries over to your normal HP
function formDamage(c, dmg, total) {
  const h = c.wildShape.hp;
  if (dmg < num(h.current)) { h.current = num(h.current) - dmg; Combat.damageCheck(c, total); return 0; }
  const over = dmg - num(h.current);
  revert(c, 'beast form dropped to 0 HP');
  return over;
}
function formHeal(c, n) { const h = c.wildShape.hp; h.current = Math.min(num(h.max), num(h.current) + n); }

/* ---------- sheet HTML ---------- */
const abilRow = (s, rollable) => `<div class="comp-abils">${ABIL.map((a, i) => `<span><small>${a.toUpperCase()}</small> ${num(s.abil[i])}
  ${rollable ? `<button class="small" data-roll="1d20${fmt(amod(s.abil[i]))}" data-label="${esc(s.name)} — ${ABIL_NAME[a]}" data-kind="">${fmt(amod(s.abil[i]))}</button>` : `(${fmt(amod(s.abil[i]))})`}</span>`).join('')}</div>`;
// mine: rolls are yours (Wild Shape) so conditions and effects apply
const attacksHtml = (s, mine) => s.attacks.length ? `<div class="comp-atks">${s.attacks.map(a => `<div class="comp-atk"><span class="comp-an">${esc(a.n)}</span>
    <button class="small" data-roll="1d20${fmt(num(a.hit))}" data-label="${esc(s.name)} ${esc(a.n)} — to hit" data-kind="${mine ? 'attack' : ''}">${fmt(num(a.hit))}</button>
    ${a.dmg && a.dmg !== '0' ? `<button class="small" data-roll="${esc(a.dmg)}" data-label="${esc(s.name)} ${esc(a.n)} — damage" data-kind="${mine ? 'damage' : ''}">${esc(a.dmg)} ${esc(a.type)}</button>
    <button class="small" data-roll="${esc(critExpr(a.dmg))}" data-label="${esc(s.name)} ${esc(a.n)} — CRIT damage" data-kind="${mine ? 'damage' : ''}" title="Doubles the damage dice">Crit</button>` : ''}
    ${a.extra ? `<div class="hint">${esc(a.extra)}</div>` : ''}</div>`).join('')}</div>` : '<div class="hint">No attacks.</div>';

function compHtml(c, x) {
  const s = stats(c, x), hp = x.hp ||= {current: s.hp, temp: 0};
  if (num(hp.current) > s.hp) hp.current = s.hp;
  const t = TPL[x.tpl] || TPL.custom, b = beast(x.beast);
  return `<div class="comp ${num(hp.current) <= 0 ? 'down' : ''}">
    <div class="comp-top"><button class="comp-nm" data-action="compopen" data-k="${x.id}" title="Show details">${x.open ? '▾' : '▸'} ${esc(x.name || s.name)}</button>
      <span class="hint">${esc(x.custom ? 'Custom' : t.label)}${b ? ` · ${esc(b.size)} beast, CR ${crText(b.cr)}` : ''}</span>
      <span class="spacer"></span><button class="small bad" data-action="comprm" data-k="${x.id}" title="Remove">✕</button></div>
    <div class="comp-line"><span title="Armor Class">🛡 <b>${s.ac}</b></span>
      <span title="Hit points">❤ <input type="number" data-comp="${x.id}" data-f="hp" value="${num(hp.current)}"> / ${s.hp}</span>
      <span class="hint">${esc(s.speed)}</span></div>
    <div class="comp-hpctl"><input type="number" min="0" data-comp-amt="${x.id}" placeholder="Amount">
      <button class="small bad" data-action="compdmg" data-k="${x.id}">Damage</button><button class="small good" data-action="compheal" data-k="${x.id}">Heal</button></div>
    ${attacksHtml(s, false)}
    ${x.open ? `${abilRow(s, true)}
      ${s.senses ? `<div class="hint">Senses &amp; skills: ${esc(s.senses)}</div>` : ''}
      ${s.traits ? `<div class="ca-note">${esc(s.traits)}</div>` : ''}
      <label class="f"><span>Name</span><input data-comp="${x.id}" data-f="name" value="${esc(x.name || '')}" placeholder="${esc(s.name)}"></label>
      <textarea data-comp="${x.id}" data-f="notes" rows="2" placeholder="Notes (personality, tricks, commands…)">${esc(x.notes || '')}</textarea>
      ${x.custom ? customHtml(x) : `<button class="small" data-action="compcustom" data-k="${x.id}" title="Copy these stats so you can change them (stops scaling with your level)">✎ Customize stats</button>`}` : ''}
  </div>`;
}
// Editing a custom stat block: AC, HP, speed, scores, and one attack per line ("Bite +4 2d4+2 piercing")
function customHtml(x) {
  const s = x.custom;
  return `<div class="comp-edit">
    <div class="g3"><label class="f"><span>AC</span><input type="number" data-comp="${x.id}" data-f="c.ac" value="${num(s.ac)}"></label>
      <label class="f"><span>Max HP</span><input type="number" data-comp="${x.id}" data-f="c.hp" value="${num(s.hp)}"></label>
      <label class="f"><span>Speed</span><input data-comp="${x.id}" data-f="c.speed" value="${esc(s.speed)}"></label></div>
    <div class="g6">${ABIL.map((a, i) => `<label class="f"><span>${a.toUpperCase()}</span><input type="number" data-comp="${x.id}" data-f="c.abil.${i}" value="${num(s.abil[i])}"></label>`).join('')}</div>
    <label class="f"><span>Attacks (one per line: name +hit damage type)</span><textarea rows="3" data-comp="${x.id}" data-f="c.attacks">${esc(s.attacks.map(a => `${a.n} ${fmt(num(a.hit))} ${a.dmg} ${a.type}`.trim()).join('\n'))}</textarea></label>
    <label class="f"><span>Senses &amp; traits</span><textarea rows="2" data-comp="${x.id}" data-f="c.traits">${esc(s.traits || '')}</textarea></label></div>`;
}
function wildHtml(c) {
  const l = limits(c), w = c.wildShape;
  if (shaped(c)) {
    const s = w.form, h = w.hp;
    return `<div class="ws-form">
      <div class="comp-top"><b>🐾 ${esc(s.name)} form</b><span class="hint">${w.wild ? 'Wild Shape' : 'transformed'}${w.dur ? ` · ${esc(Encounter.left(w.dur))} left` : ''}</span>
        <span class="spacer"></span><button class="small" data-action="wsrevert" title="Return to your normal form">Revert</button></div>
      <div class="hpbar"><div style="width:${h.max ? clamp(num(h.current) / num(h.max) * 100, 0, 100) : 0}%"></div></div>
      <div class="comp-line"><span title="Armor Class">🛡 <b>${s.ac}</b></span>
        <span title="Beast form hit points">❤ <input type="number" data-ws="hp" value="${num(h.current)}"> / ${num(h.max)}</span><span class="hint">${esc(s.speed)}</span></div>
      <div class="hint">Damage and healing on the Hit Points card go to this form first; damage past 0 carries over to you. Your STR, DEX, CON, AC and speed are the beast's; you keep your mind, proficiencies and features.${limits(c)?.lv >= 18 ? '' : " You can't cast spells, but concentration continues."}</div>
      ${attacksHtml(s, true)}
      ${s.senses ? `<div class="hint">Senses &amp; skills: ${esc(s.senses)}</div>` : ''}${s.traits ? `<div class="ca-note">${esc(s.traits)}</div>` : ''}</div>`;
  }
  const left = l ? usesLeft(c) : 0;
  return `<div class="ws-pick">
    ${l ? `<div class="hint">Druid ${l.lv}${moon(c) ? ' (Circle of the Moon)' : ''}: beasts up to CR ${crText(l.cr)}${l.fly ? '' : l.swim ? ', no flying' : ', no flying or swimming'}, for up to ${l.hours} hour${l.hours === 1 ? '' : 's'}.
      Uses left: <b>${left === Infinity ? 'unlimited' : left}</b> (recharge on a short rest).</div>`
      : '<div class="hint">For Polymorph, Shapechange and similar: your physical stats, AC, speed and HP become the beast\'s.</div>'}
    <div class="comp-add"><input list="beast-names" data-ws-form placeholder="Beast form…"><button class="small primary" data-action="wsgo">🐾 Transform</button></div>
    ${(c.wsRecent || []).length ? `<div class="mi-found"><span class="hint">Recent:</span> ${c.wsRecent.map(n => `<button class="chip" data-action="wsgo" data-k="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}</div>`;
}
function html(c) {
  const list = c.companions || [];
  return `${list.map(x => compHtml(c, x)).join('') || '<div class="hint">No companions yet.</div>'}
    <div class="comp-add"><select data-comp-tpl>${Object.entries(TPL).map(([k, t]) => `<option value="${k}">${esc(t.label)}</option>`).join('')}</select>
      <input list="beast-names" data-comp-beast placeholder="Beast (for beasts / Beast Master)"><button class="small" data-action="compadd">+ Add</button></div>
    <h4 class="comp-h">${limits(c) ? 'Wild Shape' : 'Beast form'}</h4>
    ${limits(c) || shaped(c) ? wildHtml(c) : `<details><summary class="hint">Transform (Polymorph, Shapechange…)</summary>${wildHtml(c)}</details>`}`;
}
const datalist = () => `<datalist id="beast-names">${BEASTS.map(b => `<option value="${esc(b.name)}">CR ${crText(b.cr)} · ${esc(b.speed)}</option>`).join('')}</datalist>`;
// Banner at the top of the sheet while transformed
const stripHtml = c => shaped(c) ? `<div class="ws-strip">🐾 <b>${esc(c.wildShape.form.name)} form</b> · ${num(c.wildShape.hp.current)} / ${num(c.wildShape.hp.max)} HP · AC ${c.wildShape.form.ac}
  <button class="small" data-action="wsrevert">Revert</button></div>` : '';
const hpNote = c => shaped(c) ? `🐾 ${c.wildShape.form.name} form: ${num(c.wildShape.hp.current)} / ${num(c.wildShape.hp.max)} HP take damage first.` : '';

/* ---------- events ---------- */
function parseAttacks(text) {
  return String(text).split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^(.+?)\s+([+-]\d+)\s+(\S+)\s*(.*)$/);
    return m ? {n: m[1], hit: +m[2], dmg: m[3], type: m[4], extra: ''} : {n: l, hit: 0, dmg: '', type: '', extra: ''};
  });
}
function act(c, name, el) {
  const list = c.companions ||= [], k = el.dataset.k, x = list.find(o => o.id === k);
  const amt = () => Math.max(0, num(sheet.querySelector(`[data-comp-amt="${k}"]`)?.value));
  switch (name) {
    case 'compadd': {
      const tpl = sheet.querySelector('[data-comp-tpl]').value, bn = sheet.querySelector('[data-comp-beast]').value.trim(), t = TPL[tpl];
      if (t.beast && !beast(bn)) return toast('Pick a beast from the list for this kind of companion');
      if (tpl === 'ranger' && beast(bn).cr > t.maxCr && !confirm(`A Beast Master's companion is CR 1/4 or lower; ${beast(bn).name} is CR ${crText(beast(bn).cr)}. Add anyway?`)) return;
      const rec = {id: uid(), tpl, beast: t.beast ? beast(bn).name : '', name: '', notes: '', open: true};
      if (tpl === 'custom') rec.custom = block(bn || 'Creature', 'Medium', 10, 10, '30 ft.', [10, 10, 10, 10, 10, 10], [], '', '');
      rec.hp = {current: stats(c, rec).hp, temp: 0};
      list.push(rec);
      break;
    }
    case 'compopen': x.open = !x.open; break;
    case 'comprm': if (!confirm(`Remove ${x.name || stats(c, x).name}?`)) return; c.companions = list.filter(o => o !== x); break;
    case 'compdmg': { const n = amt(); if (!n) return toast('Enter an amount first'); x.hp.current = Math.max(0, num(x.hp.current) - n); if (!x.hp.current) toast(`${x.name || stats(c, x).name} drops to 0 HP`); break; }
    case 'compheal': { const n = amt(); if (!n) return toast('Enter an amount first'); x.hp.current = Math.min(stats(c, x).hp, num(x.hp.current) + n); break; }
    case 'compcustom': x.custom = clone(stats(c, x)); toast('Stats copied: edit them below'); break;
    case 'wsgo': transform(c, k || sheet.querySelector('[data-ws-form]').value); break;
    case 'wsrevert': revert(c); break;
    default: return;
  }
  save(c); renderSheet();
}
// Field edits; returns true when the sheet should re-render
function input(c, el) {
  if (el.dataset.ws) { if (shaped(c)) c.wildShape.hp.current = clamp(num(el.value), 0, num(c.wildShape.hp.max)); save(c); return false; }
  const x = (c.companions || []).find(o => o.id === el.dataset.comp); if (!x) return false;
  const f = el.dataset.f;
  if (f === 'hp') x.hp.current = Math.max(0, num(el.value));
  else if (f === 'name' || f === 'notes') x[f] = el.value;
  else if (f === 'c.attacks') x.custom.attacks = parseAttacks(el.value);
  else if (f.startsWith('c.abil.')) x.custom.abil[+f.split('.')[2]] = num(el.value);
  else if (f === 'c.speed' || f === 'c.traits') x.custom[f.slice(2)] = el.value;
  else if (f === 'c.ac' || f === 'c.hp') x.custom[f.slice(2)] = num(el.value);
  save(c);
  return false;
}
// Long rest: companions are back to full
function rest(c) { (c.companions || []).forEach(x => { x.hp = {current: stats(c, x).hp, temp: 0}; }); }
// Walking speed while transformed (first number of the form's speed)
const walk = c => shaped(c) ? num(String(c.wildShape.form.speed).match(/\d+/)?.[0]) : null;

return {BEASTS, beast, stats, html, datalist, act, input, rest, transform, revert, formDamage, formHeal, shaped, stripHtml, hpNote, walk, limits};
})();
