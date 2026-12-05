// ==== Account tab, laid out like the save editor's Account tab ====
// Server details (file header + version constants), TDM points and ranks, team-change price, the two banks
// (Kill Coins Safe = safe, SPLithium Tank = spirit_tank), Bloodnium, weapon mastery (mstlvlrwd) and the Restroom (prison).
// Every input writes through cellInput/onCellChange, so edits land in Changes and can be undone like any other.
// What a field controls is read from its name and the data; labels with a "?" that say "guess" are not confirmed.

const ACC = { safe: null, spirit_tank: null, prison: null, mstQ: '', mstLvl: {}, mstScale: '0.5' };
const ACC_TABLES = ['safe', 'spirit_tank', 'prison', 'tdmrank', 'mstlvlrwd'];
const ACC_HEAD = ['av', 'dv', 'env', 'accountId', 'ctime'];
const ACC_CONSTS = ['CLIENT_VERSION_STEAM', 'TITLE_VERSION_STEAM', 'CHANGE_TEAM_PRICE_PARAM_A', 'CHANGE_TEAM_PRICE_PARAM_B', 'CHANGE_TEAM_PRICE_PARAM_C',
  'BLOODNIUM_POINT_MAX', 'SAFEBOX_GETTABLE_MONEY_RATE', 'SPIRITTANK_GETTABLE_SPIRIT_RATE',
  'DEFEAT_TDM_POINT_GRADE_1', 'DEFEAT_TDM_POINT_GRADE_2', 'DEFEAT_TDM_POINT_GRADE_3', 'DEFEAT_TDM_POINT_GRADE_4', 'DEFEAT_TDM_POINT_GRADE_5', 'DEFEAT_TDM_POINT_GRADE_6'];
const INT_MAX = 2147483647;
const BANKS = { safe: { label: 'Kill Coins', name: 'Kill Coins Safe', icon: 'Money_1' }, spirit_tank: { label: 'SPLithium', name: 'SPLithium Tank', icon: 'Spirit_1' } };
const MST_REWARD = { MASTER_LVL_RWDTP_ATKUP: 'Attack up', MASTER_LVL_RWDTP_ACCUP: 'Accuracy up', MASTER_LVL_RWDTP_RAGEMOVE: 'Rage Move up', MASTER_LVL_RWDTP_STMDOWN: 'Stamina use down',
  MASTER_LVL_RWDTP_GORE_EXPUP: 'Gore EXP up', MASTER_LVL_RWDTP_GORE_MONEYUP: 'Gore Kill Coins up', MASTER_LVL_RWDTP_MOTION_01: 'New move 1', MASTER_LVL_RWDTP_MOTION_02: 'New move 2' };

