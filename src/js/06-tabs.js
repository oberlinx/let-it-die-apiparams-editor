// ==== Tabs with their own layout: Constants, File header, Text, Subtitles, All tables, Find, Compare, Raw data ====
function blockOpen(group, title, right) {
  const g = TAB_GROUPS.find(x => x.id === group);
  return `<section class="block"><div class="block-head"><div><div class="eyebrow">${esc(g.label)}</div><h2>${esc(title)}</h2></div>${right ? `<div class="id">${right}</div>` : ''}</div><div class="block-body">`;
}
const blockClose = '</div></section>';

// ================= Constants =================
const CONST_STATE = { q: '', type: 'all', onlyChanged: false };
const CONST_TABLES = { const_ints: 'whole number', const_floats: 'decimal', const_strs: 'text' };
function renderConsts() {
  const d = FILES.api.data, n = Object.keys(CONST_TABLES).reduce((a, t) => a + (d[t] || []).length, 0);
  return blockOpen('account', 'Constants', fmtNum(n) + ' constants') + `<div class="toolbar"><input type="search" class="inp grow" id="cq" placeholder="Filter by name or value (e.g. ABDUCT, DURABILITY, VERSION)" value="${esc(CONST_STATE.q)}">
    <select id="ct"><option value="all">All types</option>${Object.entries(CONST_TABLES).map(([t, l]) => `<option value="${t}" ${CONST_STATE.type === t ? 'selected' : ''}>${l}s (${t})</option>`).join('')}</select>
    <label class="muted" style="font-size:12px;"><input type="checkbox" id="cc" ${CONST_STATE.onlyChanged ? 'checked' : ''}> Changed only</label><span class="count" id="ccount"></span></div>
    <div class="gridWrap" id="cgrid"></div><div class="capNote">The names are the game's own; what each one controls is mostly unknown. Change one, test it in the game, and note what it did.</div>` + blockClose;
}
TAB_AFTER.consts = () => {
  const d = FILES.api.data;
  const draw = () => {
    const q = CONST_STATE.q.trim().toLowerCase(), rows = [];
    for (const t of Object.keys(CONST_TABLES)) {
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
      const path = [t, i, 'value'];
      h += `<tr><td style="padding:5px 8px;">${esc(r.id)}</td><td class="${isChanged('api', path) ? 'changed' : ''}" style="min-width:220px;">${cellInput('api', path, r.value, r.id, { floatOk: t === 'const_floats' })}${resLine(r.value)}</td><td class="faint" style="padding:5px 8px;">${CONST_TABLES[t]}</td><td class="faint" style="padding:5px 8px;">${esc(String(getAt(FILES.api.orig, path)))}</td></tr>`;
    }
    $('#cgrid').innerHTML = h + (shown.length ? '' : '<tr><td colspan="4" class="muted" style="padding:14px;">No constants match.</td></tr>') + '</tbody></table>';
    $('#ccount').textContent = fmtNum(rows.length) + ' shown' + (rows.length > shown.length ? ' (first 1,000; filter to see more)' : '');
  };
  $('#cq').oninput = e => { CONST_STATE.q = e.target.value; draw(); };
  $('#ct').onchange = e => { CONST_STATE.type = e.target.value; draw(); };
  $('#cc').onchange = e => { CONST_STATE.onlyChanged = e.target.checked; draw(); };
  draw();
};

// ================= File header =================
function renderHeader() {
  let h = blockOpen('account', 'File header');
  for (const k of ['api', 'loc']) {
    const f = FILES[k];
    h += `<div class="eyebrow" style="margin:4px 0 8px;">${KIND_LABEL[k]}</div>`;
    if (!f) { h += `<p class="capNote">Not loaded.</p>`; continue; }
    const d = f.data, keys = Object.keys(d).filter(x => !Array.isArray(d[x]) && !(k === 'loc' && (x === 'loc' || x === 'sbt')));
    h += `<div class="grid acctRow">${keys.map(x => `<div class="field cellBox ${isChanged(k, [x]) ? 'changed' : ''}"><label>${esc(x)}</label>${cellInput(k, [x], d[x], KIND_LABEL[k] + ' · ' + x)}${x === 'ctime' && d.ctime ? `<div class="capNote">${esc(fmtTime(d.ctime.sec))}</div>` : ''}</div>`).join('')}</div>
      <dl class="kv" style="margin:10px 0 18px;"><dt>File</dt><dd>${esc(f.name)} · ${fmtNum(f.size)} bytes</dd><dt>Download format</dt><dd>${f.roundTrips ? '<span style="color:var(--good-bright)">✓ Same as loaded</span> <span class="muted">(indent, line endings and escaping kept: with no edits the download is identical byte for byte)</span>' : '<span style="color:var(--warn)">Slightly different</span> <span class="muted">(same values, but spacing or escaping may differ from the original)</span>'}</dd></dl>`;
  }
  return h + `<div class="capNote"><span class="guess">guess</span> av / dv look like app and data versions, env the server environment, ctime when the file was made. Probably best left alone.</div>` + blockClose;
}

