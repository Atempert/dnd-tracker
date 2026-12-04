/* Safety net: undo / redo for recent changes, and the Backups dialog.
   Undo: each time a character is saved, the state it had at the previous save becomes an undo step, so one burst of
   typing or one click is one step (up to LIMIT per character, for this session). ↶ / ↷ in the header, Ctrl+Z / Ctrl+Y
   outside text boxes. The ui and rev fields aren't part of a step.
   Backups: server.py copies the Characters folder into DND\Backups at start and every 6 hours; this dialog restores one
   character from a backup, or a deleted character. Uses globals from index.html. */
const Safety = (() => {
const LIMIT = 30;
const hist = {}; // character id -> {base: JSON at the last save, undo: [JSON], redo: [JSON]}
const snap = c => { const {ui, rev, ...rest} = c; return JSON.stringify(rest); };
const H = id => hist[id] ||= {base: null, undo: [], redo: []};
const LABELS = {hp: 'hit points', abilities: 'ability scores', spell: 'spell slots', spellbook: 'spells', conditions: 'conditions', exhaustion: 'exhaustion',
  effects: 'active effects', gear: 'inventory', currency: 'coins', attacks: 'attacks', classes: 'classes', level: 'level', xp: 'XP', name: 'name',
  items: 'magic items', resUsed: 'class resources', deathSaves: 'death saves', down: '0 HP state', combat: 'combat', features: 'features', notes: 'notes',
  skills: 'skills', saves: 'saves', tools: 'tools', languages: 'languages', companions: 'companions', wildShape: 'Wild Shape', equip: 'armor',
  hdUsed: 'hit dice', concentration: 'concentration', inventory: 'inventory notes', feats: 'feats', featOpts: 'feats', choices: 'class choices',
  extraSpells: 'spells', condDur: 'durations', race: 'race', background: 'background', inspiration: 'inspiration', proficiencies: 'proficiencies', senses: 'senses'};

// Start from what's on disk: nothing to undo yet
function init() { state.characters.forEach(reset); }
function reset(c) { hist[c.id] = {base: snap(c), undo: [], redo: []}; buttons(); }
// Called just before a character is saved
function checkpoint(c) {
  const h = H(c.id), now = snap(c);
  if (h.base === null) { h.base = now; return; } // brand-new character: its first state isn't a step
  if (now === h.base) return;
  h.undo.push(h.base);
  if (h.undo.length > LIMIT) h.undo.shift();
  h.redo = []; h.base = now;
  buttons();
}
function describe(fromJson, toJson) {
  const a = JSON.parse(fromJson), b = JSON.parse(toJson);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const names = [...new Set(keys.map(k => LABELS[k] || k))];
  return names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
}
async function step(dir) {
  const c = cur(); if (!c) return;
  await flush(); // the latest change becomes a step first
  const h = H(c.id), from = dir < 0 ? h.undo : h.redo, to = dir < 0 ? h.redo : h.undo;
  if (!from.length) return toast(dir < 0 ? 'Nothing to undo' : 'Nothing to redo');
  const target = from.pop(), what = describe(h.base, target);
  to.push(h.base);
  const fresh = normalize({...JSON.parse(target), ui: c.ui, rev: c.rev});
  state.characters = state.characters.map(x => x.id === c.id ? fresh : x);
  h.base = snap(fresh);
  save(fresh); renderAll();
  toast(`${dir < 0 ? 'Undone' : 'Redone'}: ${what || 'last change'}`);
}
function buttons() {
  const h = hist[cur()?.id] || {undo: [], redo: []}, u = $('#undoBtn'), r = $('#redoBtn');
  if (u) { u.disabled = !h.undo.length; u.title = h.undo.length ? `Undo (Ctrl+Z): ${h.undo.length} step${h.undo.length === 1 ? '' : 's'}` : 'Nothing to undo'; }
  if (r) { r.disabled = !h.redo.length; r.title = h.redo.length ? 'Redo (Ctrl+Y)' : 'Nothing to redo'; }
}
// Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z) outside text boxes, which keep the browser's own text undo
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const t = e.target, typing = t.closest?.('input, textarea, select, [contenteditable]');
  if (typing) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); step(-1); }
  else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); step(1); }
});