// accountDirty(): true when any value this tab shows has been changed (drives the tab's dirty dot).
function accountDirty() {
  const d = FILES.api && FILES.api.data; if (!d) return false;
  for (const c of CHANGES.values()) {
    if (c.kind !== 'api') continue;
    const t = c.path[0];
    if (ACC_TABLES.includes(t) || ACC_HEAD.includes(t)) return true;
    if (/^const_/.test(t) && d[t] && d[t][c.path[1]] && ACC_CONSTS.includes(d[t][c.path[1]].id)) return true;
  }
  return false;
}
// constPath(): path to a constant's value by its name, or null when the file doesn't have it.
function constPath(id) {
  for (const t of ['const_ints', 'const_floats', 'const_strs']) {
    const i = (FILES.api.data[t] || []).findIndex(r => r.id === id);
    if (i >= 0) return [t, i, 'value'];
  }
  return null;
}
function tip(t) { return `<span class="tip" tabindex="0" role="note" data-tip="${esc(t)}" aria-label="${esc(t)}">?</span>`; }
function fmtMin(m) {
  m = Number(m) || 0; if (!m) return 'instant';
  const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
  return [d && d + ' d', h && h + ' h', mm && mm + ' min'].filter(Boolean).join(' ');
}
function allowedText(min, max) {
  if (min != null && max != null && max < INT_MAX) return 'Allowed: ' + fmtNum(min) + ' to ' + fmtNum(max);
  if (min != null) return 'Allowed: ' + fmtNum(min) + ' or more';
  return '';
}
// accInput(): the bare input for a value, with allowed range and thousands separators.
function accInput(path, label, o) {
  o = o || {};
  const v = getAt(FILES.api.data, path);
  let h = cellInput('api', path, v, label, { floatOk: o.float });
  const attrs = (o.min != null ? ` data-min="${o.min}"` : '') + (o.max != null ? ` data-max="${o.max}"` : '');
  h = h.replace('<input ', '<input' + attrs + ' ');
  if (Number.isInteger(v) && Math.abs(v) >= 1000) h = h.replace(`value="${v}"`, `value="${fmtNum(v)}"`);
  return h;
}
// fieldHtml(): one labelled field like the save editor's: label with an optional "?" tip, the input, and the allowed
// range (or a note) under it. When the value was changed, the note also says what it was when loaded.
function fieldHtml(path, label, o) {
  o = o || {};
  if (!path) return '';
  const orig = getAt(FILES.api.orig, path), ch = isChanged('api', path);
  const note = o.note != null ? o.note : allowedText(o.min, o.max);
  const was = ch && orig !== undefined ? ` <span class="accWas">was ${esc(typeof orig === 'number' ? fmtNum(orig) : String(orig))}</span>` : '';
  return `<div class="field cellBox ${ch ? 'changed' : ''}"><label>${o.icon || ''}${esc(label)}${o.tip ? tip(o.tip) : ''}</label>${accInput(path, o.l || label, o)}<div class="capNote">${note}${was}</div></div>`;
}
function constField(id, label, o) { const p = constPath(id); return p ? fieldHtml(p, label, Object.assign({ l: label + ' (' + id + ')' }, o)) : ''; }
function valBox(label, html, note, tipText) {
  return `<div class="field"><label>${esc(label)}${tipText ? tip(tipText) : ''}</label><div class="valBox">${html}</div><div class="capNote">${note || ''}</div></div>`;
}

// accountJump(): show a path on the Account tab when it lives there (used by search, File check and Changes).
function accountJump(p) {
  const d = FILES.api.data, t = p[0];
  if (['safe', 'spirit_tank', 'prison'].includes(t) && typeof p[1] === 'number') { ACC[t] = p[1]; showTab('account'); return true; }
  if (t === 'mstlvlrwd' && typeof p[1] === 'number' && d.mstlvlrwd[p[1]]) {
    const r = d.mstlvlrwd[p[1]], g = mstGroups().find(x => x.id === r.ptarmtp);
    ACC.mstLvl[r.ptarmtp] = r.lvl; ACC.mstQ = g ? g.name : ''; showTab('account'); return true;
  }
  if (ACC_HEAD.includes(t)) { showTab('account'); return true; }
  if (/^const_/.test(t) && d[t] && d[t][p[1]] && ACC_CONSTS.includes(d[t][p[1]].id)) { showTab('account'); return true; }
  return false;
}

// ---------------- the tab ----------------
function renderAccount() {
  const d = FILES.api.data;
  return blockAccountDetails(d) + blockRestroomRules(d);
}

