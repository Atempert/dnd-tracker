/* Live armor class, active effects (buffs, debuffs, magic-item bonuses) and concentration.
   Effects add dice or flat bonuses to rolls, AC, speed and initiative, and can grant advantage or
   disadvantage, until they're removed. Uses RULES, ClassRules and globals from index.html. */
const Combat = (() => {
const SKILL_ABIL = Object.fromEntries(SKILLS.map(s => [s[0], s[2]]));
const INCAPACITATING = ['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'];

/* ---------- effect presets (short summaries written for this app) ---------- */
// atk / save / check / dmg: dice or number added to those rolls; ac, acMin, acBase, speed, speedMult, init: numbers;
// adv / dis: roll kinds ('attack', 'save:dex', 'check:str'...); skill: {stealth: '10'}; once: removed after one roll.
// lasts: default duration ('sn' until your next turn, or rounds); spells otherwise use their own duration (see encounter.js).
const PRESETS = [
  {name: 'Bless', atk: '1d4', save: '1d4', conc: true, note: '+1d4 to attack rolls and saving throws.'},
  {name: 'Bane', atk: '-1d4', save: '-1d4', conc: true, note: '−1d4 to attack rolls and saving throws.'},
  {name: 'Guidance', check: '1d4', once: true, conc: true, note: '+1d4 to one ability check.'},
  {name: 'Resistance', save: '1d4', once: true, conc: true, note: '+1d4 to one saving throw.'},
  {name: 'Bardic Inspiration', atk: '1d6', save: '1d6', check: '1d6', once: true, lasts: 100, note: 'Add the die to one attack, save or check (change the die size for higher-level bards).'},
  {name: 'Shield of Faith', ac: 2, conc: true, note: '+2 AC.'},
  {name: 'Shield', ac: 5, lasts: 'sn', note: '+5 AC until the start of your next turn.'},
  {name: 'Haste', ac: 2, speedMult: 2, adv: ['save:dex'], conc: true, note: '+2 AC, double speed, advantage on DEX saves, one extra limited action.'},
  {name: 'Mage Armor', acBase: 13, note: 'Without armor, your base AC is 13 + DEX.'},
  {name: 'Barkskin', acMin: 16, conc: true, note: 'Your AC can\'t be less than 16.'},
  {name: 'Rage', dmg: '2', lasts: 10, adv: ['check:str', 'save:str'], resist: ['Bludgeoning', 'Piercing', 'Slashing'], note: 'Bonus damage on STR melee attacks (change it to your rage damage), resistance to bludgeoning, piercing and slashing.'},
  {name: "Hunter's Mark", dmg: '1d6', conc: true, note: '+1d6 damage to the marked target.'},
  {name: 'Hex', dmg: '1d6', conc: true, note: '+1d6 necrotic damage to the cursed target.'},
  {name: 'Divine Favor', dmg: '1d4', conc: true, note: '+1d4 radiant damage on weapon hits.'},
  {name: 'Enlarge', dmg: '1d4', adv: ['check:str', 'save:str'], conc: true, note: 'Larger: +1d4 weapon damage, advantage on STR checks and saves.'},
  {name: 'Reduce', dmg: '-1d4', dis: ['check:str', 'save:str'], conc: true, note: 'Smaller: −1d4 weapon damage, disadvantage on STR checks and saves.'},
  {name: 'Longstrider', speed: 10, note: '+10 ft speed.'},
  {name: 'Pass without Trace', skill: {stealth: '10'}, conc: true, note: '+10 to Stealth checks.'},
  {name: 'Heroism', conc: true, note: 'Immune to being frightened; gain temp HP equal to the caster\'s modifier each turn.'},
  {name: 'Dodge', adv: ['save:dex'], lasts: 'sn', note: 'Until your next turn, attacks against you have disadvantage and you have advantage on DEX saves.'},
  {name: 'Reckless Attack', adv: ['attack'], lasts: 'sn', note: 'Advantage on STR melee attacks this turn; attacks against you have advantage.'},
  {name: 'Ring of Protection', ac: 1, save: '1', permanent: true, note: '+1 AC and saving throws (attuned).'},
  {name: 'Cloak of Protection', ac: 1, save: '1', permanent: true, note: '+1 AC and saving throws (attuned).'},
  {name: 'Fighting Style: Defense', ac: 1, permanent: true, armorOnly: true, note: '+1 AC while wearing armor.'},
];
const presetFor = name => PRESETS.find(p => p.name.toLowerCase() === String(name).toLowerCase());

/* ---------- armor ---------- */
const armorRec = c => RULES.armor.find(a => a.name === c.equip?.armor);
// Is any of the character's classes trained in this armor category ("Light Armor") or shields?
function trained(c, what) {
  const texts = ClassRules.classes(c).map((k, i) => i === 0 ? RULES.classes[k.name]?.armor || '' : ClassRules.MC_PROF[k.name] || RULES.classes[k.name]?.armor || '');
  const extra = String(c.proficiencies || '');
  const t = [...texts, extra].join(' ').toLowerCase();
  if (what === 'shield') return t.includes('shield');
  return t.includes('all armor') || t.includes(what.toLowerCase().replace(' armor', '') + ' armor');
}
function armorIssues(c) {
  const a = armorRec(c), out = {untrained: [], stealthDis: false, slow: false};
  if (c.wildShape?.on) return out; // armor melds into the beast form
  if (a) {
    if (!trained(c, a.cat)) out.untrained.push(a.cat);
    if (/disadvantage/i.test(a.stealth) && !Feats.mediumMaster(c, a)) out.stealthDis = true;
    const need = +(String(a.str).match(/\d+/) || [0])[0];
    if (need && num(c.abilities.str) < need) out.slow = need;
  }
  if (c.equip?.shield && !trained(c, 'shield')) out.untrained.push('Shields');
  return out;
}

function acInfo(c) {
  // Beast form: the beast's AC, plus effects like Shield of Faith
  if (c.wildShape?.on && c.wildShape.form) {
    const f = c.wildShape.form, parts = [`${f.name} form ${f.ac}`];
    let v = num(f.ac);
    (c.effects || []).filter(e => num(e.ac) && !e.armorOnly).forEach(e => { v += num(e.ac); parts.push(`${e.name} ${fmt(num(e.ac))}`); });
    return {v, parts};
  }
  if (c.acMode === 'manual') return {v: num(c.ac), parts: ['Set by hand']};
  const a = armorRec(c), dex = mod(c, 'dex'), effs = c.effects || [], parts = [];
  const have = n => ClassRules.classes(c).some(k => k.name === n);
  let v;
  if (a) {
    const base = +(a.ac.match(/\d+/) || [10])[0], cap = Feats.mediumMaster(c, a) ? 3 : (a.ac.match(/max (\d)/i) || [])[1];
    const dx = /dex/i.test(a.ac) ? (cap ? Math.min(dex, +cap) : dex) : 0;
    v = base + dx + num(c.equip.magic);
    parts.push(`${a.name} ${base}${dx ? ' ' + fmt(dx) + ' DEX' : ''}${num(c.equip.magic) ? ` ${fmt(num(c.equip.magic))} magic` : ''}`);
  } else {
    const opts = [[10 + dex, `10 ${fmt(dex)} DEX`]];
    if (have('Barbarian')) opts.push([10 + dex + mod(c, 'con'), `Unarmored Defense (10 + DEX + CON)`]);
    if (have('Monk') && !c.equip?.shield) opts.push([10 + dex + mod(c, 'wis'), `Unarmored Defense (10 + DEX + WIS)`]);
    if (ClassRules.classes(c).some(k => k.subclass === 'Draconic Bloodline')) opts.push([13 + dex, 'Draconic Resilience (13 + DEX)']);
    effs.filter(e => num(e.acBase)).forEach(e => opts.push([num(e.acBase) + dex, `${e.name} (${e.acBase} + DEX)`]));
    const best = opts.sort((x, y) => y[0] - x[0])[0];
    v = best[0]; parts.push(best[1]);
  }
  if (c.equip?.shield) { v += 2 + num(c.equip.shieldMagic); parts.push(`Shield +${2 + num(c.equip.shieldMagic)}`); }
  effs.filter(e => num(e.ac) && (!e.armorOnly || a)).forEach(e => { v += num(e.ac); parts.push(`${e.name} ${fmt(num(e.ac))}`); });
  if (a && Extras.has(c, 'Fighting Style', 'Defense') && !effs.some(e => e.name === 'Fighting Style: Defense')) { v += 1; parts.push('Defense style +1'); }
  const floor = Math.max(0, ...effs.map(e => num(e.acMin)));
  if (floor > v) { v = floor; parts.push(`minimum ${floor}`); }
  return {v, parts};
}

/* ---------- roll modifiers from effects and armor ---------- */
// kind: 'attack' | 'damage' | 'save:<abil>' | 'check:<abil|skill|init>'
function kindAbility(kind) {
  const [k, sub] = String(kind || '').split(':');
  if (k === 'save') return sub;
  if (k === 'check') return sub === 'init' ? 'dex' : SKILL_ABIL[sub] || sub;
  return '';
}
// Advantage / disadvantage sources beyond conditions
function advMods(c, kind) {
  const [k, sub] = String(kind || '').split(':'), ab = kindAbility(kind), adv = [], dis = [];
  (c.effects || []).forEach(e => {
    const hit = list => (list || []).some(x => x === k || x === `${k}:${ab}` || x === kind);
    if (hit(e.adv)) adv.push(e.name);
    if (hit(e.dis)) dis.push(e.name);
  });
  const ai = armorIssues(c);
  if (k === 'check' && sub === 'stealth' && ai.stealthDis) dis.push('Armor');
  if (ai.untrained.length && (k === 'attack' || ((k === 'check' || k === 'save') && (ab === 'str' || ab === 'dex')))) dis.push('Untrained armor');
  return {adv, dis};
}
// Extra dice / flat bonus to add to a roll, e.g. "+1d4+1"
function bonus(c, kind) {
  const [k, sub] = String(kind || '').split(':'), parts = [], used = [];
  (c.effects || []).forEach(e => {
    const v = k === 'attack' ? e.atk : k === 'save' ? e.save : k === 'check' ? e.check : k === 'damage' ? e.dmg : '';
    const sk = k === 'check' && e.skill ? e.skill[sub] : '';
    [v, sk].filter(x => String(x || '').trim()).forEach(x => {
      const t = String(x).replace(/\s+/g, '');
      parts.push(/^[+-]/.test(t) ? t : '+' + t);
      used.push(e);
    });
  });
  return {expr: parts.join(''), used: [...new Set(used)]};
}
const initBonus = c => (c.effects || []).reduce((s, e) => s + num(e.init), 0);
function speed(c, base) {
  let v = base + (c.effects || []).reduce((s, e) => s + num(e.speed), 0);
  if (armorIssues(c).slow) v -= 10;
  return v * Math.max(1, ...(c.effects || []).map(e => num(e.speedMult) || 1));
}
// Remove one-use effects after they've been applied to a roll
function consume(c, used) {
  const gone = used.filter(e => e.once);
  if (!gone.length) return;
  c.effects = c.effects.filter(e => !gone.includes(e));
  toast(`Used ${gone.map(e => e.name).join(', ')}`);
}

/* ---------- concentration ---------- */
function concentrate(c, spell) {
  if (c.concentration && c.concentration.spell !== spell) endConcentration(c, `Stopped concentrating on ${c.concentration.spell}`);
  c.concentration = {spell, since: Date.now(), dur: Encounter.concDur(c, spell)};
  if (!c.concentration.dur) delete c.concentration.dur;
}
function endConcentration(c, why) {
  if (!c.concentration) return;
  const sp = c.concentration.spell;
  c.effects = (c.effects || []).filter(e => !(e.mine && e.source === sp));
  c.concentration = null;
  toast(why || `Concentration on ${sp} ended`);
}
// Concentration save after taking damage: DC 10 or half the damage, whichever is higher
function damageCheck(c, dmg) {
  if (!c.concentration || dmg <= 0) return;
  const dc = Math.max(10, Math.floor(dmg / 2)), m = rollMods(c, 'save:con'), b = bonus(c, 'save:con');
  if (Feats.concAdv(c)) m.adv.push('War Caster');
  const why = [...m.adv, ...m.dis];
  const e = doRoll(`1d20${fmt(saveBonus(c, 'con'))}${b.expr}`, `Concentration save, DC ${dc} (${c.concentration.spell})${why.length ? ` (${why.join(', ')})` : ''}`, combineAdv(0, m));
  consume(c, b.used);
  if (e && e.total < dc) endConcentration(c, `Failed DC ${dc} concentration save: ${c.concentration.spell} ends`);
  else if (e) toast(`Kept concentration on ${c.concentration.spell} (${e.total} vs DC ${dc})`);
}
function onCondition(c, k, on) {
  if (on && INCAPACITATING.includes(k)) endConcentration(c, `${k}: concentration ends`);
}

/* ---------- sheet UI ---------- */
const summary = e => [
  e.atk && `attacks ${/^[+-]/.test(e.atk) ? e.atk : '+' + e.atk}`, e.save && `saves ${/^[+-]/.test(e.save) ? e.save : '+' + e.save}`,
  e.check && `checks ${/^[+-]/.test(e.check) ? e.check : '+' + e.check}`, e.dmg && `damage ${/^[+-]/.test(e.dmg) ? e.dmg : '+' + e.dmg}`,
  num(e.ac) && `AC ${fmt(num(e.ac))}`, num(e.acBase) && `AC ${e.acBase} + DEX`, num(e.acMin) && `AC min ${e.acMin}`,
  num(e.speed) && `speed ${fmt(num(e.speed))}`, num(e.speedMult) > 1 && `speed ×${e.speedMult}`, num(e.init) && `initiative ${fmt(num(e.init))}`,
  ...(e.adv || []).map(x => `adv. ${x.replace(':', ' ')}`), ...(e.dis || []).map(x => `dis. ${x.replace(':', ' ')}`),
  ...Object.entries(e.skill || {}).map(([s, v]) => `${SKILL_NAME[s] || s} +${v}`), e.once && 'one use',
].filter(Boolean).join(' · ');

function effectsHtml(c) {
  const effs = c.effects || [];
  return `${c.concentration ? `<div class="conc-box">🌀 Concentrating on <b>${esc(c.concentration.spell)}</b>
      <span class="spacer"></span>${Encounter.durHtml('conc', c.concentration.dur)}<button class="small" data-action="concsave" title="Roll a concentration save (you'll be asked for the damage)">CON save</button>
      <button class="small bad" data-action="concend">End</button></div>` : ''}
    ${effs.length ? effs.map((e, i) => `<div class="eff-row ${e.permanent ? 'perm' : ''}"><b>${esc(e.name)}</b>${e.mine ? '<span class="hint" title="From your concentration">🌀</span>' : ''}
      <span class="eff-sum">${esc(summary(e))}</span>${e.permanent || e.mine ? '' : Encounter.durHtml('eff:' + i, e.dur)}<button class="small bad" data-action="effrm" data-k="${i}" title="Remove">✕</button>
      ${e.note ? `<div class="ca-note">${esc(e.note)}</div>` : ''}</div>`).join('') : '<div class="hint">No active effects.</div>'}
    <div class="eff-add"><select data-eff-preset><option value="">Add an effect…</option>
      <optgroup label="Spells & features">${PRESETS.filter(p => !p.permanent).map(p => `<option>${esc(p.name)}</option>`).join('')}</optgroup>
      <optgroup label="Items & always-on">${PRESETS.filter(p => p.permanent).map(p => `<option>${esc(p.name)}</option>`).join('')}</optgroup>
      <option value="__custom">Custom effect…</option></select></div>
    <div class="eff-custom" hidden>
      <div class="hb-grid"><label class="f"><span>Name</span><input data-effc="name" placeholder="e.g. Potion of Heroism"></label>
        <label class="f"><span>Attack rolls</span><input data-effc="atk" placeholder="e.g. 1d4 or 2"></label>
        <label class="f"><span>Saving throws</span><input data-effc="save" placeholder="e.g. 1"></label>
        <label class="f"><span>Ability checks</span><input data-effc="check" placeholder="e.g. 1d4"></label>
        <label class="f"><span>Weapon damage</span><input data-effc="dmg" placeholder="e.g. 1d6"></label>
        <label class="f"><span>AC</span><input type="number" data-effc="ac" value="0"></label>
        <label class="f"><span>Speed (ft)</span><input type="number" data-effc="speed" value="0"></label>
        <label class="f"><span>Initiative</span><input type="number" data-effc="init" value="0"></label></div>
      <div class="hint" style="margin-top:6px">Advantage on:</div>
      <div class="hb-multi">${[['attack', 'Attacks'], ...ABIL.map(a => [`save:${a}`, `${a.toUpperCase()} saves`]), ...ABIL.map(a => [`check:${a}`, `${a.toUpperCase()} checks`])]
        .map(([v, l]) => `<label class="hb-check"><input type="checkbox" data-effadv value="${v}"> ${l}</label>`).join('')}</div>
      <label class="hb-check"><input type="checkbox" data-effc-once> One use (removed after the next roll it applies to)</label>
      <div class="wbtns"><button class="small" data-action="effcancel">Cancel</button><button class="small primary" data-action="effcustom">Add effect</button></div>
    </div>`;
}

function acPanelHtml(c) {
  const a = armorRec(c), ai = armorIssues(c), info = acInfo(c);
  const cats = [...new Set(RULES.armor.filter(x => !/shield/i.test(x.cat)).map(x => x.cat))];
  return `<div class="ac-panel" ${c.ui?.acOpen ? '' : 'hidden'}>
    <div class="hb-grid">
      <label class="f"><span>Armor worn</span><select data-equip="armor"><option value="">No armor</option>
        ${cats.map(cat => `<optgroup label="${esc(cat)}">${RULES.armor.filter(x => x.cat === cat).map(x => `<option ${c.equip.armor === x.name ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label class="f"><span>Armor magic bonus</span><input type="number" min="0" max="3" data-equip="magic" value="${num(c.equip.magic)}"></label>
      <label class="hb-check"><input type="checkbox" data-equip="shield" ${c.equip.shield ? 'checked' : ''}> Shield (+2)</label>
      <label class="f"><span>Shield magic bonus</span><input type="number" min="0" max="3" data-equip="shieldMagic" value="${num(c.equip.shieldMagic)}"></label>
    </div>
    <label class="hb-check"><input type="checkbox" data-equip="manual" ${c.acMode === 'manual' ? 'checked' : ''}> Set AC by hand instead
      ${c.acMode === 'manual' ? `<input type="number" data-bind="ac" style="width:60px">` : ''}</label>
    <div class="hint">${esc(info.parts.join(' · '))}</div>
    ${ai.untrained.length ? `<div class="wwarn">⚠ Not trained in ${esc(ai.untrained.join(' and '))}: disadvantage on STR/DEX checks, saves and attacks, and you can't cast spells.</div>` : ''}
    ${ai.slow ? `<div class="wwarn">⚠ ${esc(a.name)} needs STR ${ai.slow}: speed −10 ft.</div>` : ''}
    ${ai.stealthDis ? '<div class="hint">This armor gives disadvantage on Stealth (applied automatically).</div>' : ''}
  </div>`;
}

return {PRESETS, presetFor, acInfo, acPanelHtml, effectsHtml, advMods, bonus, initBonus, speed, consume, concentrate, endConcentration, damageCheck, onCondition, armorIssues};
})();
