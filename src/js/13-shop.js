// ==== Shop tab: the automatic shop's lineups (automaticShopLineup), the sale window and product prices (prdprcs) ====
// Each offer sells one item, part or mushroom for one currency (currency_type 0 Kill Coins, 1 Death Metal, 3 Recycle
// Points, 4 Bloodnium). Its price sits in the field for that currency (money / medal / recycle / bloodnium), the sale
// price in discount_<field>, the sale % in <cur>_discount_rate and a bundle price in pack_<cur>.
// Lineup families are read from the ids and the data (COMMON1-4 rotate, AA..EE are 8-offer Death Metal sets,
// I/J are Recycle Points, L..ZC are Bloodnium); what picks a lineup in the game is unknown.

const SH = { fam: 'COMMON', lineup: '', q: '', cur: '', kind: '', limit: 150, open: new Set(), k: '0.5', to: '1', pq: '' };
const SH_CUR = {
  0: { label: 'Kill Coins', icon: 'Money_1', f: 'money', disc: 'discount_money', rate: 'money_discount_rate', pack: 'pack_money' },
  1: { label: 'Death Metal', icon: 'DMetal_1', f: 'medal', disc: 'discount_medal', rate: 'metal_discount_rate', pack: 'pack_metal' },
  3: { label: 'Recycle Points', icon: 'recycle', f: 'recycle', disc: 'discount_recycle', rate: 'recycle_point_discount_rate', pack: 'pack_recycle_point' },
  4: { label: 'Bloodnium', icon: 'Blood_1', f: 'bloodnium', disc: 'discount_bloodnium', rate: 'bloodnium_discount_rate', pack: 'pack_bloodnium' },
};
const SH_FAMS = [
  ['COMMON', 'Common', 'COMMON1 to COMMON4: big lineups where most offers rotate in by weight.', l => /^COMMON\d/.test(l)],
  ['SALE', 'Sale', 'SALE1: the same kind of lineup, with half-price offers.', l => /^SALE/.test(l)],
  ['SETS', 'Death Metal sets', 'AA to EE: small sets of about 8 Death Metal offers. Guess: one is picked per day or week.', l => /^[A-E][A-Z]2?$/.test(l) && !/^COMMON|^SALE/.test(l)],
  ['RECYCLE', 'Recycle Points', 'I and J: offers bought with Recycle Points.', l => /^[IJ]$/.test(l)],
  ['BLOOD', 'Bloodnium', 'L to ZC: offers bought with Bloodnium.', l => /^([K-Z]|Z[A-C])2?$/.test(l)],
  ['', 'All', 'Every lineup.', () => true],
];
const PRD_NAMES = { PRD_AUTOMATICSHOP_MEDAL: 'Refresh the shop', PRD_BODY_INSURANCE: 'Fighter insurance', PRD_CHANGE_CASH: 'Change cash', PRD_CONTINUE: 'Continue', PRD_CONTINUE_MONEY: 'Continue (Kill Coins)',
  PRD_DURCURE: 'Repair durability', PRD_DUSTSHOOT: 'Dust chute', PRD_EXPAND_COINLOCKER: 'Expand Storage', PRD_EXPAND_COINLOCKER_MONEY: 'Expand Storage (Kill Coins)', PRD_EXPAND_DEATHBAG: 'Expand Death Bag',
  PRD_EXPAND_DEATHBAG_MONEY: 'Expand Death Bag (Kill Coins)', PRD_PTENHANCE: 'Part enhance', PRD_RESCUE_DM3: 'Rescue', PRD_SKILL_GACHA: 'Decal stew', PRD_SKILL_GACHA_MEDAL: 'Decal stew (Death Metal)', PRD_VIP_PASS: 'VIP pass',
  PRD_REDUCE_WAITING_BUYFLOORSHOP: 'Skip wait: floor shop', PRD_REDUCE_WAITING_BUYPART: 'Skip wait: buying a part', PRD_REDUCE_WAITING_RESEARCHFACILTY: 'Skip wait: building research', PRD_REDUCE_WAITING_RESEARCHPART: 'Skip wait: researching a part' };