function blockAccountDetails(d) {
  const ctime = d.ctime && d.ctime.sec ? fmtTime(d.ctime.sec) : '';
  const safeTop = (d.safe || []).slice(-1)[0], tankTop = (d.spirit_tank || []).slice(-1)[0], bmax = constPath('BLOODNIUM_POINT_MAX');
  const sum = [safeTop && `Kill Coins Safe tops out at <b>${fmtNum(safeTop.limit)}</b>`, tankTop && `SPLithium Tank at <b>${fmtNum(tankTop.limit)}</b>`,
    bmax && `Bloodnium max <b>${fmtNum(getAt(d, bmax))}</b>`, d.tdmrank && `<b>${d.tdmrank.length}</b> TDM ranks`].filter(Boolean).join(' · ');
  const head = (k, label, o) => k in d ? fieldHtml([k], label, Object.assign({ l: 'File header · ' + label }, o)) : '';
  return `<section class="block">
    <div class="block-head"><div><div class="eyebrow">Account</div><h2>Server Details</h2></div></div>
    <div class="block-body">
      <div class="accSum">${sum}</div>
      <div class="toolbar"><button class="action" id="acc-free">⚡ Free &amp; instant upgrades…</button><span class="id">Shows what will change first; each value can be undone afterwards.</span></div>
      <div class="grid acctRow" style="margin-bottom:14px;">
        ${valBox('Account ID', d.accountId ? esc(d.accountId) : '<span class="muted">— blank</span>', 'Blank means the file is not tied to one player', 'accountId in the file header.')}
        ${head('env', 'Server environment', { note: 'prds looks like "production"', tip: 'env in the file header. Guess: which server the file came from.' })}
        ${head('dv', 'Data version', { min: 0, tip: 'dv in the file header. Guess: the version of this data; the game may compare it with its own.' })}
        ${head('av', 'App version', { min: 0, tip: 'av in the file header. Guess: the app version this data is for.' })}
        ${valBox('File made', esc(ctime || '—'), 'From the file header (ctime)')}
        ${constField('CLIENT_VERSION_STEAM', 'Steam client version', { note: 'Text', tip: 'CLIENT_VERSION_STEAM. Guess: the game may refuse to run if this does not match it. Change with care.' })}
        ${constField('TITLE_VERSION_STEAM', 'Title version', { note: 'Text', tip: 'TITLE_VERSION_STEAM. Guess: the full version shown on the title screen.' })}
      </div>

      <div class="eyebrow" style="margin-bottom:8px;">TDM points</div>
      <div class="grid acctRow" style="margin-bottom:10px;">
        ${[1, 2, 3, 4, 5, 6].map(g => constField('DEFEAT_TDM_POINT_GRADE_' + g, 'Beat a Grade ' + g, { min: 0, tip: g === 1 ? 'DEFEAT_TDM_POINT_GRADE_n. Guess: TDM points for defeating a fighter of that grade.' : '' })).join('')}
      </div>
      ${tdmRanksHtml(d)}

      <div class="eyebrow" style="margin:14px 0 8px;">Team</div>
      <div class="grid acctRow" style="margin-bottom:14px;">
        ${['A', 'B', 'C'].map(x => constField('CHANGE_TEAM_PRICE_PARAM_' + x, 'Team change price ' + x, { float: true, min: 0, note: 'Decimal, 0 or more', tip: x === 'A' ? 'CHANGE_TEAM_PRICE_PARAM_A/B/C. Guess: the price to switch teams is worked out from these three numbers.' : '' })).join('')}
      </div>

      <div class="eyebrow" style="margin-bottom:8px;">Bank-limited currencies</div>
      <div class="bankTable">${bankRowHtml(d, 'safe')}${bankRowHtml(d, 'spirit_tank')}</div>
      <div class="grid acctRow" style="margin-top:10px;">
        ${constField('BLOODNIUM_POINT_MAX', 'Bloodnium max', { icon: iconSpan('Blood_1', 22), min: 0, max: INT_MAX, tip: 'BLOODNIUM_POINT_MAX: the most Bloodnium a player can hold.' })}
        ${constField('SAFEBOX_GETTABLE_MONEY_RATE', 'Raid takes from Safe', { icon: iconSpan('Money_1', 22), float: true, min: 0, max: 1, note: 'Share, 0 to 1 (0.1 = 10%)', tip: 'SAFEBOX_GETTABLE_MONEY_RATE. Guess: the share of a Safe that raiders can steal.' })}
        ${constField('SPIRITTANK_GETTABLE_SPIRIT_RATE', 'Raid takes from Tank', { icon: iconSpan('Spirit_1', 22), float: true, min: 0, max: 1, note: 'Share, 0 to 1 (0.1 = 10%)', tip: 'SPIRITTANK_GETTABLE_SPIRIT_RATE. Guess: the share of a Tank that raiders can steal.' })}
      </div>

      <div class="eyebrow" style="margin:16px 0 6px;">Weapon Mastery${tip('Points a weapon type needs for each mastery level, and the reward at that level (mstlvlrwd). Points add up: level 20 needs the most.')}</div>
      <div class="toolbar"><input type="text" class="inp" id="acc-mst-q" placeholder="Filter by weapon name..." value="${esc(ACC.mstQ)}" style="flex:1; max-width:280px;">
        <span class="id">Points ×</span><input type="text" class="inp" id="acc-mst-scale" value="${esc(ACC.mstScale)}" style="width:70px;" inputmode="decimal" title="0.5 halves the points needed, 2 doubles them">
        <button class="subtle" id="acc-mst-apply">Apply to all shown</button><span class="count" id="acc-mst-count"></span></div>
      <div class="listBlock accMst" id="acc-mst-list" style="max-height:420px;"></div>
    </div>
  </section>`;
}

