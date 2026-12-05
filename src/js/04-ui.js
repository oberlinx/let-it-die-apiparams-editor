// ==== UI: page frame (File check, section and tab bars), status bar, changes drawer, editors, search, help, tour ====
const $ = (s, r) => (r || document).querySelector(s);
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtNum(n) { return Number(n).toLocaleString('en-US'); }
function fmtTime(sec) {
  if (typeof sec !== 'number' || sec <= 0) return '';
  const d = new Date(sec * 1000); if (isNaN(d)) return '';
  return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: fine */ } }

let toastTimer = null;
function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (isErr ? ' error' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast' + (isErr ? ' error' : ''); }, isErr ? 5000 : 2600);
}
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  $('#btn-theme').textContent = t === 'light' ? '☾' : '☀';
  lsSet('lidApi.theme', t);
}

// ---- tabs ----
let activeTab = lsGet('lidApi.tab') || 'account';
const LAST_TAB = {};
function tabShown(t) { return !t.needs || !!FILES[t.needs]; }
function visibleTabs() { return TAB_GROUPS.flatMap(g => TABS.filter(t => t.group === g.id && tabShown(t))); }
function tabDirty(t) {
  if (t.views) return t.views.some(v => V[v] && changeCount('api', [V[v].table]));
  if (t.id === 'consts') return ['const_ints', 'const_floats', 'const_strs'].some(x => changeCount('api', [x]));
  if (t.id === 'text') return changeCount('loc', ['loc']) > 0;
  if (t.id === 'subs') return changeCount('loc', ['sbt']) > 0;
  if (t.dirty) return t.dirty();
  return false;
}
function groupDirty(g) { return TABS.some(t => t.group === g && tabShown(t) && tabDirty(t)); }
function tabbarHtml() {
  const vis = visibleTabs(), cur = (TABS.find(t => t.id === activeTab) || {}).group;
  return `<div class="stickyNav"><div class="grpbar" role="tablist" aria-label="Sections">${TAB_GROUPS.map((g, i) => vis.some(t => t.group === g.id) ? `<button class="grpbtn ${g.id === cur ? 'active' : ''} ${groupDirty(g.id) ? 'dirty' : ''}" data-grp="${g.id}" title="${g.label} (key ${i + 1})"><span class="grpKey" aria-hidden="true">${i + 1}</span>${g.label}</button>` : '').join('')}</div>
    <div class="tabbar">${vis.map(t => `<button class="tabbtn ${activeTab === t.id ? 'active' : ''} ${t.group === cur ? 'ingroup' : ''} ${tabDirty(t) ? 'dirty' : ''}" data-tab-btn="${t.id}">${esc(t.label)}</button>`).join('')}</div></div>`;
}
// renderAll(): the File check, the bars and the active tab. Call after loading a file or a change that touches many places.
function renderAll() {
  const app = $('#app'), any = FILES.api || FILES.loc;
  $('#app-locked').style.display = any ? 'none' : '';
  app.style.display = any ? '' : 'none';
  if (!any) { refreshChrome(); return; }
  const vis = visibleTabs();
  if (!vis.some(t => t.id === activeTab)) activeTab = vis[0].id;
  const y = window.scrollY;
  app.innerHTML = blockHealth() + tabbarHtml() + '<div class="tabpanel" id="tabpanel"></div>';
  renderTab();
  window.scrollTo(0, y);
  refreshChrome();
}
function renderTab() {
  const t = TABS.find(x => x.id === activeTab);
  const p = $('#tabpanel'); if (!p || !t) return;
  document.querySelector('main').classList.toggle('wide', !!(t.views || t.wide));
  if (t.views) p.innerHTML = renderViewsTab(t);
  else p.innerHTML = t.render() || '';
  if (t.views) wireViewsTab(t);
  if (t.after) t.after();
  const fn = TAB_AFTER[t.id]; if (fn) fn();
}
const TAB_AFTER = {};   // tab id -> function run after its HTML is on the page
function showTab(id, opts) {
  if (!TABS.some(t => t.id === id)) return;
  activeTab = id; lsSet('lidApi.tab', id);
  const t = TABS.find(x => x.id === id); LAST_TAB[t.group] = id;
  renderAll();
  if (!opts || !opts.keepScroll) window.scrollTo(0, 0);
}
function goGroup(gid) {
  const vis = visibleTabs().filter(t => t.group === gid);
  const want = LAST_TAB[gid] && vis.some(t => t.id === LAST_TAB[gid]) ? LAST_TAB[gid] : vis[0] && vis[0].id;
  if (want) showTab(want);
}
function stepTab(d) {
  const ids = visibleTabs().map(t => t.id), i = ids.indexOf(activeTab);
  showTab(ids[(i + d + ids.length) % ids.length]);
  const b = $(`[data-tab-btn="${activeTab}"]`); if (b) b.focus({ preventScroll: true });
}

