// Tabs: Overview, Constants, Tables, Text, Subtitles, Find.
const TABS = [
  { id: 'overview', label: 'Overview', show: () => true, render: renderOverview },
  { id: 'consts', label: 'Constants', show: () => !!FILES.api, render: renderConsts, dirty: () => ['const_ints', 'const_floats', 'const_strs'].some(t => changeCount('api', [t])) },
  { id: 'tables', label: 'Tables', show: () => !!FILES.api, render: renderTables, dirty: () => [...CHANGES.values()].some(c => c.kind === 'api' && !/^const_/.test(c.path[0])) },
  { id: 'text', label: 'Text', show: () => !!(FILES.loc && FILES.loc.data.loc), render: renderText, dirty: () => changeCount('loc', ['loc']) > 0 },
  { id: 'subs', label: 'Subtitles', show: () => !!(FILES.loc && FILES.loc.data.sbt), render: renderSubs, dirty: () => changeCount('loc', ['sbt']) > 0 },
  { id: 'find', label: 'Find', show: () => true, render: renderFind },
];
let CUR_TAB = 'overview';

function renderTabbar() {
  $('#tabbar').innerHTML = TABS.filter(t => t.show()).map(t => '<button class="tabbtn' + (t.id === CUR_TAB ? ' active' : '') + '" data-tab="' + t.id + '">' + esc(t.label) + '</button>').join('');
  refreshChrome();
}
function showTab(id) { CUR_TAB = id; renderTabbar(); renderTab(); }
function renderTab() {
  const t = TABS.find(x => x.id === CUR_TAB && x.show()) || TABS[0];
  CUR_TAB = t.id;
  const body = $('#panel-body');
  t.render(body);
}

