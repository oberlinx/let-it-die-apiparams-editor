// ==== Items tab, laid out like the save editor's Decals list ====
// One row per item (the items table): icon, rarity, name and the prices people change most, with a ▸ for the rest.
// Type segments, blueprint slot tabs, rarity chips, filter, sort and a bulk bar that edits every item the list shows.
// Price meanings are read from the field names (buy_money = Kill Coins, buy_medal = Death Metal, ...); see the "?" tips.

const IT = { seg: 'all', slot: '', q: '', sort: 'rarity', cur: '', rar: [], limit: 150, open: new Set(), bf: 'buy_money', bop: 'mul', bval: '' };
const NOT_FOR_SALE = 999999999;
const RAR_COLORS = { 1: '#a0a0a0', 2: '#5cc46e', 3: '#4ea3ef', 4: '#b07cf0', 5: '#e6b422', 6: '#ff8a3d', 7: '#ff4d6d', 8: '#f2f2f2' };
const IT_SEGS = [['all', 'All'], ['ITTP_MATERIAL', 'Materials'], ['ITTP_RMAP', 'Blueprints'], ['other', 'Other']];
const IT_SLOTS = [['PTTP_ARM', 'Weapon'], ['PTTP_HEAD', 'Head'], ['PTTP_BODY', 'Chest (TOPS)'], ['PTTP_LEGS', 'Pants (BTM)'], ['none', 'No part']];
// [field, Buy/Sell, icon, currency]
const IT_PRICES = [['buy_money', 'Buy', 'Money_1', 'Kill Coins'], ['buy_medal', 'Buy', 'DMetal_1', 'Death Metal'], ['buy_recycle_point', 'Buy', 'recycle', 'Recycle Points'],
  ['buy_bloodnium', 'Buy', 'Blood_1', 'Bloodnium'], ['sell_money', 'Sell', 'Money_1', 'Kill Coins'], ['sell_recycle_point', 'Sell', 'recycle', 'Recycle Points']];
const IT_MORE = [['buy_spirit', 'Buy with SPLithium', 'Always 0 in this file. Guess: a SPLithium price.'], ['buy_rank_money', 'Buy rank price (Kill Coins)', 'Always 0 in this file.'],
  ['buy_rank_spirit', 'Buy rank price (SPLithium)', 'Always 0 in this file.'], ['sell_rank_rate', 'Sell rank rate', 'Always 0 in this file.'],
  ['is_hub_sale', 'Sold in the Waiting Room', '1 = yes, 0 = no. Guess: sold at the hub shop.'], ['is_usable', 'Usable', '1 = yes, 0 = no. Guess: can be used from the inventory.'], ['sort_no', 'Sort number', 'Order in game lists.']];

function curIcon(name, h) { return name === 'recycle' ? `<span class="gicon s-recycle" style="width:${Math.round(h * 22 / 28)}px; height:${h}px;"></span>` : iconSpan(name, h); }
function itemsDirty() { return changeCount('api', ['items']) > 0; }

// itInfo(): what the list needs about each item, built once per render (name, slot for blueprints, flags).
function itInfo() {
  const d = FILES.api.data, pts = new Map((d.pts || []).map(p => [p.id, p]));
  return (d.items || []).map((r, i) => {
    let slot = '';
    if (r.itemType === 'ITTP_RMAP') { const p = pts.get('PT_' + String(r.itemId).slice(5).replace(/U$/, '')); slot = p ? p.type : 'none'; }
    const name = entityName(r.itemId) || String(r.itemId);
    return { i, r, slot, name, unrev: r.itemType === 'ITTP_RMAP' && /U$/.test(r.itemId), nfs: r.buy_money >= NOT_FOR_SALE };
  });
}
function itMatchSeg(x) { return IT.seg === 'all' || (IT.seg === 'other' ? !['ITTP_MATERIAL', 'ITTP_RMAP'].includes(x.r.itemType) : x.r.itemType === IT.seg); }
// itShown(info, withRarity): the items the filters let through (rarity chips left out when withRarity is false, for chip counts).
function itShown(info, withRarity) {
  const q = IT.q.trim().toLowerCase(), rar = new Set(IT.rar.map(Number));
  return info.filter(x => itMatchSeg(x)
    && (IT.seg !== 'ITTP_RMAP' || !IT.slot || x.slot === IT.slot)
    && (!IT.cur || Number(x.r[IT.cur]) > 0 && !(IT.cur === 'buy_money' && x.nfs))
    && (!q || x.name.toLowerCase().includes(q) || String(x.r.itemId).toLowerCase().includes(q))
    && (withRarity === false || !rar.size || rar.has(Number(x.r.rarity))));
}
const IT_SORT = {
  rarity: (a, b) => b.r.rarity - a.r.rarity || a.r.sort_no - b.r.sort_no,
  rarityLow: (a, b) => a.r.rarity - b.r.rarity || a.r.sort_no - b.r.sort_no,
  name: (a, b) => a.name.localeCompare(b.name),
  cheap: (a, b) => a.r.buy_money - b.r.buy_money || a.name.localeCompare(b.name),
  dear: (a, b) => b.r.buy_money - a.r.buy_money || a.name.localeCompare(b.name),
  game: (a, b) => a.r.sort_no - b.r.sort_no,
};