// ---- header buttons + status bar ----
function refreshChrome() {
  for (const k of ['api', 'loc']) {
    const f = FILES[k];
    $('#chip-' + k).classList.toggle('ok', !!f);
    $('#' + k + '-label').textContent = f ? f.name + ' (' + (f.size / 1048576).toFixed(1) + ' MB)' : (k === 'api' ? '1. ' : '2. ') + 'Load ' + KIND_LABEL[k];
    const n = changeCount(k);
    const b = $('#btn-dl-' + k); b.disabled = !f; b.textContent = '⬇ ' + KIND_LABEL[k] + ' only' + (n ? ' (' + n + ' change' + (n === 1 ? '' : 's') + ')' : '');
  }
  const any = !!(FILES.api || FILES.loc);
  for (const id of ['btn-download', 'btn-download-more', 'btn-report']) $('#' + id).disabled = !any;
  const bar = $('#statusbar');
  bar.style.display = any ? 'flex' : 'none';
  if (!any) return;
  $('#sb-file').textContent = ['api', 'loc'].filter(k => FILES[k]).map(k => FILES[k].name).join(' + ');
  const n = CHANGES.size, st = $('#sb-state');
  const allDl = ['api', 'loc'].every(k => !changeCount(k) || DL_SIG[k] === changeSig(k));
  st.className = !n ? 'sbclean' : allDl ? 'sbok' : 'sbdirty';
  st.textContent = !n ? 'No changes yet' : allDl ? `✓ ${n} change${n === 1 ? '' : 's'}, downloaded` : `● ${n} unsaved change${n === 1 ? '' : 's'}`;
  const it = HEALTH.items, np = it.filter(x => x.level === 'problem').length, nw = it.filter(x => x.level === 'warning').length;
  const ck = $('#sb-check');
  ck.className = 'linkbtn ' + (np ? 'sbprob' : nw ? 'sbdirty' : 'sbok');
  ck.textContent = np ? `File check: ${np} problem${np === 1 ? '' : 's'}` : nw ? `File check: ${nw} warning${nw === 1 ? '' : 's'}` : 'File check: OK';
  ck.disabled = !(np || nw);
  document.querySelectorAll('.tabbtn[data-tab-btn]').forEach(b => { const t = TABS.find(x => x.id === b.dataset.tabBtn); b.classList.toggle('dirty', !!t && tabDirty(t)); });
  document.querySelectorAll('.grpbtn').forEach(b => b.classList.toggle('dirty', groupDirty(b.dataset.grp)));
  if ($('#chg-drawer').style.display === 'flex') renderDrawer();
}
let checkTimer = 0;
function onChanged() {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(() => { runCheck(); const hp = $('#health-panel'); if (hp) hp.outerHTML = blockHealth(); refreshChrome(); }, 400);
  refreshChrome();
}

