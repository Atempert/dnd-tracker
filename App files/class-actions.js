/* Class actions & resources (2014 rules): limited-use features with uses per level and rest type,
   plus common combat actions. Descriptions are short summaries written for this app.
   Uses ClassRules, RULES and globals from index.html (mod, pb, fmt, num, esc). */
const ClassActions = (() => {
const col = (cls, lv, h) => ClassRules.col(cls, lv, h);
const cell = (cls, lv, h) => { const t = RULES.classes[cls]?.table, i = t ? t.headers.indexOf(h) : -1; return i >= 0 ? t.rows[lv - 1]?.[i] || '' : ''; };
const atLeast1 = (c, a) => Math.max(1, mod(c, a));
const bardDie = lv => lv >= 15 ? 12 : lv >= 10 ? 10 : lv >= 5 ? 8 : 6;
const psiDie = lv => lv >= 17 ? 12 : lv >= 11 ? 10 : lv >= 5 ? 8 : 6;
const supDie = lv => lv >= 18 ? 12 : lv >= 10 ? 10 : 8;
const dc = (c, a) => 8 + pb(c) + mod(c, a);

// {name, type, from, uses(c, lv), reset ('short'|'long' or fn of lv), pool (track points, not uses), note(c, lv), roll(c, lv)}
const CLASS = {
  Barbarian: [
    {name: 'Rage', type: 'Bonus action', from: 1, uses: (c, lv) => lv >= 20 ? Infinity : col('Barbarian', lv, 'Rages'), reset: 'long',
      note: (c, lv) => `${cell('Barbarian', lv, 'Rage Damage')} damage on STR melee attacks, resistance to bludgeoning, piercing and slashing damage, advantage on STR checks and saves. Lasts 1 minute.`},
    {name: 'Reckless Attack', type: 'First attack', from: 2, note: () => 'Advantage on STR melee attacks this turn, but attacks against you have advantage until your next turn.'},
    {name: 'Brutal Critical', type: 'Passive', from: 9, note: (c, lv) => `Roll ${lv >= 17 ? 3 : lv >= 13 ? 2 : 1} extra weapon damage die on a melee critical hit.`},
  ],
  Bard: [
    {name: 'Bardic Inspiration', type: 'Bonus action', from: 1, uses: c => atLeast1(c, 'cha'), reset: lv => lv >= 5 ? 'short' : 'long',
      note: (c, lv) => `Give a creature within 60 ft a d${bardDie(lv)} to add to one ability check, attack roll or saving throw in the next 10 minutes.`, roll: (c, lv) => `1d${bardDie(lv)}`},
    {name: 'Song of Rest', type: 'Short rest', from: 2, note: (c, lv) => `Allies who spend hit dice during your short rest regain an extra 1d${lv >= 17 ? 12 : lv >= 13 ? 10 : lv >= 9 ? 8 : 6} HP.`,
      roll: (c, lv) => `1d${lv >= 17 ? 12 : lv >= 13 ? 10 : lv >= 9 ? 8 : 6}`},
    {name: 'Countercharm', type: 'Action', from: 6, note: () => 'Allies within 30 ft have advantage on saves against being frightened or charmed until the end of your next turn.'},
  ],
  Cleric: [
    {name: 'Channel Divinity', type: 'Action', from: 2, uses: (c, lv) => lv >= 18 ? 3 : lv >= 6 ? 2 : 1, reset: 'short',
      note: (c, lv) => `Turn Undead (WIS save DC ${dc(c, 'wis')})${lv >= 5 ? `, destroying undead of CR ${lv >= 17 ? 4 : lv >= 14 ? 3 : lv >= 11 ? 2 : lv >= 8 ? 1 : '1/2'} or lower` : ''}, or your domain's option.`},
    {name: 'Divine Intervention', type: 'Action', from: 10, uses: () => 1, reset: 'long',
      note: (c, lv) => lv >= 20 ? 'Your deity intervenes automatically. Wait 7 days before using it again.' : `Roll d100: your deity intervenes on ${lv} or lower. If it works, wait 7 days before trying again.`, roll: () => '1d100'},
  ],
  Druid: [
    {name: 'Wild Shape', type: 'Action', from: 2, uses: (c, lv) => lv >= 20 ? Infinity : 2, reset: 'short',
      note: (c, lv) => `Become a beast you've seen: max CR ${lv >= 8 ? 1 : lv >= 4 ? '1/2' : '1/4'}${lv < 4 ? ', no flying or swimming speed' : lv < 8 ? ', no flying speed' : ''}, for up to ${Math.max(1, Math.floor(lv / 2))} hour${lv >= 4 ? 's' : ''}.`},
  ],
  Fighter: [
    {name: 'Second Wind', type: 'Bonus action', from: 1, uses: () => 1, reset: 'short', note: (c, lv) => `Regain 1d10 + ${lv} hit points.`, roll: (c, lv) => `1d10+${lv}`},
    {name: 'Action Surge', type: 'Free', from: 2, uses: (c, lv) => lv >= 17 ? 2 : 1, reset: 'short', note: () => 'Take one additional action on your turn (once per turn).'},
    {name: 'Indomitable', type: 'Free', from: 9, uses: (c, lv) => lv >= 17 ? 3 : lv >= 13 ? 2 : 1, reset: 'long', note: () => 'Reroll a failed saving throw. You must use the new roll.'},
  ],
  Monk: [
    {name: 'Ki', type: 'Points', from: 2, uses: (c, lv) => col('Monk', lv, 'Ki Points'), reset: 'short', pool: true,
      note: c => `Ki save DC ${dc(c, 'wis')}. Flurry of Blows, Patient Defense and Step of the Wind cost 1 ki each.`},
    {name: 'Martial Arts', type: 'Bonus action', from: 1, note: (c, lv) => `Unarmed strikes and monk weapons deal ${cell('Monk', lv, 'Martial Arts')} and can use DEX. After the Attack action, make one unarmed strike as a bonus action.`,
      roll: (c, lv) => `${cell('Monk', lv, 'Martial Arts')}${fmt(Math.max(mod(c, 'dex'), mod(c, 'str')))}`},
    {name: 'Flurry of Blows', type: 'Bonus action · 1 ki', from: 2, note: () => 'After the Attack action, make two unarmed strikes.'},
    {name: 'Patient Defense', type: 'Bonus action · 1 ki', from: 2, note: () => 'Take the Dodge action.'},
    {name: 'Step of the Wind', type: 'Bonus action · 1 ki', from: 2, note: () => 'Take the Disengage or Dash action; your jump distance doubles this turn.'},
    {name: 'Deflect Missiles', type: 'Reaction', from: 3, note: (c, lv) => `Reduce ranged weapon damage by 1d10 ${fmt(mod(c, 'dex') + lv)}. At 0, spend 1 ki to throw it back.`, roll: (c, lv) => `1d10${fmt(mod(c, 'dex') + lv)}`},
    {name: 'Stunning Strike', type: 'On hit · 1 ki', from: 5, note: c => `Target makes a CON save (DC ${dc(c, 'wis')}) or is stunned until the end of your next turn.`},
  ],
  Paladin: [
    {name: 'Divine Sense', type: 'Action', from: 1, uses: c => 1 + Math.max(0, mod(c, 'cha')), reset: 'long', note: () => 'Until the end of your next turn, sense celestials, fiends and undead within 60 ft.'},
    {name: 'Lay on Hands', type: 'Action', from: 1, uses: (c, lv) => 5 * lv, reset: 'long', pool: true, note: () => 'Restore hit points from this pool by touch, or spend 5 points to cure a disease or poison.'},
    {name: 'Divine Smite', type: 'On hit', from: 2, note: () => 'Spend a spell slot: +2d8 radiant, +1d8 per slot level above 1st (max 5d8), +1d8 against undead and fiends.', roll: () => '2d8'},
    {name: 'Channel Divinity', type: 'Action', from: 3, uses: () => 1, reset: 'short', note: () => "Use one of your oath's Channel Divinity options."},
    {name: 'Cleansing Touch', type: 'Action', from: 14, uses: c => atLeast1(c, 'cha'), reset: 'long', note: () => 'End one spell on yourself or a willing creature you touch.'},
  ],
  Ranger: [
    {name: 'Favored Foe (optional)', type: 'On hit', from: 1, uses: c => pb(c), reset: 'long', note: (c, lv) => `Mark a creature you hit (concentration): once per turn deal an extra 1d${lv >= 14 ? 8 : lv >= 6 ? 6 : 4} damage to it.`, roll: (c, lv) => `1d${lv >= 14 ? 8 : lv >= 6 ? 6 : 4}`},
  ],
  Rogue: [
    {name: 'Sneak Attack', type: 'Once per turn', from: 1, note: (c, lv) => `Extra ${cell('Rogue', lv, 'Sneak Attack')} damage with a finesse or ranged weapon when you have advantage, or an ally is next to the target.`, roll: (c, lv) => cell('Rogue', lv, 'Sneak Attack')},
    {name: 'Cunning Action', type: 'Bonus action', from: 2, note: () => 'Take the Dash, Disengage or Hide action.'},
    {name: 'Uncanny Dodge', type: 'Reaction', from: 5, note: () => 'Halve the damage of an attack from an attacker you can see.'},
    {name: 'Stroke of Luck', type: 'Free', from: 20, uses: () => 1, reset: 'short', note: () => 'Turn a missed attack into a hit, or a failed ability check into a 20.'},
  ],
  Sorcerer: [
    {name: 'Sorcery Points', type: 'Points', from: 2, uses: (c, lv) => col('Sorcerer', lv, 'Sorcery Points'), reset: 'long', pool: true, note: () => 'Fuel Metamagic, or convert between points and spell slots with Font of Magic (bonus action).'},
  ],
  Warlock: [
    {name: 'Mystic Arcanum', type: 'Spell', from: 11, uses: (c, lv) => lv >= 17 ? 4 : lv >= 15 ? 3 : lv >= 13 ? 2 : 1, reset: 'long', note: () => 'Cast each of your arcanum spells (6th level and up) once without a slot.'},
    {name: 'Eldritch Master', type: '1 minute', from: 20, uses: () => 1, reset: 'long', note: () => 'Regain all your pact magic slots.'},
  ],
  Wizard: [
    {name: 'Arcane Recovery', type: 'Short rest', from: 1, uses: () => 1, reset: 'long', note: (c, lv) => `Once per day on a short rest, recover spell slots totalling up to ${Math.ceil(lv / 2)} levels (none 6th level or higher).`},
  ],
  Artificer: [
    {name: 'Magical Tinkering', type: 'Action', from: 1, uses: c => atLeast1(c, 'int'), note: c => `Give a Tiny object a light, a recorded message, a smell or sound, or a static image. Up to ${atLeast1(c, 'int')} at once.`},
    {name: 'Infuse Item', type: 'Long rest', from: 2, note: (c, lv) => `Infuse up to ${lv >= 18 ? 6 : lv >= 14 ? 5 : lv >= 10 ? 4 : lv >= 6 ? 3 : 2} items at once (infusions are chosen under Class choices).`},
    {name: 'Flash of Genius', type: 'Reaction', from: 7, uses: c => atLeast1(c, 'int'), reset: 'long', note: c => `Add ${fmt(mod(c, 'int'))} to an ability check or saving throw by you or a creature within 30 ft.`},
  ],
};
const SUBCLASS = {
  Alchemist: [{name: 'Experimental Elixir', type: 'Long rest', from: 3, uses: (c, lv) => lv >= 15 ? 3 : lv >= 6 ? 2 : 1, reset: 'long', roll: () => '1d6',
    note: () => 'Free elixirs after a long rest (roll for the effect: healing, swiftness, resilience, boldness, flight or transformation); more cost a spell slot each.'}],
  Artillerist: [{name: 'Eldritch Cannon', type: 'Action', from: 3, uses: (c, lv) => lv >= 15 ? 2 : 1, reset: 'long',
    note: (c, lv) => `Create a cannon (flamethrower, force ballista or protector); free once per long rest, or spend a spell slot. Its damage is ${lv >= 9 ? 3 : 2}d8.`}],
  'Battle Smith': [{name: 'Steel Defender', type: 'Bonus action', from: 3, note: () => 'Command your steel defender (add it under Companions & Forms).'}],
  Armorer: [{name: 'Arcane Armor', type: 'Action', from: 3, note: () => 'Turn armor you wear into arcane armor; pick Guardian or Infiltrator mode after a rest.'}],
  'Battle Master': [{name: 'Superiority Dice', type: 'Points', from: 3, uses: (c, lv) => lv >= 15 ? 6 : lv >= 7 ? 5 : 4, reset: 'short', pool: true,
    note: (c, lv) => `d${supDie(lv)}s to fuel maneuvers. Maneuver save DC ${8 + pb(c) + Math.max(mod(c, 'str'), mod(c, 'dex'))}.`, roll: (c, lv) => `1d${supDie(lv)}`}],
  'Arcane Archer': [{name: 'Arcane Shot', type: 'On hit', from: 3, uses: () => 2, reset: 'short', note: c => `Apply an Arcane Shot option (save DC ${dc(c, 'int')}).`}],
  'Rune Knight': [{name: "Giant's Might", type: 'Bonus action', from: 3, uses: c => pb(c), reset: 'long', note: (c, lv) => `Become Large for 1 minute: advantage on STR checks and saves, +1d${lv >= 18 ? 10 : lv >= 10 ? 8 : 6} weapon damage once per turn.`}],
  'Echo Knight': [{name: 'Unleash Incarnation', type: 'With Attack', from: 3, uses: c => atLeast1(c, 'con'), reset: 'long', note: () => 'Make one extra melee attack from your echo\'s position.'}],
  'Psi Warrior': [{name: 'Psionic Energy Dice', type: 'Points', from: 3, uses: c => 2 * pb(c), reset: 'long', pool: true, note: (c, lv) => `d${psiDie(lv)}s for Protective Field, Psionic Strike and Telekinetic Movement. Regain one die as a bonus action once per short rest.`, roll: (c, lv) => `1d${psiDie(lv)}`}],
  'Soulknife': [{name: 'Psionic Energy Dice', type: 'Points', from: 3, uses: c => 2 * pb(c), reset: 'long', pool: true, note: (c, lv) => `d${psiDie(lv)}s for Psi-Bolstered Knack and Psychic Whispers.`, roll: (c, lv) => `1d${psiDie(lv)}`}],
  'Twilight': [{name: 'Vigilant Blessing', type: 'Action', from: 1, note: () => 'Give one creature advantage on its next initiative roll.'}],
  'Life': [{name: 'Preserve Life (Channel Divinity)', type: 'Action', from: 2, note: (c, lv) => `Restore up to ${5 * lv} HP split among creatures within 30 ft (no higher than half their max).`}],
};
const STANDARD = [
  ['Attack', 'Make a weapon attack (more with Extra Attack).'], ['Cast a Spell', 'Cast a spell with a casting time of 1 action.'],
  ['Dash', 'Gain extra movement equal to your speed.'], ['Disengage', "Your movement doesn't provoke opportunity attacks this turn."],
  ['Dodge', 'Attacks against you have disadvantage and you have advantage on DEX saves until your next turn.'],
  ['Help', 'Give an ally advantage on their next check, or on their next attack against a creature next to you.'],
  ['Hide', 'Make a DEX (Stealth) check to hide.'], ['Ready', 'Choose a trigger and a reaction to take when it happens.'],
  ['Search', 'Make a WIS (Perception) or INT (Investigation) check to find something.'], ['Use an Object', 'Interact with a second object, or use one that takes an action.'],
  ['Grapple / Shove', 'Replace one attack: STR (Athletics) contested by the target\'s Athletics or Acrobatics.'],
  ['Opportunity Attack', 'Reaction: one melee attack when a creature you can see leaves your reach.'],
];

// Every action/resource available to this character right now
function list(c) {
  const out = [];
  ClassRules.classes(c).forEach(k => {
    const lv = num(k.level);
    [...(CLASS[k.name] || []), ...(SUBCLASS[k.subclass] || [])].filter(a => lv >= a.from).forEach(a => {
      const uses = a.uses ? a.uses(c, lv) : null;
      out.push({key: `${k.name}:${a.name}`, cls: k.name, name: a.name, type: a.type, uses, pool: !!a.pool,
        reset: typeof a.reset === 'function' ? a.reset(lv) : a.reset, note: a.note(c, lv), roll: a.roll ? a.roll(c, lv) : ''});
    });
  });
  return out;
}

function html(c) {
  const used = c.resUsed || {}, items = list(c);
  const row = a => {
    const u = Math.min(num(used[a.key]), a.uses === Infinity ? 0 : num(a.uses));
    let track = '';
    if (a.uses === Infinity) track = '<span class="hint">Unlimited</span>';
    else if (a.uses && (a.pool || a.uses > 10)) track = `<span class="ca-pool"><input type="number" min="0" max="${a.uses}" value="${a.uses - u}" data-res="${esc(a.key)}" data-max="${a.uses}"> / ${a.uses}</span>`;
    else if (a.uses) track = `<span class="pips">${Array.from({length: a.uses}, (_, j) => `<button class="pip ${j < u ? 'used' : ''}" data-action="resuse" data-k="${esc(a.key)}" data-i="${j}" title="Click to use / restore"></button>`).join('')}</span>`;
    return `<div class="ca-row">
      <div class="ca-top"><b>${esc(a.name)}</b><span class="ca-type">${esc(a.type)}</span>${a.reset ? `<span class="ca-reset" title="Recharges on a ${a.reset} rest">↻ ${a.reset}</span>` : ''}
        <span class="spacer"></span>${track}${a.roll ? `<button class="small" data-roll="${esc(a.roll)}" data-label="${esc(a.name)}" data-kind="" title="Roll ${esc(a.roll)}">🎲 ${esc(a.roll)}</button>` : ''}</div>
      <div class="ca-note">${esc(a.note)}</div></div>`;
  };
  const byClass = [...new Set(items.map(a => a.cls))];
  return `${items.length ? byClass.map(k => `${byClass.length > 1 ? `<div class="sbk-lv">${esc(k)}</div>` : ''}${items.filter(a => a.cls === k).map(row).join('')}`).join('')
    : '<div class="hint">Pick a class to see its actions and resources.</div>'}
    <details class="ca-std"><summary>Standard actions (everyone)</summary>${STANDARD.map(([n, t]) => `<div class="ca-row"><b>${n}</b><div class="ca-note">${t}</div></div>`).join('')}</details>`;
}

// Rests: reset uses for features that recharge on this kind of rest
function rest(c, kind) {
  c.resUsed ||= {};
  list(c).forEach(a => { if (kind === 'long' || a.reset === 'short') delete c.resUsed[a.key]; });
}

return {list, html, rest};
})();