// ================= All tables =================
let TABLES_PICK = lsGet('lidApi.table') || 'items';
function renderTables() {
  const d = FILES.api.data, names = Object.keys(d).filter(t => Array.isArray(d[t]));
  if (!names.includes(TABLES_PICK)) TABLES_PICK = names[0];
  const home = t => { if (typeof KIT_HOME !== 'undefined' && KIT_HOME[t] && KIT_HOME[t].tab) { const tb = TABS.find(x => x.id === KIT_HOME[t].tab); if (tb) return tb.label; } const v = Object.values(V).find(x => x.table === t); const tab = v && TABS.find(x => x.views && x.views.includes(Object.keys(V).find(k => V[k] === v))); return tab ? tab.label : 'Other'; };
  const groups = {}; for (const t of names) (groups[home(t)] = groups[home(t)] || []).push(t);
  const opts = Object.entries(groups).map(([g, ts]) => `<optgroup label="${esc(g)}">${ts.map(t => `<option value="${esc(t)}" ${t === TABLES_PICK ? 'selected' : ''}>${esc(t)} (${d[t].length})${changeCount('api', [t]) ? ' •' : ''}</option>`).join('')}</optgroup>`).join('');
  return blockOpen('tools', 'All tables', names.length + ' tables') + `<div class="toolbar"><select id="tsel">${opts}</select><span class="capNote" style="margin:0;">Every column of any apiparams table, with the game's own column names.</span></div>` + viewHtml('table:' + TABLES_PICK) + blockClose;
}
TAB_AFTER.tables = () => { $('#tsel').onchange = e => { TABLES_PICK = e.target.value; lsSet('lidApi.table', TABLES_PICK); renderTab(); }; drawView('table:' + TABLES_PICK); };

