/* Printable character sheet, shown only when printing (@media print in wizard.css). "Save as PDF" / "Microsoft
   Print to PDF" in the print dialog makes a PDF. Two layouts: "classic" (the familiar 5e sheet, print-classic.js) and
   "compact" (below; page 1: stats, combat, features; page 2: spells, inventory, companions, notes).
   The 🖨 button opens options and a preview; Ctrl+P prints with the last options.
   Uses ClassRules, Combat, Inventory, Profs, Feats, Companions, ClassActions and globals from index.html. */
const PrintSheet = (() => {
let opts = {layout: 'classic', spells: true, inventory: true, companions: true, notes: true, rules: false, blank: false};
try { Object.assign(opts, JSON.parse(localStorage.getItem('printOpts') || '{}')); } catch {}
const box = (n, used = 0) => Array.from({length: n}, (_, i) => !opts.blank && i < used ? '■' : '☐').join('');
const val = v => opts.blank ? '' : esc(v);
const sec = (title, inner, cls = '') => inner ? `<section class="ps-sec ${cls}"><h4>${title}</h4>${inner}</section>` : '';

function page1(c) {
  const ac = Combat.acInfo(c), sp = effSpeed(c);
  const abil = ABIL.map(a => `<div class="ps-abil"><span>${a.toUpperCase()}</span><b>${fmt(mod(c, a))}</b><small>${num(c.abilities[a])}</small></div>`).join('');
  const saves = ABIL.map(a => `<div class="ps-row"><span>${c.saves[a] || Feats.saveProf(c, a) ? '●' : '○'} ${ABIL_NAME[a]}</span><b>${fmt(saveBonus(c, a))}</b></div>`).join('');
  const skills = SKILLS.map(([k, n, a]) => `<div class="ps-row"><span>${['○', '●', '◆'][c.skills[k]] || '○'} ${n} <small>${a.toUpperCase()}</small></span><b>${fmt(skillBonus(c, k))}</b></div>`).join('');
  const passives = [['perception', 'Perception'], ['investigation', 'Investigation'], ['insight', 'Insight']].map(([k, l]) => `<div class="ps-row"><span>Passive ${l}</span><b>${Profs.passive(c, k).v}</b></div>`).join('');
  const hd = hitDiceGroups(c).map(g => `d${g.die}: ${g.total} ${box(g.total, g.used)}`).join('<br>');
  const attacks = c.attacks.length ? `<table class="ps-tbl"><tr><th>Attack</th><th>Hit</th><th>Damage</th></tr>${c.attacks.map(a => `<tr><td>${esc(a.name || 'Attack')}</td><td>${fmt(atkHit(c, a))}</td><td>${esc(atkDmg(c, a))} ${esc(a.type)}</td></tr>`).join('')}</table>` : '';
  const res = ClassActions.list(c).filter(a => a.uses).map(a => `<div class="ps-row"><span>${esc(a.name)} <small>${a.reset ? `↻ ${esc(a.reset)}` : ''}</small></span><span>${a.uses === Infinity ? '∞' : a.uses > 10 || a.pool ? `${opts.blank ? '___' : a.uses - num(c.resUsed?.[a.key])} / ${a.uses}` : box(a.uses, num(c.resUsed?.[a.key]))}</span></div>`).join('');
  const d = c.defenses || {}, defs = [['Resist', d.resist], ['Immune', d.immune], ['Vulnerable', d.vuln]].filter(([, l]) => l?.length).map(([k, l]) => `${k}: ${l.join(', ')}`).join(' · ');
  const s = c.senses || {}, senses = [['Darkvision', s.darkvision], ['Blindsight', s.blindsight], ['Tremorsense', s.tremorsense], ['Truesight', s.truesight]].filter(([, v]) => num(v)).map(([k, v]) => `${k} ${v} ft`).concat(s.notes ? [s.notes] : []).join(' · ');
  const feats = Feats.list(c).map(n => `<li>${esc(n)}</li>`).join('');
  // Features: section headings and bullet names, optionally with SRD text
  let feat = '', cls = '';
  for (const raw of String(c.features || '').split('\n')) {
    const l = raw.trim(); if (!l) continue;
    const head = l.match(/^—\s*(.+?)\s*—$/);
    if (head) { cls = (head[1].match(/^(\w+)/) || [])[1]?.toLowerCase() || ''; feat += `<div class="ps-sub">${esc(head[1])}</div>`; continue; }
    const item = l.match(/^[•*-]\s*(.+)$/);
    if (!item) { feat += `<div>${esc(l)}</div>`; continue; }
    const label = item[1].replace(/^(Feature|Feat|Subclass):\s*/i, ''), name = label.split(/\s*[(—]/)[0].trim();
    const text = opts.rules ? featureText(label, cls) : '', note = c.featNotes?.[name];
    feat += `<div class="ps-feat"><b>${esc(item[1])}</b>${text ? `<div class="ps-text">${esc(text)}</div>` : ''}${note ? `<div class="ps-note">${esc(note)}</div>` : ''}</div>`;
  }
  // Proficiency text without the tool / language lines (listed above it)
  const otherProfs = String(c.proficiencies || '').split('\n').filter(l => !/^(Tools( & other)?|Languages):/i.test(l.trim())).join('\n');
  const tools = (c.tools || []).map(t => `${t.prof === 2 ? '◆' : '●'} ${esc(t.name)} ${fmt(Profs.toolBonus(c, t))}`).join(' · ');
  return `<div class="ps-page">
    <div class="ps-head"><h1>${esc(c.name)}</h1>
      <div>${esc(classLabel(c) || 'No class')} · ${esc(c.race || '—')} · ${esc(c.background || '—')}${c.alignment ? ` · ${esc(c.alignment)}` : ''}</div>
      <div class="ps-small">Level ${c.level} · XP ${num(c.xp)} · Proficiency ${fmt(pb(c))} · Inspiration ${opts.blank ? '___' : num(c.inspiration)}${c.player ? ` · Player: ${esc(c.player)}` : ''}</div></div>
    <div class="ps-cols">
      <div>${sec('Abilities', `<div class="ps-abils">${abil}</div>`)}${sec('Saving throws', saves)}${sec('Skills', skills + `<div class="ps-small">○ none ● proficient ◆ expertise${c.jack ? ' · Jack of All Trades' : ''}</div>`)}${sec('Passives', passives)}</div>
      <div>
        <div class="ps-boxes"><div><span>AC</span><b>${ac.v}</b></div><div><span>Initiative</span><b>${fmt(initBonus(c))}</b></div><div><span>Speed</span><b>${sp.v} ft</b></div></div>
        ${sec('Hit points', `<div class="ps-hp"><div><span>Max</span><b>${effMaxHp(c)}</b></div><div><span>Current</span><b>${val(c.hp.current)}</b></div><div><span>Temp</span><b>${val(num(c.hp.temp) || '')}</b></div></div>
          <div class="ps-small">Hit dice: ${hd}</div><div class="ps-small">Death saves: successes ${box(3, opts.blank ? 0 : c.deathSaves.s)} failures ${box(3, opts.blank ? 0 : c.deathSaves.f)}</div>${defs ? `<div class="ps-small">${esc(defs)}</div>` : ''}`)}
        ${sec('Attacks', attacks)}
        ${sec('Class resources', res)}
        ${sec('Senses', senses ? esc(senses) : '')}
        ${sec('Proficiencies', `${tools ? `<div><b>Tools:</b> ${tools}</div>` : ''}${(c.languages || []).length ? `<div><b>Languages:</b> ${esc(c.languages.join(', '))}</div>` : ''}<div class="ps-pre">${esc(otherProfs)}</div>`)}
      </div>
      <div>${sec('Feats', feats ? `<ul>${feats}</ul>` : '')}${sec('Features &amp; traits', feat)}</div>
    </div></div>`;
}

function page2(c) {
  const out = [];
  if (opts.spells) {
    const cs = ClassRules.casters(c), pact = ClassRules.pact(c);
    const always = ClassRules.alwaysSpells(c).filter(a => !c.spellbook.some(s => s.name === a.name)).map(a => ({...a, always: true}));
    const list = [...c.spellbook, ...always, ...MagicItems.spells(c).map(s => ({name: s.name, level: RULES.spells.find(x => x.name === s.name)?.level ?? 0, item: s.item})),
      ...(c.extraSpells || []).map(s => ({name: s.name, level: RULES.spells.find(x => x.name === s.name)?.level ?? 0, innate: s.from}))]
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    if (list.length || cs.length) {
      const head = cs.length ? cs.map(e => `<b>${esc(e.cls)}</b> ${e.ability.toUpperCase()} · save DC ${8 + pb(c) + mod(c, e.ability)} · attack ${fmt(pb(c) + mod(c, e.ability))}`).join('<br>')
        : c.spell.ability !== 'none' ? `${c.spell.ability.toUpperCase()} · save DC ${8 + pb(c) + mod(c, c.spell.ability)} · attack ${fmt(pb(c) + mod(c, c.spell.ability))}` : '';
      const slots = c.spell.slots.map((s, i) => num(s.max) ? `${Rules.ordinal(i + 1)}: ${box(num(s.max), num(s.used))}` : '').filter(Boolean).concat(pact?.count ? [`Pact (${Rules.ordinal(pact.level)}): ${box(pact.count, num(c.spell.pactUsed))}`] : []).join(' &nbsp; ');
      const row = s => { const r = RULES.spells.find(x => x.name === s.name) || {};
        const mark = s.always ? '★' : s.item ? '◈' : s.innate ? '✧' : !s.level ? '✦' : s.prepared ? '●' : '○';
        return `<tr><td>${mark} ${esc(s.name)}${s.item ? ` <small>(${esc(s.item)})</small>` : ''}</td><td>${esc(r.time || '')}</td><td>${esc(r.range || '')}</td><td>${esc(r.duration || '')}</td><td>${esc(r.components || '')}</td></tr>`; };
      let lv = -1, rows = '';
      for (const s of list) { if (s.level !== lv) { lv = s.level; rows += `<tr class="ps-lv"><td colspan="5">${lv ? Rules.ordinal(lv) + ' level' : 'Cantrips'}</td></tr>`; } rows += row(s); }
      out.push(sec('Spellcasting', `<div>${head}</div>${slots ? `<div class="ps-small">Slots: ${slots}</div>` : ''}
        <table class="ps-tbl ps-spells"><tr><th>Spell</th><th>Time</th><th>Range</th><th>Duration</th><th>Comp.</th></tr>${rows}</table>
        <div class="ps-small">● prepared ○ not prepared ✦ cantrip / always known ★ always prepared ◈ from an item ✧ race / feat</div>`, 'ps-wide'));
    }
  }
  if (opts.inventory) {
    const g = c.gear || [], st = Inventory.status(c);
    const coins = ['cp', 'sp', 'ep', 'gp', 'pp'].map(k => `${k.toUpperCase()} ${val(num(c.currency[k]))}`).join(' · ');
    const items = (c.items || []).map(it => `<div>${esc(it.name)}${it.attuned ? ' (attuned)' : ''}${it.max ? ` · charges ${box(Math.min(it.max, 20), it.max - it.charges)}${it.recharge ? ` ↻ ${esc(it.recharge)}` : ''}` : ''}</div>`).join('');
    out.push(sec('Inventory', `${g.length ? `<table class="ps-tbl"><tr><th>Item</th><th>Qty</th><th>lb</th></tr>${g.map(x => `<tr><td>${esc(x.name)}${x.stored ? ' <small>(stored)</small>' : ''}</td><td>${num(x.qty)}</td><td>${Math.round(num(x.qty) * num(x.wt) * 100) / 100}</td></tr>`).join('')}</table>` : ''}
      <div class="ps-small">Carrying ${st.w} / ${st.cap} lb${st.label ? ` — ${esc(st.label)}` : ''}</div><div><b>Coins:</b> ${coins}</div>
      ${items ? `<div class="ps-sub">Magic items</div>${items}` : ''}${c.inventory ? `<div class="ps-pre">${esc(c.inventory)}</div>` : ''}`));
  }
  if (opts.companions && (c.companions || []).length) {
    out.push(sec('Companions', c.companions.map(x => { const s = Companions.stats(c, x);
      return `<div class="ps-feat"><b>${esc(x.name || s.name)}</b> AC ${s.ac} · HP ${s.hp} (now ${val(num(x.hp?.current))}) · ${esc(s.speed)}
        <div class="ps-small">${ABIL.map((a, i) => `${a.toUpperCase()} ${s.abil[i]}`).join(' ')}</div>
        ${s.attacks.map(a => `<div>${esc(a.n)} ${fmt(num(a.hit))}, ${esc(a.dmg)} ${esc(a.type)}${a.extra ? ` (${esc(a.extra)})` : ''}</div>`).join('')}
        ${s.traits ? `<div class="ps-text">${esc(s.traits)}</div>` : ''}</div>`; }).join('')));
  }
  if (opts.notes && c.notes?.trim()) out.push(sec('Notes', `<div class="ps-pre">${esc(c.notes)}</div>`, 'ps-wide'));
  return out.length ? `<div class="ps-page ps-p2">${out.join('')}</div>` : '';
}

// Build the printable sheet for the current character
function build() {
  const c = cur(), el = document.getElementById('printSheet');
  if (!c || !el) return;
  if (opts.layout !== 'compact') return PrintClassic.build(c, opts, el);
  el.innerHTML = page1(c) + page2(c) + `<div class="ps-foot">D&amp;D 5e Tracker · ${esc(new Date().toLocaleDateString())}</div>`;
}

/* ---------- options dialog with preview ---------- */
function open() {
  const c = cur(); if (!c) return;
  let m = document.getElementById('printModal');
  if (!m) {
    document.body.insertAdjacentHTML('beforeend', '<div id="printModal"><div class="pm-box"></div></div>');
    m = document.getElementById('printModal');
    m.addEventListener('click', e => {
      if (e.target === m) return close();
      const b = e.target.closest('[data-p]'); if (!b) return;
      if (b.dataset.p === 'close') close();
      if (b.dataset.p === 'print') { close(); window.print(); }
      if (b.dataset.p === 'preview') { close(); preview(true); }
    });
    m.addEventListener('change', e => {
      const k = e.target.dataset.po; if (!k) return;
      opts[k] = e.target.type === 'radio' ? e.target.value : e.target.checked;
      try { localStorage.setItem('printOpts', JSON.stringify(opts)); } catch {}
    });
  }
  const chk = (k, l) => `<label class="hb-check"><input type="checkbox" data-po="${k}" ${opts[k] ? 'checked' : ''}> ${l}</label>`;
  const lay = (v, l, hint) => `<label class="hb-check"><input type="radio" name="pmLayout" data-po="layout" value="${v}" ${opts.layout === v ? 'checked' : ''}> <span><b>${l}</b> <span class="hint">${hint}</span></span></label>`;
  m.querySelector('.pm-box').innerHTML = `<h3>Print ${esc(c.name)}</h3>
    <div class="pm-layouts">${lay('classic', 'Classic character sheet', 'the familiar 5e layout: stats page, details page, spells page')}
      ${lay('compact', 'Compact', 'two pages with everything listed, including spell ranges and durations')}</div>
    ${chk('spells', 'Spells')}${chk('inventory', 'Inventory &amp; coins')}${chk('companions', 'Companions')}${chk('notes', 'Notes')}
    ${chk('rules', 'Include SRD rules text for features (longer)')}${chk('blank', 'Leave HP, coins and used boxes blank (fill in with a pencil)')}
    <p class="hint">To make a PDF, pick <b>Save as PDF</b> or <b>Microsoft Print to PDF</b> as the printer. Turn off "Headers and footers" in the print dialog's settings for a cleaner page.</p>
    <div class="wbtns"><button data-p="close">Cancel</button><button data-p="preview">👁 Preview</button><button class="primary" data-p="print">🖨 Print / PDF</button></div>`;
  m.classList.add('open');
}
const close = () => document.getElementById('printModal')?.classList.remove('open');
// On-screen preview of the printed pages
function preview(on) {
  build();
  document.body.classList.toggle('print-preview', on);
  let bar = document.getElementById('printBar');
  if (on && !bar) {
    document.body.insertAdjacentHTML('beforeend', '<div id="printBar"><b>Print preview</b><span class="spacer"></span><button class="primary" id="pbPrint">🖨 Print / PDF</button><button id="pbClose">✕ Close</button></div>');
    document.getElementById('pbPrint').onclick = () => window.print();
    document.getElementById('pbClose').onclick = () => preview(false);
  }
  if (!on) bar?.remove();
}
// Ctrl+P or the browser menu prints the clean sheet too
window.addEventListener('beforeprint', build);

return {open, build, preview};
})();
