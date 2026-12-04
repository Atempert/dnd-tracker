/* Level-up guide. Walks through gaining a level (in an existing class or a new one for multiclassing):
   hit points, subclass, ability score improvement or feat, new features, expertise and spells.
   Every choice is previewed on the sheet as it's made; Cancel puts the character back as it was.
   Uses ClassRules, Rules, RULES and globals from index.html. */
const LevelUp = (() => {
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ALL_SKILLS = SKILLS.map(s => s[0]);
let d = null, panel = null, busy = false;

/* ---------- draft ---------- */
function fresh(c) {
  return {charId: c.id, snap: JSON.stringify(c), step: 0, cls: '', isNew: false, override: false,
    hpMode: 'avg', hpRoll: null, subclass: '', option: '', hb: false, hbFeat: false, asiMode: 'asi', asi: {}, feat: '', featAsi: '', q: '',
    expertise: [], mcSkill: '', cantrips: [], spells: [], swapOut: '', prep: null}; // prep: prepared spells (prepared casters), null until the step is shown
}
const target = () => state.characters.find(x => x.id === d.charId);
const before = () => JSON.parse(d.snap);
const entryBefore = () => before().classes.find(k => k.name === d.cls);
const newClassLevel = () => d.isNew ? 1 : num(entryBefore()?.level) + 1;
const newTotal = () => num(before().level) + 1;
const hd = () => d.isNew ? ClassRules.HD[d.cls] || 8 : num(entryBefore()?.hd) || 8;
const kr = () => RULES.classes[d.cls];
const subclassName = () => d.subclass || entryBefore()?.subclass || '';
const needsSubclass = () => kr() && !entryBefore()?.subclass && newClassLevel() >= kr().subclassLevel;
const isAsiLevel = () => !!d.cls && ClassRules.asiLevels(d.cls).includes(newClassLevel());
const featRec = () => RULES.feats.find(f => f.name === d.feat);
const newFeatures = () => {
  if (!d.cls) return [];
  const lv = newClassLevel(), late = d.subclass && !entryBefore()?.subclass; // subclass chosen this level: include anything from earlier levels
  const sub = late ? Array.from({length: lv}, (_, i) => ClassRules.subclassFeatures(d.cls, subclassName(), i + 1)).flat() : ClassRules.subclassFeatures(d.cls, subclassName(), lv);
  return [...ClassRules.features(d.cls, lv), ...sub];
};
const needsExpertise = () => newFeatures().some(f => /^Expertise/i.test(f)) && (newClassLevel() > 1 || d.isNew); // level 1 of a first class is done in the creation guide
const mcSkillType = () => d.isNew ? ClassRules.MC_SKILL[d.cls] : null;
// Bard Magical Secrets (10, 14, 18) and College of Lore's Additional Magical Secrets (6): two picks may come from any class
const magicalSecrets = () => d.cls === 'Bard' && ([10, 14, 18].includes(newClassLevel()) || (/^Lore$/i.test(subclassName()) && newClassLevel() === 6));
const offList = name => { const e = spellNeeds()?.e; return !!e && !ClassRules.spellList(e).some(s => s.name === name); };
// Class options gained this level (new invocations, maneuvers, metamagic, fighting style...)
function choiceNeeds() {
  const t = target(); if (!t || !d.cls) return [];
  return Extras.TYPES.map(x => ({...x, need: x.count(t) - Extras.chosen(before(), x.key).length})).filter(x => x.need > 0);
}

// Ability scores after this level's improvement
function abilitiesAfter() {
  const a = {...before().abilities};
  if (d.asiMode === 'asi') Object.entries(d.asi).forEach(([k, v]) => a[k] = Math.min(20, num(a[k]) + v));
  else if (featRec() && d.featAsi) a[d.featAsi] = Math.min(20, num(a[d.featAsi]) + 1);
  if (d.cls === 'Barbarian' && newClassLevel() === 20) { a.str = Math.min(24, num(a.str) + 4); a.con = Math.min(24, num(a.con) + 4); } // Primal Champion
  return a;
}
const conMod = a => Math.floor((num(a.con) - 10) / 2);
function hpGain() {
  const die = d.hpMode === 'roll' && d.hpRoll ? d.hpRoll : Math.floor(hd() / 2) + 1;
  const after = conMod(abilitiesAfter()), was = conMod(before().abilities);
  // A higher CON modifier also raises HP for every level you already had
  const b = before(), takingTough = d.asiMode === 'feat' && d.feat === 'Tough' && !Extras.hasFeat(b, 'Tough');
  const draconic = d.cls === 'Sorcerer' && subclassName() === 'Draconic Bloodline' ? 1 : 0;
  // Hill Dwarf / Tough add HP every level; Tough taken now also counts every earlier level
  return Math.max(1, die + after) + (after - was) * num(b.level) + Extras.hpPerLevel(b) + (takingTough ? 2 * newTotal() : 0) + draconic;
}

// Spellcasting entry for the levelled class, after the level is applied
const casterAfter = () => ClassRules.casters(target()).find(e => e.cls === d.cls);
function spellNeeds() {
  const e = casterAfter(); if (!e || !e.active) return null;
  const was = before().spellbook.filter(s => (s.cls || before().cls) === d.cls);
  const cantrips = Math.max(0, ClassRules.cantripsKnown(e) - was.filter(s => !s.level).length);
  let spells = 0;
  if (e.mode === 'known') spells = Math.max(0, ClassRules.spellsKnown(e) - was.filter(s => s.level).length);
  if (e.mode === 'book') spells = d.isNew ? 6 : 2;
  return {e, cantrips, spells, max: ClassRules.maxSpellLevel(e), known: was.filter(s => s.level), prep: e.mode === 'prepared'};
}

/* ---------- applying the draft to the character ---------- */
// Starts from the snapshot taken when the guide opened, but keeps the save revision the server has now
// (the live preview saves as you go; an old revision would be refused as a stale copy)
function restore(c) {
  const rev = c.rev;
  Object.keys(c).forEach(k => delete c[k]);
  Object.assign(c, before(), rev !== undefined ? {rev} : {});
}
function apply(c) {
  restore(c);
  const b = before();
  if (!d.cls) return;
  const lvl = newClassLevel();
  // class level
  if (d.isNew) {
    const blank = c.classes.findIndex(k => !k.name);
    const row = {name: d.cls, subclass: '', level: 1, hd: hd()};
    if (blank >= 0 && c.classes.length === 1) c.classes[blank] = row; else c.classes.push(row);
  } else c.classes.find(k => k.name === d.cls).level = lvl;
  const row = c.classes.find(k => k.name === d.cls);
  if (d.subclass) row.subclass = d.subclass;
  if (d.option) row.option = d.option;
  syncClasses(c);
  // ability scores, then hit points
  c.abilities = abilitiesAfter();
  const gain = hpGain();
  c.hp.max = num(c.hp.max) + gain; c.hp.current = num(c.hp.current) + gain;
  // feats and class option picks
  if (d.asiMode === 'feat' && featRec()) c.feats = [...(c.feats || []), d.feat];
  if (d.asiMode === 'feat' && d.feat === 'Resilient' && d.featAsi) (c.featOpts ||= {}).resilient = d.featAsi; // save proficiency (feats.js)
  c.choices = {...(c.choices || {})};
  Object.entries(d.picks || {}).forEach(([k, v]) => { c.choices[k] = [...(c.choices[k] || []), ...v]; });
  // skills
  if (d.mcSkill) c.skills[d.mcSkill] = Math.max(c.skills[d.mcSkill], 1);
  d.expertise.forEach(s => c.skills[s] = 2);
  // proficiencies from multiclassing
  if (d.isNew && b.cls) c.proficiencies = [c.proficiencies, `From multiclassing into ${d.cls}: ${ClassRules.MC_PROF[d.cls]}`].filter(Boolean).join('\n');
  // spells
  const sn = spellNeeds();
  if (sn) {
    if (d.swapOut) c.spellbook = c.spellbook.filter(s => !(s.name === d.swapOut && (s.cls || c.cls) === d.cls));
    d.cantrips.forEach(n => c.spellbook.push({name: n, level: 0, cls: d.cls, prepared: false}));
    d.spells.forEach(n => c.spellbook.push({name: n, level: Rules.spellByName(n)?.level || 1, cls: d.cls, prepared: sn.e.mode === 'prepared'}));
    // Prepared casters: their list holds what's prepared, so it's replaced by the picks from the Spells step
    if (sn.prep && d.prep) {
      c.spellbook = c.spellbook.filter(s => !((s.cls || c.cls) === d.cls && s.level));
      d.prep.forEach(n => c.spellbook.push({name: n, level: Rules.spellByName(n)?.level || 1, cls: d.cls, prepared: true}));
    }
  }
  if (ClassRules.casters(c).length) {
    const s = ClassRules.slots(c);
    c.spell.slots.forEach((x, i) => { x.max = s[i] || 0; x.used = Math.min(x.used, x.max); });
    const p = ClassRules.pact(c); if (p) c.spell.pactUsed = Math.min(num(c.spell.pactUsed), p.count);
  }
  // features
  const lines = newFeatures().filter(f => f !== 'Ability Score Improvement'); // replaced by the detailed line below
  if (d.subclass) lines.unshift(`Subclass: ${d.subclass}`);
  if (d.asiMode === 'feat' && featRec()) lines.push(`Feat: ${d.feat}${d.featAsi ? ` (+1 ${d.featAsi.toUpperCase()})` : ''}${featRec().homebrew && featRec().desc ? ` — ${featRec().desc}` : ''}`);
  else if (Object.keys(d.asi).length) lines.push(`Ability Score Improvement: ${Object.entries(d.asi).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(', ')}`);
  if (lines.length) c.features = [c.features, `— Level ${c.level}: ${d.cls} ${lvl} —\n${lines.map(t => '• ' + t).join('\n')}`].filter(Boolean).join('\n\n');
}

function commit() {
  const c = target(); if (!c) return;
  const key = el => el.dataset.bind ? 'b:' + el.dataset.bind : `d:${el.dataset.d}:${el.dataset.k ?? ''}`;
  const val = el => el.dataset.bind ? (el.type === 'checkbox' ? el.checked : el.value) : el.textContent + el.style.width;
  const was = new Map([...sheet.querySelectorAll('[data-bind],[data-d]')].map(el => [key(el), val(el)]));
  apply(c); save(c);
  renderCharSelect(); renderSheet();
  let first = null;
  sheet.querySelectorAll('[data-bind],[data-d]').forEach(el => {
    if (was.has(key(el)) && was.get(key(el)) === val(el)) return;
    const box = el.closest('.abil,.stat,.row,.slot,.f,.classrow,.hdrow') || el;
    box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
    first ??= box;
  });
  if (first && !panel.contains(document.activeElement)) first.scrollIntoView({block: 'nearest', behavior: 'smooth'});
}

/* ---------- steps ---------- */
const chip = (act, v, label, on, disabled) => `<button class="wchip ${on ? 'on' : ''}" data-l="${act}" data-v="${esc(v)}" ${disabled ? 'disabled' : ''}>${esc(label)}</button>`;
const tag = s => `<span class="src" title="${esc(s)}">${esc(Rules.abbr(s))}</span>`;

const STEPS = {
  cls: {title: 'Class', render: () => {
    const b = before(), have = ClassRules.classes(b);
    const others = Object.keys(ClassRules.HD).filter(k => !have.some(x => x.name === k));
    const card = k => {
      const ok = !have.length || ClassRules.canMulticlass(b, k).ok;
      return `<button class="wcard ${d.isNew && d.cls === k ? 'on' : ''} ${ok ? '' : 'dim'}" data-l="newcls" data-v="${esc(k)}">
        <b>${esc(k)} 1</b><span class="sub">d${ClassRules.HD[k]}${RULES.classes[k]?.homebrew ? '' : ` · needs ${ClassRules.reqText(k)}`}</span>
        <span class="blurb">${RULES.classes[k]?.homebrew ? esc(RULES.classes[k].desc || 'Homebrew class') : ok ? 'Requirements met' : '⚠ Requirements not met'}</span></button>`;
    };
    const hbOthers = others.filter(k => RULES.classes[k]?.homebrew);
    const chk = d.isNew && d.cls ? ClassRules.canMulticlass(b, d.cls) : null;
    return `<h2>Level ${newTotal()}!</h2>
      <p class="lead">${esc(b.name)} goes from character level ${b.level} to ${newTotal()}. Which class gets the new level?</p>
      ${have.length ? `<div class="wcards">${have.map(k => `<button class="wcard ${!d.isNew && d.cls === k.name ? 'on' : ''}" data-l="cls" data-v="${esc(k.name)}">
        <b>${esc(k.name)} ${k.level} → ${k.level + 1}</b><span class="sub">${esc(k.subclass || 'No subclass yet')} · d${k.hd}</span>
        <span class="blurb">${esc(ClassRules.features(k.name, k.level + 1).join(', ') || 'Class features continue')}</span></button>`).join('')}</div>` : ''}
      <h4>${have.length ? 'Or multiclass into a new class' : 'Pick a class'}</h4>
      <div class="wcards">${others.filter(k => !RULES.classes[k]?.homebrew).map(card).join('')}</div>
      ${hbOthers.length ? `<h4>🧪 Homebrew classes</h4><div class="wcards">${hbOthers.map(card).join('')}</div>` : ''}
      ${d.isNew && d.cls && have.length ? `<div class="wdetail"><b>Multiclassing into ${esc(d.cls)}</b>
        <div><b>You gain:</b> ${esc(ClassRules.MC_PROF[d.cls] || 'Whatever your DM decides for this homebrew class')}</div>
        <div class="hint">You don't get the ${esc(d.cls)}'s saving throws or full starting proficiencies, only those listed above.</div>
        ${chk.ok ? '<div style="margin-top:6px;color:var(--good)">✓ You meet the requirements (13+ in the needed abilities for every class you have).</div>'
          : `<div class="wwarn">⚠ ${chk.missing.map(esc).join('; ')}.</div>
             <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-lov ${d.override ? 'checked' : ''}> My DM allows it anyway</label>`}</div>` : ''}`;
  }, ok: () => !!d.cls && (!d.isNew || !ClassRules.classes(before()).length || ClassRules.canMulticlass(before(), d.cls).ok || d.override)},

  hp: {title: 'Hit points', render: () => {
    const die = hd(), avg = Math.floor(die / 2) + 1, cm = conMod(abilitiesAfter());
    return `<h2>Hit points</h2>
      <p class="lead">Roll your d${die} hit die or take the fixed average (${avg}), then add your Constitution modifier (${fmt(cm)}).</p>
      <div class="wseg"><button class="${d.hpMode === 'avg' ? 'on' : ''}" data-l="hpmode" data-v="avg">Take average (${avg})</button>
        <button class="${d.hpMode === 'roll' ? 'on' : ''}" data-l="hpmode" data-v="roll">Roll 1d${die}</button></div>
      ${d.hpMode === 'roll' ? `<div class="wroll" data-set="hp"><span class="faces"><span class="face d6">${d.hpRoll ?? '?'}</span></span>
          <span class="tot">${d.hpRoll ? `${d.hpRoll} ${fmt(cm)}` : ''}</span></div>
        <div class="wbtns"><button class="${d.hpRoll ? '' : 'primary'}" data-l="hproll">🎲 ${d.hpRoll ? 'Reroll' : 'Roll'} d${die}</button></div>` : ''}
      <div class="wcalc"><div class="big">+${hpGain()}</div><div><b>Max HP ${before().hp.max} → ${num(before().hp.max) + hpGain()}</b>
        <div class="hint">Minimum 1 per level. If your Constitution goes up on the next step, this updates.</div></div></div>`;
  }, ok: () => d.hpMode === 'avg' || !!d.hpRoll},

  sub: {title: 'Subclass', when: needsSubclass, render: () => {
    const subs = kr().subclasses.filter(s => Rules.allowed(s.source)), sub = kr().subclasses.find(s => s.name === d.subclass);
    return `<h2>Choose your ${esc(d.cls)} subclass</h2>
      <p class="lead">${esc(d.cls)}s pick their subclass at level ${kr().subclassLevel}.</p>
      ${Rules.sourceFilterHtml()}
      <div class="wlist">${subs.map(s => `<button class="${d.subclass === s.name ? 'on' : ''}" data-l="sub" data-v="${esc(s.name)}"><span>${esc(s.name)}</span>${tag(s.source)}</button>`).join('')}</div>
      ${sub ? `<div class="wdetail"><b>${esc(sub.name)}</b> · ${esc(sub.source)}
        <table class="wtable"><tr><th>Level</th><th>Feature</th></tr>${sub.features.map(f => `<tr><td>${f.level || '—'}</td><td>${esc(f.name)}</td></tr>`).join('')}</table>
        ${sub.spells.filter(t => t.kind === 'always').length === 1 ? `<div style="margin-top:6px"><b>Always-prepared spells:</b> ${sub.spells.find(t => t.kind === 'always').rows.map(r => `${r.level}: ${r.spells.map(esc).join(', ')}`).join(' · ')}</div>` : ''}
        ${sub.spells.some(t => t.kind === 'expanded') ? `<div style="margin-top:6px"><b>Expanded spell list:</b> ${sub.spells.find(t => t.kind === 'expanded').rows.map(r => r.spells.map(esc).join(', ')).join(' · ')}</div>` : ''}
        <a class="wlink" href="${Rules.WIKI}${d.cls.toLowerCase()}:${sub.slug}" target="_blank" rel="noopener">Read the full rules on dnd5e.wikidot.com ↗</a></div>` : ''}
      ${ClassRules.subclassOptions(d.cls, d.subclass).length ? `<h4>Choose your ${esc(d.subclass)} spell list</h4>
        <div class="wchips">${ClassRules.subclassOptions(d.cls, d.subclass).map(o => chip('option', o, o, d.option === o)).join('')}</div>` : ''}`;
  }, ok: () => !!d.subclass && (!ClassRules.subclassOptions(d.cls, d.subclass).length || !!d.option)},

  asi: {title: 'Improvement', when: isAsiLevel, render: () => {
    const b = before(), a = abilitiesAfter(), spent = Object.values(d.asi).reduce((s, v) => s + v, 0);
    if (d.asiMode === 'feat') {
      const q = d.q.toLowerCase(), list = RULES.feats.filter(f => !!f.homebrew === d.hbFeat && Rules.allowed(f.source) && (!q || (f.name + ' ' + f.prereq).toLowerCase().includes(q))), ft = featRec();
      return `<h2>Ability Score Improvement</h2>${asiTabs()}
        <div class="sm-tabs"><button class="${d.hbFeat ? '' : 'on'}" data-l="hbfeat" data-v="">Official feats</button><button class="${d.hbFeat ? 'on' : ''}" data-l="hbfeat" data-v="1">🧪 Homebrew feats</button></div>
        ${d.hbFeat ? '' : Rules.sourceFilterHtml()}<input class="wsearch" data-lq value="${esc(d.q)}" placeholder="Search feats…">
        <div class="wlist">${list.map(f => `<button class="${d.feat === f.name ? 'on' : ''}" data-l="feat" data-v="${esc(f.name)}">
          <span>${esc(f.name)}${f.prereq ? ` <span class="meta">${esc(f.prereq)}</span>` : ''}${f.asi.length ? ' <span class="meta">+1</span>' : ''}</span>${tag(f.source)}</button>`).join('')
          || `<div class="hint">${d.hbFeat ? 'No homebrew feats yet. Create them with 🧪 Homebrew in the header.' : 'No feats match.'}</div>`}</div>
        ${ft ? `<div class="wdetail"><b>${esc(ft.name)}</b>${ft.prereq ? `<div><b>Prerequisite:</b> ${esc(ft.prereq)}</div>` : ''}
          ${ft.desc ? `<div class="ca-note" style="white-space:pre-wrap">${esc(ft.desc)}</div>` : ''}
          ${ft.asi.length ? `<label class="f" style="margin-top:6px"><span>+1 ability score from this feat</span><select data-lfeatasi><option value="">Choose…</option>
            ${ft.asi.map(x => `<option value="${x}" ${d.featAsi === x ? 'selected' : ''}>${ABIL_NAME[x]}</option>`).join('')}</select></label>` : ''}
          ${ft.homebrew ? '' : `<a class="wlink" href="${Rules.WIKI}feat:${ft.slug}" target="_blank" rel="noopener">Read the full rules on dnd5e.wikidot.com ↗</a>`}</div>` : ''}`;
    }
    return `<h2>Ability Score Improvement</h2>${asiTabs()}
      <p class="lead">Add +2 to one ability, or +1 to two abilities (maximum 20). Points left: <b>${2 - spent}</b></p>
      ${ABIL.map(k => `<div class="wpb"><span>${ABIL_NAME[k]}</span>
        <button class="small" data-l="asi" data-v="${k}" data-d="-1" ${!d.asi[k] ? 'disabled' : ''}>−</button><b>${a[k]}</b>
        <button class="small" data-l="asi" data-v="${k}" data-d="1" ${spent >= 2 || a[k] >= 20 ? 'disabled' : ''}>+</button>
        <span class="cost">${d.asi[k] ? `+${d.asi[k]} (was ${b.abilities[k]})` : fmt(Math.floor((a[k] - 10) / 2))}</span></div>`).join('')}`;
  }, ok: () => d.asiMode === 'asi' ? Object.values(d.asi).reduce((s, v) => s + v, 0) === 2 || ABIL.every(k => abilitiesAfter()[k] >= 20)
    : !!featRec() && (!featRec().asi.length || !!d.featAsi)},

  feats: {title: 'Features', render: () => {
    const b = before(), fs = newFeatures(), mc = mcSkillType();
    const prof = ALL_SKILLS.filter(s => b.skills[s] === 1 || s === d.mcSkill);
    const mcList = mc === 'any' ? ALL_SKILLS : mc === 'class' ? (({Ranger: ['animal', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'],
      Rogue: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'performance', 'persuasion', 'sleight', 'stealth']})[d.cls]) : [];
    return `<h2>New features</h2>
      <p class="lead">At ${esc(d.cls)} level ${newClassLevel()} you gain:</p>
      ${fs.length ? `<ul class="wfeat">${fs.map(f => {
        const text = featureText(f, d.cls);
        return text ? `<li><details><summary>${esc(f)}</summary><div class="feat-text">${esc(text).replace(/\n\n/g, '<br><br>')}</div></details></li>` : `<li>${esc(f)}</li>`;
      }).join('')}</ul>` : '<p class="hint">No new named features at this level (your existing features may get stronger; check the class table).</p>'}
      ${kr()?.homebrew ? '' : `<p class="hint">Full descriptions: <a class="wlink" href="${Rules.WIKI}${d.cls.toLowerCase()}" target="_blank" rel="noopener">${esc(d.cls)} on dnd5e.wikidot.com ↗</a></p>`}
      ${mc ? `<h4>Multiclass skill: choose 1</h4><div class="wchips">${mcList.map(s => chip('mcskill', s, SKILL_NAME[s], d.mcSkill === s, b.skills[s] > 0)).join('')}</div>` : ''}
      ${needsExpertise() ? `<h4>Expertise: choose 2 proficient skills <span class="count">${d.expertise.length}/2</span></h4>
        <div class="wchips">${prof.map(s => chip('exp', s, SKILL_NAME[s], d.expertise.includes(s), !d.expertise.includes(s) && d.expertise.length >= 2)).join('')}</div>` : ''}
      ${choiceNeeds().map(t => `<h4>${esc(t.key)}: choose ${t.need} <span class="count">${(d.picks?.[t.key] || []).length}/${t.need}</span></h4>
        <div class="wchips">${t.list(target()).filter(o => !Extras.chosen(before(), t.key).includes(o.name)).map(o => {
          const lock = Extras.locked(target(), t, o), on = (d.picks?.[t.key] || []).includes(o.name);
          return `<button class="wchip ${on ? 'on' : ''}" data-l="pick" data-k="${esc(t.key)}" data-v="${esc(o.name)}" ${lock && !on ? 'disabled' : ''} title="${esc(lock || o.prereq || '')}">${esc(o.name)}</button>`;
        }).join('')}</div>`).join('')}
      <div class="wdetail"><b>Proficiency bonus:</b> ${fmt(Math.ceil(newTotal() / 4) + 1)}${Math.ceil(newTotal() / 4) !== Math.ceil(num(b.level) / 4) ? ' (went up!)' : ''}</div>`;
  }, ok: () => (!mcSkillType() || !!d.mcSkill) && (!needsExpertise() || d.expertise.length === 2)
    && choiceNeeds().every(t => (d.picks?.[t.key] || []).length === t.need)},

  spells: {title: 'Spells', when: () => !!spellNeeds(), render: () => {
    const n = spellNeeds(), e = n.e, q = d.q.toLowerCase();
    const known = new Set(before().spellbook.filter(s => (s.cls || before().cls) === d.cls).map(s => s.name));
    const secrets = magicalSecrets();
    const pool = lv => (secrets && lv ? RULES.spells : ClassRules.spellList(e)).filter(s => (lv === 0 ? s.level === 0 : s.level >= 1 && s.level <= n.max)
      && !!s.homebrew === d.hb && Rules.allowed(s.source) && !known.has(s.name) && (!q || s.name.toLowerCase().includes(q)))
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    const spellCap = n.spells + (d.swapOut ? 1 : 0);
    // Prepared casters pick today's spells here too, from every class spell they can cast (current picks start ticked)
    if (n.prep && d.prep === null) d.prep = before().spellbook.filter(s => (s.cls || before().cls) === d.cls && s.level).map(s => s.name);
    const prepLimit = n.prep ? ClassRules.prepLimit(target(), e) : 0;
    const always = new Set(ClassRules.alwaysSpells(target()).filter(a => a.cls === d.cls).map(a => a.name));
    const prepPool = n.prep ? ClassRules.spellList(e).filter(s => s.level >= 1 && s.level <= n.max && !!s.homebrew === d.hb && Rules.allowed(s.source)
      && !always.has(s.name) && (!q || s.name.toLowerCase().includes(q))).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)) : [];
    const flag = name => mcFlag(before(), name, d.cls);
    const list = (lv, picked, cap) => `<div class="wlist">${pool(lv).map(s => `<button class="${picked.includes(s.name) ? 'on' : ''}" data-l="${lv ? 'spell' : 'cantrip'}" data-v="${esc(s.name)}">
      <span>${s.level ? `<span class="meta">${s.level}</span> ` : ''}${esc(s.name)} <span class="meta">${s.school}${secrets && lv && offList(s.name) ? ' · other class' : ''}</span>${flag(s.name)}</span>
      <span>${tag(s.source)} <span class="winfo" data-l="info" data-v="${esc(s.name)}" title="Spell details">ⓘ</span></span></button>`).join('') || '<div class="hint">No spells available.</div>'}</div>`;
    return `<h2>Spells</h2>
      <p class="lead">${esc(d.cls)} ${newClassLevel()} can cast spells up to ${n.max ? Rules.ordinal(n.max) + ' level' : 'cantrips only'}.
        ${e.mode === 'prepared' ? `You'll be able to prepare ${ClassRules.prepLimit(target(), e)} ${esc(d.cls.toLowerCase())} spells; change them any time with ✔ Prepare on the sheet.` : ''}</p>
      <div class="wtabs"><button class="${d.hb ? '' : 'on'}" data-l="hbtab" data-v="">Official spells</button>
        <button class="${d.hb ? 'on' : ''}" data-l="hbtab" data-v="1">🧪 Homebrew spells</button></div>
      <input class="wsearch" data-lq value="${esc(d.q)}" placeholder="Search spells…">
      ${n.cantrips ? `<h4>New cantrips <span class="count">${d.cantrips.length}/${n.cantrips}</span></h4>${list(0, d.cantrips, n.cantrips)}` : ''}
      ${e.mode === 'known' && n.known.length ? `<h4>Swap a known spell (optional)</h4>
        <select data-lswap><option value="">Keep all my spells</option>${n.known.map(s => `<option ${d.swapOut === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''}
      ${spellCap ? `<h4>${e.mode === 'book' ? 'Spells to copy into your spellbook' : 'New spells known'} <span class="count">${d.spells.length}/${spellCap}</span></h4>
        ${secrets ? `<p class="hint">${newClassLevel() === 6 ? 'Additional Magical Secrets' : 'Magical Secrets'}: two of these can come from any class's spell list (marked “other class”). They count as bard spells for you.</p>` : ''}${list(1, d.spells, spellCap)}` : ''}
      ${n.prep ? `<h4>Prepared spells <span class="count">${d.prep.length}/${prepLimit}</span></h4>
        <p class="hint">Tick the spells you want prepared${always.size ? ` (your ${always.size} always-prepared subclass spell${always.size > 1 ? 's don\'t' : ' doesn\'t'} count)` : ''}. You can change them after any long rest with ✔ Prepare on the sheet.</p>
        <div class="wlist">${prepPool.map(s => `<button class="${d.prep.includes(s.name) ? 'on' : ''}" data-l="prep" data-v="${esc(s.name)}">
          <span><span class="meta">${s.level}</span> ${esc(s.name)} <span class="meta">${s.school}</span>${flag(s.name)}</span>
          <span>${tag(s.source)} <span class="winfo" data-l="info" data-v="${esc(s.name)}" title="Spell details">ⓘ</span></span></button>`).join('') || '<div class="hint">No spells available.</div>'}</div>` : ''}
      ${!n.cantrips && !spellCap && !n.prep ? '<p class="hint">No new spells to pick at this level.</p>' : ''}`;
  }, ok: () => {
    const n = spellNeeds(); if (!n) return true;
    return d.cantrips.length === n.cantrips && d.spells.length === n.spells + (d.swapOut ? 1 : 0) && (!n.prep || (d.prep || []).length <= ClassRules.prepLimit(target(), n.e));
  }},

  done: {title: 'Summary', render: () => {
    const b = before(), c = target();
    const diff = [
      `Level ${b.level} → ${c.level} (${esc(classLabel(c))})`,
      `Max HP ${b.hp.max} → ${c.hp.max}`,
      ...ABIL.filter(k => b.abilities[k] !== c.abilities[k]).map(k => `${ABIL_NAME[k]} ${b.abilities[k]} → ${c.abilities[k]}`),
      Math.ceil(c.level / 4) !== Math.ceil(b.level / 4) ? `Proficiency bonus ${fmt(Math.ceil(b.level / 4) + 1)} → ${fmt(Math.ceil(c.level / 4) + 1)}` : '',
      d.subclass ? `Subclass: ${esc(d.subclass)}` : '',
      d.feat && d.asiMode === 'feat' ? `Feat: ${esc(d.feat)}` : '',
      ...newFeatures().map(f => `New feature: ${esc(f)}`),
      ...[...d.cantrips, ...d.spells].map(s => `New spell: ${esc(s)}`),
      d.prep ? `Prepared ${esc(d.cls)} spells: ${d.prep.length ? d.prep.map(esc).join(', ') : 'none'}` : '',
      ...ClassRules.alwaysSpells(c).filter(a => !ClassRules.alwaysSpells(b).some(x => x.name === a.name)).map(a => `Always prepared: ${esc(a.name)} (${esc(a.from)})`),
      d.swapOut ? `Forgot: ${esc(d.swapOut)}` : '',
      c.spell.slots.some((s, i) => s.max !== b.spell.slots[i].max) ? `Spell slots: ${c.spell.slots.map(s => s.max).filter(Boolean).join(' / ')}` : '',
    ].filter(Boolean);
    return `<h2>Ready to level up</h2><p class="lead">Here's everything that changes. Click <b>Finish</b> to keep it, or ✕ to cancel and undo.</p>
      <div class="wdetail"><ul>${diff.map(x => `<li>${x}</li>`).join('')}</ul></div>
      ${ClassRules.casters(c).some(e => e.prep && e.active) ? '<p class="hint">Tip: use ✔ Prepare on the sheet to update your prepared spells.</p>' : ''}`;
  }, ok: () => true},
};
const steps = () => ['cls', 'hp', 'sub', 'asi', 'feats', 'spells', 'done'].filter(k => k === 'cls' || (d.cls && (!STEPS[k].when || STEPS[k].when())));
const asiTabs = () => `<div class="wtabs"><button class="${d.asiMode === 'asi' ? 'on' : ''}" data-l="asimode" data-v="asi">Raise ability scores</button>
  <button class="${d.asiMode === 'feat' ? 'on' : ''}" data-l="asimode" data-v="feat">Take a feat</button></div>`;

/* ---------- panel ---------- */
function renderStep(dir = '') {
  const list = steps(); d.step = Math.min(d.step, list.length - 1);
  const s = STEPS[list[d.step]];
  panel.querySelector('.wiz-progress').innerHTML = list.map((k, i) => `<span class="${i < d.step ? 'done' : i === d.step ? 'cur' : ''}" title="${STEPS[k].title}"></span>`).join('');
  panel.querySelector('.wiz-steplbl').textContent = `Step ${d.step + 1} of ${list.length} · ${s.title}`;
  const body = panel.querySelector('.wiz-body'), top = dir ? 0 : body.scrollTop, focus = document.activeElement?.dataset?.lq !== undefined, caret = document.activeElement?.selectionStart;
  const listTop = body.querySelector('.wlist')?.scrollTop;
  body.innerHTML = `<div class="wiz-step ${dir}">${s.render()}</div>`;
  body.scrollTop = top;
  if (!dir && listTop) { const l = body.querySelector('.wlist'); if (l) l.scrollTop = listTop; }
  if (focus) { const q = body.querySelector('[data-lq]'); q?.focus(); q?.setSelectionRange(caret, caret); }
  const last = d.step === list.length - 1;
  panel.querySelector('[data-l=back]').disabled = d.step === 0 || busy;
  const next = panel.querySelector('[data-l=next]');
  next.textContent = last ? 'Finish ✓' : 'Next →';
  next.disabled = busy || !s.ok();
}

function toggle(list, v, max) {
  if (d[list].includes(v)) d[list] = d[list].filter(x => x !== v);
  else if (d[list].length >= max) toast(`You can choose ${max}. Unselect one first.`);
  else d[list] = [...d[list], v];
}

async function act(name, el) {
  if (busy) return;
  const v = el.dataset.v;
  switch (name) {
    case 'next': {
      const list = steps();
      if (!STEPS[list[d.step]].ok()) return;
      if (d.step === list.length - 1) return finish();
      d.step++; d.q = ''; return renderStep('fwd');
    }
    case 'back': d.step = Math.max(0, d.step - 1); d.q = ''; return renderStep('back');
    case 'close':
      if (confirm('Cancel this level up? The character goes back to how it was.')) cancel();
      return;
    case 'cls': case 'newcls':
      Object.assign(d, {cls: v, isNew: name === 'newcls', subclass: '', asi: {}, feat: '', featAsi: '', expertise: [], mcSkill: '', cantrips: [], spells: [], swapOut: '', prep: null, override: false});
      break;
    case 'hpmode': d.hpMode = v; break;
    case 'hproll': {
      busy = true; renderStep();
      const die = hd(), r = rand(die), f = panel.querySelector('[data-set=hp] .face');
      for (let t = 0; t < 12; t++) { if (f) { f.textContent = rand(die); f.classList.add('spin'); } await sleep(55); }
      d.hpRoll = r; busy = false;
      state.log.unshift({label: `Level-up HP (d${die})`, expr: `1d${die}`, total: r, nat: null, adv: 0, t: Date.now(), parts: [{sign: 1, n: 1, sides: die, rolls: [{v: r}]}]});
      saveSettings(); renderLog();
      break;
    }
    case 'sub': d.subclass = v; d.option = ''; break;
    case 'option': d.option = v; break;
    case 'hbtab': d.hb = !!v; break;
    case 'pick': {
      const k = el.dataset.k, need = choiceNeeds().find(x => x.key === k)?.need || 0, list = (d.picks ||= {})[k] || [];
      if (list.includes(v)) d.picks[k] = list.filter(x => x !== v);
      else if (list.length >= need) { toast(`You can choose ${need}.`); return; }
      else d.picks[k] = [...list, v];
      break;
    }
    case 'hbfeat': d.hbFeat = !!v; d.q = ''; break;
    case 'asimode': d.asiMode = v; d.q = ''; break;
    case 'asi': {
      const spent = Object.values(d.asi).reduce((s, x) => s + x, 0), n = num(d.asi[v]) + +el.dataset.d;
      if (+el.dataset.d > 0 && spent >= 2) return;
      d.asi = {...d.asi, [v]: n}; if (!n) delete d.asi[v];
      break;
    }
    case 'feat': d.feat = v; d.featAsi = featRec()?.asi.length === 1 ? featRec().asi[0] : ''; break;
    case 'mcskill': d.mcSkill = d.mcSkill === v ? '' : v; break;
    case 'exp': toggle('expertise', v, 2); break;
    case 'cantrip': toggle('cantrips', v, spellNeeds().cantrips); break;
    case 'spell':
      if (!d.spells.includes(v) && magicalSecrets() && offList(v) && d.spells.filter(offList).length >= 2) { toast('Magical Secrets allows two spells from other classes.'); return; }
      toggle('spells', v, spellNeeds().spells + (d.swapOut ? 1 : 0)); break;
    case 'prep': toggle('prep', v, ClassRules.prepLimit(target(), spellNeeds().e)); break;
    case 'info': return Rules.openSpells({show: v});
    default: return;
  }
  commit(); renderStep();
}

function build() {
  if (!document.getElementById('lvlShade')) document.body.insertAdjacentHTML('beforeend', '<div id="lvlShade"></div>');
  document.body.insertAdjacentHTML('beforeend', `<div id="lvl">
    <div class="wiz-head"><div><div class="wiz-title">Level up</div><div class="wiz-steplbl hint"></div></div>
      <button class="small" data-l="close" title="Cancel and undo">✕</button></div>
    <div class="wiz-progress"></div><div class="wiz-body"></div>
    <div class="wiz-foot"><button data-l="back">← Back</button><button class="primary" data-l="next">Next →</button></div></div>`);
  panel = document.getElementById('lvl');
  panel.addEventListener('click', e => {
    if (Rules.sourceEvent(e)) return renderStep();
    const b = e.target.closest('[data-l]');
    if (b && !b.disabled && b.tagName !== 'INPUT' && b.tagName !== 'SELECT') { e.preventDefault(); act(b.dataset.l, b); }
  });
  panel.addEventListener('input', e => { if (e.target.dataset.lq !== undefined) { d.q = e.target.value; renderStep(); } });
  panel.addEventListener('change', e => {
    const t = e.target;
    if (Rules.sourceEvent(e)) return renderStep();
    if (t.dataset.lov !== undefined) d.override = t.checked;
    else if (t.dataset.lfeatasi !== undefined) d.featAsi = t.value;
    else if (t.dataset.lswap !== undefined) { d.swapOut = t.value; d.spells = d.spells.slice(0, spellNeeds().spells + (t.value ? 1 : 0)); }
    else return;
    commit(); renderStep();
  });
}

function open(c) {
  if (num(c.level) >= 20) return toast(`${c.name} is already level 20.`);
  if (document.body.classList.contains('wiz-open') || document.body.classList.contains('lvl-open')) return;
  if (!panel) build();
  d = fresh(c); busy = false;
  // Single-class characters start with their class picked
  const have = ClassRules.classes(c);
  if (have.length === 1) d.cls = have[0].name;
  document.body.classList.add('lvl-open');
  commit(); renderStep('fwd');
}
function cancel() {
  const c = target();
  if (c) { restore(c); save(c); renderAll(); }
  close();
}
function close() { document.body.classList.remove('lvl-open'); d = null; }
function finish() {
  const c = target(); close();
  toast(`${c.name} is now level ${c.level}!`);
}

return {open};
})();