// ---- changes drawer ----
function showVal(v) {
  if (v === undefined) return '(none)';
  const s = JSON.stringify(v);
  return s.length > 160 ? s.slice(0, 159) + '…' : s;
}
function renderDrawer() {
  const d = $('#chg-drawer');
  let h = '<div class="dhead"><h2>Changes</h2><button class="subtle" id="dr-close">Close</button></div><div class="dbody">';
  if (!CHANGES.size) h += '<p class="capNote">Nothing changed yet. Edited values are outlined in red, and their tab gets a dot.</p>';
  for (const k of ['api', 'loc']) {
    const list = [...CHANGES.entries()].filter(([, c]) => c.kind === k);
    if (!list.length) continue;
    h += '<div class="eyebrow" style="margin:6px 0 6px;">' + esc(KIND_LABEL[k]) + ' · ' + list.length + '</div><ul style="list-style:none;padding:0;margin:0 0 12px;">';
    for (const [key, c] of list.slice(0, 400)) {
      h += '<li><span class="ltxt"><span>' + esc(c.label) + '</span><br><span class="chgVal"><del>' + esc(showVal(c.before)) + '</del> → <b>' + esc(showVal(c.after)) + '</b></span></span>'
        + '<button class="subtle undoBtn" data-undo="' + esc(key) + '">Undo</button></li>';
    }
    if (list.length > 400) h += '<li class="capNote">…and ' + (list.length - 400) + ' more (the download review lists them all).</li>';
    h += '</ul>';
  }
  h += '</div><div class="dfoot"><button class="subtle" id="dr-undoall"' + (CHANGES.size ? '' : ' disabled') + '>Undo all</button><span style="flex:1"></span><button class="action" id="dr-dl"' + (CHANGES.size ? '' : ' disabled') + '>⬇ Review &amp; download</button></div>';
  d.innerHTML = h;
}
function toggleDrawer(show) {
  const d = $('#chg-drawer');
  const on = show === undefined ? d.style.display !== 'flex' : show;
  d.style.display = on ? 'flex' : 'none';
  if (on) renderDrawer();
}

// ---- overlays ----
function closeOverlay() { const o = $('#ui-overlay'); if (o) o.remove(); }
function openOverlay(eyebrow, title, bodyHtml, wide) {
  closeOverlay();
  const ov = document.createElement('div'); ov.className = 'uiOverlay'; ov.id = 'ui-overlay';
  ov.innerHTML = `<section class="block"${wide ? ' style="max-width:900px;"' : ''}><div class="block-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h2>${esc(title)}</h2></div><button class="subtle" data-ov-close>Close</button></div><div class="block-body">${bodyHtml}</div></section>`;
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-ov-close]')) closeOverlay(); });
  document.body.appendChild(ov);
  return ov;
}

// ---- JSON editor (lists, groups, whole rows) ----
function openJsonEditor(kind, path, label) {
  const f = FILES[kind]; if (!f) return;
  const cur = getAt(f.data, path);
  const ov = openOverlay(KIND_LABEL[kind] + ' · ' + pathStr(path), label || 'Edit value',
    '<textarea class="jsonArea" spellcheck="false"></textarea><div class="modalFoot"><span class="err"></span>'
    + (isChanged(kind, path) ? '<button class="subtle" data-act="revert">Back to as loaded</button>' : '')
    + '<button class="subtle" data-ov-close>Cancel</button><button class="action" data-act="ok">Apply</button></div>', true);
  const ta = $('textarea', ov); ta.value = JSON.stringify(cur, null, 2); ta.focus();
  ov.addEventListener('click', e => {
    const act = e.target.dataset && e.target.dataset.act; if (!act) return;
    if (act === 'revert') { setValue(kind, path, clone(getAt(f.orig, path)), label); closeOverlay(); renderAll(); return; }
    let v; try { v = JSON.parse(ta.value); } catch (err) { $('.err', ov).textContent = 'Not valid JSON: ' + err.message; return; }
    const shapeErr = shapeProblem(cur, v), er = $('.err', ov);
    if (shapeErr && !er.dataset.warned) { er.textContent = shapeErr + ' Click Apply again to keep it anyway.'; er.dataset.warned = '1'; return; }
    setValue(kind, path, v, label); closeOverlay(); renderAll();
  });
}
// A warning (not a block) when an edit changes the shape the game expects.
function shapeProblem(a, b) {
  const t = x => x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x;
  if (t(a) !== t(b)) return 'This was ' + t(a) + ' and is now ' + t(b) + '.';
  if (t(a) === 'object') {
    const gone = Object.keys(a).filter(k => !(k in b)), added = Object.keys(b).filter(k => !(k in a));
    if (gone.length || added.length) return (gone.length ? 'Removed field(s): ' + gone.join(', ') + '. ' : '') + (added.length ? 'New field(s): ' + added.join(', ') + '.' : '');
    for (const k of Object.keys(a)) if (t(a[k]) !== t(b[k])) return k + ': ' + shapeProblem(a[k], b[k]);
  }
  return '';
}

