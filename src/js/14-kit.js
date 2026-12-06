// ==== Screen kit: the save editor's list and level-table patterns, driven by a short spec per screen ====
// listBlock(spec): a block with a summary line, segmented filter, sub-tabs with counts, rarity chips, a name filter,
//   drop-down filters, sorting, one row per thing (icon, name, badges, grey id, a few inputs), a ▸ fold-out with every
//   field, a bulk bar for the inputs shown and one-click presets for everything the list shows.
// levelBlock(spec): picker tabs (one per enemy, beast...), then that entry's levels as a compact table of inputs with
//   a column filter and "× for every level".
// Rows are {t, i, r}: table name, row index and the row, so paths are [t, i, field...] and edits go through setValue.

const LS = {}, LSPEC = {}, LV = {}, LVSPEC = {};
function lsState(spec) {
  return LS[spec.key] || (LS[spec.key] = { seg: spec.segs ? spec.segs[0][0] : '', tab: '', q: '', sort: spec.sorts ? spec.sorts[0][0] : '', sel: {}, rar: [], limit: spec.page || 100, open: new Set(), bf: '', bop: 'mul', bval: '' });
}
function lsRows(spec) {
  if (spec._rows && spec._gen === CHANGES_GEN) return spec._rows;
  const rows = spec.rows ? spec.rows() : (FILES.api.data[spec.table] || []).map((r, i) => ({ t: spec.table, i, r }));
  for (const x of rows) x.name = spec.name ? spec.name(x.r, x) : String(x.r.id != null ? x.r.id : x.i);
  spec._rows = rows; spec._gen = CHANGES_GEN; return rows;
}
let CHANGES_GEN = 0;   // bumped on every render so names re-resolve after text edits
// lsPath(): the full path of a field spec ('dur', ['first_rwd', 'money'] or r => field) on one row.
function lsPath(x, f) { if (typeof f === 'function') f = f(x.r); if (f == null) return null; return [x.t, x.i].concat(Array.isArray(f) ? f : [f]); }
function lsFiltered(spec, st, skip) {
  const q = st.q.trim().toLowerCase(), rar = new Set(st.rar.map(Number));
  return lsRows(spec).filter(x => {
    if (skip !== 'seg' && spec.segs) { const s = spec.segs.find(z => z[0] === st.seg); if (s && s[2] && !s[2](x.r, x)) return false; }
    if (skip !== 'tab' && spec.tabs && st.tab) { const s = spec.tabs.find(z => z[0] === st.tab); if (s && !s[2](x.r, x)) return false; }
    if (spec.selects) for (const [k, , , fn] of spec.selects) if (st.sel[k] != null && st.sel[k] !== '' && !fn(x.r, st.sel[k], x)) return false;
    if (q && !(x.name.toLowerCase().includes(q) || String(spec.id ? spec.id(x.r, x) : '').toLowerCase().includes(q) || (spec.search && spec.search(x.r).toLowerCase().includes(q)))) return false;
    if (skip !== 'rar' && spec.rarity && rar.size && !rar.has(Number(spec.rarity(x.r)))) return false;
    return true;
  });
}

