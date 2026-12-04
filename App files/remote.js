/* Phone / tablet access: the "📱 Phone" dialog on the tracker's PC (turn home-network access on or off, set the PIN,
   show the address to open), and keeping several open devices in step: while access is on, every device checks for
   characters saved elsewhere (/api/revs) and loads the newer copies. Saves carry a revision number, so a stale
   copy can't overwrite a newer one (server.py answers 409; see saveChar in index.html).
   Uses globals from index.html. */
const Remote = (() => {
let info = {local: true, lan: false}, timer = null;

async function init() {
  try { info = await api('/api/info'); } catch { return; }
  document.body.classList.toggle('remote-device', !info.local);
  if (info.lan) {
    clearInterval(timer);
    timer = setInterval(sync, 10000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }
}

// Load characters that another device saved since we loaded them (never while there are unsaved edits here)
async function sync() {
  if (dirty.size || document.hidden) return;
  let revs;
  try { revs = await api('/api/revs'); } catch { return; }
  const ids = Object.keys(revs), mine = state.characters.map(c => c.id);
  const changed = state.characters.filter(c => revs[c.id] !== undefined && revs[c.id] !== num(c.rev));
  if (!changed.length && ids.length === mine.length && ids.every(id => mine.includes(id))) return;
  const all = (await api('/api/characters')).map(normalize);
  if (dirty.size) return; // edits started while loading: keep them, try again later
  const curChanged = changed.some(c => c.id === state.currentId) || !ids.includes(state.currentId);
  state.characters = all;
  all.forEach(c => { if (changed.some(x => x.id === c.id) || !mine.includes(c.id)) Safety.reset(c); });
  if (!all.some(c => c.id === state.currentId)) state.currentId = all[0]?.id ?? null;
  renderCharSelect();
  if (curChanged) { renderSheet(); toast('Updated with changes from another device'); }
}

/* ---------- the Phone dialog (tracker's PC only) ---------- */
function modal() {
  let m = document.getElementById('phoneModal');
  if (m) return m;
  document.body.insertAdjacentHTML('beforeend', '<div id="phoneModal"><div class="pm-box"></div></div>');
  m = document.getElementById('phoneModal');
  m.addEventListener('click', e => {
    if (e.target === m) return m.classList.remove('open');
    const b = e.target.closest('[data-ph]'); if (!b) return;
    const v = b.dataset.ph, pin = m.querySelector('[data-phpin]')?.value.trim();
    if (v === 'close') m.classList.remove('open');
    if (v === 'pin') { if (!/^\d{4,12}$/.test(pin || '')) return toast('The PIN must be 4 to 12 digits'); apply({pin}, 'PIN saved. Devices that were signed in need the new PIN.'); }
    if (v === 'on') apply({lan: true, ...(pin ? {pin} : {})}, 'Phone access is on');
    if (v === 'off') apply({lan: false}, 'Phone access is off');
    if (v === 'signout') apply({signout: true}, 'All phones and tablets are signed out');
  });
  return m;
}
async function open() {
  const m = modal();
  let n;
  try { n = await api('/api/network'); } catch { return toast('Phone access can only be changed on the tracker\'s PC'); }
  const urls = n.addresses.map(ip => `http://${ip}:${n.port}/`);
  m.querySelector('.pm-box').innerHTML = `<h3>📱 Phone &amp; tablet access</h3>
    <p class="hint">Use the tracker from a phone or tablet on the same home Wi-Fi. This PC keeps the files; the tracker window must stay open.</p>
    <div class="ph-status ${n.lan ? 'on' : ''}">${n.lan ? `<b>On.</b> On your phone, open:<br>${urls.map(u => `<code>${esc(u)}</code>`).join('<br>') || "<span class=\"hint\">This PC doesn't have a home-network address right now (it may be on a school, work or public network, or offline). Phones can only connect on a home network; connect both to your home Wi-Fi and reopen this window.</span>"}
      <div class="hint">${n.devices} device${n.devices === 1 ? '' : 's'} signed in.</div>` : '<b>Off.</b> Only this PC can open the tracker.'}</div>
    <label class="f"><span>${n.hasPin ? 'Change the PIN (4–12 digits)' : 'Choose a PIN (4–12 digits)'}</span>
      <input data-phpin type="password" inputmode="numeric" autocomplete="new-password" placeholder="${n.hasPin ? 'Leave empty to keep the current PIN' : 'e.g. 4 to 6 digits'}"></label>
    ${n.hasPin ? '<button data-ph="pin" class="small">Save new PIN</button>' : ''}
    <div class="wwarn">⚠ Only turn this on at home, on a network you trust. Anyone on it who knows the PIN can see and change your characters, and the connection isn't encrypted. Windows may ask whether to let Python through the firewall: allow <b>Private networks</b> only.</div>
    <p class="hint">Edits from two devices on the same character: the first save wins and the other device reloads the newer copy.</p>
    <div class="wbtns"><button data-ph="close">Close</button>
      ${n.lan ? '<button data-ph="signout" title="Every phone and tablet has to enter the PIN again">Sign out devices</button><button data-ph="off" class="bad">Turn off</button>'
        : '<button data-ph="on" class="primary">Turn on</button>'}</div>`;
  m.classList.add('open');
}
async function apply(body, done) {
  let r;
  try { r = await api('/api/network', body); } catch (e) { return toast(e.message); }
  if (r.restarting) {
    // The helper restarts to listen on the new address: wait until it answers again
    for (let i = 0; i < 20; i++) { await new Promise(res => setTimeout(res, 300)); try { await api('/api/info'); break; } catch {} }
  }
  toast(done);
  await init();
  open();
}

return {init, sync, open, info: () => info};
})();