function prdName(id) {
  if (PRD_NAMES[id]) return PRD_NAMES[id];
  let m = /^PRD_CONTINUE_(\d+)$/.exec(id); if (m) return 'Continue ' + m[1];
  m = /^PRD_HUB_CSTM_([A-Z0-9]+)_(.+)$/.exec(id);
  if (m) { const part = { ET0: 'Entrance', FLG: 'Flag', FLR: 'Floor', FNT: 'Front', ILM: 'Lights', OBJ: 'Object', PLR: 'Pillar', PLT: 'Plate', PST: 'Poster', WAL: 'Wall' }[m[1]] || m[1]; return 'Waiting Room ' + part.toLowerCase() + ': ' + m[2].toLowerCase().replace(/_/g, ' '); }
  return id.replace(/^PRD_/, '').toLowerCase().replace(/_/g, ' ');
}
function shopDirty() { return ['automaticShopLineup', 'automaticShopDiscountTerm', 'prdprcs'].some(t => changeCount('api', [t]) > 0); }
const shFam = id => SH_FAMS.find(f => f[0] === id) || SH_FAMS[SH_FAMS.length - 1];
function shName(r) { return entityName(r.type_id) || String(r.type_id); }
function shRows() { return (FILES.api.data.automaticShopLineup || []).map((r, i) => ({ i, r })); }
function shShown(withLineup) {
  const q = SH.q.trim().toLowerCase(), fam = shFam(SH.fam)[3];
  return shRows().filter(({ r }) => fam(r.lineup_id) && (withLineup === false || !SH.lineup || r.lineup_id === SH.lineup)
    && (SH.cur === '' || String(r.currency_type) === SH.cur) && (!SH.kind || (SH.kind === 'stable' ? r.is_stable : !r.is_stable))
    && (!q || shName(r).toLowerCase().includes(q) || String(r.type_id).toLowerCase().includes(q) || String(r.goods_id) === q));
}