// ================= Text (locdat) =================
const TXT = { sec: 0, q: '', secq: '', hl: null };
function renderText() {
  const scts = FILES.loc.data.loc.scts, nt = scts.reduce((a, s) => a + (s.txts || []).length, 0);
  return blockOpen('text', 'Text', fmtNum(scts.length) + ' sections · ' + fmtNum(nt) + ' texts') + `<div class="toolbar"><input type="search" class="inp grow" id="xq" placeholder="Search all text, by words or id (e.g. Kill Coins, TXT_ITBACK)" value="${esc(TXT.q)}"><span class="count" id="xcount"></span></div>
    <div class="split"><div><input type="search" class="inp" id="xsq" style="width:100%;margin-bottom:6px;" placeholder="Filter sections" value="${esc(TXT.secq)}"><div class="sideList" id="xsec"></div></div><div id="xbody"></div></div>
    <div class="capNote">A line break here is a line break in the game. Keep about the same length where the game's box is small; the File check notes texts that got longer.</div>` + blockClose;
}
TAB_AFTER.text = () => {
  const scts = FILES.loc.data.loc.scts;
  const drawSecs = () => {
    const q = TXT.secq.trim().toLowerCase();
    $('#xsec').innerHTML = scts.map((s, i) => (!q || s.id.toLowerCase().includes(q)) ? `<div class="si${i === TXT.sec && !TXT.q ? ' active' : ''}${changeCount('loc', ['loc', 'scts', i]) ? ' dirty' : ''}" data-sec="${i}"><span class="lbl">${esc(s.id)}</span><span class="n">${(s.txts || []).length}</span></div>` : '').join('');
  };
  const drawBody = () => {
    const q = TXT.q.trim().toLowerCase(); let items = [];
    if (q) scts.forEach((s, si) => (s.txts || []).forEach((t, ti) => { if ((s.id + '.' + t.id).toLowerCase().includes(q) || String(t.txt).toLowerCase().includes(q)) items.push([si, ti]); }));
    else items = (scts[TXT.sec].txts || []).map((_, ti) => [TXT.sec, ti]);
    const shown = items.slice(0, 400);
    let h = q ? '' : `<div class="eyebrow" style="margin-bottom:6px;">${esc(scts[TXT.sec].id)}</div>`;
    for (const [si, ti] of shown) {
      const s = scts[si], t = s.txts[ti], path = ['loc', 'scts', si, 'txts', ti, 'txt'], lines = String(t.txt).split('\n').length;
      h += `<div class="txtRow${TXT.hl && TXT.hl[0] === si && TXT.hl[1] === ti ? ' flashHit" id="hltxt' : ''}"><div class="tid">${q ? `<span class="sec">${esc(s.id)}</span>` : ''}${esc(t.id)}</div>
        <div class="cellBox ${isChanged('loc', path) ? 'changed' : ''}"><textarea class="txtArea" rows="${Math.min(8, Math.max(1, lines))}" data-k="loc" data-p="${esc(JSON.stringify(path))}" data-l="${esc(s.id + '.' + t.id)}">${esc(t.txt)}</textarea></div>
        <button class="rowBtn" data-json-k="loc" data-json-p="${esc(JSON.stringify(['loc', 'scts', si, 'txts', ti]))}" title="Edit as JSON">{ }</button></div>`;
    }
    $('#xbody').innerHTML = h + (shown.length ? '' : '<p class="muted">No text matches.</p>');
    $('#xcount').textContent = q ? fmtNum(items.length) + ' match' + (items.length === 1 ? '' : 'es') + (items.length > shown.length ? ' (first 400 shown)' : '') : '';
    const hl = $('#hltxt'); if (hl) setTimeout(() => { hl.scrollIntoView({ block: 'center' }); TXT.hl = null; }, 30);
  };
  $('#xq').oninput = e => { TXT.q = e.target.value; drawSecs(); drawBody(); };
  $('#xsq').oninput = e => { TXT.secq = e.target.value; drawSecs(); };
  $('#xsec').onclick = e => { const si = e.target.closest('[data-sec]'); if (!si) return; TXT.sec = +si.dataset.sec; TXT.q = ''; $('#xq').value = ''; drawSecs(); drawBody(); };
  drawSecs(); drawBody();
};
function goText(key) { const at = LOC_INDEX.get(key); if (!at) return; TXT.sec = at[0]; TXT.q = ''; TXT.hl = at; showTab('text'); }