// ================= Overview =================
function headerFields(kind) {
  const d = FILES[kind].data;
  const keys = Object.keys(d).filter(k => !Array.isArray(d[k]) && !(kind === 'loc' && (k === 'loc' || k === 'sbt')));
  if (!keys.length) return '';
  let h = '<div class="grid" style="margin-top:8px;">';
  for (const k of keys) {
    const v = d[k];
    h += '<div class="field' + (isChanged(kind, [k]) ? ' changed' : '') + '"><label>' + esc(k) + '</label>' + cellInput(kind, [k], v, KIND_LABEL[kind] + ' · ' + k) + '</div>';
  }
  return h + '</div><p class="capNote">File header. <span class="guess">guess</span> av / dv look like app and data versions, env the server environment, ctime when the file was made (' + esc(fmtTime(d.ctime && d.ctime.sec) || '?') + '). Probably best left alone.</p>';
}
function renderOverview(body) {
  let h = '';
  for (const k of ['api', 'loc']) {
    const f = FILES[k];
    h += '<div class="block-head" style="margin:0 -16px 12px;"><div><div class="eyebrow">' + (f ? 'Loaded' : 'Not loaded') + '</div><h2>' + KIND_LABEL[k] + '</h2></div>'
      + (f ? '<button class="action" data-dl="' + k + '">⬇ Download</button>' : '<label class="loadchip"><span class="dot"></span>Load ' + KIND_LABEL[k] + '<input type="file" accept=".json" data-load="1"></label>') + '</div>';
    if (!f) { h += '<p class="muted" style="margin:0 0 20px;">' + (k === 'loc' ? 'Load locdat.json to edit the game\'s text and subtitles. With it loaded, names in apiparams (like REWARDBOX.TXT_ITBACK) show their English text.' : 'Load apiparams.json to edit constants, prices, stats and every other table.') + '</p>'; continue; }
    h += '<dl class="kv"><dt>File</dt><dd>' + esc(f.name) + ' · ' + fmtNum(f.size) + ' bytes</dd>'
      + '<dt>Changes</dt><dd>' + (changeCount(k) || 'none') + '</dd>'
      + '<dt>Download format</dt><dd>' + (f.roundTrips ? '<span style="color:var(--good-bright)">✓ Same as loaded</span> <span class="muted">(indent, line endings and escaping kept; with no edits the download is identical byte for byte)</span>' : '<span style="color:var(--warn)">Slightly different</span> <span class="muted">(the values are the same, but spacing or escaping may differ from the original)</span>') + '</dd></dl>';
    h += headerFields(k);
    if (k === 'api') {
      const d = f.data, seen = new Set();
      const groups = TABLE_GROUPS.map(([g, m]) => [g, Object.keys(m).filter(t => Array.isArray(d[t]))]);
      const other = Object.keys(d).filter(t => Array.isArray(d[t]) && !TABLE_DESC[t]);
      if (other.length) groups.push(['Other', other]);
      for (const [g, ts] of groups) {
        if (!ts.length) continue;
        h += '<div class="grpHead">' + esc(g) + '</div><div class="ovGrid">';
        for (const t of ts) {
          seen.add(t); const n = changeCount('api', [t]);
          h += '<div class="ovCard' + (n ? ' dirty' : '') + '" data-open-table="' + esc(t) + '"><div class="t"><b>' + esc(t) + '</b><span class="faint">' + fmtNum(d[t].length) + ' rows' + (n ? ' · ' + n + ' changed' : '') + '</span></div>'
            + '<div class="d">' + esc(TABLE_DESC[t] || 'Not described yet') + (TABLE_DESC[t] ? '' : '') + '</div></div>';
        }
        h += '</div>';
      }
      h += '<p class="capNote" style="margin-top:12px;">The descriptions are <span class="guess">guess</span>es from the names and the data. Tell us what a table really does and it will be updated.</p>';
    } else {
      const d = f.data;
      const nt = (d.loc && d.loc.scts || []).reduce((a, s) => a + (s.txts || []).length, 0);
      h += '<div class="ovGrid" style="margin-top:12px;">'
        + (d.loc ? '<div class="ovCard" data-tab-go="text"><div class="t"><b>Text</b><span class="faint">' + fmtNum(d.loc.scts.length) + ' sections · ' + fmtNum(nt) + ' texts</span></div><div class="d">Every piece of on-screen text, by section</div></div>' : '')
        + (d.sbt ? '<div class="ovCard" data-tab-go="subs"><div class="t"><b>Subtitles</b><span class="faint">' + fmtNum(d.sbt.pkgs.length) + ' packages</span></div><div class="d">Subtitle timings for voiced scenes</div></div>' : '')
        + '</div>';
    }
    h += '<div style="height:24px"></div>';
  }
  body.innerHTML = h;
}

