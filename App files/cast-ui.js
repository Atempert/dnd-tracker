/* Cast a spell: choose the slot (higher levels, pact magic, ritual), spend it, start concentration,
   optionally apply the spell's effect to yourself, then roll the attack / damage / healing for the
   level it was cast at. Roll data comes from SRD 5.1; other spells can have dice set by hand.
   Uses RULES, ClassRules, Combat, Rules and globals from index.html. */
const CastUI = (() => {
let el = null, st = null; // {c, sp, cls, item, spellIndex, slot, cast, applyEffect}

function caster(c, cls, sp) {
  const innate = st.innate != null ? c.extraSpells?.[st.innate] : null;
  if (innate) { const ab = innate.ability || 'cha'; return {cls: innate.from, ability: ab, dc: 8 + pb(c) + mod(c, ab), atk: pb(c) + mod(c, ab)}; }
  const cs = ClassRules.casters(c);
  const e = cs.find(x => x.cls === cls) || cs.find(x => ClassRules.spellList(x).some(s => s.name === sp.name)) || cs[0];
  const ability = e?.ability || (c.spell.ability !== 'none' ? c.spell.ability : 'int');
  return {cls: e?.cls || '', ability, dc: 8 + pb(c) + mod(c, ability), atk: pb(c) + mod(c, ability)};
}
function slotOptions(c, sp) {
  if (st.item) return [{v: 'item', level: sp.level, left: 1, label: `From ${st.item} (charges already spent)`}];
  if (!sp.level) return [{v: 'cantrip', level: 0, left: 1, label: 'Cantrip: no slot needed'}];
  const out = [];
  c.spell.slots.forEach((s, i) => {
    const lv = i + 1;
    if (lv >= sp.level && num(s.max)) out.push({v: lv, level: lv, left: num(s.max) - num(s.used), label: `${Rules.ordinal(lv)}-level slot`});
  });
  const p = ClassRules.pact(c);
  if (p?.count && p.level >= sp.level) out.push({v: 'pact', level: p.level, left: p.count - num(c.spell.pactUsed), label: `Pact magic slot (${Rules.ordinal(p.level)} level)`});
  if (sp.ritual) out.push({v: 'ritual', level: sp.level, left: 1, label: 'As a ritual (+10 minutes, no slot)'});
  out.push({v: 'free', level: sp.level, left: 1, label: 'Without a slot (racial, feat or free cast)'});
  return out;
}
// Dice for the level cast at: slot-scaled spells use the slot, cantrips use character level
function pick(table, lv) {
  if (!table) return '';
  const keys = Object.keys(table).map(Number).filter(k => k <= lv).sort((a, b) => b - a);
  return table[keys[0] ?? Object.keys(table)[0]] || '';
}
const withMod = (dice, ab, c) => String(dice || '').replace(/\s*\+\s*MOD/i, fmt(mod(c, ab))).replace(/\s+/g, '');
function rolls(c, sp, castLv, ab) {
  const custom = c.customRolls?.[sp.name] || {};
  const dmg = custom.dmg || (sp.dmg ? (sp.dmg.slot ? pick(sp.dmg.slot, castLv) : pick(sp.dmg.char, num(c.level))) : '');
  const heal = custom.heal || (sp.heal ? pick(sp.heal, castLv) : '');
  // Agonizing Blast adds CHA to each Eldritch Blast beam
  const agon = sp.name === 'Eldritch Blast' && Extras.has(c, 'Eldritch Invocations', 'Agonizing Blast') && dmg ? fmt(mod(c, 'cha')) : '';
  // A second kind of damage (Ice Knife's cold burst, Ice Storm's cold)
  const dmg2 = !custom.dmg && sp.dmg2 ? (sp.dmg2.slot ? pick(sp.dmg2.slot, castLv) : pick(sp.dmg2.char, num(c.level))) : '';
  return {dmg: withMod(dmg, ab, c) + agon, type: custom.type || sp.dmg?.type || '', dmg2: withMod(dmg2, ab, c), type2: sp.dmg2?.type || '',
    heal: withMod(heal, ab, c), custom: !!(custom.dmg || custom.heal)};
}

function open(c, name, opts = {}) {
  const sp = Rules.spellByName(name); if (!sp) return toast('Spell not found');
  if (!el) build();
  st = {c, sp, cls: opts.cls || '', item: opts.item || '', innate: opts.innate ?? null, cast: !!opts.done, applyEffect: /^self/i.test(sp.range || '')};
  const o = slotOptions(c, sp);
  st.slot = st.innate != null ? (sp.level ? 'free' : 'cantrip') : (o.find(x => x.left > 0) || o[0]).v;
  el.classList.add('open'); render();
}
function close() { el?.classList.remove('open'); st = null; }

function render() {
  const {c, sp} = st, k = caster(c, st.cls, sp), opts = slotOptions(c, sp);
  const opt = opts.find(x => x.v === st.slot) || opts[0], castLv = opt.level;
  const r = rolls(c, sp, castLv, k.ability), preset = Combat.presetFor(sp.name);
  const untrained = Combat.armorIssues(c).untrained.length;
  el.querySelector('.cast-body').innerHTML = `
    <div class="cast-head"><div><h3 class="sp-name">${esc(sp.name)}</h3>
      <div class="hint">${Rules.levelText(sp.level, sp.school)}${sp.ritual ? ' (ritual)' : ''} · ${esc(sp.time)} · ${esc(sp.range)} · ${esc(sp.duration)}</div></div>
      <button class="small" data-c="close">✕</button></div>
    <div class="cast-stats">${k.cls ? `Casting as <b>${esc(k.cls)}</b> · ` : ''}${k.ability.toUpperCase()} · Save DC <b>${k.dc}</b> · Spell attack <b>${fmt(k.atk)}</b></div>
    ${untrained ? '<div class="wwarn">⚠ You\'re wearing armor you aren\'t trained in, so you can\'t cast spells.</div>' : ''}
    ${sp.conc ? `<div class="cast-note">🌀 Needs concentration${c.concentration && c.concentration.spell !== sp.name ? `. You're concentrating on <b>${esc(c.concentration.spell)}</b>; casting this ends it.` : '.'}</div>` : ''}
    ${st.cast ? `<div class="cast-done">✓ Cast${castLv && opt.v !== 'cantrip' ? ` at ${Rules.ordinal(castLv)} level` : ''}${opt.v === 'ritual' ? ' as a ritual' : ''}.</div>` : `
      <h4>How are you casting it?</h4>
      <div class="cast-slots">${opts.map(o => `<label class="cast-slot ${o.left <= 0 ? 'empty' : ''}"><input type="radio" name="castslot" value="${o.v}" ${o.v === st.slot ? 'checked' : ''} ${o.left <= 0 ? 'disabled' : ''}>
        ${esc(o.label)}${typeof o.v === 'number' || o.v === 'pact' ? ` <span class="hint">${Math.max(0, o.left)} left</span>` : ''}</label>`).join('')}</div>
      ${preset ? `<label class="hb-check" style="margin-top:6px"><input type="checkbox" data-c-eff ${st.applyEffect ? 'checked' : ''}> Add the ${esc(preset.name)} effect to me (${esc(preset.note)})</label>` : ''}
      <div class="wbtns"><button class="primary" data-c="cast" ${opt.left <= 0 ? 'disabled' : ''}>✨ Cast ${esc(sp.name)}</button></div>`}
    <h4>Rolls${castLv && sp.level ? ` at ${Rules.ordinal(castLv)} level` : sp.level === 0 ? ` at character level ${c.level}` : ''}</h4>
    <div class="cast-rolls">
      ${sp.atk ? `<button data-c="roll" data-roll="1d20${fmt(k.atk)}" data-kind="attack" data-label="${esc(sp.name)}: spell attack">🎯 Spell attack ${fmt(k.atk)}</button>` : ''}
      ${sp.save ? `<div class="cast-note">Targets make a <b>${sp.save.toUpperCase()} save</b> against DC <b>${k.dc}</b>${sp.saveHalf ? ' (half damage on a success)' : ''}.</div>` : ''}
      ${r.dmg ? `<button data-c="roll" data-roll="${esc(r.dmg)}" data-label="${esc(sp.name)}: damage${r.type ? ' (' + esc(r.type.toLowerCase()) + ')' : ''}">💥 Damage ${esc(r.dmg)}${r.type ? ' ' + esc(r.type.toLowerCase()) : ''}</button>
        ${sp.atk ? `<button data-c="roll" data-roll="${esc(critExpr(r.dmg))}" data-label="${esc(sp.name)}: CRIT damage">Crit ${esc(critExpr(r.dmg))}</button>` : ''}` : ''}
      ${r.dmg2 ? `<button data-c="roll" data-roll="${esc(r.dmg2)}" data-label="${esc(sp.name)}: ${esc(r.type2.toLowerCase())} damage">💥 ${esc(r.dmg2)} ${esc(r.type2.toLowerCase())}</button>` : ''}
      ${r.heal ? `<button data-c="roll" data-roll="${esc(r.heal)}" data-label="${esc(sp.name)}: healing">💚 Heal ${esc(r.heal)}</button>
        <button data-c="healme" data-heal="${esc(r.heal)}">Heal myself</button>` : ''}
      ${!sp.atk && !sp.save && !r.dmg && !r.heal ? '<span class="hint">No rolls for this spell.</span>' : ''}
    </div>
    <details class="cast-custom" ${!r.dmg && !r.heal && !sp.desc ? 'open' : ''}><summary class="hint">${r.custom ? 'Edit' : 'Set'} dice for this spell${sp.dmg || sp.heal ? ' (override)' : ''}</summary>
      <div class="hb-grid"><label class="f"><span>Damage dice</span><input data-cr="dmg" value="${esc(c.customRolls?.[sp.name]?.dmg || '')}" placeholder="e.g. 3d8 or 1d10 + MOD"></label>
        <label class="f"><span>Damage type</span><input data-cr="type" value="${esc(c.customRolls?.[sp.name]?.type || '')}" placeholder="e.g. necrotic"></label>
        <label class="f"><span>Healing dice</span><input data-cr="heal" value="${esc(c.customRolls?.[sp.name]?.heal || '')}" placeholder="e.g. 2d8 + MOD"></label></div>
      <div class="wbtns"><button class="small" data-c="savecustom">Save dice</button></div>
      <div class="hint">“MOD” is replaced with your spellcasting modifier. Saved on this character.</div></details>
    <details class="cast-detail"><summary class="hint">Spell description</summary>${Rules.spellDetailHtml(sp)}</details>`;
}

function cast() {
  const {c, sp} = st, opts = slotOptions(c, sp), opt = opts.find(x => x.v === st.slot) || opts[0];
  if (opt.left <= 0) return toast('No slots of that level left');
  if (sp.conc && c.concentration && c.concentration.spell !== sp.name && !confirm(`You're concentrating on ${c.concentration.spell}. Casting ${sp.name} ends it. Continue?`)) return;
  if (typeof opt.v === 'number') c.spell.slots[opt.v - 1].used = num(c.spell.slots[opt.v - 1].used) + 1;
  if (opt.v === 'pact') c.spell.pactUsed = num(c.spell.pactUsed) + 1;
  const innate = st.innate != null ? c.extraSpells?.[st.innate] : null;
  if (innate && innate.uses === 'long' && opt.v === 'free') innate.used = 1;
  if (sp.conc) Combat.concentrate(c, sp.name);
  if (opt.v !== 'ritual') Encounter.spend(c, sp.time); // marks the action / bonus action / reaction in combat
  const preset = Combat.presetFor(sp.name);
  if (preset && st.applyEffect) {
    c.effects = (c.effects || []).filter(e => !(e.mine && e.source === sp.name));
    c.effects.push(Encounter.initDur(c, {...JSON.parse(JSON.stringify(preset)), mine: !!sp.conc, source: sp.name}, sp.name));
  }
  state.log.unshift({label: `Cast ${sp.name}${opt.v === 'ritual' ? ' as a ritual' : typeof opt.v === 'number' ? ` (${Rules.ordinal(opt.v)}-level slot)` : opt.v === 'pact' ? ` (pact slot, ${Rules.ordinal(opt.level)} level)` : ''}`,
    expr: '', total: '✨', parts: [], nat: null, adv: 0, t: Date.now()});
  saveSettings(); renderLog();
  st.cast = true;
  save(c); if (c === cur()) renderSheet();
  render();
}

function build() {
  document.body.insertAdjacentHTML('beforeend', '<div id="castModal"><div class="sb-box cast-box"><div class="cast-body"></div></div></div>');
  el = document.getElementById('castModal');
  el.addEventListener('click', e => {
    if (e.target === el) return close();
    const b = e.target.closest('[data-c]'); if (!b || b.disabled) return;
    e.stopPropagation(); // the sheet's own roll handler would roll data-roll buttons a second time
    const k = b.dataset.c;
    if (k === 'close') return close();
    if (k === 'cast') return cast();
    if (k === 'roll') return rollFromSheet(b);
    if (k === 'healme') {
      const r = doRoll(b.dataset.heal, `${st.sp.name}: healing myself`);
      if (r && healHp(st.c, Math.max(0, r.total))) { save(st.c); renderSheet(); toast(`Healed ${r.total} HP`); }
      return;
    }
    if (k === 'savecustom') {
      const v = f => el.querySelector(`[data-cr="${f}"]`).value.trim();
      (st.c.customRolls ||= {})[st.sp.name] = {dmg: v('dmg'), type: v('type'), heal: v('heal')};
      if (!v('dmg') && !v('heal')) delete st.c.customRolls[st.sp.name];
      save(st.c); render(); toast('Dice saved');
    }
  });
  el.addEventListener('change', e => {
    if (e.target.name === 'castslot') { st.slot = /^\d+$/.test(e.target.value) ? +e.target.value : e.target.value; render(); }
    else if (e.target.dataset.cEff !== undefined) st.applyEffect = e.target.checked;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && st) close(); });
}

return {open, close};
})();