function tdmRanksHtml(d) {
  const rows = d.tdmrank || []; if (!rows.length) return '';
  return `<div class="listBlock accRanks" style="max-height:none;">${rows.map((r, i) => {
    const nm = locText(r.name) || r.id;
    return `<div class="listRow"><div class="name">${tdmRankIcon(r.group, 24)}${esc(nm)}</div>
      <span class="id">from</span><span class="cellBox ${isChanged('api', ['tdmrank', i, 'point_min']) ? 'changed' : ''}">${accInput(['tdmrank', i, 'point_min'], 'TDM rank ' + nm + ' · points from', { min: 0 })}</span>
      <span class="id">to</span><span class="cellBox ${isChanged('api', ['tdmrank', i, 'point_max']) ? 'changed' : ''}">${accInput(['tdmrank', i, 'point_max'], 'TDM rank ' + nm + ' · points to', { min: 0 })}</span>
      <span class="id" style="width:110px;text-align:right;">${esc(r.id)}</span></div>`;
  }).join('')}</div><div class="capNote">The points range for each rank. Win, defence and weekly bonuses are on Fighters › TDM.</div>`;
}

// bankRowHtml(): one bank as a save-editor bank row: pick a level, edit that level's cap, price and build time,
// with one-click buttons for every level. A second line holds the level's raid numbers.
function bankRowHtml(d, table) {
  const rows = d[table] || [], b = BANKS[table]; if (!rows.length) return '';
  let lv = ACC[table]; if (lv == null || !rows[lv]) lv = ACC[table] = rows.length - 1;
  const r = rows[lv], P = f => [table, lv, f], L = f => `${b.name} level ${r.level} · ${f}`;
  return `<div class="bankRow accBank">
    <div class="bankLabel">${iconSpan(b.icon, 28)}${b.label}</div>
    <div class="field"><label>Bank level${tip(b.name + ' (' + table + '): ' + rows.length + ' levels. Pick one to edit it.')}</label><select data-acc-lvl="${table}">${rows.map((x, i) => `<option value="${i}" ${i === lv ? 'selected' : ''}>Level ${x.level}${changeCount('api', [table, i]) ? ' •' : ''}</option>`).join('')}</select><div class="capNote">Top level: ${fmtNum(rows[rows.length - 1].limit)} cap</div></div>
    ${fieldHtml(P('limit'), 'Cap at this level', { l: L('cap'), min: 0, max: INT_MAX })}
    ${fieldHtml(P('price'), 'Upgrade price', { l: L('upgrade price'), min: 0, note: 'Kill Coins to reach this level' })}
    ${fieldHtml(P('waiting_minute'), 'Build time (min)', { l: L('build time'), min: 0, note: fmtMin(r.waiting_minute) })}
    <div class="bankBtns"><button class="subtle" data-acc-act="cap2" data-t="${table}" title="Doubles the cap at every level of the ${esc(b.name)}">Every cap ×2</button><button class="subtle" data-acc-act="free" data-t="${table}" title="Every level of the ${esc(b.name)} costs nothing and builds instantly">Free + instant</button></div>
    <div></div><div></div>
    ${'hp' in r ? fieldHtml(P('hp'), 'Bank HP', { l: L('HP'), min: 0, tip: 'Guess: how much damage raiders must do to break it open.' }) : ''}
    ${'rob_limit' in r ? fieldHtml(P('rob_limit'), 'Most a raid can take', { l: L('rob limit'), min: 0, tip: 'rob_limit. Guess: the most one raid can steal at this level.' }) : ''}
  </div>`;
}