// ================= Constants =================
const CONST_STATE = { q: '', type: 'all', onlyChanged: false };
function renderConsts(body) {
  const d = FILES.api.data;
  body.innerHTML = '<div class="toolbar"><input type="search" class="inp grow" id="cq" placeholder="Filter constants by name or value (e.g. ABDUCT, DURABILITY)" value="' + esc(CONST_STATE.q) + '">'
    + '<select id="ct"><option value="all">All types</option><option value="const_ints">Whole numbers</option><option value="const_floats">Decimals</option><option value="const_strs">Text</option></select>'
    + '<label class="muted" style="font-size:12px;"><input type="checkbox" id="cc"' + (CONST_STATE.onlyChanged ? ' checked' : '') + '> Changed only</label><span class="count" id="ccount"></span></div><div class="gridWrap" id="cgrid"></div>'
    + '<p class="capNote">Names are the game\'s own. What each one controls is mostly unknown: try a change, test it in the game, and keep a note of what it did.</p>';
  $('#ct').value = CONST_STATE.type;
  const draw = () => {
    const q = CONST_STATE.q.trim().toLowerCase();
    const rows = [];
    for (const t of ['const_ints', 'const_floats', 'const_strs']) {
      if (CONST_STATE.type !== 'all' && CONST_STATE.type !== t) continue;
      (d[t] || []).forEach((r, i) => {
        if (q && !(String(r.id).toLowerCase().includes(q) || String(r.value).toLowerCase().includes(q))) return;
        if (CONST_STATE.onlyChanged && !isChanged('api', [t, i, 'value'])) return;
        rows.push([t, i, r]);
      });
    }
    rows.sort((a, b) => String(a[2].id).localeCompare(String(b[2].id)));
    const shown = rows.slice(0, 1000);
    let h = '<table class="dg"><thead><tr><th>Name</th><th>Value</th><th>Type</th><th>As loaded</th></tr></thead><tbody>';
    for (const [t, i, r] of shown) {
      const path = [t, i, 'value'], ch = isChanged('api', path);
      h += '<tr><td style="padding:5px 8px;">' + esc(r.id) + '</td><td class="' + (ch ? 'changed' : '') + '" style="min-width:220px;">' + cellInput('api', path, r.value, r.id, { floatOk: t === 'const_floats' }) + resLine(r.value) + '</td>'
        + '<td class="faint" style="padding:5px 8px;">' + ({ const_ints: 'int', const_floats: 'float', const_strs: 'text' })[t] + '</td><td class="faint" style="padding:5px 8px;">' + esc(String(getAt(FILES.api.orig, path))) + '</td></tr>';
    }
    $('#cgrid').innerHTML = h + '</tbody></table>';
    $('#ccount').textContent = rows.length + ' constant' + (rows.length === 1 ? '' : 's') + (rows.length > shown.length ? ' (first 1000 shown; filter to see more)' : '');
  };
  $('#cq').oninput = e => { CONST_STATE.q = e.target.value; draw(); };
  $('#ct').onchange = e => { CONST_STATE.type = e.target.value; draw(); };
  $('#cc').onchange = e => { CONST_STATE.onlyChanged = e.target.checked; draw(); };
  draw();
}