function renderShop() {
  const rows = shRows(), d = FILES.api.data, lineups = [...new Set(rows.map(x => x.r.lineup_id))];
  const byCur = {}; rows.forEach(({ r }) => byCur[r.currency_type] = (byCur[r.currency_type] || 0) + 1);
  const ch = changeCount('api', ['automaticShopLineup']);
  const famLineups = lineups.filter(shFam(SH.fam)[3]);
  if (SH.lineup && !famLineups.includes(SH.lineup)) SH.lineup = '';
  const sum = `<b>${fmtNum(rows.length)}</b> offers in <b>${lineups.length}</b> lineups: ` + Object.keys(byCur).sort().map(c => `${curIcon(SH_CUR[c] ? SH_CUR[c].icon : '', 16)}${fmtNum(byCur[c])} ${SH_CUR[c] ? SH_CUR[c].label : 'currency ' + c}`).join(' · ') + (ch ? ` · <b>${ch}</b> value${ch === 1 ? '' : 's'} changed` : '');
  const term = (d.automaticShopDiscountTerm || [])[0];
  return `<section class="block">
    <div class="block-head"><div><div class="eyebrow">Items</div><h2>Shop Lineups</h2></div></div>
    <div class="block-body">
      <div class="decalSummary">${sum}</div>
      <div class="tabbar" style="margin:0 0 8px;">${SH_FAMS.map(([id, l, t, fn]) => `<button class="tabbtn ${SH.fam === id ? 'active' : ''}" data-sh-fam="${id}" title="${esc(t)}">${l} (${fmtNum(rows.filter(x => fn(x.r.lineup_id)).length)})</button>`).join('')}</div>
      <div class="capNote" style="margin:0 0 10px;">${esc(shFam(SH.fam)[2])}</div>
      <div class="toolbar decalBar">
        <select id="sh-lineup" title="Lineup"><option value="">All ${famLineups.length} lineups</option>${famLineups.map(l => `<option value="${esc(l)}" ${SH.lineup === l ? 'selected' : ''}>Lineup ${esc(l)} (${rows.filter(x => x.r.lineup_id === l).length})${changeCount('api', ['automaticShopLineup']) && rows.some(x => x.r.lineup_id === l && changeCount('api', ['automaticShopLineup', x.i])) ? ' •' : ''}</option>`).join('')}</select>
        <input type="text" class="inp" id="sh-q" placeholder="Filter by name, id or goods number..." value="${esc(SH.q)}" style="flex:1; min-width:160px; max-width:280px;">
        <select id="sh-cur" title="Currency"><option value="">Any currency</option>${Object.entries(SH_CUR).map(([c, x]) => `<option value="${c}" ${SH.cur === c ? 'selected' : ''}>${x.label}</option>`).join('')}</select>
        <select id="sh-kind" title="Always in the lineup, or rotates in"><option value="">Always + rotating</option><option value="stable" ${SH.kind === 'stable' ? 'selected' : ''}>Always on sale</option><option value="rot" ${SH.kind === 'rot' ? 'selected' : ''}>Rotating</option></select>
      </div>
      <div class="toolbar decalBar">
        <span class="id">Price ×</span><input type="text" class="inp" id="sh-k" value="${esc(SH.k)}" style="width:70px;" inputmode="decimal">
        <button class="subtle" id="sh-mul" title="Multiplies the price, sale price and bundle price of every offer shown">Apply to all shown</button>
        <button class="subtle" data-sh-act="sale50" title="Every offer shown gets a 50% sale: sale % 50, sale price half the price">Half-price sale</button>
        <button class="subtle" data-sh-act="nosale" title="Sale % 0 and sale price back to the full price, for every offer shown">End sales</button>
        <button class="subtle" data-sh-act="stock1" title="stock = 1 for every offer shown. Guess: 0 hides the offer.">Stock all</button>
        <span class="id" style="margin-left:6px;">Sell for</span><select id="sh-to">${Object.entries(SH_CUR).map(([c, x]) => `<option value="${c}" ${SH.to === c ? 'selected' : ''}>${x.label}</option>`).join('')}</select>
        <button class="subtle" id="sh-switch" title="Moves each price to the new currency, keeping the number. Check the prices afterwards.">Switch all shown</button>
        <div class="count" id="sh-count"></div>
      </div>
      <div class="listBlock itList shList" id="sh-list" style="max-height:640px;"></div>
      <div class="capNote">"Rotating" offers (is_stable 0) appear by weight (freq) <span class="guess">guess</span>. A sale price only shows while a sale runs.</div>
      ${term ? `<div class="eyebrow" style="margin:16px 0 8px;">Sale window${tip('automaticShopDiscountTerm: start and end of the shop-wide sale, as seconds since 1970. 0 = no sale window set.')}</div>
      <div class="grid acctRow">${['discount_start_time', 'discount_end_time'].map(f => fieldHtml(['automaticShopDiscountTerm', 0, f], f === 'discount_start_time' ? 'Sale starts' : 'Sale ends', { l: 'Shop sale window · ' + f, min: 0, note: term[f] ? esc(fmtTime(term[f])) : '0 = not set' })).join('')}</div>` : ''}
    </div>
  </section>${blockProducts()}`;
}

