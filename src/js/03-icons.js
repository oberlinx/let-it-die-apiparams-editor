// ==== Icons: the save editor's sprite sheets (items, weapons, armour, mastery, decals, TDM medals) ====
// Every icon is a cell in a sprite sheet built into the page (CSS .gicon / .dicon), so they work offline.
const DECAL_ATLAS = JSON.parse(document.getElementById('decal-atlas-data').textContent);
const DECAL_ICON_AT = Object.fromEntries(DECAL_ATLAS.names.map((n, i) => [n, i]));
const ICON_ATLAS = JSON.parse(document.getElementById('icon-atlas-data').textContent);
const ICON_AT = {};
for (const [sheet, s] of Object.entries(ICON_ATLAS.sheets)) s.names.forEach((n, i) => { ICON_AT[n] = [sheet, i]; });

function decalIcon(id, px) {
  let i = DECAL_ICON_AT[id];
  if (i == null) i = DECAL_ICON_AT[String(id).replace(/_P$/, '')];
  if (i == null) return '';
  const c = DECAL_ATLAS.cols;
  return `<span class="dicon lead" style="width:${px}px; height:${px}px; background-size:${c * px}px auto; background-position:-${(i % c) * px}px -${Math.floor(i / c) * px}px;"></span>`;
}
function iconSpan(name, h) {
  const at = ICON_AT[name];
  if (!at) return '';
  const [cw, ch] = ICON_ATLAS.sheets[at[0]].cell || ICON_ATLAS.cell, c = ICON_ATLAS.sheets[at[0]].cols, w = Math.round(h * cw / ch);
  return `<span class="gicon s-${at[0]}" style="width:${w}px; height:${h}px; background-size:${c * w}px auto; background-position:-${(at[1] % c) * w}px -${Math.floor(at[1] / c) * h}px;"></span>`;
}
function partIcon(ptid, h) { return iconSpan(ICON_ATLAS.alias[ptid] || ptid, h); }
// Blueprints: an unrevealed one (ITMP_...U) shows the unknown-blueprint icon for its rarity, a revealed one the piece it builds.
function itemIcon(itemId, h) {
  const id = String(itemId);
  if (!id.startsWith('ITMP_')) return iconSpan(id, h);
  const e = ENTITY.get(id), rar = Math.min(3, Math.max(1, Number(e && FILES.api.data[e.table][e.row].rarity) || 1));
  if (id.endsWith('U')) return iconSpan('UN_RMAP_' + rar, h);
  return partIcon(id.replace(/^ITMP_/, 'PT_'), h) || iconSpan('RMAP_' + rar, h);
}
function tdmRankIcon(group, h) {
  const i = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND'].indexOf(String(group || '').toUpperCase());
  if (i < 0) return '';
  const w = Math.round(h * 54 / 60);
  return `<span class="gicon s-tdm" style="width:${w}px; height:${h}px; background-size:${w * 5}px ${h}px; background-position:-${i * w}px 0;"></span>`;
}
// anyIcon(): icon for an id of unknown kind (part, item, mushroom, beast or decal), or ''.
function anyIcon(id, h) {
  id = String(id || '');
  if (/^PT_/.test(id)) return partIcon(id, h);
  if (/^SKL_/.test(id)) return decalIcon(id, h);
  if (/^PTARMTP_/.test(id)) return iconSpan(id, h);
  return itemIcon(id, h) || iconSpan(id, h);
}
// iconFor(): the icon a view asks for, for one row.
function iconFor(kind, row, key, h) {
  const id = row && key ? row[key] : '';
  switch (kind) {
    case 'item': return itemIcon(id, h);
    case 'part': return partIcon(id, h);
    case 'decal': return decalIcon(id, h);
    case 'msr': return iconSpan(id, h);
    case 'bst': return iconSpan(id, h);
    case 'mastery': return iconSpan(id, h);
    case 'tdm': return tdmRankIcon(row && row.group, h);
    case 'money': return iconSpan('Money_1', h);
    case 'spirit': return iconSpan('Spirit_1', h);
    case 'any': return anyIcon(id, h);
  }
  return '';
}