function blockRestroomRules(d) {
  const rows = d.prison || []; if (!rows.length) return '';
  let lv = ACC.prison; if (lv == null || !rows[lv]) lv = ACC.prison = rows.length - 1;
  const r = rows[lv], P = f => ['prison', lv, f], L = f => `Restroom ${r.count} cells · ${f}`;
  return `<section class="block">
    <div class="block-head"><div><div class="eyebrow">Account</div><h2>Restroom</h2></div></div>
    <div class="block-body">
      <div class="grid acctRow">
        <div class="field"><label>Restroom size${tip('The prison table: each size adds cells for kidnapped fighters.')}</label><select data-acc-lvl="prison">${rows.map((x, i) => `<option value="${i}" ${i === lv ? 'selected' : ''}>${x.count} cell${x.count === 1 ? '' : 's'} (price ${fmtNum(x.price)} KC)${changeCount('api', ['prison', i]) ? ' •' : ''}</option>`).join('')}</select><div class="capNote">${rows.length} sizes</div></div>
        ${fieldHtml(P('count'), 'Cells at this size', { l: L('cells'), min: 1, max: 99 })}
        ${fieldHtml(P('price'), 'Upgrade price', { l: L('price'), min: 0, note: 'Kill Coins' })}
        ${fieldHtml(P('waiting_minute'), 'Build time (min)', { l: L('build time'), min: 0, note: fmtMin(r.waiting_minute) })}
      </div>
      <div class="toolbar" style="margin-top:4px;"><button class="subtle" data-acc-act="free" data-t="prison">Make every size free + instant</button></div>
      <div class="capNote">Sizes are bought in order; a size with fewer cells than the one before it may confuse the game.</div>
    </div>
  </section>`;
}

// ---------------- weapon mastery list ----------------
function mstGroups() {
  const d = FILES.api.data, by = new Map();
  (d.mstlvlrwd || []).forEach((r, i) => { if (!by.has(r.ptarmtp)) by.set(r.ptarmtp, []); by.get(r.ptarmtp).push(i); });
  return (d.ptarmtps || []).filter(p => by.has(p.id)).map(p => ({ id: p.id, name: locText(p.name) || p.id, rows: by.get(p.id) }));
}
function mstShown() { const q = ACC.mstQ.trim().toLowerCase(); return mstGroups().filter(g => !q || g.name.toLowerCase().includes(q) || g.id.toLowerCase().includes(q)); }
function drawMastery() {
  const d = FILES.api.data, shown = mstShown();
  $('#acc-mst-list').innerHTML = shown.map(g => {
    const lvls = g.rows.map(i => d.mstlvlrwd[i]);
    let want = ACC.mstLvl[g.id]; if (!lvls.some(r => r.lvl === want)) want = lvls[lvls.length - 1].lvl;
    const i = g.rows[lvls.findIndex(r => r.lvl === want)], r = d.mstlvlrwd[i];
    const rw = locText(r.name) || MST_REWARD[r.type] || r.type, dirty = g.rows.some(j => changeCount('api', ['mstlvlrwd', j]));
    const val = /MOTION/.test(r.type) ? '' : `<span class="id">bonus</span><span class="cellBox ${isChanged('api', ['mstlvlrwd', i, 'val0']) ? 'changed' : ''}" title="Size of the reward (guess: percent)">${accInput(['mstlvlrwd', i, 'val0'], `Mastery ${g.name} Lv ${r.lvl} · reward size`, { min: 0 })}</span>`;
    return `<div class="listRow"><div class="name">${iconSpan(g.id, 28)}${esc(g.name)}${dirty ? ' <span class="dotChg"></span>' : ''}</div>
      <div class="id accRw" title="${esc(MST_REWARD[r.type] || r.type)}">${esc(rw)}</div>${val}
      <span class="id">needs</span><span class="cellBox ${isChanged('api', ['mstlvlrwd', i, 'abp']) ? 'changed' : ''}">${accInput(['mstlvlrwd', i, 'abp'], `Mastery ${g.name} Lv ${r.lvl} · points needed`, { min: 0 })}</span><span class="id">pts</span>
      <select data-acc-mst="${g.id}" style="width:90px;">${lvls.map(x => `<option value="${x.lvl}" ${x.lvl === want ? 'selected' : ''}>Lv ${x.lvl}</option>`).join('')}</select></div>`;
  }).join('') || '<div class="listRow muted">No weapon matches.</div>';
  $('#acc-mst-count').textContent = shown.length + ' shown / ' + mstGroups().length + ' total';
}