// ================= Tables =================
const TBL = { name: 'items', q: '', sortCol: null, sortDir: 1, page: 0, onlyChanged: false, hlRow: null };
const PAGE = 100;
function tableNames() { const d = FILES.api.data; return Object.keys(d).filter(t => Array.isArray(d[t])); }
function tableCols(rows) {
  const cols = []; const seen = new Set();
  for (const r of rows) {
    if (r === null || typeof r !== 'object' || Array.isArray(r)) { if (!seen.has('')) { seen.add(''); cols.push(''); } continue; }
    for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); cols.push(k); }
  }
  return cols;
}
function rowLabel(t, r, i) {
  if (r && typeof r === 'object') {
    const idf = ID_FIELDS.concat(['type', 'goods_id', 'lvl', 'level', 'number', 'name']).find(k => k in r && (typeof r[k] === 'string' || typeof r[k] === 'number'));
    if (idf) { const nm = resolveCell(r[idf]) || (r.name ? resolveCell(r.name) : null); return t + ' ' + r[idf] + (nm ? ' (' + oneLine(nm, 30) + ')' : ''); }
  }
  return t + '[' + i + ']';
}
function openTable(t, row) {
  TBL.name = t; TBL.q = ''; TBL.sortCol = null; TBL.onlyChanged = false; TBL.hlRow = row == null ? null : row;
  TBL.page = row == null ? 0 : Math.floor(row / PAGE);
  showTab('tables');
}
function renderTables(body) {
  const d = FILES.api.data, names = tableNames();
  if (!names.includes(TBL.name)) TBL.name = names[0];
  const groups = TABLE_GROUPS.map(([g, m]) => [g, Object.keys(m).filter(t => names.includes(t))]);
  const other = names.filter(t => !TABLE_DESC[t]); if (other.length) groups.push(['Other', other]);
  let opts = '';
  for (const [g, ts] of groups) if (ts.length) opts += '<optgroup label="' + esc(g) + '">' + ts.map(t => '<option value="' + esc(t) + '"' + (t === TBL.name ? ' selected' : '') + '>' + esc(t) + ' (' + d[t].length + ')' + (changeCount('api', [t]) ? ' •' : '') + '</option>').join('') + '</optgroup>';
  body.innerHTML = '<div class="toolbar"><select id="tsel">' + opts + '</select>'
    + '<input type="search" class="inp grow" id="tq" placeholder="Filter rows: any value or name (e.g. ITBACK, Bloodnium, PT_ARM_WP051)" value="' + esc(TBL.q) + '">'
    + '<label class="muted" style="font-size:12px;"><input type="checkbox" id="tc"' + (TBL.onlyChanged ? ' checked' : '') + '> Changed only</label></div>'
    + '<p class="capNote" id="tdesc"></p><div class="gridWrap" id="tgrid"></div><div class="pager" id="tpager"></div>';
  $('#tsel').onchange = e => { TBL.name = e.target.value; TBL.q = ''; TBL.page = 0; TBL.sortCol = null; TBL.hlRow = null; renderTables(body); };
  $('#tq').oninput = e => { TBL.q = e.target.value; TBL.page = 0; TBL.hlRow = null; drawTable(); };
  $('#tc').onchange = e => { TBL.onlyChanged = e.target.checked; TBL.page = 0; drawTable(); };
  drawTable();
}
function drawTable() {
  const t = TBL.name, rows = FILES.api.data[t], cols = tableCols(rows);
  $('#tdesc').innerHTML = esc(TABLE_DESC[t] || 'Not described yet.') + (TABLE_DESC[t] ? ' <span class="guess">guess</span>' : '')
    + ' · Click a column name to sort. <b>{ }</b> edits a whole row as JSON; lists and groups open the same way.';
  const q = TBL.q.trim().toLowerCase();
  let idx = rows.map((_, i) => i);
  if (q) idx = idx.filter(i => {
    const r = rows[i]; const s = JSON.stringify(r).toLowerCase();
    if (s.includes(q)) return true;
    if (r && typeof r === 'object') for (const v of Object.values(r)) { const n = resolveCell(v); if (n && n.toLowerCase().includes(q)) return true; }
    return false;
  });
  if (TBL.onlyChanged) idx = idx.filter(i => changeCount('api', [t, i]) > 0 || isChanged('api', [t, i]));
  if (TBL.sortCol != null) {
    const c = TBL.sortCol, dir = TBL.sortDir;
    const val = i => { const r = rows[i]; const v = c === '' ? r : r && r[c]; return v; };
    idx.sort((a, b) => {
      const x = val(a), y = val(b);
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x === undefined ? '' : typeof x === 'object' ? JSON.stringify(x) : x).localeCompare(String(y === undefined ? '' : typeof y === 'object' ? JSON.stringify(y) : y), 'en', { numeric: true }) * dir;
    });
  }
  const pages = Math.max(1, Math.ceil(idx.length / PAGE));
  if (TBL.page >= pages) TBL.page = pages - 1;
  const slice = idx.slice(TBL.page * PAGE, TBL.page * PAGE + PAGE);
  // which columns hold decimals anywhere (so a whole-number column refuses 1.5, a decimal one doesn't)
  const floatCols = new Set();
  for (const r of FILES.api.orig[t] || []) if (r && typeof r === 'object') for (const [k, v] of Object.entries(r)) if (typeof v === 'number' && !Number.isInteger(v)) floatCols.add(k);
  let h = '<table class="dg"><thead><tr><th class="rn" style="z-index:3;">#</th>';
  for (const c of cols) {
    const hint = colHint(c);
    h += '<th data-sort="' + esc(c) + '" class="' + (TBL.sortCol === c ? 'sorted' : '') + '">' + esc(c || 'value') + (TBL.sortCol === c ? (TBL.sortDir > 0 ? ' ▲' : ' ▼') : '') + (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '</th>';
  }
  h += '</tr></thead><tbody>';
  for (const i of slice) {
    const r = rows[i], lbl = rowLabel(t, r, i);
    h += '<tr' + (TBL.hlRow === i ? ' class="hl" id="hlrow"' : '') + '><td class="rn">' + i + ' <button class="rowBtn" data-row="' + i + '" title="Edit this row as JSON">{ }</button></td>';
    for (const c of cols) {
      const path = c === '' ? [t, i] : [t, i, c];
      const v = c === '' ? r : (r && typeof r === 'object' ? r[c] : undefined);
      if (v === undefined) { h += '<td class="faint" style="padding:5px 8px;">–</td>'; continue; }
      h += '<td class="' + (isChanged('api', path) ? 'changed' : '') + '">' + cellInput('api', path, v, lbl + ' · ' + (c || 'value'), { floatOk: floatCols.has(c) }) + resLine(v, c) + '</td>';
    }
    h += '</tr>';
  }
  if (!slice.length) h += '<tr><td colspan="' + (cols.length + 1) + '" class="muted" style="padding:14px;">No rows match.</td></tr>';
  $('#tgrid').innerHTML = h + '</tbody></table>';
  $('#tpager').innerHTML = '<button class="subtle" data-pg="-1"' + (TBL.page ? '' : ' disabled') + '>‹ Prev</button><span>Page ' + (TBL.page + 1) + ' of ' + pages + ' · ' + fmtNum(idx.length) + ' row' + (idx.length === 1 ? '' : 's') + (idx.length !== rows.length ? ' of ' + fmtNum(rows.length) : '') + '</span><button class="subtle" data-pg="1"' + (TBL.page < pages - 1 ? '' : ' disabled') + '>Next ›</button>';
  const hl = $('#hlrow'); if (hl) setTimeout(() => hl.scrollIntoView({ block: 'center' }), 30);
}