// ================= Subtitles =================
const SUB = { pkg: 0, q: '' };
function renderSubs() {
  return blockOpen('text', 'Subtitles', fmtNum(FILES.loc.data.sbt.pkgs.length) + ' scenes') + `<div class="split"><div><input type="search" class="inp" id="sq" style="width:100%;margin-bottom:6px;" placeholder="Filter scenes or lines" value="${esc(SUB.q)}"><div class="sideList" id="ssec"></div></div><div id="sbody"></div></div>
    <div class="capNote">Each line is a text id (its words are on the Text tab) and when it shows. <span class="guess">guess</span> Times look like milliseconds from the start of the voice clip.</div>` + blockClose;
}
TAB_AFTER.subs = () => {
  const pkgs = FILES.loc.data.sbt.pkgs;
  const drawList = () => {
    const q = SUB.q.trim().toLowerCase();
    $('#ssec').innerHTML = pkgs.map((p, i) => (!q || JSON.stringify(p).toLowerCase().includes(q) || (p.wavs || []).some(w => (w.sbts || []).some(s => String(locText(s.txt) || '').toLowerCase().includes(q)))) ? `<div class="si${i === SUB.pkg ? ' active' : ''}${changeCount('loc', ['sbt', 'pkgs', i]) ? ' dirty' : ''}" data-pkg="${i}"><span class="lbl">${esc(p.id)}</span><span class="n">${(p.wavs || []).reduce((a, w) => a + (w.sbts || []).length, 0)}</span></div>` : '').join('');
  };
  const drawBody = () => {
    const p = pkgs[SUB.pkg]; let h = `<div class="eyebrow" style="margin-bottom:6px;">${esc(p.id)}</div>`;
    (p.wavs || []).forEach((w, wi) => {
      h += `<div class="muted" style="font-size:12px;margin:8px 0 4px;">${esc(w.id)}</div>`;
      (w.sbts || []).forEach((s, i) => {
        const base = ['sbt', 'pkgs', SUB.pkg, 'wavs', wi, 'sbts', i], tp = base.concat('time'), xp = base.concat('txt'), words = locText(s.txt);
        h += `<div class="sbtRow"><div class="cellBox ${isChanged('loc', tp) ? 'changed' : ''}">${cellInput('loc', tp, s.time, p.id + ' line ' + (i + 1) + ' time')}</div>
          <div class="cellBox ${isChanged('loc', xp) ? 'changed' : ''}">${cellInput('loc', xp, s.txt, p.id + ' line ' + (i + 1) + ' text id')}
          <div class="res" data-keep="1">${words != null ? esc(words).replace(/\n/g, '<br>') + ` <button class="linkbtn faint" data-gotext="${esc(s.txt)}">edit words</button>` : '<span class="faint">(no text with this id)</span>'}</div></div></div>`;
      });
    });
    $('#sbody').innerHTML = h;
  };
  $('#sq').oninput = e => { SUB.q = e.target.value; drawList(); };
  $('#ssec').onclick = e => { const it = e.target.closest('[data-pkg]'); if (!it) return; SUB.pkg = +it.dataset.pkg; drawList(); drawBody(); };
  drawList(); drawBody();
};

// ================= Find =================
const FIND = { q: '' };
function renderFind() {
  return blockOpen('tools', 'Find') + `<div class="toolbar"><input type="search" class="inp grow" id="fq" placeholder="Any value or field name in both files (at least 2 characters)" value="${esc(FIND.q)}"><span class="count" id="fcount"></span></div><div id="fres"></div>
    <div class="capNote">Click a result to jump to it. Handy for "where else is this id used?"</div>` + blockClose;
}
function findHits(q, limit) {
  const hits = []; let total = 0;
  for (const kind of ['api', 'loc']) {
    const f = FILES[kind]; if (!f) continue;
    (function walk(v, path) {
      if (v !== null && typeof v === 'object') {
        if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) walk(v[i], path.concat(i)); return; }
        for (const k of Object.keys(v)) {
          if (k.toLowerCase().includes(q) && (v[k] === null || typeof v[k] !== 'object')) { total++; if (hits.length < limit) hits.push([kind, path.concat(k), v[k]]); continue; }
          walk(v[k], path.concat(k));
        }
        return;
      }
      if (String(v).toLowerCase().includes(q)) { total++; if (hits.length < limit) hits.push([kind, path, v]); }
    })(f.data, []);
  }
  return { hits, total };
}
TAB_AFTER.find = () => {
  let timer = 0;
  const run = () => {
    const q = FIND.q.trim().toLowerCase(), out = $('#fres');
    if (q.length < 2) { out.innerHTML = ''; $('#fcount').textContent = ''; return; }
    const { hits, total } = findHits(q, 300);
    const mark = s => { s = oneLine(s, 140); const i = s.toLowerCase().indexOf(q); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); };
    out.innerHTML = hits.map(([k, p, v]) => `<div class="hit" data-hk="${k}" data-hp="${esc(JSON.stringify(p))}"><div class="p">${esc(KIND_LABEL[k])} · ${mark(pathStr(p))}</div><div>${anyIcon(v, 18)}${mark(String(v))}${resolveCell(v) ? ` <span class="faint">· ${esc(oneLine(resolveCell(v), 60))}</span>` : ''}</div></div>`).join('') || '<p class="muted">Nothing found.</p>';
    $('#fcount').textContent = fmtNum(total) + ' result' + (total === 1 ? '' : 's') + (total > hits.length ? ' (first 300 shown)' : '');
  };
  $('#fq').oninput = e => { FIND.q = e.target.value; clearTimeout(timer); timer = setTimeout(run, 250); };
  run();
};
// jumpTo(): show the place a path points at.
function jumpTo(kind, p) {
  if (kind === 'api' && FILES.api && (accountJump(p) || itemsJump(p) || shopJump(p) || kitJump(p))) return;
  if (kind === 'api' && FILES.api && Array.isArray(FILES.api.data[p[0]]) && typeof p[1] === 'number') {
    const t = p[0];
    if (CONST_TABLES[t]) { CONST_STATE.q = FILES.api.data[t][p[1]].id; CONST_STATE.type = 'all'; CONST_STATE.onlyChanged = false; return showTab('consts'); }
    const vk = Object.keys(V).find(k => V[k].table === t), tab = vk && TABS.find(x => x.views && x.views.includes(vk));
    const key = tab ? vk : 'table:' + t, st = vstate(key);
    st.q = ''; st.facets = {}; st.onlyChanged = false; st.hl = p[1]; st.open.add(p[1]);
    if (tab) { VIEW_TAB[tab.id] = vk; return showTab(tab.id); }
    TABLES_PICK = t; return showTab('tables');
  }
  if (kind === 'loc' && p[0] === 'loc' && typeof p[2] === 'number') { TXT.sec = p[2]; TXT.q = ''; TXT.hl = typeof p[4] === 'number' ? [p[2], p[4]] : null; return showTab('text'); }
  if (kind === 'loc' && p[0] === 'sbt' && typeof p[2] === 'number') { SUB.pkg = p[2]; return showTab('subs'); }
  RAW.kind = kind; RAW.path = p.length > 1 ? p.slice(0, -1) : []; showTab('raw');
}