function shRowHtml(x) {
  const r = x.r, i = x.i, c = SH_CUR[r.currency_type], P = f => ['automaticShopLineup', i, f], name = shName(r), L = f => `Shop ${r.lineup_id} · ${name} · ${f}`;
  const chg = changeCount('api', ['automaticShopLineup', i]), open = SH.open.has(i);
  const box = (f, lab, title) => `<span class="itPrice cellBox ${isChanged('api', P(f)) ? 'changed' : ''}" title="${esc(title)}"><span class="id">${lab}</span>${accInput(P(f), L(title), { min: 0 })}</span>`;
  const icon = r.entity_type === 'PART' ? partIcon(r.type_id, 32) : anyIcon(r.type_id, 32);
  const badges = [r.is_stable ? '<span class="badge" title="is_stable 1">Always</span>' : `<span class="badge" title="Rotates in; weight (freq) ${r.freq}">Rotates · ${r.freq}</span>`,
    r.pack_count > 1 ? `<span class="badge" title="pack_count">×${r.pack_count}</span>` : '', !r.stock ? '<span class="badge" title="stock 0">No stock</span>' : '',
    c && r[c.rate] ? `<span class="badge" title="${c.rate}">Sale ${r[c.rate]}%</span>` : ''].filter(Boolean).join(' ');
  let h = `<div class="listRow ${chg ? 'itChanged' : ''}">
    <button class="rowBtn" data-sh-open="${i}" title="All fields">${open ? '▾' : '▸'}</button>${icon}
    <div class="name"><span class="itRar" title="Lineup">${esc(r.lineup_id)}</span>${esc(name)} ${badges}${chg ? ' <span class="dotChg"></span>' : ''}</div>
    <div class="id itId" title="goods_id ${r.goods_id}">${esc(r.type_id)}</div>
    <select class="shCur" data-sh-cur="${i}" title="Currency">${Object.entries(SH_CUR).map(([k, v]) => `<option value="${k}" ${String(r.currency_type) === k ? 'selected' : ''}>${v.label}</option>`).join('')}${c ? '' : `<option selected>? ${r.currency_type}</option>`}</select>
    ${c ? curIcon(c.icon, 22) + box(c.f, 'Price', 'price (' + c.label + ')') + box(c.disc, 'Sale', 'sale price (' + c.label + ')') : ''}</div>`;
  if (open) {
    const fields = Object.keys(r).filter(f => !['goods_id', 'lineup_id', 'entity_type', 'type_id'].includes(f));
    h += `<div class="itMore"><div class="grid acctRow">${fields.map(f => fieldHtml(P(f), f.replace(/_/g, ' '), { l: L(f), min: f === 'display_priority' ? undefined : 0 })).join('')}</div>
      <div class="capNote">goods ${r.goods_id} · ${esc(r.entity_type)} · lineup ${esc(r.lineup_id)}${chg ? ` · <button class="linkbtn" data-sh-revert="${i}">Undo this offer's changes</button>` : ''}</div></div>`;
  }
  return h;
}

function drawShop() {
  const shown = shShown().sort((a, b) => a.r.lineup_id.localeCompare(b.r.lineup_id) || a.r.display_priority - b.r.display_priority);
  const page = shown.slice(0, SH.limit);
  $('#sh-list').innerHTML = page.map(shRowHtml).join('')
    + (shown.length > page.length ? `<div class="listRow"><button class="subtle" data-sh-more>Show ${Math.min(150, shown.length - page.length)} more</button><span class="id">${fmtNum(shown.length - page.length)} more not shown</span></div>` : '')
    || '<div class="listRow muted">No offers match.</div>';
  $('#sh-count').textContent = fmtNum(shown.length) + ' shown / ' + fmtNum(shRows().length) + ' total';
  $('#sh-mul').textContent = 'Apply to ' + fmtNum(shown.length) + ' shown';
}