// ================= Text (locdat) =================
const TXT = { sec: 0, q: '', secq: '', hl: null };
function renderText(body) {
  const scts = FILES.loc.data.loc.scts;
  body.innerHTML = '<div class="toolbar"><input type="search" class="inp grow" id="xq" placeholder="Search all text, by words or id (e.g. Kill Coins, TXT_ITBACK)" value="' + esc(TXT.q) + '"><span class="count" id="xcount"></span></div>'
    + '<div class="split"><div><input type="search" class="inp" id="xsq" style="width:100%;margin-bottom:6px;" placeholder="Filter sections" value="' + esc(TXT.secq) + '"><div class="sideList" id="xsec"></div></div><div id="xbody"></div></div>'
    + '<p class="capNote">\\n in a text is a line break in the game; here it is a real line break. Keep the same number of lines where the game\'s box is small.</p>';
  const drawSecs = () => {
    const q = TXT.secq.trim().toLowerCase();
    $('#xsec').innerHTML = scts.map((s, i) => (!q || s.id.toLowerCase().includes(q)) ? '<div class="si' + (i === TXT.sec && !TXT.q ? ' active' : '') + (changeCount('loc', ['loc', 'scts', i]) ? ' dirty' : '') + '" data-sec="' + i + '"><span class="lbl">' + esc(s.id) + '</span><span class="n">' + (s.txts || []).length + '</span></div>' : '').join('');
  };
  const drawBody = () => {
    const q = TXT.q.trim().toLowerCase();
    let items = [];
    if (q) {
      scts.forEach((s, si) => (s.txts || []).forEach((t, ti) => { if ((s.id + '.' + t.id).toLowerCase().includes(q) || String(t.txt).toLowerCase().includes(q)) items.push([si, ti]); }));
    } else items = (scts[TXT.sec].txts || []).map((_, ti) => [TXT.sec, ti]);
    const shown = items.slice(0, 400);
    let h = q ? '' : '<div class="grpHead" style="margin-top:0;">' + esc(scts[TXT.sec].id) + '</div>';
    for (const [si, ti] of shown) {
      const s = scts[si], t = s.txts[ti], path = ['loc', 'scts', si, 'txts', ti, 'txt'];
      const lines = String(t.txt).split('\n').length;
      h += '<div class="txtRow' + (TXT.hl && TXT.hl[0] === si && TXT.hl[1] === ti ? ' flashHit" id="hltxt' : '') + '"><div class="tid">' + (q ? '<span class="sec">' + esc(s.id) + '</span>' : '') + esc(t.id) + '</div>'
        + '<div class="' + (isChanged('loc', path) ? 'changed' : '') + '"><textarea class="txtArea" rows="' + Math.min(8, Math.max(1, lines)) + '" data-k="loc" data-p="' + esc(JSON.stringify(path)) + '" data-l="' + esc(s.id + '.' + t.id) + '">' + esc(t.txt) + '</textarea></div>'
        + '<button class="rowBtn" data-json-k="loc" data-json-p="' + esc(JSON.stringify(['loc', 'scts', si, 'txts', ti])) + '" title="Edit as JSON">{ }</button></div>';
    }
    if (!shown.length) h += '<p class="muted">No text matches.</p>';
    $('#xbody').innerHTML = h;
    $('#xcount').textContent = q ? items.length + ' match' + (items.length === 1 ? '' : 'es') + (items.length > shown.length ? ' (first 400 shown)' : '') : '';
    const hl = $('#hltxt'); if (hl) setTimeout(() => hl.scrollIntoView({ block: 'center' }), 30);
  };
  $('#xq').oninput = e => { TXT.q = e.target.value; TXT.hl = null; drawSecs(); drawBody(); };
  $('#xsq').oninput = e => { TXT.secq = e.target.value; drawSecs(); };
  $('#xsec').onclick = e => { const si = e.target.closest('[data-sec]'); if (!si) return; TXT.sec = +si.dataset.sec; TXT.q = ''; TXT.hl = null; $('#xq').value = ''; drawSecs(); drawBody(); };
  drawSecs(); drawBody();
}