// ================= Compare =================
// Load another apiparams or locdat (an older version, someone's mod...) and see what differs, value by value.
// "Use theirs" copies the other file's value into yours as a normal, undoable change.
const CMP = { other: null, kind: null, name: '', table: '', q: '', diffs: null };
function renderCompare() {
  let h = blockOpen('tools', 'Compare', CMP.other ? esc(CMP.name) : '');
  h += `<div class="toolbar"><label class="loadchip ${CMP.other ? 'ok' : ''}"><span class="dot"></span>${CMP.other ? 'Compare with another file' : 'Load a file to compare with'}<input type="file" id="cmp-file" accept=".json"></label>
    <span class="capNote" style="margin:0;">Another apiparams.json or locdat.json: an older version, a backup or a mod. It is only read.</span></div>`;
  if (!CMP.other) return h + blockClose;
  if (!FILES[CMP.kind]) return h + `<p class="warnNote">Load your own ${KIND_LABEL[CMP.kind]} first; this is what it is compared with.</p>` + blockClose;
  const diffs = CMP.diffs || (CMP.diffs = compareDiffs(CMP.kind, FILES[CMP.kind].data, CMP.other));
  const tables = [...new Set(diffs.map(x => x.group))];
  h += `<div class="toolbar"><select id="cmp-table"><option value="">All (${fmtNum(diffs.length)} differences)</option>${tables.map(t => `<option value="${esc(t)}" ${CMP.table === t ? 'selected' : ''}>${esc(t)} (${diffs.filter(x => x.group === t).length})</option>`).join('')}</select>
    <input type="search" class="inp grow" id="cmp-q" placeholder="Filter" value="${esc(CMP.q)}"><button class="subtle" id="cmp-all" title="Copy every difference shown into your file">Use theirs for all shown</button></div><div id="cmp-list"></div>`;
  return h + `<div class="capNote">Rows are matched by their id where the table has one, otherwise by position. "Only in theirs" rows can't be copied one by one; edit the table as JSON for that.</div>` + blockClose;
}
function compareDiffs(kind, A, B) {
  const out = [];
  const keyOf = rows => { const r = rows.find(x => x && typeof x === 'object'); return r ? ID_FIELDS.concat(['type', 'goods_id', 'ptid', 'level', 'number', 'lvl']).find(k => k in r && rows.every(x => x && (typeof x[k] === 'string' || typeof x[k] === 'number')) && new Set(rows.map(x => x[k])).size === rows.length) : null; };
  const walk = (a, b, path, group, label) => {
    if (same(a, b)) return;
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], path.concat(k), group, label);
      return;
    }
    out.push({ group, label, path, mine: a, theirs: b });
  };
  if (kind === 'api') {
    for (const t of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const a = A[t], b = B[t];
      if (!Array.isArray(a) || !Array.isArray(b)) { walk(a, b, [t], 'header', t); continue; }
      const k = keyOf(a);
      if (k) {
        const bi = new Map(b.map(r => [r[k], r])), ai = new Set(a.map(r => r[k]));
        a.forEach((r, i) => { const o = bi.get(r[k]); if (o === undefined) out.push({ group: t, label: t + ' ' + r[k], path: [t, i], mine: r, theirs: undefined, only: 'mine' }); else walk(r, o, [t, i], t, t + ' ' + r[k]); });
        b.forEach(r => { if (!ai.has(r[k])) out.push({ group: t, label: t + ' ' + r[k], path: null, mine: undefined, theirs: r, only: 'theirs' }); });
      } else {
        const n = Math.max(a.length, b.length);
        for (let i = 0; i < n; i++) {
          if (i >= a.length) out.push({ group: t, label: t + '[' + i + ']', path: null, theirs: b[i], only: 'theirs' });
          else if (i >= b.length) out.push({ group: t, label: t + '[' + i + ']', path: [t, i], mine: a[i], only: 'mine' });
          else walk(a[i], b[i], [t, i], t, t + '[' + i + ']');
        }
      }
    }
  } else {
    const ix = d => { const m = new Map(); ((d.loc && d.loc.scts) || []).forEach((s, si) => (s.txts || []).forEach((t, ti) => m.set(s.id + '.' + t.id, [si, ti, t.txt]))); return m; };
    const ma = ix(A), mb = ix(B);
    for (const [k, [si, ti, txt]] of ma) { const o = mb.get(k); if (!o) out.push({ group: k.split('.')[0], label: k, path: ['loc', 'scts', si, 'txts', ti], mine: txt, only: 'mine' }); else if (o[2] !== txt) out.push({ group: k.split('.')[0], label: k, path: ['loc', 'scts', si, 'txts', ti, 'txt'], mine: txt, theirs: o[2] }); }
    for (const [k, o] of mb) if (!ma.has(k)) out.push({ group: k.split('.')[0], label: k, path: null, theirs: o[2], only: 'theirs' });
    walk(A.sbt, B.sbt, ['sbt'], 'subtitles', 'sbt');
  }
  return out;
}
function cmpShown() {
  const q = CMP.q.trim().toLowerCase();
  return CMP.diffs.filter(x => (!CMP.table || x.group === CMP.table) && (!q || (x.label + ' ' + JSON.stringify(x.mine) + ' ' + JSON.stringify(x.theirs)).toLowerCase().includes(q)));
}
TAB_AFTER.compare = () => {
  $('#cmp-file').onchange = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try { const d = parseJsonText(await file.text(), file.name), k = detectKind(d); if (!k) throw new Error(file.name + " isn't apiparams or locdat"); Object.assign(CMP, { other: d, kind: k, name: file.name, table: '', q: '', diffs: null }); renderTab(); }
    catch (err) { toast(err.message, true); }
  };
  if (!$('#cmp-list')) return;
  const draw = () => {
    const list = cmpShown(), shown = list.slice(0, 500);
    $('#cmp-list').innerHTML = (shown.length ? `<table class="dg"><thead><tr><th>Where</th><th>Yours</th><th>Theirs</th><th></th></tr></thead><tbody>${shown.map((x, i) => `<tr><td style="padding:5px 8px;">${esc(x.label)}<div class="res">${x.path ? esc(pathStr(x.path)) : ''}</div></td><td style="padding:5px 8px;">${x.only === 'theirs' ? '<span class="faint">not in yours</span>' : esc(oneLine(JSON.stringify(x.mine), 90))}</td><td style="padding:5px 8px;">${x.only === 'mine' ? '<span class="faint">not in theirs</span>' : esc(oneLine(JSON.stringify(x.theirs), 90))}</td><td style="padding:3px 6px; white-space:nowrap;">${x.path && x.only !== 'mine' && x.only !== 'theirs' ? `<button class="subtle" data-cmp-use="${CMP.diffs.indexOf(x)}">Use theirs</button>` : ''}${x.path ? ` <button class="subtle" data-cmp-go="${CMP.diffs.indexOf(x)}">Open</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No differences' + (CMP.table || CMP.q ? ' match.' : '. The files hold the same values.') + '</p>')
      + (list.length > shown.length ? `<div class="capNote">First 500 of ${fmtNum(list.length)} shown; pick a table or filter.</div>` : '');
  };
  $('#cmp-table').onchange = e => { CMP.table = e.target.value; draw(); };
  $('#cmp-q').oninput = e => { CMP.q = e.target.value; draw(); };
  $('#cmp-all').onclick = () => {
    const list = cmpShown().filter(x => x.path && !x.only);
    if (!list.length) return toast('Nothing here can be copied');
    if (!confirm('Copy ' + list.length + ' value' + (list.length === 1 ? '' : 's') + ' from ' + CMP.name + ' into your ' + KIND_LABEL[CMP.kind] + '?')) return;
    batch(() => list.forEach(x => setValue(CMP.kind, x.path, x.theirs, x.label + ' (from ' + CMP.name + ')')));
    CMP.diffs = null; renderAll(); toast('Copied ' + list.length + ' values. Undo them in Changes.');
  };
  draw();
};

// ================= Raw data =================
const RAW = { kind: 'api', path: [] };
function renderRaw() {
  if (!FILES[RAW.kind]) RAW.kind = FILES.api ? 'api' : 'loc';
  const f = FILES[RAW.kind]; let node = getAt(f.data, RAW.path);
  if (node === undefined) { RAW.path = []; node = f.data; }
  const crumbs = [`<button class="linkbtn" data-raw-go="[]">${KIND_LABEL[RAW.kind]}</button>`].concat(RAW.path.map((p, i) => `<button class="linkbtn" data-raw-go="${esc(JSON.stringify(RAW.path.slice(0, i + 1)))}">${esc(typeof p === 'number' ? '[' + p + ']' : p)}</button>`)).join(' › ');
  let h = blockOpen('tools', 'Raw data') + `<div class="toolbar"><select id="raw-kind">${['api', 'loc'].filter(k => FILES[k]).map(k => `<option value="${k}" ${k === RAW.kind ? 'selected' : ''}>${KIND_LABEL[k]}</option>`).join('')}</select><span style="font-size:12.5px;">${crumbs}</span><span style="flex:1"></span><button class="subtle" data-json-k="${RAW.kind}" data-json-p="${esc(JSON.stringify(RAW.path))}" data-json-l="${esc(pathStr(RAW.path) || KIND_LABEL[RAW.kind])}" ${RAW.path.length ? '' : 'disabled title="The whole file is too big to edit as one piece"'}>Edit this as JSON</button></div>`;
  const entries = Array.isArray(node) ? node.map((v, i) => [i, v]) : Object.entries(node);
  const shown = entries.slice(0, 500);
  h += '<div class="listBlock" style="max-height:none;">' + shown.map(([k, v]) => {
    const p = RAW.path.concat(k), isObj = v !== null && typeof v === 'object';
    const nm = isObj && !Array.isArray(v) ? (resolveCell(v.name) || v.id || v.itemId || v.qid || '') : '';
    return `<div class="listRow"><span class="id" style="min-width:60px;">${esc(typeof k === 'number' ? '[' + k + ']' : k)}</span><span class="name">${isObj ? `<button class="linkbtn" data-raw-go="${esc(JSON.stringify(p))}">${Array.isArray(v) ? 'list of ' + fmtNum(v.length) : 'group of ' + Object.keys(v).length + ' fields'}</button> <span class="faint">${esc(oneLine(nm, 60))}</span>` : `<span class="cellBox ${isChanged(RAW.kind, p) ? 'changed' : ''}" style="display:inline-block; min-width:240px;">${cellInput(RAW.kind, p, v, pathStr(p))}${resLine(v, String(k))}</span>`}</span>${changeCount(RAW.kind, p) ? '<span class="dotChg"></span>' : ''}</div>`;
  }).join('') + '</div>';
  if (entries.length > shown.length) h += `<div class="capNote">First 500 of ${fmtNum(entries.length)} shown. Use Find to reach the rest.</div>`;
  return h + blockClose;
}
TAB_AFTER.raw = () => { const s = $('#raw-kind'); if (s) s.onchange = e => { RAW.kind = e.target.value; RAW.path = []; renderTab(); }; };