function defList(spec) { LSPEC[spec.key] = spec; if (spec.table && !spec.rows) KIT_HOME[spec.table] = KIT_HOME[spec.table] || { key: spec.key }; return spec; }
function listBlock(spec) {
  LSPEC[spec.key] = spec;
  const st = lsState(spec), k = esc(spec.key), all = lsRows(spec);
  const ch = spec.tables ? spec.tables.reduce((a, t) => a + changeCount('api', [t]), 0) : changeCount('api', [spec.table]);
  const sum = (spec.summary ? spec.summary(all) : `<b>${fmtNum(all.length)}</b> ${esc(spec.noun || 'rows')}`) + (ch ? ` · <b>${ch}</b> value${ch === 1 ? '' : 's'} changed` : '');
  const segs = spec.segs ? `<div class="decalSeg" role="group">${spec.segs.map(([v, l]) => `<button type="button" data-ls-seg="${k}" data-v="${esc(v)}" class="${st.seg === v ? 'on' : ''}">${esc(l)} <span class="faint" data-ls-segn="${k}|${esc(v)}"></span></button>`).join('')}</div>` : '';
  const sels = (spec.selects || []).map(([key, label, opts]) => `<select data-ls-sel="${k}" data-v="${esc(key)}" title="${esc(label)}"><option value="">${esc(label)}: any</option>${(typeof opts === 'function' ? opts() : opts).map(([v, l]) => `<option value="${esc(v)}" ${String(st.sel[key]) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`).join('');
  const sorts = spec.sorts ? `<select data-ls-sort="${k}" title="Sort">${spec.sorts.map(([v, l]) => `<option value="${v}" ${st.sort === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : '';
  const numInline = spec.bulkFields || (spec.inline || []).filter(f => typeof f[0] === 'string' && typeof f[1] === 'string' && !(f[2] && (typeof f[2] === 'function' || f[2].text)));
  const bulk = spec.bulk === false || !numInline.length ? '' : `<select data-ls-bf="${k}" title="Which value">${numInline.map(f => `<option value="${esc(f[0])}" ${st.bf === f[0] ? 'selected' : ''}>${esc(f[1])}</option>`).join('')}</select>
      <select data-ls-bop="${k}">${[['mul', 'Multiply by'], ['set', 'Set to'], ['add', 'Add']].map(([v, l]) => `<option value="${v}" ${st.bop === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <input type="text" class="inp" data-ls-bval="${k}" value="${esc(st.bval)}" placeholder="${st.bop === 'mul' ? '2' : '0'}" style="width:80px;" inputmode="decimal">
      <button class="subtle" data-ls-apply="${k}">Apply to all shown</button>`;
  const presets = (spec.presets || []).map((p, n) => `<button class="subtle" data-ls-preset="${k}" data-n="${n}" title="${esc(p.title || '')}">${esc(p.label)}</button>`).join('');
  return `<section class="block" data-ls-root="${k}">
    <div class="block-head"><div><div class="eyebrow">${esc(spec.eyebrow)}</div><h2>${esc(spec.title)}</h2></div>${spec.headRight || ''}</div>
    <div class="block-body">
      ${spec.intro || ''}
      <div class="decalSummary">${sum}</div>
      <div class="toolbar decalBar">${segs}
        <input type="text" class="inp" data-ls-q="${k}" placeholder="${esc(spec.placeholder || 'Filter by name or id...')}" value="${esc(st.q)}" style="flex:1; min-width:150px; max-width:260px;">
        ${sorts}${sels}</div>
      ${spec.tabs ? `<div class="tabbar" style="margin:0 0 10px;" data-ls-tabs="${k}"></div>` : ''}
      ${spec.rarity ? `<div class="stewHlBar decalRar" style="margin:0 0 10px;"><span class="lbl">${esc(spec.rarityLabel || 'Rarity')}:</span><span data-ls-rar="${k}"></span><button type="button" class="subtle" data-ls-rarclear="${k}">Clear</button></div>` : ''}
      ${bulk || presets ? `<div class="toolbar decalBar">${bulk}${presets}${spec.bulkTip ? tip(spec.bulkTip) : ''}<div class="count" data-ls-count="${k}"></div></div>` : `<div class="toolbar"><div class="count" data-ls-count="${k}"></div></div>`}
      <div class="listBlock itList lsList" data-ls-list="${k}" style="max-height:${spec.height || 600}px;"></div>
      ${spec.note ? `<div class="capNote">${spec.note}</div>` : ''}
    </div></section>`;
}

function lsInlineHtml(spec, x, f) {
  const [fs, label, o] = f, opts = (typeof o === 'function' ? o(x.r) : o) || {}, path = lsPath(x, fs); if (!path) return '';
  if (opts.when && !opts.when(x.r)) return opts.blank ? '<span class="itPrice"></span>' : '';
  const v = getAt(FILES.api.data, path); if (v === undefined) return opts.blank ? '<span class="itPrice"></span>' : '';
  const lab = typeof label === 'function' ? label(x.r) : label;
  const input = v !== null && typeof v === 'object' ? cellInput('api', path, v, x.name + ' · ' + lab) : accInput(path, x.name + ' · ' + lab, opts);
  return `<span class="itPrice cellBox ${isChanged('api', path) ? 'changed' : ''}" title="${esc(lab)}"${opts.w ? ` style="--w:${opts.w}px"` : ''}><span class="id">${esc(lab)}</span>${opts.icon ? curIcon(opts.icon, 20) : ''}${input}${opts.after ? `<span class="id">${opts.after(v, x.r)}</span>` : ''}</span>`;
}
function lsMoreHtml(spec, x) {
  const r = x.r, hide = new Set(spec.moreHide || []);
  const scal = Object.keys(r).filter(f => !hide.has(f) && (r[f] === null || typeof r[f] !== 'object'));
  const nest = Object.keys(r).filter(f => !hide.has(f) && r[f] !== null && typeof r[f] === 'object');
  const lab = f => (spec.labels && spec.labels[f]) || f.replace(/_/g, ' ');
  return `<div class="itMore">${spec.moreTop ? spec.moreTop(r, x) : ''}<div class="grid acctRow">${scal.map(f => fieldHtml([x.t, x.i, f], lab(f), { l: x.name + ' · ' + f, float: typeof r[f] === 'number' && !Number.isInteger(r[f]), note: typeof r[f] === 'string' ? (resolveCell(r[f]) ? esc(oneLine(resolveCell(r[f]), 50)) : 'Text') : (TIME_COL_RE.test(f) && r[f] > 1e8 ? esc(fmtTime(r[f])) : '') })).join('')}
    ${nest.map(f => `<div class="field cellBox ${changeCount('api', [x.t, x.i, f]) ? 'changed' : ''}"><label>${esc(lab(f))}</label>${cellInput('api', [x.t, x.i, f], r[f], x.name + ' · ' + f)}<div class="capNote">List: edit as JSON</div></div>`).join('')}</div>
    ${spec.moreBottom ? spec.moreBottom(r, x) : ''}<div class="capNote">${esc(x.t)} row ${x.i}${changeCount('api', [x.t, x.i]) ? ` · <button class="linkbtn" data-ls-revert="${esc(x.t)}|${x.i}">Undo this row's changes</button>` : ''}</div></div>`;
}
function lsRowHtml(spec, x) {
  const st = lsState(spec), ok = x.t + '|' + x.i, open = st.open.has(ok), chg = changeCount('api', [x.t, x.i]);
  const rar = spec.rarity ? spec.rarity(x.r) : null;
  return `<div class="listRow ${chg ? 'itChanged' : ''}" ${rar != null ? `style="--rc:${RAR_COLORS[rar] || '#888'}"` : ''}>
    ${spec.more === false ? '' : `<button class="rowBtn" data-ls-open="${esc(spec.key)}" data-o="${esc(ok)}" title="All fields">${open ? '▾' : '▸'}</button>`}${spec.icon ? spec.icon(x.r, 30, x) : ''}
    <div class="name">${spec.tag ? `<span class="itRar">${spec.tag(x.r, x)}</span>` : rar != null ? `<span class="itRar">r${esc(rar)}</span>` : ''}${esc(x.name)} ${spec.badges ? spec.badges(x.r, x) : ''}${chg ? ' <span class="dotChg"></span>' : ''}</div>
    ${spec.id ? `<div class="id itId" title="${esc(spec.id(x.r, x))}">${esc(spec.id(x.r, x))}</div>` : ''}${spec.middle ? spec.middle(x.r, x) : ''}
    ${(spec.inline || []).map(f => lsInlineHtml(spec, x, f)).join('')}</div>${open ? lsMoreHtml(spec, x) : ''}`;
}
function lsDraw(key) {
  const spec = LSPEC[key], st = lsState(spec), root = document.querySelector(`[data-ls-root="${CSS.escape(key)}"]`); if (!root) return;
  const shown = lsFiltered(spec, st), sorter = spec.sorts && (spec.sorts.find(s => s[0] === st.sort) || spec.sorts[0])[2];
  if (sorter) shown.sort((a, b) => sorter(a.r, b.r, a, b));
  if (spec.segs) { const base = lsFiltered(spec, st, 'seg'); for (const [v, , fn] of spec.segs) { const el = root.querySelector(`[data-ls-segn="${CSS.escape(key + '|' + v)}"]`); if (el) el.textContent = fmtNum(fn ? base.filter(x => fn(x.r, x)).length : base.length); } }
  if (spec.tabs) { const base = lsFiltered(spec, st, 'tab'); root.querySelector('[data-ls-tabs]').innerHTML = [['', 'All'], ...spec.tabs].map(([v, l, fn]) => `<button class="tabbtn ${st.tab === v ? 'active' : ''}" data-ls-tab="${esc(key)}" data-v="${esc(v)}">${esc(l)} (${fmtNum(fn ? base.filter(x => fn(x.r, x)).length : base.length)})</button>`).join(''); }
  if (spec.rarity) {
    const base = lsFiltered(spec, st, 'rar'), cnt = {}; for (const x of base) { const k = spec.rarity(x.r); cnt[k] = (cnt[k] || 0) + 1; }
    const on = new Set(st.rar.map(String));
    root.querySelector('[data-ls-rar]').innerHTML = Object.keys(cnt).sort((a, b) => Number(b) - Number(a)).map(k => `<button type="button" class="stewHlChip ${on.has(k) ? 'on' : ''}" data-ls-chip="${esc(key)}" data-v="${esc(k)}" style="--rc:${RAR_COLORS[k] || '#888'}">${esc(spec.rarityShow ? spec.rarityShow(k) : 'r' + k)} <span>${cnt[k]}</span></button>`).join('');
  }
  const page = shown.slice(0, st.limit);
  root.querySelector('[data-ls-list]').innerHTML = page.map(x => lsRowHtml(spec, x)).join('')
    + (shown.length > page.length ? `<div class="listRow"><button class="subtle" data-ls-more="${esc(key)}">Show ${Math.min(st.limit, shown.length - page.length)} more</button><span class="id">${fmtNum(shown.length - page.length)} more not shown</span></div>` : '')
    || `<div class="listRow muted">${esc(spec.empty || 'Nothing matches.')}</div>`;
  root.querySelector('[data-ls-count]').textContent = fmtNum(shown.length) + ' shown / ' + fmtNum(lsRows(spec).length) + ' total';
  const ap = root.querySelector('[data-ls-apply]'); if (ap) ap.textContent = 'Apply to ' + fmtNum(shown.length) + ' shown';
}
// lsEach(): run fn(row, set, x) on every row the list shows, in one batch; set(field or path, value) records a change.
function lsEach(key, fn, what) {
  const spec = LSPEC[key], st = lsState(spec); let n = 0;
  batch(() => { for (const x of lsFiltered(spec, st)) fn(x.r, (f, v) => {
    const p = lsPath(x, f); if (!p) return; const cur = getAt(FILES.api.data, p);
    if (cur === undefined || cur === v || (typeof cur === 'number' && !Number.isFinite(v))) return;
    setValue('api', p, v, x.name + ' · ' + p.slice(2).join('.')); n++;
  }, x); });
  renderAll(); toast(n ? `${what}: ${fmtNum(n)} value${n === 1 ? '' : 's'} changed` : 'Nothing to change');
}
const roundLike = (orig, v) => Number.isInteger(orig) ? Math.max(-INT_MAX, Math.min(INT_MAX, Math.round(v))) : Math.round(v * 1e6) / 1e6;

// ---------------- level tables ----------------
function lvState(key) { return LV[key] || (LV[key] = { sel: 0, cq: '', all: false, bc: '', bk: '2', every: false }); }
// lvTableHtml(): levels as rows, stats as columns. rows: [{label, cells: {col: path}}]; cols: [name]. Returns HTML.
function lvTableHtml(key, cols, rows, labels) {
  const st = lvState(key), q = st.cq.trim().toLowerCase();
  let show = cols.filter(c => !q || c.toLowerCase().includes(q) || String((labels && labels[c]) || '').toLowerCase().includes(q));
  const more = !st.all && show.length > 14 ? show.length - 14 : 0; if (more) show = show.slice(0, 14);
  const lab = c => (labels && labels[c]) || c;
  return `<div class="toolbar decalBar">
      ${cols.length > 8 ? `<input type="text" class="inp" data-lv-cq="${esc(key)}" placeholder="Filter stats (${cols.length})..." value="${esc(st.cq)}" style="width:200px;">` : ''}
      <span class="id">Stat</span><select data-lv-bc="${esc(key)}">${cols.map(c => `<option value="${esc(c)}" ${st.bc === c ? 'selected' : ''}>${esc(lab(c))}</option>`).join('')}</select>
      <span class="id">×</span><input type="text" class="inp" data-lv-bk="${esc(key)}" value="${esc(st.bk)}" style="width:64px;" inputmode="decimal">
      <button class="subtle" data-lv-apply="${esc(key)}" title="Multiplies that stat at every level in this table">For every level</button>
      ${LVSPEC[key] && LVSPEC[key].everyLabel ? `<label class="stewHlOnly"><input type="checkbox" data-lv-every="${esc(key)}" ${st.every ? 'checked' : ''}> ${esc(LVSPEC[key].everyLabel)}</label>` : ''}
    </div>
    <div class="lvWrap"><table class="dg lvTable"><thead><tr><th>Level</th>${show.map(c => `<th title="${esc(c)}">${esc(lab(c))}</th>`).join('')}${more ? `<th><button class="linkbtn" data-lv-all="${esc(key)}">+${more} more</button></th>` : ''}</tr></thead><tbody>
    ${rows.map(r => `<tr><td class="lvL">${esc(r.label)}</td>${show.map(c => { const p = r.cells[c]; if (!p) return '<td class="faint">–</td>'; const v = getAt(FILES.api.data, p); return `<td class="${isChanged('api', p) ? 'changed' : ''}">${accInput(p, r.name + ' · ' + lab(c), { float: typeof v === 'number' && !Number.isInteger(v) })}</td>`; }).join('')}${more ? '<td></td>' : ''}</tr>`).join('')}
    </tbody></table></div>${st.all && cols.length > 14 && !q ? `<button class="linkbtn" data-lv-all="${esc(key)}">Show fewer stats</button>` : ''}`;
}
// lvApply(): multiply one stat at every level of the rows given (or of every entry when "every" is ticked).
function lvApply(key, rowsList) {
  const st = lvState(key), k = Number(String(st.bk).replace(',', '.'));
  if (!Number.isFinite(k) || String(st.bk).trim() === '') return toast('Type a number, like 2 for double', true);
  let n = 0;
  batch(() => { for (const rows of rowsList) for (const r of rows) { const p = r.cells[st.bc]; if (!p) continue; const v = getAt(FILES.api.data, p); if (typeof v !== 'number') continue; const nv = roundLike(v, v * k); if (nv !== v) { setValue('api', p, nv, r.name + ' · ' + st.bc); n++; } } });
  renderAll(); toast(n ? `${st.bc} ×${k}: ${fmtNum(n)} value${n === 1 ? '' : 's'} changed` : 'Nothing to change');
}
// levelBlock(spec): spec.entries() -> [{id, label, icon, rows, cols, labels, side}], picker tabs, table, optional side html.
function levelBlock(spec) {
  LVSPEC[spec.key] = spec;
  const st = lvState(spec.key), ents = spec.entries(); if (!ents.length) return '';
  if (st.sel >= ents.length) st.sel = 0;
  const e = ents[st.sel]; if (!st.bc || !e.cols.includes(st.bc)) st.bc = e.cols[0] || '';
  return `<section class="block" data-lv-root="${esc(spec.key)}">
    <div class="block-head"><div><div class="eyebrow">${esc(spec.eyebrow)}</div><h2>${esc(spec.title)}</h2></div><span class="id">${ents.length} ${esc(spec.noun || 'entries')}</span></div>
    <div class="block-body">${spec.intro || ''}
      <div class="charTabs">${ents.map((x, i) => `<div class="charTab ${i === st.sel ? 'active' : ''}" data-lv-sel="${esc(spec.key)}" data-v="${i}">${x.icon || ''}${esc(x.label)}${x.rows.some(r => Object.values(r.cells).some(p => isChanged('api', p))) || (x.dirty && x.dirty()) ? ' •' : ''}</div>`).join('')}</div>
      ${e.top || ''}
      ${e.rows.length ? lvTableHtml(spec.key, e.cols, e.rows, e.labels || spec.labels) : '<div class="capNote">No levels.</div>'}
      ${e.side || ''}${spec.note ? `<div class="capNote">${spec.note}</div>` : ''}
    </div></section>`;
}
// pisRows(): level rows from a table whose rows hold lvls[{lvl, pis:[{name,value}], pfs:[...]}] (enemies, beasts).
function pisRows(table, i, which, name) {
  const lv = FILES.api.data[table][i].lvls || [], cols = [];
  const rows = lv.map((l, li) => {
    const cells = {};
    (l[which] || []).forEach((p, pi) => { if (!cols.includes(p.name)) cols.push(p.name); cells[p.name] = [table, i, 'lvls', li, which, pi, 'value']; });
    return { label: 'Lv ' + l.lvl, cells, name: name + ' Lv ' + l.lvl };
  });
  return { rows, cols };
}

// ---------------- one handler set for every kit screen on the tab ----------------
function kitClick(e) {
  const el = e.target.closest('[data-ls-seg],[data-ls-tab],[data-ls-chip],[data-ls-rarclear],[data-ls-open],[data-ls-more],[data-ls-apply],[data-ls-preset],[data-ls-revert],[data-lv-sel],[data-lv-apply],[data-lv-all]');
  if (!el) return false;
  const d = el.dataset;
  if (d.lsSeg) { const st = LS[d.lsSeg]; st.seg = d.v; st.limit = LSPEC[d.lsSeg].page || 100; lsDraw(d.lsSeg); el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); return true; }
  if (d.lsTab) { const st = LS[d.lsTab]; st.tab = d.v; st.limit = LSPEC[d.lsTab].page || 100; lsDraw(d.lsTab); return true; }
  if (d.lsChip) { const st = LS[d.lsChip], s = new Set(st.rar.map(String)); s.has(d.v) ? s.delete(d.v) : s.add(d.v); st.rar = [...s]; lsDraw(d.lsChip); return true; }
  if (d.lsRarclear) { LS[d.lsRarclear].rar = []; lsDraw(d.lsRarclear); return true; }
  if (d.lsOpen) { const st = LS[d.lsOpen]; st.open.has(d.o) ? st.open.delete(d.o) : st.open.add(d.o); lsDraw(d.lsOpen); return true; }
  if (d.lsMore) { LS[d.lsMore].limit += LSPEC[d.lsMore].page || 100; lsDraw(d.lsMore); return true; }
  if (d.lsRevert) { const [t, i] = d.lsRevert.split('|'); batch(() => { for (const [k, c] of [...CHANGES]) if (c.kind === 'api' && c.path[0] === t && c.path[1] === +i) undoChange(k); }); renderAll(); return true; }
  if (d.lsPreset) { const p = LSPEC[d.lsPreset].presets[+d.n]; lsEach(d.lsPreset, p.fn, p.label); return true; }
  if (d.lsApply) {
    const key = d.lsApply, st = LS[key], spec = LSPEC[key], bl = spec.bulkFields || spec.inline.filter(z => typeof z[0] === 'string'), f = st.bf || (bl[0] || [])[0], k = Number(String(st.bval).replace(/,/g, ''));
    if (String(st.bval).trim() === '' || !Number.isFinite(k)) { toast('Type a number first', true); return true; }
    lsEach(key, (r, set) => { const v = r[f]; if (typeof v !== 'number') return; if (spec.skipBulk && spec.skipBulk(r, f)) return; set(f, roundLike(v, st.bop === 'set' ? k : st.bop === 'mul' ? v * k : v + k)); }, (bl.find(z => z[0] === f) || [, f])[1]);
    return true;
  }
  if (d.lvSel) { lvState(d.lvSel).sel = +d.v; renderTab(); return true; }
  if (d.lvAll) { const st = lvState(d.lvAll); st.all = !st.all; renderTab(); return true; }
  if (d.lvApply) {
    const spec = LVSPEC[d.lvApply], st = lvState(d.lvApply), ents = spec.entries();
    lvApply(d.lvApply, st.every ? ents.map(x => x.rows) : [ents[st.sel].rows]); return true;
  }
  return false;
}
function kitChange(e) {
  const t = e.target, d = t.dataset || {};
  if (d.lsSel) { const st = LS[d.lsSel]; st.sel[d.v] = t.value; st.limit = LSPEC[d.lsSel].page || 100; lsDraw(d.lsSel); return true; }
  if (d.lsSort) { LS[d.lsSort].sort = t.value; lsDraw(d.lsSort); return true; }
  if (d.lsBf) { LS[d.lsBf].bf = t.value; return true; }
  if (d.lsBop) { LS[d.lsBop].bop = t.value; return true; }
  if (d.lvBc) { lvState(d.lvBc).bc = t.value; return true; }
  if (d.lvEvery) { lvState(d.lvEvery).every = t.checked; return true; }
  return false;
}
function kitInput(e) {
  const t = e.target, d = t.dataset || {};
  if (d.lsQ) { const st = LS[d.lsQ]; st.q = t.value; st.limit = LSPEC[d.lsQ].page || 100; clearTimeout(st.timer); st.timer = setTimeout(() => lsDraw(d.lsQ), 150); return true; }
  if (d.lsBval) { LS[d.lsBval].bval = t.value; return true; }
  if (d.lvBk) { lvState(d.lvBk).bk = t.value; return true; }
  if (d.lvCq) { const key = d.lvCq; lvState(key).cq = t.value; clearTimeout(LV[key].timer); LV[key].timer = setTimeout(() => { const pos = t.selectionStart; renderTab(); const n = document.querySelector(`[data-lv-cq="${CSS.escape(key)}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 300); return true; }
  return false;
}
// kitWire(): after a kit tab renders: draw its lists and hand the panel's clicks to the kit (extra = the tab's own handler).
function kitWire(extraClick, extraChange) {
  CHANGES_GEN++;
  document.querySelectorAll('[data-ls-root]').forEach(el => lsDraw(el.dataset.lsRoot));
  const panel = $('#tabpanel');
  panel.onclick = e => { if (kitClick(e)) return; if (extraClick) extraClick(e); };
  panel.onchange = e => { if (kitChange(e)) return; if (extraChange) extraChange(e); };
  panel.oninput = kitInput;
}
// kitJump(): show a path on whichever kit screen lists its table; returns true when it did.
const KIT_HOME = {};   // table -> {tab, key (list) or lv (level block), find(rowIndex) -> state changes}
function kitJump(p) {
  const h = KIT_HOME[p[0]]; if (!h || typeof p[1] !== 'number') return false;
  const spec = h.key && LSPEC[h.key];
  if (spec) { const st = lsState(spec); st.q = ''; st.sel = {}; st.rar = []; st.tab = ''; if (spec.segs) st.seg = spec.segs[0][0]; st.open.add(p[0] + '|' + p[1]); if (h.q) st.q = h.q(p[1]); }
  if (h.go) h.go(p);
  showTab(h.tab); return true;
}

function howTo(short, long) { return `<div class="capNote" style="margin:0 0 4px;">${short}</div><details class="howto"><summary>How this works</summary><div class="capNote">${long}</div></details>`; }