// ================= Subtitles (locdat sbt) =================
const SUB = { pkg: 0, q: '', hl: null };
function renderSubs(body) {
  const pkgs = FILES.loc.data.sbt.pkgs;
  body.innerHTML = '<div class="split"><div><input type="search" class="inp" id="sq" style="width:100%;margin-bottom:6px;" placeholder="Filter scenes" value="' + esc(SUB.q) + '"><div class="sideList" id="ssec"></div></div><div id="sbody"></div></div>'
    + '<p class="capNote">Each line is a text id (its words come from the Text tab) and the time it shows. <span class="guess">guess</span> Times look like milliseconds from the start of the voice clip.</p>';
  const drawList = () => {
    const q = SUB.q.trim().toLowerCase();
    $('#ssec').innerHTML = pkgs.map((p, i) => (!q || JSON.stringify(p).toLowerCase().includes(q)) ? '<div class="si' + (i === SUB.pkg ? ' active' : '') + (changeCount('loc', ['sbt', 'pkgs', i]) ? ' dirty' : '') + '" data-pkg="' + i + '"><span class="lbl">' + esc(p.id) + '</span><span class="n">' + (p.wavs || []).reduce((a, w) => a + (w.sbts || []).length, 0) + '</span></div>' : '').join('');
  };
  const drawBody = () => {
    const p = pkgs[SUB.pkg]; let h = '<div class="grpHead" style="margin-top:0;">' + esc(p.id) + '</div>';
    (p.wavs || []).forEach((w, wi) => {
      h += '<div class="muted" style="font-size:12px;margin:8px 0 4px;">' + esc(w.id) + '</div>';
      (w.sbts || []).forEach((s, i) => {
        const base = ['sbt', 'pkgs', SUB.pkg, 'wavs', wi, 'sbts', i];
        const tp = base.concat('time'), xp = base.concat('txt');
        const words = locText(s.txt);
        h += '<div class="sbtRow"><div class="' + (isChanged('loc', tp) ? 'changed' : '') + '">' + cellInput('loc', tp, s.time, p.id + ' line ' + (i + 1) + ' time') + '</div>'
          + '<div class="' + (isChanged('loc', xp) ? 'changed' : '') + '">' + cellInput('loc', xp, s.txt, p.id + ' line ' + (i + 1) + ' text id')
          + '<div class="res">' + (words != null ? esc(words).replace(/\n/g, '<br>') + ' <button class="linkbtn faint" data-gotext="' + esc(s.txt) + '">edit words</button>' : '<span class="faint">(no text with this id)</span>') + '</div></div></div>';
      });
    });
    $('#sbody').innerHTML = h;
  };
  $('#sq').oninput = e => { SUB.q = e.target.value; drawList(); };
  $('#ssec').onclick = e => { const it = e.target.closest('[data-pkg]'); if (!it) return; SUB.pkg = +it.dataset.pkg; drawList(); drawBody(); };
  drawList(); drawBody();
}
function goText(key) {
  const at = LOC_INDEX.get(key); if (!at) return;
  TXT.sec = at[0]; TXT.q = ''; TXT.hl = at; showTab('text');
}

