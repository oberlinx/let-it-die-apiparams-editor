// ==== Table views: one apiparams table shown as a list with filters, details per row, and bulk edits ====
// Used by every tab that lists views in TABS, and by All tables (with every column).
const VS = {};          // view key -> { q, facets, page, sort, dir, open: Set, onlyChanged, hl }
const VIEW_TAB = {};    // tab id -> the view key shown on it
const PAGE = 100;
function vstate(k) { return VS[k] || (VS[k] = { q: '', facets: {}, page: 0, sort: null, dir: 1, open: new Set(), onlyChanged: false, hl: null }); }
function viewOf(k) { return V[k] || (k.startsWith('table:') ? genericView(k.slice(6)) : null); }
function genericView(t) {
  const rows = FILES.api.data[t] || [];
  const cols = tableCols(rows).map(c => [c, c || 'value', { hint: colHint(c) }]);
  const idf = rows[0] && typeof rows[0] === 'object' ? ID_FIELDS.find(k => k in rows[0]) : null;
  return { table: t, title: t, key: idf, cols, generic: true, note: '' };
}
function tableCols(rows) {
  const cols = [], seen = new Set();
  for (const r of rows) {
    if (r === null || typeof r !== 'object' || Array.isArray(r)) { if (!seen.has('')) { seen.add(''); cols.push(''); } continue; }
    for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); cols.push(k); }
  }
  return cols;
}
const colPath = c => c === '' ? [] : c.split('.');
function rowName(view, r) {
  if (!r || typeof r !== 'object') return '';
  if (view.nameField && typeof r[view.nameField] === 'string') return locText(r[view.nameField]) || r[view.nameField];
  if (view.key && typeof r[view.key] === 'string') return entityName(r[view.key]) || '';
  for (const f of NAME_FIELDS) if (typeof r[f] === 'string') return locText(r[f]) || '';
  return '';
}
function rowLabel(view, r, i) {
  const id = view.key && r && typeof r === 'object' ? r[view.key] : null, nm = rowName(view, r);
  return view.table + ' ' + (id != null ? id : '#' + i) + (nm && nm !== id ? ' (' + oneLine(nm, 30) + ')' : '');
}
function viewRows(k) {
  const view = viewOf(k), st = vstate(k), rows = FILES.api.data[view.table] || [];
  const q = st.q.trim().toLowerCase();
  let idx = rows.map((_, i) => i);
  for (const [f, v] of Object.entries(st.facets)) if (v !== '') idx = idx.filter(i => String(getAt(rows[i], colPath(f))) === v);
  if (q) idx = idx.filter(i => {
    const r = rows[i];
    if (JSON.stringify(r).toLowerCase().includes(q)) return true;
    const nm = rowName(view, r); if (nm && nm.toLowerCase().includes(q)) return true;
    if (r && typeof r === 'object') for (const v of Object.values(r)) { const n = resolveCell(v); if (n && n.toLowerCase().includes(q)) return true; }
    return false;
  });
  if (st.onlyChanged) idx = idx.filter(i => changeCount('api', [view.table, i]) > 0);
  if (st.sort != null) {
    const c = st.sort, dir = st.dir;
    const val = i => c === '#name' ? rowName(view, rows[i]) : getAt(rows[i], colPath(c));
    const str = x => x === undefined ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x);
    idx.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : str(x).localeCompare(str(y), 'en', { numeric: true })) * dir; });
  }
  return idx;
}
function floatColsOf(t) {
  const s = new Set();
  for (const r of (FILES.api.orig[t] || [])) if (r && typeof r === 'object') for (const [k, v] of Object.entries(r)) if (typeof v === 'number' && !Number.isInteger(v)) s.add(k);
  return s;
}

// ---- the tab: a block with sub-tabs, one per view ----
function renderViewsTab(t) {
  const views = t.views.filter(k => FILES.api && Array.isArray(FILES.api.data[V[k].table]));
  if (!views.includes(VIEW_TAB[t.id])) VIEW_TAB[t.id] = views[0];
  const k = VIEW_TAB[t.id], g = TAB_GROUPS.find(x => x.id === t.group);
  const sub = views.length > 1 ? `<div class="subTabs">${views.map(v => `<button class="subTab ${v === k ? 'active' : ''}" data-subview="${v}" data-subtab="${t.id}">${esc(V[v].title)} <span class="faint">${fmtNum(FILES.api.data[V[v].table].length)}</span>${changeCount('api', [V[v].table]) ? ' <span class="dotChg"></span>' : ''}</button>`).join('')}</div>` : '';
  return `<section class="block"><div class="block-head"><div><div class="eyebrow">${esc(g.label)}</div><h2>${esc(t.label)}</h2></div><div class="id">${views.map(v => esc(V[v].table)).join(' · ')}</div></div><div class="block-body">${sub}${viewHtml(k)}</div></section>`;
}
function wireViewsTab() { drawView(VIEW_TAB[activeTab]); }