// ---- editable cells ----
// Every input carries data-k (file) and data-p (path as JSON); one document listener handles them all.
function cellInput(kind, path, val, label, opts) {
  opts = opts || {};
  const p = esc(JSON.stringify(path)), l = esc(label || '');
  if (val !== null && typeof val === 'object') {
    const sum = Array.isArray(val) ? '[' + val.length + '] ' + oneLine(JSON.stringify(val).slice(1, -1), 40) : '{' + Object.keys(val).length + '} ' + oneLine(Object.keys(val).join(', '), 40);
    return '<button class="nestBtn" data-k="' + kind + '" data-p="' + p + '" data-l="' + l + '" title="Edit as JSON">' + esc(sum) + '</button>';
  }
  const isNum = typeof val === 'number', s = val === null ? 'null' : String(val);
  return '<input class="cell' + (isNum ? ' num' : '') + '" data-k="' + kind + '" data-p="' + p + '" data-l="' + l + '"' + (opts.floatOk ? ' data-f="1"' : '')
    + ' value="' + esc(s) + '"' + (isNum ? ' inputmode="decimal"' : ' size="' + Math.min(48, Math.max(6, s.length + 2)) + '"') + ' title="' + esc(s) + '">';
}
function resLine(v, col, show) {
  if (show) { const s = show(v); return s !== String(v) ? '<span class="res">' + esc(s) + '</span>' : ''; }
  if (col && TIME_COL_RE.test(col) && typeof v === 'number') { const t = fmtTime(v); return t ? '<span class="res">' + esc(t) + '</span>' : ''; }
  const r = resolveCell(v);
  return r ? '<span class="res" title="' + esc(r) + '">' + esc(oneLine(r, 60)) + '</span>' : '';
}
function parseCell(input, orig) {
  const s = input.value.replace(/,/g, input.classList.contains('num') ? '' : ',');
  if (typeof orig === 'number') {
    if (s.trim() === '' || !Number.isFinite(Number(s))) return { ok: false, err: 'Must be a number' };
    const n = Number(s);
    if (Number.isInteger(orig) && !Number.isInteger(n) && !input.dataset.f) return { ok: false, err: 'Must be a whole number' };
    if (Number.isInteger(n) && Math.abs(n) > 2147483647) return { ok: false, err: 'Too big (the game keeps 32-bit numbers)' };
    if (input.dataset.min != null && n < Number(input.dataset.min)) return { ok: false, err: 'Allowed: ' + fmtNum(input.dataset.min) + ' or more' };
    if (input.dataset.max != null && n > Number(input.dataset.max)) return { ok: false, err: 'Allowed: up to ' + fmtNum(input.dataset.max) };
    return { ok: true, val: n };
  }
  if (typeof orig === 'boolean') return s === 'true' || s === 'false' ? { ok: true, val: s === 'true' } : { ok: false, err: 'Must be true or false' };
  if (orig === null) { try { return { ok: true, val: JSON.parse(s) }; } catch (e) { return { ok: true, val: s }; } }
  return { ok: true, val: input.value };
}
function onCellChange(el) {
  const kind = el.dataset.k, path = JSON.parse(el.dataset.p), f = FILES[kind];
  const orig = getAt(f.orig, path), cur = getAt(f.data, path);
  const r = el.tagName === 'TEXTAREA' ? { ok: true, val: el.value } : parseCell(el, orig === undefined ? cur : orig);
  const box = el.closest('td, .field, .cellBox') || el.parentElement;
  if (!r.ok) { box.classList.add('bad'); toast(r.err + ' (' + pathStr(path) + ')', true); el.value = cur; setTimeout(() => box.classList.remove('bad'), 1500); return; }
  setValue(kind, path, r.val, el.dataset.l);
  box.classList.toggle('changed', isChanged(kind, path));
  const res = box.querySelector('.res'), col = path[path.length - 1];
  const nr = resLine(r.val, typeof col === 'string' ? col : '');
  if (res && !res.dataset.keep) res.outerHTML = nr || ''; else if (nr && !res) box.insertAdjacentHTML('beforeend', nr);
  el.title = el.value;
}

