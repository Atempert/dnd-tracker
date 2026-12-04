/* Feat mechanics: common feats applied to the sheet automatically, plus a Feats card with their toggles.
   Alert (+5 initiative), Mobile / Squat Nimbleness (speed), Observant (+5 passive Perception and Investigation),
   Resilient (save proficiency), War Caster (advantage on concentration saves), Lucky (3 luck points),
   Sharpshooter / Great Weapon Master (−5 to hit / +10 damage toggle), Medium Armor Master (DEX cap 3, no stealth
   disadvantage), Heavy Armor Master (−3 nonmagical B/P/S damage in heavy armor). Tough is handled in char-extras.js.
   c.featOpts = {resilient: 'con', luckUsed: 0, ss: false, gwm: false}. Summaries are written for this app.
   Uses Extras, RULES and globals from index.html. */
const Feats = (() => {
const AUTO = {
  'Alert': '+5 initiative (added). You can\'t be surprised while conscious, and hidden attackers don\'t get advantage against you.',
  'Mobile': '+10 ft speed (added). Dash ignores difficult terrain; no opportunity attacks from creatures you attacked this turn.',
  'Squat Nimbleness': '+5 ft speed (added). Advantage on checks to escape a grapple.',
  'Observant': '+5 passive Perception and Investigation (added). You can read lips.',
  'Resilient': 'Proficiency in saves of the ability you raised (added).',
  'War Caster': 'Advantage on concentration saves (added). Somatic components with full hands; cast a spell as an opportunity attack.',
  'Lucky': '3 luck points per long rest: roll an extra d20 for an attack, check or save (yours or one against you) and choose.',
  'Sharpshooter': 'Toggle −5 to hit / +10 damage on ranged weapon attacks. No disadvantage at long range; ignores half and three-quarters cover.',
  'Great Weapon Master': 'Toggle −5 to hit / +10 damage on heavy melee weapon attacks. A crit or a kill gives a bonus-action attack.',
  'Medium Armor Master': 'Medium armor: up to +3 DEX to AC and no Stealth disadvantage (added).',
  'Heavy Armor Master': 'In heavy armor, nonmagical bludgeoning, piercing and slashing damage is reduced by 3 (applied when you take damage).',
  'Tough': '+2 hit points per level (added when you level up).',
};
const NOTES = {
  'Crossbow Expert': 'Ignore loading; no disadvantage on ranged attacks within 5 ft; bonus-action hand crossbow attack after attacking with a one-handed weapon.',
  'Polearm Master': 'Bonus-action butt-end attack (d4); opportunity attacks when creatures enter your reach.',
  'Sentinel': 'Opportunity attacks stop movement; Disengage doesn\'t help; react when an adjacent ally is attacked.',
  'Dual Wielder': '+1 AC while wielding two melee weapons; two-weapon fighting with non-light weapons.',
  'Defensive Duelist': 'Reaction: add your proficiency bonus to AC against one melee attack while wielding a finesse weapon.',
  'Savage Attacker': 'Once per turn, reroll a melee weapon\'s damage dice and use either total.',
  'Elven Accuracy': 'With advantage on DEX, INT, WIS or CHA attacks, roll a third d20.',
  'Skulker': 'Hide when lightly obscured; missing doesn\'t reveal you; dim light doesn\'t hurt Perception.',
  'Durable': 'Hit dice heal at least twice your CON modifier.',
};
const has = (c, n) => Extras.hasFeat(c, n);
// Feats on the character: the list plus "Feat: X" lines in the features text
function list(c) {
  const fromText = [...String(c.features || '').matchAll(/Feat:\s*([^(\n—]+)/g)].map(m => m[1].trim());
  return [...new Set([...(c.feats || []), ...fromText])];
}
const opts = c => c.featOpts ||= {};
function resilientAbil(c) {
  if (opts(c).resilient) return opts(c).resilient;
  const m = String(c.features || '').match(/Resilient\s*\(\+1\s*(\w{3})\)/i);
  return m ? m[1].toLowerCase() : '';
}

/* ---------- sheet numbers ---------- */
const init = c => has(c, 'Alert') ? 5 : 0;
const speed = c => (has(c, 'Mobile') ? 10 : 0) + (has(c, 'Squat Nimbleness') ? 5 : 0);
const passive = (c, skill) => has(c, 'Observant') && (skill === 'perception' || skill === 'investigation') ? 5 : 0;
const saveProf = (c, a) => has(c, 'Resilient') && resilientAbil(c) === a;
const concAdv = c => has(c, 'War Caster');
// Medium Armor Master: DEX cap 3 and no stealth disadvantage in medium armor
const mediumMaster = (c, armor) => has(c, 'Medium Armor Master') && /medium/i.test(armor?.cat || '');
function reduceDamage(c, amt, type) {
  const a = RULES.armor.find(x => x.name === c.equip?.armor);
  if (!has(c, 'Heavy Armor Master') || !/heavy/i.test(a?.cat || '') || !/^(bludgeoning|piercing|slashing)$/i.test(type || '') || c.wildShape?.on) return {amt, note: ''};
  return {amt: Math.max(0, amt - 3), note: 'Heavy Armor Master: −3 (if the damage is nonmagical)'};
}
// Sharpshooter / Great Weapon Master: −5 / +10 on the attacks they apply to
function weaponRec(a) {
  const n = String(a.name || '').trim().toLowerCase();
  return RULES.weapons.find(w => w.name.toLowerCase() === n)
    || [...RULES.weapons].sort((x, y) => y.name.length - x.name.length).find(w => w.name.length > 3 && n.includes(w.name.toLowerCase()));
}
function power(c, a) {
  const w = weaponRec(a); if (!w) return null;
  const o = opts(c);
  if (o.ss && has(c, 'Sharpshooter') && /ranged/i.test(w.cat)) return 'Sharpshooter';
  if (o.gwm && has(c, 'Great Weapon Master') && /melee/i.test(w.cat) && /heavy/i.test(w.props)) return 'Great Weapon Master';
  return null;
}

/* ---------- Feats card ---------- */
function html(c) {
  const feats = list(c), o = opts(c);
  const row = n => {
    const ctl = n === 'Resilient' ? `<select data-featopt="resilient" title="Ability you raised with Resilient"><option value="">Which save?</option>
        ${ABIL.map(a => `<option value="${a}" ${resilientAbil(c) === a ? 'selected' : ''}>${a.toUpperCase()} saves</option>`).join('')}</select>`
      : n === 'Lucky' ? `<span class="pips">${[0, 1, 2].map(j => `<button class="pip ${j < num(o.luckUsed) ? 'used' : ''}" data-action="featluck" data-i="${j}" title="Luck point: click to spend / recover"></button>`).join('')}</span>
        <button class="small" data-roll="1d20" data-label="🍀 Lucky d20" data-kind="" title="Roll the extra d20">🍀 d20</button>`
      : n === 'Sharpshooter' ? `<label class="hint"><input type="checkbox" data-featopt="ss" ${o.ss ? 'checked' : ''}> −5 / +10 on</label>`
      : n === 'Great Weapon Master' ? `<label class="hint"><input type="checkbox" data-featopt="gwm" ${o.gwm ? 'checked' : ''}> −5 / +10 on</label>` : '';
    const text = AUTO[n] || NOTES[n] || '';
    return `<div class="ca-row"><div class="ca-top"><b>${esc(n)}</b>${AUTO[n] ? '<span class="ca-type" title="Applied on the sheet">auto</span>' : ''}<span class="spacer"></span>${ctl}
      ${(c.feats || []).includes(n) ? `<button class="small bad" data-action="featrm" data-k="${esc(n)}" title="Remove from your feats">✕</button>` : ''}</div>
      ${text ? `<div class="ca-note">${esc(text)}</div>` : `<div class="ca-note">${RULES.feats.find(f => f.name === n)?.desc ? esc(RULES.feats.find(f => f.name === n).desc) : 'Not applied automatically. See your book; use Active Effects for bonuses.'}</div>`}</div>`;
  };
  return `${feats.length ? feats.map(row).join('') : '<div class="hint">No feats yet. Take them when you level up, or add one here.</div>'}
    <div class="comp-add"><input list="feat-names" data-feat-new placeholder="Add a feat you already have…"><button class="small" data-action="featadd" title="Adds the feat's effects; ability increases aren't applied">+ Add</button></div>
    <datalist id="feat-names">${RULES.feats.map(f => `<option value="${esc(f.name)}">`).join('')}</datalist>`;
}
function act(c, name, el) {
  const o = opts(c);
  switch (name) {
    case 'featluck': { const i = +el.dataset.i; o.luckUsed = i < num(o.luckUsed) ? i : i + 1; break; }
    case 'featadd': {
      const v = sheet.querySelector('[data-feat-new]').value.trim(), f = RULES.feats.find(x => x.name.toLowerCase() === v.toLowerCase());
      if (!f) return toast('Pick a feat from the list');
      if (list(c).includes(f.name)) return toast(`You already have ${f.name}`);
      (c.feats ||= []).push(f.name);
      if (f.asi.length) toast(`${f.name} added. Raise ${f.asi.length === 1 ? f.asi[0].toUpperCase() : 'the ability'} by 1 yourself if you haven't.`);
      break;
    }
    case 'featrm': if (!confirm(`Remove ${el.dataset.k} from your feats?`)) return; c.feats = (c.feats || []).filter(n => n !== el.dataset.k); break;
    default: return;
  }
  save(c); renderSheet();
}
function input(c, el) {
  const k = el.dataset.featopt;
  opts(c)[k] = el.type === 'checkbox' ? el.checked : el.value;
  save(c);
}
// Long rest: luck points come back
function rest(c) { if (c.featOpts) c.featOpts.luckUsed = 0; }

return {list, has, init, speed, passive, saveProf, concAdv, mediumMaster, reduceDamage, power, html, act, input, rest, resilientAbil};
})();