// shEach(): run fn(row, index, set) over every offer shown, inside one batch, then re-render. set(field, value) records a change.
function shEach(fn, what) {
  let n = 0;
  batch(() => { for (const { r, i } of shShown()) {
    const name = shName(r);
    fn(r, i, (f, v) => { if (!(f in r) || r[f] === v) return; setValue('api', ['automaticShopLineup', i, f], v, `Shop ${r.lineup_id} · ${name} · ${f}`); n++; });
  } });
  renderAll(); toast(n ? `${what}: ${fmtNum(n)} value${n === 1 ? '' : 's'} changed` : 'Nothing to change');
}
const clampInt = v => Math.max(0, Math.min(INT_MAX, Math.round(v)));
// shSwitch(): sell an offer for another currency, keeping the numbers: price, sale price, sale % and bundle price move over.
function shSwitch(r, set, to) {
  const a = SH_CUR[r.currency_type], b = SH_CUR[to]; if (!b || Number(r.currency_type) === Number(to)) return;
  set('currency_type', Number(to));
  if (a) { set(b.f, r[a.f]); set(b.disc, r[a.disc]); set(b.rate, r[a.rate]); set(b.pack, r[a.pack]); set(a.f, 0); set(a.disc, 0); set(a.rate, 0); set(a.pack, 0); }
}

// ---------------- product prices ----------------
function blockProducts() {
  const rows = FILES.api.data.prdprcs || []; if (!rows.length) return '';
  return `<section class="block">
    <div class="block-head"><div><div class="eyebrow">Items</div><h2>Services &amp; Extras</h2></div></div>
    <div class="block-body">
      <div class="toolbar"><input type="text" class="inp" id="pr-q" placeholder="Filter by name or id (continue, storage, poster...)" value="${esc(SH.pq)}" style="flex:1; max-width:320px;">
        <button class="subtle" id="pr-free" title="Death Metal price 0 for every product shown">Free in Death Metal for all shown</button>${tip('prdprcs: what the game charges for services such as continues, expansions and Waiting Room decorations. Names are read from the ids.')}<span class="count" id="pr-count"></span></div>
      <div class="listBlock itList" id="pr-list" style="max-height:420px;"></div>
    </div>
  </section>`;
}
function prShown() { const q = SH.pq.trim().toLowerCase(); return (FILES.api.data.prdprcs || []).map((r, i) => ({ r, i, name: prdName(r.id) })).filter(x => !q || x.name.toLowerCase().includes(q) || x.r.id.toLowerCase().includes(q)); }
function drawProducts() {
  const shown = prShown();
  $('#pr-list').innerHTML = shown.map(({ r, i, name }) => {
    const box = (f, icon, cur) => f in r ? `<span class="itPrice cellBox ${isChanged('api', ['prdprcs', i, f]) ? 'changed' : ''}" title="${f}">${curIcon(icon, 22)}${accInput(['prdprcs', i, f], name + ' · ' + cur, { min: 0 })}</span>` : '';
    return `<div class="listRow ${changeCount('api', ['prdprcs', i]) ? 'itChanged' : ''}"><div class="name">${esc(name)}</div><div class="id itId">${esc(r.id)}</div>${box('medal', 'DMetal_1', 'Death Metal')}${box('price', 'Money_1', 'Kill Coins')}${box('spirit', 'Spirit_1', 'SPLithium')}</div>`;
  }).join('') || '<div class="listRow muted">No products match.</div>';
  $('#pr-count').textContent = shown.length + ' shown';
}