// ---- search (Ctrl+K) ----
const QS = { hits: [], sel: 0 };
function searchEntries(q) {
  const out = [], ql = q.toLowerCase();
  for (const t of visibleTabs()) {
    const g = TAB_GROUPS.find(x => x.id === t.group).label;
    if ((t.label + ' ' + (t.keywords || '') + ' ' + (t.views || []).map(v => V[v].table + ' ' + V[v].title).join(' ')).toLowerCase().includes(ql)) out.push({ label: t.label, where: g, go: () => showTab(t.id) });
  }
  if (FILES.api) {
    const d = FILES.api.data;
    for (const t of ['const_ints', 'const_floats', 'const_strs']) (d[t] || []).forEach(r => { if (out.length < 60 && String(r.id).toLowerCase().includes(ql)) out.push({ label: r.id, where: 'Constant', go: () => { CONST_STATE.q = r.id; showTab('consts'); } }); });
    if (ql.length >= 3) for (const [id, e] of ENTITY) {
      if (out.length >= 60) break;
      const nm = entityName(id) || '';
      if (id.toLowerCase().includes(ql) || nm.toLowerCase().includes(ql)) out.push({ label: (nm ? nm + ' ' : '') + '(' + id + ')', where: e.table, icon: anyIcon(id, 18), go: () => jumpTo('api', [e.table, e.row]) });
    }
  }
  return out.slice(0, 40);
}
function qsRender() {
  const d = $('#qs-drop');
  d.innerHTML = QS.hits.length ? QS.hits.map((h, i) => `<div class="qsrow${i === QS.sel ? ' sel' : ''}" data-qs="${i}">${h.icon || ''}<span>${esc(h.label)}</span><span class="qsin">${esc(h.where)}</span></div>`).join('') : '<div class="qsnone">Nothing found</div>';
  d.style.display = 'block';
}
function qsPick(i) { const h = QS.hits[i]; if (!h) return; $('#qs').value = ''; $('#qs-drop').style.display = 'none'; $('#qs').blur(); h.go(); }
function wireSearch() {
  const qs = $('#qs');
  qs.addEventListener('input', () => { const q = qs.value.trim(); if (!q) { $('#qs-drop').style.display = 'none'; return; } QS.hits = searchEntries(q); QS.sel = 0; qsRender(); });
  qs.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); QS.sel = Math.min(QS.hits.length - 1, QS.sel + 1); qsRender(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); QS.sel = Math.max(0, QS.sel - 1); qsRender(); }
    else if (e.key === 'Enter') { e.preventDefault(); qsPick(QS.sel); }
    else if (e.key === 'Escape') { qs.value = ''; $('#qs-drop').style.display = 'none'; qs.blur(); }
  });
  qs.addEventListener('blur', () => setTimeout(() => { $('#qs-drop').style.display = 'none'; }, 150));
  $('#qs-drop').addEventListener('mousedown', e => { const r = e.target.closest('[data-qs]'); if (r) { e.preventDefault(); qsPick(+r.dataset.qs); } });
}