// ---------------- one-click actions ----------------
// accSetAll(): set one field on every row of a table with fn(old, row); returns how many values changed.
function accSetAll(table, field, fn, label) {
  let n = 0; (FILES.api.data[table] || []).forEach((r, i) => {
    if (!(field in r)) return;
    const nv = fn(r[field], r); if (nv === r[field]) return;
    setValue('api', [table, i, field], nv, label(r)); n++;
  });
  return n;
}
const FREE_ITEMS = [
  ['safe', 'price', 'Kill Coins Safe: every level costs nothing'], ['safe', 'waiting_minute', 'Kill Coins Safe: every level builds instantly'],
  ['spirit_tank', 'price', 'SPLithium Tank: every level costs nothing'], ['spirit_tank', 'waiting_minute', 'SPLithium Tank: every level builds instantly'],
  ['prison', 'price', 'Restroom: every size costs nothing'], ['prison', 'waiting_minute', 'Restroom: every size builds instantly'],
];
function rowLabel0(table, r, f) { return table === 'prison' ? `Restroom ${r.count} cells · ${f}` : `${BANKS[table].name} level ${r.level} · ${f}`; }
function openFreeUpgrades() {
  const d = FILES.api.data;
  const items = FREE_ITEMS.map(([t, f, label], k) => ({ k, t, f, label, n: (d[t] || []).filter(r => f in r && r[f] !== 0).length })).filter(x => (d[x.t] || []).length);
  openOverlay('Account', 'Free & instant upgrades', `<div class="capNote" style="margin-top:0;">Tick what to change. Each value goes in Changes, so you can undo it later.</div>
    ${items.map(x => `<label class="listRow" style="cursor:pointer;"><input type="checkbox" data-free-k="${x.k}" ${x.n ? 'checked' : 'disabled'}><span class="name">${esc(x.label)}</span><span class="id">${x.n ? x.n + ' value' + (x.n === 1 ? '' : 's') + ' to change' : 'already done'}</span></label>`).join('')}
    <div class="modalFoot"><button class="action" id="free-apply">Apply</button><button class="subtle" data-ov-close>Cancel</button></div>`);
  $('#free-apply').onclick = () => {
    let n = 0;
    batch(() => document.querySelectorAll('[data-free-k]:checked').forEach(cb => {
      const [t, f] = FREE_ITEMS[+cb.dataset.freeK];
      n += accSetAll(t, f, () => 0, r => rowLabel0(t, r, f === 'price' ? 'price' : 'build time'));
    }));
    closeOverlay(); renderAll(); toast(n ? n + ' value' + (n === 1 ? '' : 's') + ' changed' : 'Nothing to change');
  };
}

TAB_AFTER.account = () => {
  drawMastery();
  $('#acc-free').onclick = openFreeUpgrades;
  $('#acc-mst-q').oninput = e => { ACC.mstQ = e.target.value; drawMastery(); };
  $('#acc-mst-scale').oninput = e => { ACC.mstScale = e.target.value; };
  $('#acc-mst-apply').onclick = () => {
    const k = Number(String(ACC.mstScale).replace(',', '.'));
    if (!(k >= 0) || !Number.isFinite(k)) return toast('Type a number, like 0.5 for half or 2 for double', true);
    const d = FILES.api.data; let n = 0;
    batch(() => { for (const g of mstShown()) for (const i of g.rows) {
      const r = d.mstlvlrwd[i], nv = Math.min(INT_MAX, Math.round(r.abp * k));
      if (nv !== r.abp) { setValue('api', ['mstlvlrwd', i, 'abp'], nv, `Mastery ${g.name} Lv ${r.lvl} · points needed`); n++; }
    } });
    renderAll(); toast(n ? `Points ×${k}: ${n} value${n === 1 ? '' : 's'} changed` : 'Nothing to change');
  };
  const tab = $('#tabpanel');
  tab.onchange = e => {
    const t = e.target;
    if (t.dataset.accLvl) { ACC[t.dataset.accLvl] = +t.value; return renderTab(); }
    if (t.dataset.accMst) { ACC.mstLvl[t.dataset.accMst] = +t.value; return drawMastery(); }
  };
  tab.onclick = e => {
    const b = e.target.closest('[data-acc-act]'); if (!b) return;
    const t = b.dataset.t; let n = 0;
    if (b.dataset.accAct === 'cap2') batch(() => { n = accSetAll(t, 'limit', v => Math.min(INT_MAX, v * 2), r => rowLabel0(t, r, 'cap')); });
    if (b.dataset.accAct === 'free') batch(() => { n = accSetAll(t, 'price', () => 0, r => rowLabel0(t, r, 'price')) + accSetAll(t, 'waiting_minute', () => 0, r => rowLabel0(t, r, 'build time')); });
    renderAll(); toast(n ? n + ' value' + (n === 1 ? '' : 's') + ' changed' : 'Nothing to change');
  };
};
