// Shared UI: toast, theme, status bar, changes drawer, JSON editor, editable cells.
const $ = (s, r) => (r || document).querySelector(s);
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtNum(n) { return Number(n).toLocaleString('en-US'); }
function fmtTime(sec) {
  if (typeof sec !== 'number' || sec <= 0) return '';
  const d = new Date(sec * 1000); if (isNaN(d)) return '';
  return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

let toastTimer = null;
function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (isErr ? ' error' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast' + (isErr ? ' error' : ''); }, isErr ? 5000 : 2600);
}

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#btn-theme').textContent = t === 'light' ? '☾' : '☀';
  try { localStorage.setItem('lidApiTheme', t); } catch (e) {}
}

// ---- status bar + header buttons ----
function refreshChrome() {
  for (const k of ['api', 'loc']) {
    const f = FILES[k], chip = $('#chip-' + k), btn = $('#btn-dl-' + k);
    chip.classList.toggle('ok', !!f);
    $('#' + k + '-label').textContent = f ? f.name + ' (' + (f.size / 1048576).toFixed(1) + ' MB)' : 'Load ' + KIND_LABEL[k];
    btn.disabled = !f;
    const n = changeCount(k);
    btn.textContent = '⬇ ' + KIND_LABEL[k] + (n ? ' (' + n + ')' : '');
  }
  const any = FILES.api || FILES.loc;
  $('#statusbar').style.display = any ? 'flex' : 'none';
  $('#sb-file').textContent = ['api', 'loc'].filter(k => FILES[k]).map(k => FILES[k].name).join(' + ');
  const n = CHANGES.size;
  $('#sb-state').innerHTML = n ? '<span class="sbdirty">' + n + ' unsaved change' + (n === 1 ? '' : 's') + '</span>' : '<span class="sbclean">No changes</span>';
  document.querySelectorAll('.tabbtn[data-tab]').forEach(b => {
    const t = TABS.find(x => x.id === b.dataset.tab);
    b.classList.toggle('dirty', !!(t && t.dirty && t.dirty()));
  });
  if ($('#chg-drawer').style.display === 'flex') renderDrawer();
}
function onChanged() { refreshChrome(); }

// ---- changes drawer ----
function showVal(v) {
  if (v === undefined) return '(none)';
  const s = typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v);
  return s.length > 160 ? s.slice(0, 159) + '…' : s;
}
function renderDrawer() {
  const d = $('#chg-drawer');
  let h = '<div class="dhead"><h2>Changes</h2><button class="subtle" id="dr-close">Close</button></div><div class="dbody">';
  if (!CHANGES.size) h += '<p class="muted">Nothing changed yet. Edited values are outlined in red.</p>';
  for (const k of ['api', 'loc']) {
    const list = [...CHANGES.entries()].filter(([, c]) => c.kind === k);
    if (!list.length) continue;
    h += '<div class="grpHead">' + esc(KIND_LABEL[k]) + ' · ' + list.length + '</div><ul style="list-style:none;padding:0;margin:0;">';
    for (const [key, c] of list) {
      h += '<li><div class="ltxt"><div>' + esc(c.label) + '</div><div class="chgPath">' + esc(pathStr(c.path)) + '</div>'
        + '<div class="chgVal"><del>' + esc(showVal(c.before)) + '</del> → <b>' + esc(showVal(c.after)) + '</b></div></div>'
        + '<button class="subtle undoBtn" data-undo="' + esc(key) + '">Undo</button></li>';
    }
    h += '</ul>';
  }
  h += '</div><div class="dfoot"><button class="subtle" id="dr-undoall"' + (CHANGES.size ? '' : ' disabled') + '>Undo all</button>'
    + (FILES.api ? '<button class="action" data-dl="api">⬇ apiparams.json</button>' : '')
    + (FILES.loc ? '<button class="action" data-dl="loc">⬇ locdat.json</button>' : '') + '</div>';
  d.innerHTML = h;
}
function toggleDrawer(show) {
  const d = $('#chg-drawer');
  const on = show === undefined ? d.style.display !== 'flex' : show;
  d.style.display = on ? 'flex' : 'none';
  if (on) renderDrawer();
}