// ---- help, guides ----
function openHelp() {
  openOverlay('Help', 'Keyboard shortcuts', `<table class="kbdTable">
    <tr><td><kbd>Ctrl</kbd>+<kbd>S</kbd></td><td>Review changes and download</td></tr>
    <tr><td><kbd>Ctrl</kbd>+<kbd>K</kbd> or <kbd>/</kbd></td><td>Search tabs, tables, constants and names</td></tr>
    <tr><td><kbd>[</kbd> and <kbd>]</kbd></td><td>Previous / next tab</td></tr>
    <tr><td><kbd>1</kbd> – <kbd>6</kbd></td><td>Jump to ${TAB_GROUPS.map(g => esc(g.label)).join(', ')}</td></tr>
    <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Move between tabs while a tab button is selected</td></tr>
    <tr><td><kbd>C</kbd></td><td>Open the list of changes</td></tr>
    <tr><td><kbd>?</kbd></td><td>This help</td></tr>
    <tr><td><kbd>Esc</kbd></td><td>Close a window or the search</td></tr></table>
    <div class="capNote">Single-key shortcuts only work when you are not typing in a box. You can also drop apiparams.json or locdat.json anywhere on the page.</div>`);
}
function openEditGuide() {
  openOverlay('Guide', 'How to edit the files', `<ol style="font-size:13px; line-height:1.7; padding-left:20px; margin:0;">
    <li><b>Back up</b> the original apiparams.json and locdat.json before you change anything. The download review also offers a copy of each file as you loaded it.</li>
    <li><b>Load</b> them with the two buttons at the top, or drop them on the page. Either works alone; with both, every id shows its English name.</li>
    <li><b>Edit.</b> Pick a section (keys 1-6) and a tab. Click a value to change it; a red outline and a dot on the tab show what changed. Lists and groups open as JSON. "Bulk edit" changes a column for every row you have filtered to.</li>
    <li><b>Check.</b> The File check at the top looks for things that commonly break the game: duplicate ids, links to ids that don't exist, text keys with no text, changed types.</li>
    <li><b>Download.</b> The review lists every change. The file keeps its name and its exact formatting, so only the values you changed differ from the original.</li>
    <li><b>Put the files back</b> where your game or server reads them, and test. <span class="guess">not confirmed yet</span> Where that is depends on your setup.</li></ol>
    <div class="capNote">The names of tables and fields are the game's own. What each one does is mostly worked out from the data; anything marked "guess" isn't confirmed.</div>`);
}
function openFilesGuide() {
  const rows = TABS.filter(t => t.views).map(t => `<tr><td style="white-space:nowrap; vertical-align:top;"><button class="linkbtn" data-go-tab="${t.id}">${esc(t.label)}</button></td><td>${t.views.map(v => `<b>${esc(V[v].table)}</b>: ${esc(V[v].note || V[v].title)}`).join('<br>')}</td></tr>`).join('');
  openOverlay('Guide', "What's in these files", `<p style="font-size:13px; margin-top:0;"><b>apiparams.json</b> holds the game's numbers: constants and about 90 tables (items, prices, weapons, research costs, fighters, quests, enemies, floors, shops...). <b>locdat.json</b> holds every piece of English text (loc) and the subtitle timings (sbt). apiparams names point into locdat as <code>SECTION.TXT_ID</code>.</p>
    <table class="kbdTable" style="font-size:12px;">${rows}</table><div class="capNote">Descriptions are guesses from the names and data.</div>`, true);
}

