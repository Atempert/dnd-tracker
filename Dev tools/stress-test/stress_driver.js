/* Stress-test driver for the D&D 5e Tracker: creates characters through the creation guide and levels them 1 → 20
   through the level-up guide, recording what the app produced after every level into character.ui.stress.
   Paste into the browser console (or a javascript tool) on a tracker page served by Dev tools\server-tests\run_server.py
   with an EMPTY data folder (never on your real characters). Then run oracle_check.py on that folder's Characters\.
   Choices: average HP, ability increases into the class's main ability, the subclass in SUBS, the first valid option for
   everything else (spells, invocations, maneuvers, expertise…). Run one character at a time and wait for it to finish. */
window.confirm = () => true;
window.sleep = ms => new Promise(r => setTimeout(r, ms));
window.PRIMARY = {Barbarian: ['str', 'con'], Bard: ['cha', 'dex', 'con'], Cleric: ['wis', 'con'], Druid: ['wis', 'con'], Fighter: ['str', 'con'], Monk: ['dex', 'wis'],
  Wizard: ['int', 'con'], Paladin: ['str', 'cha'], Warlock: ['cha', 'con'], Ranger: ['dex', 'wis'], Rogue: ['dex', 'con'], Artificer: ['int', 'con'], Sorcerer: ['cha', 'con']};
// Fill every "x / y" section of a spell step whose count isn't full (re-reads the page after each click: the guides redraw)
window.fillSync = (root, attr) => { for (let n = 0; n < 80; n++) { let clicked = false;
  for (const h of root.querySelectorAll('h4')) { const m = h.innerText.match(/(\d+)\s*\/\s*(\d+)/); if (!m || +m[1] >= +m[2]) continue;
    let list = h.nextElementSibling; while (list && !list.classList.contains('wlist') && list.tagName !== 'H4') list = list.nextElementSibling;
    if (!list || !list.classList.contains('wlist')) continue;
    const b = [...list.querySelectorAll(`button[${attr}]`)].find(b => !b.classList.contains('on') && !b.disabled); if (b) { b.click(); clicked = true; break; } }
  if (!clicked) return; } };