function renderItems() {
  const d = FILES.api.data, info = itInfo(), n = t => info.filter(x => x.r.itemType === t).length;
  const nfs = info.filter(x => x.nfs).length, ch = changeCount('api', ['items']);
  const sum = `<b>${fmtNum(info.length)}</b> items: ${fmtNum(n('ITTP_RMAP'))} blueprints · ${fmtNum(n('ITTP_MATERIAL'))} materials · ${fmtNum(info.length - n('ITTP_RMAP') - n('ITTP_MATERIAL'))} other`
    + ` · <span title="Buy price 999,999,999">${nfs} not for sale</span>${ch ? ` · <b>${ch}</b> value${ch === 1 ? '' : 's'} changed` : ''}`;
  const segCount = v => v === 'all' ? info.length : v === 'other' ? info.filter(x => !['ITTP_MATERIAL', 'ITTP_RMAP'].includes(x.r.itemType)).length : n(v);
  const bp = info.filter(x => x.r.itemType === 'ITTP_RMAP');
  return `<section class="block">
    <div class="block-head"><div><div class="eyebrow">Items</div><h2>Items &amp; Prices</h2></div></div>
    <div class="block-body">
      <div class="decalSummary">${sum}</div>
      <div class="toolbar decalBar">
        <div class="decalSeg" role="group" aria-label="Show">${IT_SEGS.map(([v, l]) => `<button type="button" data-it-seg="${v}" class="${IT.seg === v ? 'on' : ''}">${l} <span class="faint">${fmtNum(segCount(v))}</span></button>`).join('')}</div>
        <input type="text" class="inp" id="it-q" placeholder="Filter by name or id..." value="${esc(IT.q)}" style="flex:1; min-width:160px; max-width:260px;">
        <select id="it-sort" title="Sort the list">${[['rarity', 'Rarest first'], ['rarityLow', 'Most common first'], ['name', 'A to Z'], ['cheap', 'Cheapest first'], ['dear', 'Priciest first'], ['game', 'Game order']].map(([v, l]) => `<option value="${v}" ${IT.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select id="it-cur" title="Only items that cost this">${[['', 'Any price'], ...IT_PRICES.map(p => [p[0], p[1] + ' with ' + p[3]])].map(([v, l]) => `<option value="${v}" ${IT.cur === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      </div>
      ${IT.seg === 'ITTP_RMAP' ? `<div class="tabbar" style="margin:0 0 10px;">${[['', 'All slots'], ...IT_SLOTS].map(([v, l]) => `<button class="tabbtn ${IT.slot === v ? 'active' : ''}" data-it-slot="${v}">${l} (${v ? bp.filter(x => x.slot === v).length : bp.length})</button>`).join('')}</div>` : ''}
      <div class="stewHlBar decalRar" style="margin:0 0 10px;"><span class="lbl">Rarity:</span><span id="it-rar"></span>
        <button type="button" class="subtle" id="it-rar-top" title="Tick rarity 5 and up">r5 and up</button><button type="button" class="subtle" id="it-rar-clear">Clear</button></div>
      <div class="toolbar decalBar">
        <select id="it-bf" title="Which price">${IT_PRICES.map(p => `<option value="${p[0]}" ${IT.bf === p[0] ? 'selected' : ''}>${p[1]} price (${p[3]})</option>`).join('')}</select>
        <select id="it-bop">${[['mul', 'Multiply by'], ['set', 'Set to'], ['add', 'Add']].map(([v, l]) => `<option value="${v}" ${IT.bop === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <input type="text" class="inp" id="it-bval" value="${esc(IT.bval)}" placeholder="${IT.bop === 'mul' ? '0.5' : '0'}" style="width:90px;" inputmode="decimal">
        <button class="subtle" id="it-bapply">Apply to all shown</button>
        <button class="subtle" data-it-preset="half" title="Kill Coins buy price ×0.5 for every item shown (not-for-sale items are skipped)">Half price</button>
        <button class="subtle" data-it-preset="sell2" title="Kill Coins sell price ×2 for every item shown">Sell for double</button>
        ${tip('Multiply and Add skip items marked Not for sale, so they stay unbuyable. Each value goes in Changes and can be undone.')}
        <div class="count" id="it-count"></div>
      </div>
      <div class="listBlock itList" id="it-list" style="max-height:640px;"></div>
      <div class="capNote">Prices are read from the field names; Kill Coins and Death Metal are the ones the game shows most. A buy price of 999,999,999 is shown as Not for sale <span class="guess">guess</span>.</div>
    </div>
  </section>`;
}

function itRowHtml(x) {
  const r = x.r, i = x.i, P = f => ['items', i, f], L = f => `${x.name} · ${f}`;
  const chg = changeCount('api', ['items', i]), open = IT.open.has(i);
  const price = (f, lab, icon, cur) => `<span class="itPrice cellBox ${isChanged('api', P(f)) ? 'changed' : ''}" title="${lab} price in ${cur}"><span class="id">${lab}</span>${curIcon(icon, 22)}${accInput(P(f), L(lab.toLowerCase() + ' price (' + cur + ')'), { min: 0 })}</span>`;
  const badges = [x.nfs && '<span class="badge" title="Buy price 999,999,999">Not for sale</span>', x.unrev && '<span class="badge" title="An unrevealed blueprint: shows as ? until used">Unrevealed</span>',
    r.is_hub_sale ? '<span class="badge" title="is_hub_sale = 1">Hub shop</span>' : ''].filter(Boolean).join(' ');
  let h = `<div class="listRow ${chg ? 'itChanged' : ''}" style="--rc:${RAR_COLORS[r.rarity] || '#d6392c'}">
    <button class="rowBtn" data-it-open="${i}" title="All fields">${open ? '▾' : '▸'}</button>${itemIcon(r.itemId, 32)}
    <div class="name"><span class="itRar" title="Rarity ${r.rarity}">r${r.rarity}</span>${esc(x.name)} ${badges}${chg ? ' <span class="dotChg"></span>' : ''}</div>
    <div class="id itId">${esc(r.itemId)}</div>
    ${price('buy_money', 'Buy', 'Money_1', 'Kill Coins')}${price('buy_medal', 'Buy', 'DMetal_1', 'Death Metal')}${price('sell_money', 'Sell', 'Money_1', 'Kill Coins')}</div>`;
  if (open) {
    const desc = locText(r.desc);
    h += `<div class="itMore">${desc ? `<div class="capNote" style="margin:0 0 8px;">${esc(desc)}</div>` : ''}<div class="grid acctRow">
      ${IT_PRICES.map(([f, lab, icon, cur]) => fieldHtml(P(f), `${lab}: ${cur}`, { icon: curIcon(icon, 18), l: L(lab.toLowerCase() + ' price (' + cur + ')'), min: 0, tip: f })).join('')}
      ${IT_MORE.map(([f, lab, t]) => f in r ? fieldHtml(P(f), lab, { l: L(lab), min: 0, max: /^is_/.test(f) ? 1 : undefined, tip: f + '. ' + t, note: /^is_/.test(f) ? '0 or 1' : undefined }) : '').join('')}
      </div><div class="capNote">${esc(r.itemType)} · ${esc(r.asset || '')}${chg ? ` · <button class="linkbtn" data-it-revert="${i}">Undo this item's changes</button>` : ''}</div></div>`;
  }
  return h;
}

function drawItems() {
  const info = itInfo(), base = itShown(info, false), shown = itShown(info).sort(IT_SORT[IT.sort] || IT_SORT.rarity);
  const cnt = {}; for (const x of base) cnt[x.r.rarity] = (cnt[x.r.rarity] || 0) + 1;
  const on = new Set(IT.rar.map(String));
  $('#it-rar').innerHTML = Object.keys(cnt).map(Number).sort((a, b) => b - a).map(k => `<button type="button" class="stewHlChip ${on.has(String(k)) ? 'on' : ''}" data-it-rar="${k}" style="--rc:${RAR_COLORS[k] || '#d6392c'}">r${k} <span>${cnt[k]}</span></button>`).join('');
  const page = shown.slice(0, IT.limit);
  $('#it-list').innerHTML = page.map(itRowHtml).join('')
    + (shown.length > page.length ? `<div class="listRow"><button class="subtle" data-it-more>Show ${Math.min(150, shown.length - page.length)} more</button><span class="id">${fmtNum(shown.length - page.length)} more not shown</span></div>` : '')
    || '<div class="listRow muted">No items match.</div>';
  $('#it-count').textContent = fmtNum(shown.length) + ' shown / ' + fmtNum(info.length) + ' total';
  $('#it-bapply').textContent = 'Apply to ' + fmtNum(shown.length) + ' shown';
}

// itBulk(): change one price on every item shown. Multiply and Add leave not-for-sale prices alone.
function itBulk(field, op, k) {
  const shown = itShown(itInfo()), d = FILES.api.data; let n = 0, skipped = 0;
  batch(() => { for (const x of shown) {
    const v = d.items[x.i][field];
    if (op !== 'set' && v >= NOT_FOR_SALE) { skipped++; continue; }
    let nv = op === 'set' ? k : op === 'mul' ? v * k : v + k;
    nv = Math.max(0, Math.min(INT_MAX, Math.round(nv)));
    if (nv !== v) { setValue('api', ['items', x.i, field], nv, `${x.name} · ${field}`); n++; }
  } });
  renderAll();
  toast((n ? fmtNum(n) + ' price' + (n === 1 ? '' : 's') + ' changed' : 'Nothing to change') + (skipped ? ` (${skipped} not-for-sale skipped)` : ''));
}

TAB_AFTER.items = () => {
  drawItems();
  const panel = $('#tabpanel');
  $('#it-q').oninput = e => { IT.q = e.target.value; IT.limit = 150; clearTimeout(IT.timer); IT.timer = setTimeout(drawItems, 150); };
  $('#it-sort').onchange = e => { IT.sort = e.target.value; drawItems(); };
  $('#it-cur').onchange = e => { IT.cur = e.target.value; IT.limit = 150; drawItems(); };
  $('#it-bf').onchange = e => { IT.bf = e.target.value; };
  $('#it-bop').onchange = e => { IT.bop = e.target.value; $('#it-bval').placeholder = IT.bop === 'mul' ? '0.5' : '0'; };
  $('#it-bval').oninput = e => { IT.bval = e.target.value; };
  $('#it-rar-top').onclick = () => { IT.rar = [5, 6, 7, 8]; drawItems(); };
  $('#it-rar-clear').onclick = () => { IT.rar = []; drawItems(); };
  $('#it-bapply').onclick = () => {
    const k = Number(String(IT.bval).replace(/,/g, ''));
    if (String(IT.bval).trim() === '' || !Number.isFinite(k) || k < 0) return toast('Type a number, 0 or more', true);
    itBulk(IT.bf, IT.bop, k);
  };
  panel.onclick = e => {
    const el = e.target.closest('[data-it-seg],[data-it-slot],[data-it-rar],[data-it-open],[data-it-more],[data-it-preset],[data-it-revert]'); if (!el) return;
    const ds = el.dataset;
    if (ds.itSeg != null) { IT.seg = ds.itSeg; IT.slot = ''; IT.rar = []; IT.limit = 150; return renderTab(); }
    if (ds.itSlot != null) { IT.slot = ds.itSlot; IT.limit = 150; return renderTab(); }
    if (ds.itRar != null) { const s = new Set(IT.rar.map(String)); s.has(ds.itRar) ? s.delete(ds.itRar) : s.add(ds.itRar); IT.rar = [...s].map(Number); IT.limit = 150; return drawItems(); }
    if (ds.itOpen != null) { const i = +ds.itOpen; IT.open.has(i) ? IT.open.delete(i) : IT.open.add(i); return drawItems(); }
    if (ds.itMore != null) { IT.limit += 150; return drawItems(); }
    if (ds.itPreset === 'half') return itBulk('buy_money', 'mul', 0.5);
    if (ds.itPreset === 'sell2') return itBulk('sell_money', 'mul', 2);
    if (ds.itRevert != null) { const i = +ds.itRevert; batch(() => { for (const [k, c] of [...CHANGES]) if (c.kind === 'api' && c.path[0] === 'items' && c.path[1] === i) undoChange(k); }); return renderAll(); }
  };
  panel.onchange = null;
};

// itemsJump(): open the Items tab at one item (search, File check, Changes).
function itemsJump(p) {
  if (p[0] !== 'items' || typeof p[1] !== 'number') return false;
  const r = FILES.api.data.items[p[1]]; if (!r) return false;
  IT.seg = 'all'; IT.slot = ''; IT.cur = ''; IT.rar = []; IT.q = String(r.itemId); IT.open.add(p[1]);
  showTab('items'); return true;
}