function viewHtml(k) {
  const view = viewOf(k), st = vstate(k), rows = FILES.api.data[view.table];
  const facets = (view.facets || []).map(([f, label, show]) => {
    const vals = [...new Set(rows.map(r => getAt(r, colPath(f))).filter(v => v !== undefined && typeof v !== 'object').map(String))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (vals.length < 2 || vals.length > 200) return '';
    return `<select data-vfacet="${esc(f)}" data-view="${k}" title="${esc(label)}"><option value="">${esc(label)}: all</option>${vals.map(v => `<option value="${esc(v)}" ${st.facets[f] === v ? 'selected' : ''}>${esc(show ? show(v) : v)}</option>`).join('')}</select>`;
  }).join('');
  const numCols = (view.cols || []).filter(([c]) => rows.some(r => typeof getAt(r, colPath(c)) === 'number'));
  const bulk = numCols.length ? `<details class="subDetails" style="margin-top:10px;"><summary>Bulk edit the rows shown</summary><div class="subDetailsBody"><div class="toolbar" style="margin:0;">
      <select id="bk-col">${numCols.map(([c, l]) => `<option value="${esc(c)}">${esc(l)} (${esc(c)})</option>`).join('')}</select>
      <select id="bk-op"><option value="set">set to</option><option value="add">add</option><option value="mul">multiply by</option></select>
      <input type="text" class="inp" id="bk-val" style="width:120px;" placeholder="value" inputmode="decimal">
      <button class="action" data-bulk="${k}">Apply</button>
      ${(view.presets || []).map((p, i) => `<button class="subtle" data-preset="${i}" data-view="${k}" title="${esc(p.cols.join(', '))}">${esc(p.label)}</button>`).join('')}</div>
      <div class="capNote" style="margin-bottom:0;">Changes that column on every row that matches the filter (all pages). Whole-number columns are rounded. Each row shows in Changes with its own Undo.</div></div></details>` : '';
  return `<div class="toolbar"><input type="search" class="inp grow" data-vq="${k}" placeholder="Filter by name, id or any value" value="${esc(st.q)}">${facets}
    <label class="muted" style="font-size:12px; white-space:nowrap;"><input type="checkbox" data-vchanged="${k}" ${st.onlyChanged ? 'checked' : ''}> Changed only</label><span class="count" id="vcount"></span></div>
    ${view.note ? `<div class="capNote" style="margin-top:-4px;">${esc(view.note)}${view.generic ? '' : ' <span class="guess">guess</span>'}</div>` : ''}
    <div class="gridWrap" id="vgrid"></div><div class="pager" id="vpager"></div>${bulk}`;
}

function drawView(k) {
  const view = viewOf(k), st = vstate(k), t = view.table, rows = FILES.api.data[t];
  const idx = viewRows(k), pages = Math.max(1, Math.ceil(idx.length / PAGE));
  if (st.hl != null) { const at = idx.indexOf(st.hl); if (at >= 0) st.page = Math.floor(at / PAGE); }
  if (st.page >= pages) st.page = pages - 1;
  const slice = idx.slice(st.page * PAGE, st.page * PAGE + PAGE);
  const floats = floatColsOf(t);
  const cols = view.cols && view.cols.length ? view.cols : tableCols(rows).map(c => [c, c || 'value', {}]);
  const hasName = !view.generic && (view.key || view.nameField || rows.some(r => r && typeof r === 'object' && NAME_FIELDS.some(f => f in r)));
  const th = (c, label, extra) => `<th data-vsort="${esc(c)}" data-view="${k}" class="${st.sort === c ? 'sorted' : ''}">${esc(label)}${st.sort === c ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}${extra || ''}</th>`;
  let h = '<table class="dg"><thead><tr><th class="rn" style="z-index:3;">#</th>' + (hasName ? th('#name', 'Name') : '');
  for (const [c, label, o] of cols) { const hint = (o && o.hint) || (view.generic ? '' : c !== label ? c : ''); h += th(c, label, hint ? `<span class="hint">${esc(hint)}</span>` : ''); }
  h += '</tr></thead><tbody>';
  for (const i of slice) {
    const r = rows[i], label = rowLabel(view, r, i), open = st.open.has(i), dirty = changeCount('api', [t, i]) > 0;
    h += `<tr class="${st.hl === i ? 'hl' : ''}" ${st.hl === i ? 'id="hlrow"' : ''}><td class="rn"><button class="rowBtn" data-vopen="${i}" data-view="${k}" title="Every field of this row">${open ? '▾' : '▸'} ${i}</button>${dirty ? '<span class="dotChg"></span>' : ''}</td>`;
    if (hasName) {
      const nm = rowName(view, r), id = view.key && r ? r[view.key] : '';
      h += `<td class="nameCell"><div class="nmWrap">${view.icon ? iconFor(view.icon, r, view.key, 26) : ''}<div><div class="nm">${esc(nm || id || '—')}</div>${id && nm !== id ? `<div class="res">${esc(id)}</div>` : ''}</div></div></td>`;
    }
    for (const [c, , o] of cols) {
      const path = [t, i].concat(colPath(c)), v = getAt(rows, [i].concat(colPath(c)));
      if (v === undefined) { h += '<td class="faint" style="padding:5px 8px;">–</td>'; continue; }
      h += `<td class="${isChanged('api', path) ? 'changed' : ''}">${cellInput('api', path, v, label + ' · ' + (c || 'value'), { floatOk: floats.has(c) })}${resLine(v, c, o && o.show)}</td>`;
    }
    h += '</tr>';
    if (open) h += `<tr class="detailRow"><td colspan="${cols.length + 1 + (hasName ? 1 : 0)}">${rowDetail(view, i)}</td></tr>`;
  }
  if (!slice.length) h += `<tr><td colspan="${cols.length + 2}" class="muted" style="padding:14px;">No rows match.</td></tr>`;
  $('#vgrid').innerHTML = h + '</tbody></table>';
  $('#vcount').textContent = fmtNum(idx.length) + (idx.length !== rows.length ? ' of ' + fmtNum(rows.length) : '') + ' row' + (rows.length === 1 ? '' : 's');
  $('#vpager').innerHTML = pages > 1 ? `<button class="subtle" data-vpage="-1" data-view="${k}" ${st.page ? '' : 'disabled'}>‹ Prev</button><span>Page ${st.page + 1} of ${pages}</span><button class="subtle" data-vpage="1" data-view="${k}" ${st.page < pages - 1 ? '' : 'disabled'}>Next ›</button>` : '';
  const hl = $('#hlrow'); if (hl) setTimeout(() => { hl.scrollIntoView({ block: 'center' }); st.hl = null; }, 30);
}
// Every field of a row, as labelled boxes (lists and groups open as JSON).
function rowDetail(view, i) {
  const t = view.table, r = FILES.api.data[t][i], label = rowLabel(view, r, i);
  if (!r || typeof r !== 'object') return '';
  const floats = floatColsOf(t);
  return `<div class="grid detailGrid">${Object.keys(r).map(c => {
    const path = [t, i, c];
    return `<div class="field cellBox ${isChanged('api', path) ? 'changed' : ''}"><label title="${esc(colHint(c))}">${esc(c)}</label>${cellInput('api', path, r[c], label + ' · ' + c, { floatOk: floats.has(c) })}${resLine(r[c], c)}</div>`;
  }).join('')}</div><div class="toolbar" style="margin:8px 0 0;"><button class="subtle" data-json-k="api" data-json-p="${esc(JSON.stringify([t, i]))}" data-json-l="${esc(label)}">Edit the whole row as JSON</button>${changeCount('api', [t, i]) ? `<button class="subtle" data-row-revert="${esc(JSON.stringify([t, i]))}">Undo this row's changes</button>` : ''}</div>`;
}

// Bulk edit: op on column c of every row the view's filter matches.
function bulkApply(k, c, op, val) {
  const view = viewOf(k), t = view.table, rows = FILES.api.data[t], idx = viewRows(k);
  const floats = floatColsOf(t);
  let n = 0;
  batch(() => {
    for (const i of idx) {
      const p = colPath(c), cur = getAt(rows[i], p), orig = getAt(FILES.api.orig[t][i], p);
      if (typeof cur !== 'number') continue;
      let nv = op === 'set' ? val : op === 'add' ? cur + val : cur * val;
      if (Number.isInteger(orig) && !floats.has(c)) nv = Math.round(nv);
      nv = Math.max(-2147483648, Math.min(2147483647, nv));
      if (nv !== cur) { setValue('api', [t, i].concat(p), nv, rowLabel(view, rows[i], i) + ' · ' + c); n++; }
    }
  });
  return n;
}