// ---- first-run tour ----
const TOUR_STEPS = [
  { sel: '#chip-api', title: 'Load apiparams.json', text: 'Start here: the game\'s numbers (prices, stats, costs, rules).' },
  { sel: '#chip-loc', title: 'Load locdat.json', text: 'Then the game\'s text. With both loaded, every id shows its English name.' },
  { sel: '#btn-guides', title: 'Guides', text: 'How to edit the files safely, and what each table holds.' },
  { sel: '.stickyNav', title: 'The tabs', text: 'Six sections hold the tabs: Account, Items, Fighters, Run & Floors, Text and Tools. A dot means you changed something there.', fallback: 'They appear once a file is loaded.' },
  { sel: '#qs', title: 'Search', text: "Press Ctrl+K and type a name, id or constant, like 'bloodnium' or 'ABDUCT', to go straight to it." },
  { sel: '#statusbar', title: 'Status bar', text: 'Counts your unsaved changes and shows the File check. Changes lists every edit with an Undo.', fallback: 'It appears once a file is loaded.' },
  { sel: '#btn-download', title: 'Download safely', text: 'Download shows a review of every change first, and can give you a copy of the originals. Files keep their name and formatting.' },
  { sel: null, title: "That's it", text: 'Press ? any time for shortcuts. You can replay this tour from the More menu.' },
];
const TOUR = { i: 0, on: false };
function tourVisible(el) { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
function tourShow() {
  const step = TOUR_STEPS[TOUR.i]; if (!step) return tourEnd(true);
  let root = $('#ui-tour');
  if (!root) { root = document.createElement('div'); root.id = 'ui-tour'; document.body.appendChild(root); }
  const el = step.sel ? $(step.sel) : null, vis = tourVisible(el);
  if (vis) el.scrollIntoView({ block: 'nearest' });
  const last = TOUR.i === TOUR_STEPS.length - 1;
  root.innerHTML = `<div class="tourShade"></div><div class="tourHole"></div><div class="tourCard" tabindex="-1"><div class="tourStep">${TOUR.i + 1} of ${TOUR_STEPS.length}</div><h3>${esc(step.title)}</h3><p>${esc(step.text)}${!vis && step.fallback ? ' <i>(' + esc(step.fallback) + ')</i>' : ''}</p><div class="tourBtns"><button class="subtle" id="tour-skip">${last ? 'Close' : 'Skip'}</button><span style="flex:1"></span>${TOUR.i ? '<button class="subtle" id="tour-back">Back</button>' : ''}<button class="action" id="tour-next">${last ? 'Done' : 'Next'}</button></div></div>`;
  const hole = $('.tourHole', root), card = $('.tourCard', root), cw = Math.min(340, innerWidth - 24);
  card.style.width = cw + 'px';
  let left, top; const ch = card.offsetHeight;
  if (vis) {
    const r = el.getBoundingClientRect();
    hole.style.cssText = `display:block; left:${r.left - 6}px; top:${r.top - 6}px; width:${r.width + 12}px; height:${r.height + 12}px;`; $('.tourShade', root).style.display = 'none';
    left = Math.max(12, Math.min(r.left, innerWidth - cw - 12)); top = r.bottom + 14; if (top + ch > innerHeight - 12) top = Math.max(12, r.top - ch - 14);
  } else { left = Math.max(12, (innerWidth - cw) / 2); top = Math.max(12, (innerHeight - ch) / 2); }
  card.style.left = left + 'px'; card.style.top = top + 'px';
  $('#tour-next').onclick = () => { if (last) tourEnd(true); else { TOUR.i++; tourShow(); } };
  const bk = $('#tour-back'); if (bk) bk.onclick = () => { TOUR.i--; tourShow(); };
  $('#tour-skip').onclick = () => tourEnd(true);
  $('#tour-next').focus({ preventScroll: true });
}
function tourStart() { closeOverlay(); TOUR.i = 0; TOUR.on = true; tourShow(); }
function tourEnd(done) { TOUR.on = false; const r = $('#ui-tour'); if (r) r.remove(); if (done) lsSet('lidApi.tour', 'done'); }
function tourAuto() {
  if (lsGet('lidApi.tour') === 'done' || navigator.webdriver) return;
  if (!window.matchMedia || window.matchMedia('(max-width: 640px), (pointer: coarse)').matches) return;
  setTimeout(() => { if (lsGet('lidApi.tour') !== 'done' && !$('#ui-overlay') && !FILES.api && !FILES.loc) tourStart(); }, 700);
}