/* ---------- Backups dialog ---------- */
const when = t => new Date(t * 1000).toLocaleString([], {dateStyle: 'medium', timeStyle: 'short'});
function modal() {
  let m = document.getElementById('backupModal');
  if (m) return m;
  document.body.insertAdjacentHTML('beforeend', '<div id="backupModal"><div class="pm-box bk-box"></div></div>');
  m = document.getElementById('backupModal');
  m.addEventListener('click', async e => {
    if (e.target === m) return m.classList.remove('open');
    const b = e.target.closest('[data-bk]'); if (!b) return;
    const v = b.dataset.bk;
    if (v === 'close') return m.classList.remove('open');
    if (v === 'folder') return api('/api/open-folder', {which: 'backups'}).catch(() => toast('Could not open the folder'));
    try {
      if (v === 'now') { await flush(); const r = await api('/api/backups', {}); toast(r.made ? 'Backup made' : 'Nothing to back up yet'); return openBackups(); }
      if (v === 'restore') {
        if (!confirm(`Restore ${b.dataset.name} from the backup of ${b.dataset.when}?\n\nIf this character is still on your sheet, the copy there is replaced (it's backed up first, so you can go back).`)) return;
        await flush(); await api('/api/backups/restore', {backup: b.dataset.b, file: b.dataset.f});
      }
      if (v === 'undelete') { await flush(); await api('/api/deleted/restore', {file: b.dataset.f}); }
      if (v === 'restore' || v === 'undelete') { toast(`${b.dataset.name} restored`); setTimeout(() => location.reload(), 600); }
    } catch (err) { toast(err.message || 'That didn\'t work'); }
  });
  return m;
}
async function openBackups() {
  const m = modal();
  let d;
  try { d = await api('/api/backups'); } catch { return toast('Could not read the backups'); }
  const local = Remote.info().local;
  m.querySelector('.pm-box').innerHTML = `<h3>🗂 Backups</h3>
    <p class="hint">Every time the tracker starts (and every 6 hours while it's open) it copies your characters${local ? ` to <code>${esc(d.folder)}</code>` : ''}, keeping the last ${d.keep}. It skips the copy when nothing changed.
      Restoring a character backs up the current files first.</p>
    <div class="wbtns" style="justify-content:flex-start"><button data-bk="now" class="small">Back up now</button>${local ? '<button data-bk="folder" class="small">Open backups folder</button>' : ''}</div>
    <div class="bk-list">${d.backups.length ? d.backups.map(b => `<details class="bk-item"><summary><b>${esc(when(b.when))}</b> <span class="hint">${esc(b.reason)} · ${b.chars.length} character${b.chars.length === 1 ? '' : 's'}${b.homebrew ? ' + homebrew' : ''}</span></summary>
        ${b.chars.map(ch => `<div class="bk-row"><span>${esc(ch.name)} <small class="hint">${esc(ch.file)}</small></span>
          <button class="small" data-bk="restore" data-b="${esc(b.name)}" data-f="${esc(ch.file)}" data-name="${esc(ch.name)}" data-when="${esc(when(b.when))}">Restore</button></div>`).join('')}</details>`).join('')
      : '<div class="hint">No backups yet. One is made the next time the tracker starts, or click Back up now.</div>'}</div>
    <h4 class="comp-h">Recently deleted</h4>
    <div class="bk-list">${d.deleted.length ? d.deleted.slice(0, 15).map(x => `<div class="bk-row"><span>${esc(x.name)} <small class="hint">deleted ${esc(when(x.when))}</small></span>
        <button class="small" data-bk="undelete" data-f="${esc(x.file)}" data-name="${esc(x.name)}">Restore</button></div>`).join('') : '<div class="hint">Nothing deleted.</div>'}</div>
    <p class="hint">Undo (↶ or Ctrl+Z) steps back through this session's changes, up to ${LIMIT} per character; redo with ↷ or Ctrl+Y.</p>
    <div class="wbtns"><button data-bk="close">Close</button></div>`;
  m.classList.add('open');
}

return {init, reset, checkpoint, undo: () => step(-1), redo: () => step(1), buttons, openBackups};
})();