// ---- JSON editor (nested values, whole rows) ----
function openJsonEditor(kind, path, label) {
  const f = FILES[kind]; if (!f) return;
  const cur = getAt(f.data, path);
  const ov = document.createElement('div'); ov.className = 'uiOverlay';
  ov.innerHTML = '<div class="block"><div class="block-head"><div><div class="eyebrow">' + esc(KIND_LABEL[kind]) + ' · ' + esc(pathStr(path)) + '</div><h2>' + esc(label || 'Edit value') + '</h2></div></div>'
    + '<div class="block-body"><textarea class="jsonArea" spellcheck="false"></textarea>'
    + '<div class="modalFoot"><span class="err"></span>' + (isChanged(kind, path) ? '<button class="subtle" data-act="revert">Back to as loaded</button>' : '')
    + '<button class="subtle" data-act="cancel">Cancel</button><button class="action" data-act="ok">Apply</button></div></div></div>';
  const ta = $('textarea', ov); ta.value = JSON.stringify(cur, null, 2);
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  ov.addEventListener('click', e => {
    if (e.target === ov) return close();
    const act = e.target.dataset && e.target.dataset.act; if (!act) return;
    if (act === 'cancel') return close();
    if (act === 'revert') { setValue(kind, path, clone(getAt(f.orig, path)), label); close(); renderTab(); return; }
    let v; try { v = JSON.parse(ta.value); } catch (err) { $('.err', ov).textContent = 'Not valid JSON: ' + err.message; return; }
    const shapeErr = shapeProblem(cur, v);
    if (shapeErr && !$('.err', ov).dataset.warned) { $('.err', ov).textContent = shapeErr + ' Click Apply again to keep it anyway.'; $('.err', ov).dataset.warned = '1'; return; }
    setValue(kind, path, v, label); close(); renderTab();
  });
  document.body.appendChild(ov); ta.focus();
}
// A warning (not a block) when an edit changes the shape the game expects.
function shapeProblem(a, b) {
  const t = x => x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x;
  if (t(a) !== t(b)) return 'This was ' + t(a) + ' and is now ' + t(b) + '.';
  if (t(a) === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    const gone = ka.filter(k => !(k in b)), added = kb.filter(k => !(k in a));
    if (gone.length || added.length) return (gone.length ? 'Removed field(s): ' + gone.join(', ') + '. ' : '') + (added.length ? 'New field(s): ' + added.join(', ') + '.' : '');
    for (const k of ka) { const p = shapeProblem(a[k], b[k]); if (p && t(a[k]) !== t(b[k])) return k + ': ' + p; }
  }
  return '';
}

// ---- editable cells ----
// Every input carries data-k (file) and data-p (path as JSON); one listener on the panel handles them all.
function cellInput(kind, path, val, label, opts) {
  opts = opts || {};
  const p = esc(JSON.stringify(path)), lbl = esc(label || '');
  if (val !== null && typeof val === 'object') {
    const sum = Array.isArray(val) ? '[' + val.length + '] ' + oneLine(JSON.stringify(val).slice(1, -1), 40) : '{' + Object.keys(val).length + '} ' + oneLine(Object.keys(val).join(', '), 40);
    return '<button class="nestBtn" data-k="' + kind + '" data-p="' + p + '" data-l="' + lbl + '" title="Edit as JSON">' + esc(sum || '[]') + '</button>';
  }
  const isNum = typeof val === 'number';
  const s = val === null ? 'null' : String(val);
  const cls = 'cell' + (isNum ? ' num' : '');
  return '<input class="' + cls + '" data-k="' + kind + '" data-p="' + p + '" data-l="' + lbl + '"' + (opts.floatOk ? ' data-f="1"' : '')
    + ' value="' + esc(s) + '"' + (isNum ? '' : ' size="' + Math.min(48, Math.max(8, s.length + 2)) + '"') + (isNum ? ' inputmode="decimal"' : '') + ' title="' + esc(s) + '">';
}
function resLine(v, col) {
  if (col && TIME_COL_RE.test(col) && typeof v === 'number') { const t = fmtTime(v); return t ? '<span class="res">' + esc(t) + '</span>' : ''; }
  const r = resolveCell(v);
  return r ? '<span class="res" title="' + esc(r) + '">' + esc(oneLine(r, 60)) + '</span>' : '';
}
// Reads an input back into a value of the same type as the original. Returns {ok, val, err}.
function parseCell(input, orig) {
  const s = input.value;
  if (typeof orig === 'number') {
    if (s.trim() === '' || !Number.isFinite(Number(s))) return { ok: false, err: 'Must be a number' };
    const n = Number(s);
    if (Number.isInteger(orig) && !Number.isInteger(n) && !input.dataset.f) return { ok: false, err: 'Must be a whole number' };
    return { ok: true, val: n };
  }
  if (typeof orig === 'boolean') { if (s === 'true' || s === 'false') return { ok: true, val: s === 'true' }; return { ok: false, err: 'Must be true or false' }; }
  if (orig === null) { try { return { ok: true, val: JSON.parse(s) }; } catch (e) { return { ok: true, val: s }; } }
  return { ok: true, val: s };
}
function onCellChange(e) {
  const el = e.target; if (!el.dataset || !el.dataset.p || el.classList.contains('nestBtn')) return;
  const kind = el.dataset.k, path = JSON.parse(el.dataset.p), f = FILES[kind];
  const orig = getAt(f.orig, path);
  const cur = getAt(f.data, path);
  const r = el.tagName === 'TEXTAREA' ? { ok: true, val: el.value } : parseCell(el, orig === undefined ? cur : orig);
  const td = el.closest('td') || el.parentElement;
  if (!r.ok) { td.classList.add('bad'); toast(r.err + ' (' + pathStr(path) + ')', true); el.value = cur; setTimeout(() => td.classList.remove('bad'), 1500); return; }
  setValue(kind, path, r.val, el.dataset.l);
  td.classList.toggle('changed', isChanged(kind, path));
  const res = td.querySelector('.res'); const col = path[path.length - 1];
  const nr = resLine(r.val, typeof col === 'string' ? col : '');
  if (res) res.outerHTML = nr || ''; else if (nr) td.insertAdjacentHTML('beforeend', nr);
  el.title = el.value;
}