TAB_AFTER.shop = () => {
  drawShop(); drawProducts();
  $('#sh-lineup').onchange = e => { SH.lineup = e.target.value; SH.limit = 150; drawShop(); };
  $('#sh-q').oninput = e => { SH.q = e.target.value; SH.limit = 150; clearTimeout(SH.timer); SH.timer = setTimeout(drawShop, 150); };
  $('#sh-cur').onchange = e => { SH.cur = e.target.value; SH.limit = 150; drawShop(); };
  $('#sh-kind').onchange = e => { SH.kind = e.target.value; SH.limit = 150; drawShop(); };
  $('#sh-k').oninput = e => { SH.k = e.target.value; };
  $('#sh-to').onchange = e => { SH.to = e.target.value; };
  $('#pr-q').oninput = e => { SH.pq = e.target.value; drawProducts(); };
  $('#pr-free').onclick = () => {
    let n = 0; batch(() => { for (const { r, i, name } of prShown()) if (r.medal) { setValue('api', ['prdprcs', i, 'medal'], 0, name + ' · Death Metal'); n++; } });
    renderAll(); toast(n ? n + ' price' + (n === 1 ? '' : 's') + ' changed' : 'Nothing to change');
  };
  $('#sh-mul').onclick = () => {
    const k = Number(String(SH.k).replace(',', '.'));
    if (String(SH.k).trim() === '' || !Number.isFinite(k) || k < 0) return toast('Type a number, like 0.5 for half or 2 for double', true);
    shEach((r, i, set) => { const c = SH_CUR[r.currency_type]; if (!c) return; for (const f of [c.f, c.disc, c.pack]) if (r[f]) set(f, clampInt(r[f] * k)); }, 'Price ×' + k);
  };
  $('#sh-switch').onclick = () => { const to = SH.to; shEach((r, i, set) => shSwitch(r, set, to), 'Switched to ' + SH_CUR[to].label); };
  const panel = $('#tabpanel');
  panel.onchange = e => {
    const t = e.target; if (t.dataset.shCur == null) return;
    const i = +t.dataset.shCur, r = FILES.api.data.automaticShopLineup[i], name = shName(r);
    batch(() => shSwitch(r, (f, v) => { if (f in r && r[f] !== v) setValue('api', ['automaticShopLineup', i, f], v, `Shop ${r.lineup_id} · ${name} · ${f}`); }, t.value));
    renderAll(); toast(`${name} now sells for ${SH_CUR[t.value].label}, same number: check the price`);
  };
  panel.onclick = e => {
    const el = e.target.closest('[data-sh-fam],[data-sh-open],[data-sh-more],[data-sh-act],[data-sh-revert]'); if (!el) return;
    const ds = el.dataset;
    if (ds.shFam != null) { SH.fam = ds.shFam; SH.lineup = ''; SH.limit = 150; return renderTab(); }
    if (ds.shOpen != null) { const i = +ds.shOpen; SH.open.has(i) ? SH.open.delete(i) : SH.open.add(i); return drawShop(); }
    if (ds.shMore != null) { SH.limit += 150; return drawShop(); }
    if (ds.shRevert != null) { const i = +ds.shRevert; batch(() => { for (const [k, c] of [...CHANGES]) if (c.kind === 'api' && c.path[0] === 'automaticShopLineup' && c.path[1] === i) undoChange(k); }); return renderAll(); }
    if (ds.shAct === 'sale50') return shEach((r, i, set) => { const c = SH_CUR[r.currency_type]; if (!c) return; set(c.rate, 50); set(c.disc, clampInt(r[c.f] / 2)); }, 'Half-price sale');
    if (ds.shAct === 'nosale') return shEach((r, i, set) => { const c = SH_CUR[r.currency_type]; if (!c) return; set(c.rate, 0); set(c.disc, r[c.f]); }, 'Sales ended');
    if (ds.shAct === 'stock1') return shEach((r, i, set) => set('stock', 1), 'Stocked');
  };
};

// shopJump(): open the Shop tab at one offer or product (search, File check, Changes).
function shopJump(p) {
  const d = FILES.api.data;
  if (p[0] === 'automaticShopLineup' && typeof p[1] === 'number' && d.automaticShopLineup[p[1]]) {
    const r = d.automaticShopLineup[p[1]];
    SH.fam = ''; SH.lineup = r.lineup_id; SH.q = String(r.goods_id); SH.cur = ''; SH.kind = ''; SH.open.add(p[1]); showTab('shop'); return true;
  }
  if (p[0] === 'prdprcs' && typeof p[1] === 'number' && d.prdprcs[p[1]]) { SH.pq = d.prdprcs[p[1]].id; showTab('shop'); return true; }
  if (p[0] === 'automaticShopDiscountTerm') { showTab('shop'); return true; }
  return false;
}