// A required choice on the "New features" step: class options, then expertise, then a multiclass skill (only if none picked)
window.pickFallback = L => {
  const free = sel => [...L.querySelectorAll(sel)].find(b => !b.classList.contains('on') && !b.disabled);
  return free('[data-l="pick"]') || free('[data-l="exp"]') || (!L.querySelector('[data-l="mcskill"].on') && free('[data-l="mcskill"]')) || null;
};
window.ST = {
  SUBS: {Barbarian: 'Berserker', Bard: 'Lore', Cleric: 'Life', Druid: 'Moon', Fighter: 'Battle Master', Monk: 'Open Hand', Wizard: 'Evocation',
    Paladin: 'Devotion', Warlock: 'Fiend', Ranger: 'Hunter', Rogue: 'Arcane Trickster', Artificer: 'Artillerist', Sorcerer: 'Draconic Bloodline'},
  snap(c, steps) {
    const cs = ClassRules.casters(c), own = (s, e) => (s.cls || c.cls) === e.cls;
    return {level: c.level, classes: c.classes.map(k => ({n: k.name, l: k.level, s: k.subclass, hd: k.hd})), hp: c.hp.max, con: mod(c, 'con'), abil: {...c.abilities}, pb: pb(c),
      hd: hitDiceGroups(c).map(g => [g.die, g.total]), slots: c.spell.slots.map(s => s.max), calcSlots: ClassRules.slots(c), pact: ClassRules.pact(c),
      casters: cs.map(e => ({cls: e.cls, mode: e.mode, type: e.type, active: e.active, ability: e.ability, sub: e.sub || '',
        cantrips: c.spellbook.filter(s => own(s, e) && !s.level).length, spells: c.spellbook.filter(s => own(s, e) && s.level).length,
        prepared: c.spellbook.filter(s => own(s, e) && s.level && s.prepared).length,
        cantripsKnown: ClassRules.cantripsKnown(e), spellsKnown: ClassRules.spellsKnown(e), prepLimit: ClassRules.prepLimit(c, e), maxLv: ClassRules.maxSpellLevel(e)})),
      choices: Object.fromEntries(Object.entries(c.choices || {}).map(([k, v]) => [k, v.length])), expertise: Object.values(c.skills).filter(x => x === 2).length,
      res: ClassActions.list(c).map(a => [a.key, a.uses === Infinity ? 'inf' : a.uses]), features: c.features, steps,
      ac: Combat.acInfo(c).v, saves: Object.keys(c.saves).filter(k => c.saves[k])};
  },
  record(c, steps) { (c.ui.stress ||= []).push(this.snap(c, steps)); save(c); },
  async create(name, cls, sub) {
    if (document.body.classList.contains('lvl-open') || document.body.classList.contains('wiz-open')) return ['STUCK: a guide is open'];
    document.querySelector('[data-action="new"]').click(); await sleep(400);
    const W = document.querySelector('#wiz'), NAV = ['close', 'tab', 'back', 'next', 'skip', 'randname', 'spellinfo', 'newhb', 'newhbspell'];
    const nm = W.querySelector('input'); nm.value = name; nm.dispatchEvent(new Event('input', {bubbles: true}));
    const seen = [];
    for (let i = 0; i < 60; i++) {
      const h = W.querySelector('h2')?.innerText, next = W.querySelector('[data-w="next"]');
      if (/Choose a class/i.test(h) && !W.querySelector(`[data-w="cls"][data-v="${cls}"].on`)) { W.querySelector(`[data-w="cls"][data-v="${cls}"]`).click(); await sleep(200); }
      if (sub && W.querySelector(`[data-w="subclass"][data-v="${sub}"]`) && !W.querySelector(`[data-w="subclass"][data-v="${sub}"].on`)) { W.querySelector(`[data-w="subclass"][data-v="${sub}"]`).click(); await sleep(200); }
      if (/Place your scores/i.test(h) && !seen.includes('auto')) { W.querySelector('[data-w="auto"]')?.click(); seen.push('auto'); }
      if (/spells/i.test(h)) fillSync(W, 'data-w');
      if (/^Finish/.test(next.innerText.trim()) && !next.disabled) { next.click(); await sleep(300); return seen; }
      next.click(); await sleep(150);
      if (W.querySelector('h2')?.innerText === h) {
        const opt = [...W.querySelectorAll('button[data-w]')].find(b => !NAV.includes(b.dataset.w) && !['cls', 'subclass', 'spell'].includes(b.dataset.w) && !b.classList.contains('on') && !b.disabled);
        if (!opt) { seen.push('STUCK ' + h); return seen; }
        seen.push(h.slice(0, 18) + ':' + opt.dataset.w + '=' + opt.dataset.v); opt.click(); await sleep(150);
      }
    }
    seen.push('STUCK loop'); return seen;
  },
  async levelUp(cls, sub) {
    LevelUp.open(cur()); await sleep(200);
    if (!document.body.classList.contains('lvl-open')) return {err: 'level-up guide did not open'};
    const L = document.querySelector('#lvl'), h2 = () => L.querySelector('h2')?.innerText || '', steps = [], notes = [];
    const pickBtn = L.querySelector(`[data-l="cls"][data-v="${cls}"]`) || L.querySelector(`[data-l="newcls"][data-v="${cls}"]`);
    if (!pickBtn) return {err: 'no class button for ' + cls};
    pickBtn.click(); await sleep(200);
    const ov = L.querySelector('[data-lov]'); if (ov && !ov.checked) { ov.checked = true; ov.dispatchEvent(new Event('change', {bubbles: true})); notes.push('DM override'); }
    for (let i = 0; i < 40; i++) {
      const h = h2(); if (steps.at(-1) !== h) steps.push(h);
      if (/Ready to level up/.test(h)) { L.querySelector('[data-l="next"]').click(); await sleep(200); this.record(cur(), steps); return {steps, notes}; }
      if (/subclass/i.test(h)) { const b = L.querySelector(`[data-l="sub"][data-v="${sub}"]`); if (b && !b.classList.contains('on')) { b.click(); await sleep(300); } }
      if (/Ability Score Improvement/.test(h)) for (const a of [...PRIMARY[cls], 'con', 'dex', 'wis', 'str', 'int', 'cha']) for (let k = 0; k < 2; k++) L.querySelector(`[data-l="asi"][data-v="${a}"][data-d="1"]:not([disabled])`)?.click();
      if (/^Spells$/.test(h)) fillSync(L, 'data-l');
      L.querySelector('[data-l="next"]').click(); await sleep(200);
      if (h2() === h) { const opt = pickFallback(L); if (!opt) return {err: 'STUCK at ' + h, steps}; opt.click(); await sleep(200); }
    }
    return {err: 'too many steps', steps};
  },
  async seq(plan) {
    const out = [];
    for (const [cls, n] of plan) for (let i = 0; i < n; i++) {
      const r = await this.levelUp(cls, this.SUBS[cls]);
      out.push(`${cur().level} ${cls}: ${r.err || r.steps.slice(1, -1).join(' > ')}`);
      if (r.err) { await flush(); return out; }
    }
    await flush(); return out;
  },
  // e.g. await ST.full('ST Bard', 'Bard')   or   await ST.full('ST Pal-Lock', 'Paladin', {seq: [['Paladin', 1], ['Warlock', 3], ['Paladin', 4], ['Warlock', 11]]})
  async full(name, cls, plan) {
    const created = await this.create(name, cls, this.SUBS[cls]); const c = cur();
    if (plan?.cha) { c.abilities.cha = Math.max(13, c.abilities.cha); save(c); renderSheet(); } // e.g. an Artificer multiclassing into Sorcerer
    this.record(c, ['created']);
    const lv = await this.seq(plan?.seq || [[cls, 19]]);
    return {created: created.filter(x => /STUCK/.test(x)), cls: classLabel(cur()), errs: lv.filter(x => /STUCK|no class|did not|too many/.test(x))};
  },
};
'stress driver ready';
