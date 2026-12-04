/* Classic printable sheet: the familiar three-page 5e character sheet layout (drawn here in HTML / CSS, no official
   artwork), filled in from the character. Page 1: abilities, saves, skills, combat, attacks, equipment, personality,
   features. Page 2: details, backstory, additional features, treasure. Page 3: spellcasting.
   Long lists that don't fit a page-1 box continue in page 2's "Additional features & traits" / "Treasure" boxes (fit()).
   Styles: .cs rules in wizard.css. Used by print.js. Uses ClassRules, Combat, Inventory, Profs, Feats, Companions,
   ClassActions, MagicItems and globals from index.html. */
const PrintClassic = (() => {
let o = {};
const v = x => esc(x ?? '');
const blankable = x => o.blank ? '' : v(x);
const bubble = (on, cls = '') => `<i class="cs-b ${on ? 'on' : ''} ${cls}"></i>`;
const boxes = (n, used = 0) => `<span class="cs-boxes">${Array.from({length: n}, (_, i) => `<i class="${!o.blank && i < used ? 'on' : ''}"></i>`).join('')}</span>`;
const field = (val, label, cls = '') => `<div class="cs-field ${cls}"><div class="cs-val">${val}</div><div class="cs-lbl">${label}</div></div>`;
const panel = (label, inner, cls = '') => `<div class="cs-panel ${cls}"><div class="cs-fill">${inner}</div><div class="cs-lbl">${label}</div></div>`;

// Notes written by the creation guide: "Personality traits: …", "Ideals: …", "Backstory:\n…"
function parseNotes(text) {
  const out = {traits: '', ideals: '', bonds: '', flaws: '', backstory: '', other: ''};
  const keys = {'personality traits': 'traits', ideals: 'ideals', bonds: 'bonds', flaws: 'flaws', backstory: 'backstory'};
  let cur = 'other';
  for (const line of String(text || '').split('\n')) {
    const m = line.match(/^\s*(personality traits|ideals|bonds|flaws|backstory)\s*:\s*(.*)$/i);
    if (m) { cur = keys[m[1].toLowerCase()]; if (m[2]) out[cur] += (out[cur] ? '\n' : '') + m[2]; continue; }
    if (!line.trim() && cur !== 'backstory' && cur !== 'other') { cur = 'other'; continue; }
    out[cur] += (out[cur] || line.trim() ? (out[cur] ? '\n' : '') + line : '');
  }
  for (const k in out) out[k] = out[k].trim();
  return out;
}

/* ---------- page 1 ---------- */
function page1(c, notes) {
  const ac = Combat.acInfo(c), sp = effSpeed(c), hd = hitDiceGroups(c);
  const abil = ABIL.map(a => `<div class="cs-abil"><div class="cs-lbl">${ABIL_NAME[a]}</div><div class="cs-mod">${fmt(mod(c, a))}</div><div class="cs-score">${num(c.abilities[a])}</div></div>`).join('');
  const saves = ABIL.map(a => `<div class="cs-line">${bubble(c.saves[a] || Feats.saveProf(c, a))}<span class="cs-num">${fmt(saveBonus(c, a))}</span><span>${ABIL_NAME[a]}</span></div>`).join('');
  const skills = SKILLS.map(([k, n, a]) => `<div class="cs-line">${bubble(c.skills[k] > 0, c.skills[k] === 2 ? 'ex' : '')}<span class="cs-num">${fmt(skillBonus(c, k))}</span><span>${n} <small>(${a.slice(0, 1).toUpperCase() + a.slice(1)})</small></span></div>`).join('');
  // Other proficiencies & languages
  const otherProfs = String(c.proficiencies || '').split('\n').filter(l => l.trim() && !/^(Tools( & other)?|Languages):/i.test(l.trim()));
  const profs = [(c.languages || []).length && `<p><b>Languages.</b> ${v(c.languages.join(', '))}</p>`,
    (c.tools || []).length && `<p><b>Tools.</b> ${c.tools.map(t => `${v(t.name)}${t.prof === 2 ? ' (expertise)' : ''} ${fmt(Profs.toolBonus(c, t))}`).join(', ')}</p>`,
    ...otherProfs.map(l => `<p>${v(l)}</p>`)].filter(Boolean).join('');
  // Attacks & spellcasting
  const atkRows = c.attacks.slice(0, 6).map(a => `<tr><td>${v(a.name || 'Attack')}</td><td class="c">${fmt(atkHit(c, a))}</td><td>${v(atkDmg(c, a))} ${v(a.type)}</td></tr>`).join('');
  const blankRows = Array.from({length: Math.max(0, 3 - c.attacks.length)}, () => '<tr><td>&nbsp;</td><td></td><td></td></tr>').join('');
  const cs = ClassRules.casters(c);
  const atkNotes = [...c.attacks.slice(6).map(a => `${v(a.name)} ${fmt(atkHit(c, a))}, ${v(atkDmg(c, a))} ${v(a.type)}`),
    ...cs.map(e => `${v(e.cls)} spells: attack ${fmt(pb(c) + mod(c, e.ability))}, save DC ${8 + pb(c) + mod(c, e.ability)}`)];
  // Equipment (overflow continues in Treasure on page 2)
  const gear = o.inventory ? (c.gear || []).filter(g => !g.stored).map(g => `<p class="cs-item">${num(g.qty) > 1 ? `${num(g.qty)} × ` : ''}${v(g.name)}</p>`).join('') : '';
  const coins = ['cp', 'sp', 'ep', 'gp', 'pp'].map(k => `<div class="cs-coin"><div class="cs-lbl">${k.toUpperCase()}</div><div class="cs-cval">${o.inventory ? blankable(num(c.currency[k]) || '') : ''}</div></div>`).join('');
  // Features & traits: senses, class resources (with use boxes), feats, then the features list
  const s = c.senses || {}, senses = [['Darkvision', s.darkvision], ['Blindsight', s.blindsight], ['Tremorsense', s.tremorsense], ['Truesight', s.truesight]]
    .filter(([, x]) => num(x)).map(([k, x]) => `${k} ${x} ft`).concat(s.notes ? [s.notes] : []);
  const res = ClassActions.list(c).filter(a => a.uses).map(a => `<p class="cs-item"><b>${v(a.name)}</b> ${a.uses === Infinity ? '(unlimited)'
    : a.uses > 10 || a.pool ? `${o.blank ? '____' : a.uses - num(c.resUsed?.[a.key])} / ${a.uses}` : boxes(a.uses, num(c.resUsed?.[a.key]))}${a.reset ? ` <small>${v(a.reset)} rest</small>` : ''}</p>`);
  const d = c.defenses || {}, defs = [['Resistant', d.resist], ['Immune', d.immune], ['Vulnerable', d.vuln]].filter(([, l]) => l?.length).map(([k, l]) => `${k} to ${l.join(', ').toLowerCase()}`);
  const feats = Feats.list(c).map(n => `<p class="cs-item"><b>Feat: ${v(n)}</b></p>`);
  let cls = '';
  const featureItems = [];
  for (const raw of String(c.features || '').split('\n')) {
    const l = raw.trim(); if (!l) continue;
    const head = l.match(/^—\s*(.+?)\s*—$/);
    if (head) { cls = (head[1].match(/^(\w+)/) || [])[1]?.toLowerCase() || ''; featureItems.push(`<p class="cs-item cs-sub">${v(head[1])}</p>`); continue; }
    const item = l.match(/^[•*-]\s*(.+)$/);
    if (!item) { featureItems.push(`<p class="cs-item">${v(l)}</p>`); continue; }
    if (/^Feat:/i.test(item[1])) continue; // listed with the feats
    const label = item[1].replace(/^(Feature|Subclass):\s*/i, ''), name = label.split(/\s*[(—]/)[0].trim();
    const text = o.rules ? featureText(label, cls) : '', note = c.featNotes?.[name];
    featureItems.push(`<p class="cs-item"><b>${v(item[1])}</b>${text ? ` <span class="cs-text">${v(text)}</span>` : ''}${note ? ` <i>${v(note)}</i>` : ''}</p>`);
  }
  const features = [senses.length && `<p class="cs-item"><b>Senses.</b> ${v(senses.join(', '))}</p>`, defs.length && `<p class="cs-item"><b>Defenses.</b> ${v(defs.join('; '))}</p>`,
    ...res, ...feats, ...featureItems].filter(Boolean).join('');
  const hdTotal = hd.map(g => `${g.total}d${g.die}`).join(' + ');
  const hdLeft = o.blank ? '' : hd.map(g => `${g.total - g.used}d${g.die}`).join(' + ');
  const tall = (txt, label) => panel(label, `<div class="cs-pre">${v(txt)}</div>`, 'cs-pers');

  return `<div class="cs-page cs-p1">
    <div class="cs-head">
      <div class="cs-namebox">${field(v(c.name), 'Character name', 'cs-name')}</div>
      <div class="cs-headgrid">
        ${field(v(classLabel(c)), 'Class &amp; level')}${field(v(c.background), 'Background')}${field(v(c.player), 'Player name')}
        ${field(v(c.race), 'Race')}${field(v(c.alignment), 'Alignment')}${field(v(num(c.xp) || ''), 'Experience points')}
      </div>
    </div>
    <div class="cs-body">
      <div class="cs-col cs-col1">
        <div class="cs-c1">
          <div class="cs-abils">${abil}</div>
          <div class="cs-c1r">
            <div class="cs-pill"><div class="cs-pv">${o.blank ? '' : num(c.inspiration) || ''}</div><div class="cs-lbl">Inspiration</div></div>
            <div class="cs-pill"><div class="cs-pv">${fmt(pb(c))}</div><div class="cs-lbl">Proficiency bonus</div></div>
            <div class="cs-panel cs-list"><div>${saves}</div><div class="cs-lbl">Saving throws</div></div>
            <div class="cs-panel cs-list cs-skills"><div>${skills}</div><div class="cs-lbl">Skills</div></div>
          </div>
        </div>
        <div class="cs-pill cs-wide"><div class="cs-pv">${Profs.passive(c, 'perception').v}</div><div class="cs-lbl">Passive wisdom (perception)</div></div>
        ${panel('Other proficiencies &amp; languages', profs, 'cs-grow cs-profs')}
      </div>
      <div class="cs-col cs-col2">
        <div class="cs-trio">
          <div class="cs-ac"><div class="cs-big">${ac.v}</div><div class="cs-lbl">Armor class</div></div>
          <div class="cs-sq"><div class="cs-big">${fmt(initBonus(c))}</div><div class="cs-lbl">Initiative</div></div>
          <div class="cs-sq"><div class="cs-big">${sp.v}</div><div class="cs-lbl">Speed</div></div>
        </div>
        <div class="cs-hpbox">
          <div class="cs-hpmax"><span>Hit point maximum</span><b>${effMaxHp(c)}</b></div>
          <div class="cs-big cs-hpcur">${o.blank ? '' : num(c.hp.current)}</div>
          <div class="cs-lbl">Current hit points</div>
        </div>
        <div class="cs-hpbox cs-temp"><div class="cs-big">${o.blank ? '' : num(c.hp.temp) || ''}</div><div class="cs-lbl">Temporary hit points</div></div>
        <div class="cs-pair">
          <div class="cs-hpbox"><div class="cs-hpmax"><span>Total</span><b class="${hd.length > 1 ? 'long' : ''}">${hdTotal}</b></div><div class="cs-mid ${hd.length > 1 ? 'long' : ''}">${hdLeft}</div><div class="cs-lbl">Hit dice</div></div>
          <div class="cs-hpbox"><div class="cs-ds"><span>Successes</span>${[0, 1, 2].map(i => bubble(!o.blank && i < c.deathSaves.s)).join('')}</div>
            <div class="cs-ds"><span>Failures</span>${[0, 1, 2].map(i => bubble(!o.blank && i < c.deathSaves.f)).join('')}</div><div class="cs-lbl">Death saves</div></div>
        </div>
        <div class="cs-panel cs-attacks"><div class="cs-fill" data-overflow="attacks" data-title="Attacks &amp; spellcasting (continued)">
          <table><tr><th>Name</th><th class="c">Atk bonus</th><th>Damage / type</th></tr>${atkRows}${blankRows}</table>
          ${atkNotes.map(t => `<p class="cs-item">${t}</p>`).join('')}</div><div class="cs-lbl">Attacks &amp; spellcasting</div></div>
        <div class="cs-panel cs-equip cs-grow"><div class="cs-equipin"><div class="cs-coins">${coins}</div><div class="cs-fill" data-overflow="treasure" data-title="More equipment">${gear}</div></div><div class="cs-lbl">Equipment</div></div>
      </div>
      <div class="cs-col cs-col3">
        <div class="cs-persgroup">
          ${tall(notes.traits, 'Personality traits')}${tall(notes.ideals, 'Ideals')}${tall(notes.bonds, 'Bonds')}${tall(notes.flaws, 'Flaws')}
        </div>
        <div class="cs-panel cs-grow cs-features"><div class="cs-fill" data-overflow="additional" data-title="Features &amp; traits (continued)">${features}</div><div class="cs-lbl">Features &amp; traits</div></div>
      </div>
    </div>
  </div>`;
}

/* ---------- page 2 ---------- */
function page2(c, notes) {
  const companions = o.companions ? (c.companions || []).map(x => {
    const s = Companions.stats(c, x);
    return `<p class="cs-item"><b>${v(x.name || s.name)}</b> (${v(s.name)}): AC ${s.ac}, HP ${s.hp}${o.blank ? '' : ` (now ${num(x.hp?.current)})`}, ${v(s.speed)}.
      ${s.attacks.map(a => `${v(a.n)} ${fmt(num(a.hit))}, ${v(a.dmg)} ${v(a.type)}`).join('; ')}${s.traits ? ` <span class="cs-text">${v(s.traits)}</span>` : ''}</p>`;
  }).join('') : '';
  const items = o.inventory ? (c.items || []).map(it => `<p class="cs-item"><b>${v(it.name)}</b>${it.attuned ? ' (attuned)' : ''}${it.max ? ` charges ${boxes(Math.min(it.max, 20), it.max - it.charges)}${it.recharge ? ` <small>regains ${v(it.recharge)} at dawn</small>` : ''}` : ''}</p>`).join('') : '';
  const stored = o.inventory ? (c.gear || []).filter(g => g.stored).map(g => `<p class="cs-item">${num(g.qty) > 1 ? `${num(g.qty)} × ` : ''}${v(g.name)} <small>(stored)</small></p>`).join('') : '';
  const st = Inventory.status(c);
  const backstory = o.notes ? [notes.backstory, notes.other].filter(Boolean).join('\n\n') : '';
  const blankField = label => field('', label);
  return `<div class="cs-page cs-p2">
    <div class="cs-head">
      <div class="cs-namebox">${field(v(c.name), 'Character name', 'cs-name')}</div>
      <div class="cs-headgrid">${['Age', 'Height', 'Weight', 'Eyes', 'Skin', 'Hair'].map(blankField).join('')}</div>
    </div>
    <div class="cs-body cs-body2">
      <div class="cs-col">
        ${panel('Character appearance', '', 'cs-appear')}
        ${panel('Character backstory', `<div class="cs-pre">${v(backstory)}</div>`, 'cs-grow')}
      </div>
      <div class="cs-col cs-col23">
        ${panel('Allies &amp; organizations', '', 'cs-allies')}
        ${panel('Additional features &amp; traits', `<div data-overflow-target="attacks"></div><div data-overflow-target="additional"></div>${companions ? `<p class="cs-item cs-sub">Companions</p>${companions}` : ''}`, 'cs-grow cs-add')}
        ${panel('Treasure', `${items}<div data-overflow-target="treasure"></div>${stored}${o.inventory && c.inventory?.trim() ? `<div class="cs-pre">${v(c.inventory)}</div>` : ''}
          ${o.inventory ? `<p class="cs-item"><small>Carrying ${st.w} / ${st.cap} lb</small></p>` : ''}`, 'cs-treasure')}
      </div>
    </div>
  </div>`;
}

/* ---------- page 3: spellcasting ---------- */
const LINES = [8, 12, 13, 13, 13, 9, 9, 9, 7, 7]; // lines per spell level on the standard sheet
function page3(c) {
  const cs = ClassRules.casters(c), pact = ClassRules.pact(c);
  const always = ClassRules.alwaysSpells(c).filter(a => !c.spellbook.some(s => s.name === a.name)).map(a => ({...a, always: true}));
  const all = [...c.spellbook, ...always,
    ...MagicItems.spells(c).map(s => ({name: s.name, level: RULES.spells.find(x => x.name === s.name)?.level ?? 0, note: s.item})),
    ...(c.extraSpells || []).map(s => ({name: s.name, level: RULES.spells.find(x => x.name === s.name)?.level ?? 0, note: s.from}))];
  if (!all.length && !cs.length) return '';
  const multi = cs.length > 1;
  const block = lv => {
    const list = all.filter(s => s.level === lv).sort((a, b) => a.name.localeCompare(b.name));
    const slot = c.spell.slots[lv - 1], pactHere = pact?.count && pact.level === lv;
    const total = lv ? num(slot?.max) + (pactHere ? pact.count : 0) : '';
    const used = lv && !o.blank ? num(slot?.used) + (pactHere ? num(c.spell.pactUsed) : 0) : '';
    const lines = list.map(s => `<div class="cs-sline">${lv ? bubble(s.prepared || s.always, s.always ? 'ex' : '') : ''}<span>${v(s.name)}${multi && s.cls ? ` <small>${v(s.cls)}</small>` : ''}${s.note ? ` <small>(${v(s.note)})</small>` : ''}</span></div>`);
    while (lines.length < LINES[lv]) lines.push(`<div class="cs-sline">${lv ? bubble(false) : ''}<span></span></div>`);
    return `<div class="cs-lvl"><div class="cs-lvlhead"><div class="cs-lvlnum">${lv}</div>
        ${lv ? `<div class="cs-slots"><div><div class="cs-sv">${total || ''}</div><div class="cs-lbl">Slots total</div></div><div><div class="cs-sv">${used || ''}</div><div class="cs-lbl">Slots expended</div></div></div>`
          : '<div class="cs-cantrip">Cantrips</div>'}</div>
      <div class="cs-slines">${lines.join('')}</div></div>`;
  };
  const head = cs.length ? cs : (c.spell.ability !== 'none' ? [{cls: '', ability: c.spell.ability}] : []);
  return `<div class="cs-page cs-p3">
    <div class="cs-head">
      <div class="cs-namebox">${field(v(head.map(e => e.cls).filter(Boolean).join(' / ') || '—'), 'Spellcasting class', 'cs-name')}</div>
      <div class="cs-headgrid cs-spellhead">
        ${field(head.map(e => e.ability.toUpperCase()).join(' / '), 'Spellcasting ability')}
        ${field(head.map(e => 8 + pb(c) + mod(c, e.ability)).join(' / '), 'Spell save DC')}
        ${field(head.map(e => fmt(pb(c) + mod(c, e.ability))).join(' / '), 'Spell attack bonus')}
      </div>
    </div>
    <div class="cs-spellcols">
      <div class="cs-col">${block(0)}${block(1)}</div>
      <div class="cs-col">${block(2)}${block(3)}${block(4)}${block(5)}</div>
      <div class="cs-col">${block(6)}${block(7)}${block(8)}${block(9)}</div>
    </div>
    <div class="cs-legend">● prepared &nbsp; ◉ always prepared (subclass) &nbsp; items and race / feat spells are noted in brackets</div>
  </div>`;
}

/* ---------- fitting: move what doesn't fit on page 1 to page 2 ---------- */
const SLACK = 8; // px kept free at the bottom of a box, so small layout differences between measuring and printing never clip text
// Does the box's content reach into the bottom margin? (scrollHeight can't tell: it's never less than the box's height)
const over = box => { const last = box.lastElementChild; return !!last && last.getBoundingClientRect().bottom > box.getBoundingClientRect().top + box.clientHeight - SLACK; };
function fit(root) {
  for (const box of root.querySelectorAll('[data-overflow]')) {
    const target = root.querySelector(`[data-overflow-target="${box.dataset.overflow}"]`);
    const moved = [];
    while (over(box) && box.lastElementChild && box.lastElementChild.matches('.cs-item')) moved.unshift(box.lastElementChild), box.lastElementChild.remove();
    if (moved.length && target) {
      box.insertAdjacentHTML('beforeend', '<p class="cs-item cs-more">(continued on page 2)</p>');
      const more = box.lastElementChild;
      while (over(box) && more.previousElementSibling?.matches('.cs-item')) moved.unshift(more.previousElementSibling), more.previousElementSibling.remove();
      target.insertAdjacentHTML('beforeend', `<p class="cs-item cs-sub">${box.dataset.title || 'Continued'}</p>`);
      moved.forEach(n => target.appendChild(n));
    }
  }
}

// Build the pages into `el`. Measures in a hidden-but-laid-out copy so overflow can be moved.
function build(c, opts, el) {
  o = opts;
  const notes = parseNotes(c.notes);
  const host = document.createElement('div');
  host.className = 'cs cs-measure';
  host.innerHTML = page1(c, notes) + page2(c, notes) + (opts.spells ? page3(c) : '');
  document.documentElement.appendChild(host); // outside <body>: print / preview styles hide everything in it but the sheet
  try { fit(host); } finally { host.remove(); }
  host.classList.remove('cs-measure');
  el.innerHTML = '';
  el.appendChild(host);
}

return {build, parseNotes};
})();