// ================= Find =================
const FIND = { q: '' };
function renderFind(body) {
  body.innerHTML = '<div class="toolbar"><input type="search" class="inp grow" id="fq" placeholder="Find any value or field name in both files (at least 2 characters)" value="' + esc(FIND.q) + '"><span class="count" id="fcount"></span></div><div id="fres"></div>'
    + '<p class="capNote">Click a result to jump to it. Handy for "where else is this id used?"</p>';
  let timer = null;
  const run = () => {
    const q = FIND.q.trim().toLowerCase(); const out = $('#fres');
    if (q.length < 2) { out.innerHTML = ''; $('#fcount').textContent = ''; return; }
    const hits = []; let total = 0;
    for (const kind of ['api', 'loc']) {
      const f = FILES[kind]; if (!f) continue;
      (function walk(v, path) {
        if (v !== null && typeof v === 'object') {
          if (Array.isArray(v)) v.forEach((x, i) => walk(x, path.concat(i)));
          else for (const k of Object.keys(v)) {
            if (k.toLowerCase().includes(q) && (v[k] === null || typeof v[k] !== 'object')) { total++; if (hits.length < 300) hits.push([kind, path.concat(k), v[k]]); continue; }
            walk(v[k], path.concat(k));
          }
          return;
        }
        if (String(v).toLowerCase().includes(q)) { total++; if (hits.length < 300) hits.push([kind, path, v]); }
      })(f.data, []);
    }
    const mark = s => { s = oneLine(s, 140); const i = s.toLowerCase().indexOf(q); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); };
    out.innerHTML = hits.map(([k, p, v]) => '<div class="hit" data-hk="' + k + '" data-hp="' + esc(JSON.stringify(p)) + '"><div class="p">' + esc(KIND_LABEL[k]) + ' · ' + mark(pathStr(p)) + '</div><div>' + mark(String(v)) + (resolveCell(v) ? ' <span class="faint">· ' + esc(oneLine(resolveCell(v), 60)) + '</span>' : '') + '</div></div>').join('') || '<p class="muted">Nothing found.</p>';
    $('#fcount').textContent = total + ' result' + (total === 1 ? '' : 's') + (total > hits.length ? ' (first 300 shown)' : '');
  };
  $('#fq').oninput = e => { FIND.q = e.target.value; clearTimeout(timer); timer = setTimeout(run, 250); };
  $('#fres').onclick = e => {
    const h = e.target.closest('.hit'); if (!h) return;
    jumpTo(h.dataset.hk, JSON.parse(h.dataset.hp));
  };
  run();
}
function jumpTo(kind, p) {
  if (kind === 'api' && Array.isArray(FILES.api.data[p[0]]) && typeof p[1] === 'number') {
    if (/^const_/.test(p[0])) { CONST_STATE.q = FILES.api.data[p[0]][p[1]].id; CONST_STATE.type = 'all'; CONST_STATE.onlyChanged = false; return showTab('consts'); }
    return openTable(p[0], p[1]);
  }
  if (kind === 'loc' && p[0] === 'loc' && p[1] === 'scts' && typeof p[2] === 'number') {
    TXT.sec = p[2]; TXT.q = ''; TXT.hl = typeof p[4] === 'number' ? [p[2], p[4]] : null; return showTab('text');
  }
  if (kind === 'loc' && p[0] === 'sbt' && typeof p[2] === 'number') { SUB.pkg = p[2]; return showTab('subs'); }
  openJsonEditor(kind, p.length > 1 ? p.slice(0, -1) : p, pathStr(p));
}
