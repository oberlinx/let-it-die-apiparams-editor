// ==== Every remaining tab as a save-editor-style screen, built from the kit (14-kit.js) ====
// Field meanings come from the names and the data; where a label is a guess, its "?" or the note says so.

const lt = k => (typeof k === 'string' && locText(k)) || null;
const NOW = () => Math.floor(Date.now() / 1000);
const DAY = 86400;
const dateAfter = v => (typeof v === 'number' && v > 1e8 ? esc(fmtTime(v).replace(/ UTC$/, '')) : v === 0 ? 'not set' : '');
const minAfter = v => esc(fmtMin(v));
const PT_TYPE_OF = () => { if (!PT_TYPE_OF.m || PT_TYPE_OF.g !== FILES.api) { PT_TYPE_OF.m = new Map((FILES.api.data.pts || []).map(p => [p.id, p])); PT_TYPE_OF.g = FILES.api; } return PT_TYPE_OF.m; };
const SLOT_TABS = [['PTTP_ARM', 'Weapon'], ['PTTP_HEAD', 'Head'], ['PTTP_BODY', 'Chest (TOPS)'], ['PTTP_LEGS', 'Pants (BTM)']];
const slotTabs = typeOf => [...SLOT_TABS.map(([v, l]) => [v, l, r => typeOf(r) === v]), ['other', 'Other', r => !SLOT_TABS.some(s => s[0] === typeOf(r))]];
const byName = (a, b, x, y) => x.name.localeCompare(y.name);
const halfUp = v => v > 0 ? Math.max(1, Math.round(v / 2)) : v;

// ======================= Items group =======================
const PTS_SPEC = defList({
  key: 'pts', table: 'pts', eyebrow: 'Items', title: 'Weapons & Armor', noun: 'weapons and armour pieces',
  name: r => entityName(r.id) || r.id, icon: (r, h) => partIcon(r.id, h), id: r => r.id, rarity: r => r.rarity,
  tabs: slotTabs(r => r.type),
  segs: [['all', 'All'], ['drop', 'Drops in the Tower', r => r.is_drop], ['nodrop', 'Never drops', r => !r.is_drop], ['ps', 'PS only', r => r.platform === 1]],
  sorts: [['rarity', 'Rarest first', (a, b) => b.rarity - a.rarity || a.sort_no - b.sort_no], ['game', 'Game order', (a, b) => a.sort_no - b.sort_no], ['name', 'A to Z', byName],
    ['power', 'Strongest first', (a, b) => (b.atk || b.def) - (a.atk || a.def)], ['dur', 'Toughest first', (a, b) => b.dur - a.dur]],
  inline: [['dur', 'Durability', { min: 0 }], [r => r.type === 'PTTP_ARM' ? 'atk' : 'def', r => r.type === 'PTTP_ARM' ? 'Attack' : 'Defence', { min: 0 }], ['lvllmt', 'Needs', r => ({ min: 0, after: () => esc(r.lvllmttp || '') })], ['price_s', 'Sell', { icon: 'Money_1', min: 0 }]],
  bulkFields: [['dur', 'Durability'], ['atk', 'Attack'], ['def', 'Defence'], ['lvllmt', 'Stat needed'], ['price_s', 'Sell price (Kill Coins)'], ['spirit_s', 'Sell price (SPLithium)'], ['price_b', 'Buy price (Kill Coins)'], ['medal_s', 'Sell price (Death Metal)']],
  presets: [{ label: 'Durability ×2', fn: (r, set) => set('dur', roundLike(r.dur, r.dur * 2)) },
    { label: 'No stat needed', title: 'lvllmt 0 for every piece shown. Guess: lvllmt is the stat (lvllmttp) a fighter needs to use it well.', fn: (r, set) => set('lvllmt', 0) },
    { label: 'Sell for double', fn: (r, set) => set('price_s', roundLike(r.price_s, r.price_s * 2)) }],
  badges: r => [r.series && `<span class="badge" title="series">${esc(r.series)}</span>`, r.platform === 1 && '<span class="badge">PS only</span>', !r.is_drop && '<span class="badge" title="is_drop 0">No drop</span>'].filter(Boolean).join(' '),
  note: 'Durability, attack or defence, the stat needed (lvllmt with its stat lvllmttp) and the Kill Coins sell price. ▸ shows all ~90 fields; the ones ending _c look like per-level growth <span class="guess">guess</span>.',
});
const PTARMTP_SPEC = defList({ key: 'ptarmtps', table: 'ptarmtps', eyebrow: 'Items', title: 'Weapon types', noun: 'weapon types', height: 320, name: r => lt(r.name) || r.id, icon: (r, h) => iconSpan(r.id, h), id: r => r.id,
  inline: [['throwable', 'Throwable', { min: 0, max: 1 }], ['usable', 'Usable', { min: 0, max: 1 }], ['eatable', 'Eatable', { min: 0, max: 1 }]], bulk: false });
const RANKP_SPEC = defList({ key: 'partsrankp', table: 'partsrankp', eyebrow: 'Items', title: 'Rank points per part level', noun: 'ranks', height: 320, name: r => 'Rank ' + r.rank, more: false,
  inline: [['weapon_point', 'Weapon', { min: 0 }], ['armor_point', 'Armour', { min: 0 }]], note: 'Guess: points a part of each rank adds to a fighter\'s rank.' });

const matChips = (r, kind) => [1, 2, 3, 4, 5].map(k => r['item' + k + '_id'] ? `<span class="matChip" title="${esc(entityName(r['item' + k + '_id']) || r['item' + k + '_id'])}">${itemIcon(r['item' + k + '_id'], 18)}×${fmtNum(r[kind + '_item' + k + '_num'])}</span>` : '').join('');
const RESEARCH_NUMS = ['craft', 'buy', 'lvup'].flatMap(p => [1, 2, 3, 4, 5].flatMap(k => [`${p}_item${k}_num`, `${p}_mate${k}_num`])).concat([1, 2, 3, 4, 5].flatMap(k => [`lvup_item${k}_add_num`, `lvup_mate${k}_add_num`]));
const RESEARCH_SPEC = defList({
  key: 'research', table: 'partresearch', eyebrow: 'Chokufunsha', title: 'Research', noun: 'research entries',
  name: r => entityName(r.ptid) || r.ptid || '(no part)', icon: (r, h) => partIcon(r.ptid, h), id: r => r.ptid, rarity: r => (PT_TYPE_OF().get(r.ptid) || {}).rarity || 0,
  tabs: slotTabs(r => (PT_TYPE_OF().get(r.ptid) || {}).type),
  segs: [['all', 'All'], ['open', 'Open', r => r.is_open], ['initial', 'Known at start', r => r.is_initial], ['closed', 'Closed', r => !r.is_open]],
  sorts: [['rarity', 'Rarest first', (a, b, x, y) => (PT_TYPE_OF().get(b.ptid) || {}).rarity - (PT_TYPE_OF().get(a.ptid) || {}).rarity || byName(a, b, x, y)], ['name', 'A to Z', byName], ['wait', 'Longest wait first', (a, b) => b.init_waiting_minute - a.init_waiting_minute]],
  middle: r => `<span class="mats" title="Materials to craft">${matChips(r, 'craft')}</span>`,
  inline: [['craft_spirit', 'Craft', { icon: 'Spirit_1', min: 0 }], ['lvup_spirit', 'Level-up', { icon: 'Spirit_1', min: 0 }], ['init_waiting_minute', 'Wait', { min: 0, after: minAfter }]],
  presets: [{ label: 'No waiting', fn: (r, set) => { set('init_waiting_minute', 0); set('add_waiting_minute', 0); } },
    { label: 'Free crafting', title: 'craft_spirit and craft_money 0', fn: (r, set) => { set('craft_spirit', 0); set('craft_money', 0); } },
    { label: 'Free level-ups', title: 'lvup_spirit and lvup_money 0 (the _c growth fields are left alone)', fn: (r, set) => { set('lvup_spirit', 0); set('lvup_money', 0); } },
    { label: 'Half materials', title: 'Every material count halved (at least 1 where one is needed). The item and mate copies are kept the same.', fn: (r, set) => { for (const f of RESEARCH_NUMS) if (r[f] > 0) set(f, halfUp(r[f])); } },
    { label: 'Open all', title: 'is_open 1', fn: (r, set) => set('is_open', 1) }],
  badges: r => [r.is_initial && '<span class="badge">Known at start</span>', !r.is_open && '<span class="badge">Closed</span>'].filter(Boolean).join(' '),
  moreTop: r => `<div class="capNote" style="margin:0 0 8px;">Craft: ${matChips(r, 'craft') || 'no materials'} · Level-up: ${matChips(r, 'lvup') || 'no materials'}</div>`,
  note: 'Each entry has the materials twice (item1-5 and mate1-5, always the same); the presets change both. Wait is minutes for the first research; add_waiting_minute is added per level <span class="guess">guess</span>.',
});

const DECAL_SPEC = defList({
  key: 'skls', table: 'skls', eyebrow: 'Items', title: 'Skill Decals', noun: 'decals',
  name: r => lt(r.name) || r.id, icon: (r, h) => decalIcon(r.id, h), id: r => r.id, rarity: r => r.rarity, tag: r => esc(r.no_steam || r.no),
  segs: [['all', 'All'], ['shop', 'In the shop', r => r.buy_money > 0], ['premium', 'Premium', r => r.premium], ['hidden', 'Hidden', r => !r.is_display]],
  selects: [['cat', 'Category', Object.entries(DECAL_CAT), (r, v) => r.category === v], ['plat', 'Platform', [['0', 'Every platform'], ['1', 'PS only']], (r, v) => String(r.platform) === v]],
  sorts: [['rarity', 'Rarest first', (a, b) => b.rarity - a.rarity || a.no - b.no], ['book', 'Book number', (a, b) => (a.no_steam || a.no) - (b.no_steam || b.no)], ['name', 'A to Z', byName]],
  inline: [['buy_money', 'Buy', { icon: 'Money_1', min: 0 }], ['sell_money', 'Sell', { icon: 'Money_1', min: 0 }], ['battle_rate', 'Battle rate', { min: 0 }]],
  presets: [{ label: 'Half price', fn: (r, set) => set('buy_money', roundLike(r.buy_money, r.buy_money / 2)) }, { label: 'Sell for double', fn: (r, set) => set('sell_money', roundLike(r.sell_money, r.sell_money * 2)) },
    { label: 'Show all', title: 'is_display and is_display_list 1', fn: (r, set) => { set('is_display', 1); set('is_display_list', 1); } }],
  badges: r => [r.premium && '<span class="badge">Premium</span>', r.platform === 1 && '<span class="badge">PS only</span>', !r.is_display && '<span class="badge">Hidden</span>'].filter(Boolean).join(' '),
  moreTop: r => lt(r.desc) ? `<div class="capNote" style="margin:0 0 8px;">${esc(lt(r.desc))}${lt(r.getroute) ? ' · ' + esc(lt(r.getroute)) : ''}</div>` : '',
  note: 'vals are the decal\'s effect numbers (▸, then edit as JSON). battle_rate looks like how much the decal adds to a fighter\'s rating <span class="guess">guess</span>.',
});
const SKGRP_SPEC = defList({ key: 'skill_group', table: 'skill_group', eyebrow: 'Items', title: 'Decal caps', noun: 'groups', height: 260, name: r => lt(r.desc) || r.id, id: r => r.id, inline: [['max_value', 'Cap', { min: 0 }]], note: 'The most that decals of one group can add up to <span class="guess">guess</span>.' });
const GACHA_SPEC = defList({
  key: 'skill_gachas', table: 'skill_gachas', eyebrow: 'Items', title: 'Decal stews (gachas)', noun: 'stews', height: 360,
  name: r => lt(r.fest_text) || r.id, id: r => r.id, tag: r => esc(r.type),
  segs: [['all', 'All'], ['now', 'Running now', r => r.inspires <= NOW() && r.expires > NOW()], ['ended', 'Ended', r => r.expires <= NOW()]],
  inline: [['menu_priority', 'Order', { min: 0 }], ['inspires', 'Starts', { min: 0, after: dateAfter }], ['expires', 'Ends', { min: 0, after: dateAfter }]], bulk: false,
  presets: [{ label: 'Run all shown for a year', title: 'Starts now, ends in 365 days', fn: (r, set) => { set('inspires', NOW()); set('expires', NOW() + 365 * DAY); } }],
  badges: r => [r.is_fest && '<span class="badge">Fest</span>', r.platform === 1 && '<span class="badge">PS only</span>'].filter(Boolean).join(' '),
});

const MSR_SPEC = defList({
  key: 'msrs', table: 'msrs', eyebrow: 'Mushroom Stew', title: 'Mushrooms', noun: 'mushrooms',
  name: r => lt(r.c_name) || r.id, icon: (r, h) => iconSpan(r.id, h), id: r => r.id,
  segs: [['all', 'All'], ['roast', 'Can be roasted', r => r.enable_roast], ['bad', 'Has a bad effect', r => r.c_nefcid]],
  sorts: [['idx', 'Game order', (a, b) => a.idx - b.idx], ['name', 'A to Z', byName], ['price', 'Priciest first', (a, b) => b.price_s_money - a.price_s_money]],
  inline: [['price_b', 'Buy', { min: 0 }], ['price_s_money', 'Sell', { icon: 'Money_1', min: 0 }], ['recvhung', 'Hunger', { min: 0 }], ['c_recvhp', 'HP', { min: 0 }]],
  presets: [{ label: 'Sell for double', fn: (r, set) => set('price_s_money', roundLike(r.price_s_money, r.price_s_money * 2)) }, { label: 'No bad effects', title: 'c_nefcrate and r_nefcrate 0: the chance of the bad effect', fn: (r, set) => { set('c_nefcrate', 0); set('r_nefcrate', 0); } }],
  badges: r => [r.enable_roast && '<span class="badge">Roastable</span>', r.c_pefcid && `<span class="badge" title="Good effect">${esc(lt((FILES.api.data.msrefcs || []).find(e => e.id === r.c_pefcid)?.name) || r.c_pefcid.replace(/^MSREFC_/, ''))}</span>`].filter(Boolean).join(' '),
  moreTop: r => lt(r.desc) ? `<div class="capNote" style="margin:0 0 8px;">${esc(lt(r.desc))}</div>` : '',
  note: 'c_ fields are the raw mushroom, r_ the roasted one <span class="guess">guess</span>. Buy price_b is in Kill Coins <span class="guess">guess</span>.',
});
const MSREFC_SPEC = defList({ key: 'msrefcs', table: 'msrefcs', eyebrow: 'Mushroom Stew', title: 'Mushroom effects', noun: 'effects', height: 360, name: r => lt(r.name) || r.id, id: r => r.id,
  selects: [['type', 'Type', () => [...new Set((FILES.api.data.msrefcs || []).map(e => e.type))].map(t => [t, t.replace(/^MSREFCTP_/, '')]), (r, v) => r.type === v]],
  inline: [['rndfreq', 'Weight', { min: 0 }], ['tmmin', 'Min s', { min: 0 }], ['tmmax', 'Max s', { min: 0 }]], note: 'Times look like seconds; vals hold the effect numbers (▸) <span class="guess">guess</span>.' });
const BST_LV = { key: 'bsts', eyebrow: 'Mushroom Stew', title: 'Beasts', noun: 'beasts', everyLabel: 'Every beast',
  entries: () => (FILES.api.data.bsts || []).map((b, i) => Object.assign({ label: lt(b.name) || b.id, icon: iconSpan(b.id, 20) }, pisRows('bsts', i, 'pis', lt(b.name) || b.id))),
  labels: { bexp: 'Grilled EXP', exp: 'EXP', price: 'Price', str: 'STR', dex: 'DEX', runspeed: 'Run speed', walkspeed: 'Walk speed', stun_durability: 'Stun hits' },
  note: 'Each beast\'s stats per level. price looks like its sell price in Kill Coins and bexp the EXP when grilled <span class="guess">guess</span>.' };
const BAG_SPEC = defList({ key: 'bags', table: 'mysterybagcontents', eyebrow: 'Items', title: 'Mystery Bags', noun: 'bag entries', name: r => lt(r.name) || r.name,
  inline: [['rarity', 'Bag', { text: true }], ['type', 'Kind', { text: true }], ['name', 'Text key', { text: true }]], bulk: false, more: false,
  note: 'What each bag colour (rarity) can hold. The name is a text key from locdat; type ITEM, MUSHROOM... <span class="guess">guess</span>.' });

// ======================= Account group =======================
const CONST_KIND = { const_ints: 'Whole number', const_floats: 'Decimal', const_strs: 'Text' };
const CONST_SPEC = defList({
  key: 'consts', eyebrow: 'Account', title: 'Constants', noun: 'constants', tables: ['const_ints', 'const_floats', 'const_strs'], page: 150,
  rows: () => ['const_ints', 'const_floats', 'const_strs'].flatMap(t => (FILES.api.data[t] || []).map((r, i) => ({ t, i, r }))),
  name: r => r.id, id: (r, x) => CONST_KIND[x.t],
  segs: [['all', 'All'], ['i', 'Whole numbers', (r, x) => x.t === 'const_ints'], ['f', 'Decimals', (r, x) => x.t === 'const_floats'], ['s', 'Text', (r, x) => x.t === 'const_strs']],
  selects: [['topic', 'Topic', () => { const c = {}; for (const t of ['const_ints', 'const_floats', 'const_strs']) for (const r of FILES.api.data[t] || []) { const w = String(r.id).split('_')[0]; c[w] = (c[w] || 0) + 1; } return Object.keys(c).sort().map(w => [w, `${w} (${c[w]})`]); }, (r, v) => String(r.id).split('_')[0] === v]],
  sorts: [['name', 'A to Z', (a, b) => String(a.id).localeCompare(String(b.id))], ['game', 'File order', () => 0]],
  inline: [['value', 'Value', r => ({ float: typeof r.value === 'number' && !Number.isInteger(r.value), w: typeof r.value === 'string' ? 200 : 0 })]],
  more: false, bulk: false, placeholder: 'Filter by name (ABDUCT, DURABILITY, VERSION...)',
  search: r => String(r.value),
  note: 'The names are the game\'s own; what each controls is mostly unknown. Change one, test it in the game, and note what it did. The ones the Account tab shows are labelled there.',
});
const FREEZER_SPEC = defList({ key: 'freezer', table: 'freezer', eyebrow: 'Account', title: 'Fighter Freezer sizes', noun: 'sizes', height: 360, name: r => 'Level ' + r.number, more: true,
  inline: [['count', 'Hangers', { min: 1, max: 99 }], ['price', 'Price', { icon: 'Money_1', min: 0 }], ['waiting_minute', 'Build', { min: 0, after: minAfter }]],
  presets: [{ label: 'Free + instant', fn: (r, set) => { set('price', 0); set('waiting_minute', 0); } }], note: 'Each freezer level, its number of hangers, the Kill Coins to build it and the build time in minutes.' });
const WAITR_SPEC = defList({ key: 'waiting_reduce', table: 'waiting_reduce', eyebrow: 'Account', title: 'Skipping wait times', noun: 'brackets', height: 260,
  name: r => `${fmtMin(r.min_minute)} to ${r.max_minute < 0 ? 'any longer' : fmtMin(r.max_minute)}`,
  inline: [['add_rate', 'Rate', { min: 0 }], ['fix_add', 'Fixed', { min: 0 }]], note: 'Guess: what skipping a wait costs in Death Metal, by how long is left: rate per so many minutes plus a fixed amount.' });
const EVENT_LABEL = { FORT_SEASON: 'Fort season', WOT_EVENT: 'Tower event', SEASON: 'Season', TDM_POINT_BONUS: 'TDM point bonus', DISCOUNT_4FM: 'Four Forcemen discount', FREE_CONTINUE: 'Free continues', PART_SALE: 'Part sale', HUNTER_REWARD: 'Hunter reward', RECOVERY_DISCOUNT: 'Recovery discount' };
const evStatus = r => r.start > NOW() ? 'up' : r.end > NOW() ? 'now' : 'ended';
const EVENT_SPEC = defList({
  key: 'events', table: 'eventschedule', eyebrow: 'Account', title: 'Events & Dates', noun: 'events',
  name: r => (EVENT_LABEL[r.type] || r.type) + (r.val0 ? ' ' + r.val0 : ''), id: r => r.id,
  tag: r => ({ up: 'Upcoming', now: 'Running', ended: 'Ended' })[evStatus(r)],
  segs: [['all', 'All'], ['now', 'Running now', r => evStatus(r) === 'now'], ['up', 'Upcoming', r => evStatus(r) === 'up'], ['ended', 'Ended', r => evStatus(r) === 'ended']],
  selects: [['type', 'Type', () => [...new Set((FILES.api.data.eventschedule || []).map(e => e.type))].map(t => [t, EVENT_LABEL[t] || t]), (r, v) => r.type === v]],
  sorts: [['start', 'Newest first', (a, b) => b.start - a.start], ['startAsc', 'Oldest first', (a, b) => a.start - b.start]],
  inline: [['val0', 'Value', { text: true }], ['start', 'Starts', { min: 0, after: dateAfter }], ['end', 'Ends', { min: 0, after: dateAfter }]], bulk: false,
  presets: [{ label: 'Run all shown for a year', title: 'Start now, end in 365 days', fn: (r, set) => { set('start', NOW()); set('end', NOW() + 365 * DAY); } },
    { label: 'End all shown now', fn: (r, set) => { if (r.end > NOW()) set('end', NOW()); } }],
  note: 'Times are seconds since 1970 (dates shown in UTC). val0 to val2 are the event\'s settings: for a fort season val0 is the season number <span class="guess">guess</span>.',
});
const HUB_SPEC = defList({
  key: 'hub', table: 'hubcustomize', eyebrow: 'Account', title: 'Waiting Room decorations', noun: 'decorations',
  name: r => lt(r.name) || r.id, id: r => r.id,
  selects: [['site', 'Spot', () => [...new Set((FILES.api.data.hubcustomize || []).map(e => e.site))].map(s => [s, s]), (r, v) => r.site === v]],
  segs: [['all', 'All'], ['sale', 'On sale now', r => r.sell_start_date <= NOW() && r.sell_end_date > NOW()], ['off', 'Not on sale', r => !(r.sell_start_date <= NOW() && r.sell_end_date > NOW())]],
  inline: [['sort', 'Order', { min: 0 }], ['sell_start_date', 'Sale starts', { min: 0, after: dateAfter }], ['sell_end_date', 'Sale ends', { min: 0, after: dateAfter }]], bulk: false,
  presets: [{ label: 'On sale from now, for 10 years', fn: (r, set) => { set('sell_start_date', Math.min(r.sell_start_date || NOW(), NOW())); set('sell_end_date', NOW() + 3650 * DAY); } }],
  badges: r => r.platform === 1 ? '<span class="badge">PS only</span>' : '', note: 'Prices are in Shop › Services & Extras (product_id).',
});
const HAIR_SPEC = defList({ key: 'hair', table: 'hair_display', eyebrow: 'Account', title: 'Hair under helmets', noun: 'head pieces', height: 300, name: r => entityName(r.id) || r.id, icon: (r, h) => partIcon(r.id, h), id: r => r.id,
  inline: [['asset', 'Hair shown', {}]], bulk: false, more: false, note: 'Which hair assets show with each head piece (edit as JSON) <span class="guess">guess</span>.' });
const CHANNEL_SPEC = defList({ key: 'radio_channel', table: 'radio_channel', eyebrow: 'Account', title: 'Radio channels', noun: 'channels', name: r => r.channel_name || r.channel, tag: r => esc(r.channel),
  inline: [['channel_name', 'Name', { w: 220 }], ['rand_grp', 'Group', { min: 0 }], ['music', 'Songs', {}]], bulk: false, more: false });
const SONG_SPEC = defList({ key: 'radio_music', table: 'radio_music', eyebrow: 'Account', title: 'Radio songs', noun: 'songs', name: r => r.title || r.music_id, id: r => r.music_id,
  inline: [['title', 'Title', { w: 220 }], ['artist', 'Artist', { w: 180 }]], bulk: false, more: false });

// ======================= Fighters group =======================
const QCAT = () => (FILES.api.data.questcategory || []).map(c => [c.catid, lt(c.name) || c.catid.replace(/^QUESTCAT_/, '')]);
const QUEST_SPEC = defList({
  key: 'quests', table: 'quests', eyebrow: 'Fighters', title: 'Quests', noun: 'quests',
  name: r => lt(r.name) || r.qid, id: r => r.qid, tag: r => esc(r.no),
  tabs: (() => { const t = [['QUESTCAT_BEAT', 'Beat'], ['QUESTCAT_CHALLENGE', 'Challenge'], ['QUESTCAT_COLLECT', 'Collect'], ['QUESTCAT_TDM_RAID_WIN', 'TDM raid'], ['QUESTCAT_TDM_DEF_WIN', 'TDM defence'], ['QUESTCAT_BODY', 'Fighters']]; return t.map(([v, l]) => [v, l, r => r.cat === v]); })(),
  selects: [['type', 'Type', () => [...new Set((FILES.api.data.quests || []).map(q => q.type))].sort().map(t => [t, t.replace(/^QUESTTP_/, '').toLowerCase().replace(/_/g, ' ')]), (r, v) => r.type === v]],
  sorts: [['no', 'Quest number', (a, b) => a.no - b.no], ['name', 'A to Z', byName], ['reward', 'Biggest reward first', (a, b) => (b.first_rwd?.money || 0) - (a.first_rwd?.money || 0)]],
  inline: [['cond_flr', 'Floor', { min: 0 }], ['prgmax', 'Goal', { min: 0 }], [['first_rwd', 'money'], 'First', { icon: 'Money_1', min: 0 }], [['rwd', 'money'], 'Repeat', { icon: 'Money_1', min: 0 }]],
  bulkFields: [['cond_flr', 'Floor'], ['prgmax', 'Goal'], ['lvl', 'Level']],
  presets: [{ label: 'Rewards ×2', title: 'First and repeat Kill Coin rewards doubled (money and num, which hold the same number for Kill Coin rewards)', fn: (r, set) => { for (const w of ['first_rwd', 'rwd']) if (r[w] && r[w].type === 'MONEY') { set([w, 'money'], roundLike(r[w].money, r[w].money * 2)); set([w, 'num'], roundLike(r[w].num, r[w].num * 2)); } } },
    { label: 'Goal ÷2', fn: (r, set) => { if (r.prgmax > 1) set('prgmax', halfUp(r.prgmax)); } }],
  badges: r => [r.event_type && `<span class="badge">${esc(r.event_type)}</span>`, r.end_date && r.end_date < NOW() ? '<span class="badge">Ended</span>' : ''].filter(Boolean).join(' '),
  moreTop: r => lt(r.desc) ? `<div class="capNote" style="margin:0 0 8px;">${esc(lt(r.desc))}</div>` : '',
  note: 'First = the first clear\'s reward, Repeat = later clears <span class="guess">guess</span>. Rewards that aren\'t Kill Coins are in ▸ (first_rwd, rwd).',
});
const JKL_SPEC = defList({ key: 'jkls', table: 'jkls', eyebrow: 'Fighters', title: 'Jackals', noun: 'Jackals', name: r => r.name || r.type, id: r => r.type,
  inline: [['lvl', 'Level', { min: 1 }], ['exp', 'EXP', { min: 0 }]], note: 'Their gear (pspts, eqpts) and rewards (rwd) are lists: ▸ then edit as JSON.' });
const JKLST_SPEC = defList({ key: 'jklstats', table: 'jklbodylvlsts', eyebrow: 'Fighters', title: 'Jackal stats per level', noun: 'rows', height: 420, name: r => `Level ${r.lvl}`, tag: r => `T${r.type} G${r.grade}`, more: false,
  inline: [['hp', 'HP', { min: 0 }], ['str', 'STR', { min: 0 }], ['dex', 'DEX', { min: 0 }], ['vit', 'VIT', { min: 0 }], ['stm', 'STM', { min: 0 }], ['luk', 'LUK', { min: 0 }]] });
const TDM_SPEC = defList({ key: 'tdmrank', table: 'tdmrank', eyebrow: 'Fighters', title: 'TDM rank bonuses', noun: 'ranks', name: r => lt(r.name) || r.id, icon: (r, h) => tdmRankIcon(r.group, h), id: r => r.id,
  inline: [['win_bns_money', 'Win', { icon: 'Money_1', min: 0 }], ['win_bns_spirit', 'Win', { icon: 'Spirit_1', min: 0 }], ['def_bns_money', 'Defend', { icon: 'Money_1', min: 0 }], ['weekly_bns_money', 'Weekly', { icon: 'Money_1', min: 0 }]],
  bulkFields: [['win_bns_money', 'Win bonus (Kill Coins)'], ['win_bns_spirit', 'Win bonus (SPLithium)'], ['def_bns_money', 'Defend bonus (Kill Coins)'], ['def_bns_spirit', 'Defend bonus (SPLithium)'], ['weekly_bns_money', 'Weekly (Kill Coins)'], ['weekly_bns_spirit', 'Weekly (SPLithium)']],
  presets: [{ label: 'All bonuses ×2', fn: (r, set) => { for (const f of Object.keys(r)) if (/_bns_(money|spirit)(_limit)?$/.test(f) && typeof r[f] === 'number') set(f, roundLike(r[f], r[f] * 2)); } }],
  note: 'Point ranges are on Account. The bag fields are text lists of weights (▸).' });
const WAR_SPEC = defList({ key: 'warrwd', table: 'warrwd', eyebrow: 'Fighters', title: 'War rewards', noun: 'rewards', height: 360, name: r => `${r.type}: ${r.cond_min}${r.cond_max < 0 ? '+' : ' to ' + r.cond_max}`, id: r => r.id,
  selects: [['type', 'Type', () => [...new Set((FILES.api.data.warrwd || []).map(e => e.type))].map(t => [t, t]), (r, v) => r.type === v]],
  inline: [['win_money', 'Win', { icon: 'Money_1', min: 0 }], ['win_spirit', 'Win', { icon: 'Spirit_1', min: 0 }], ['win_medal', 'Win', { icon: 'DMetal_1', min: 0 }], ['lose_money', 'Lose', { icon: 'Money_1', min: 0 }]],
  presets: [{ label: 'Rewards ×2', fn: (r, set) => { for (const f of ['win_money', 'win_spirit', 'win_medal', 'lose_money', 'lose_spirit', 'lose_medal']) if (r[f]) set(f, roundLike(r[f], r[f] * 2)); } }] });
const FORT_SPEC = defList({ key: 'fortbonus', table: 'fortbreakbonus', eyebrow: 'Fighters', title: 'Fort break bonus', noun: 'brackets', height: 260, name: r => `${r.rate_min}% to ${r.rate_max}% broken`, id: r => r.id, more: false,
  inline: [['bonus_rate', 'Bonus %', { min: 0 }]], note: 'Guess: the reward bonus by how much of a fort was broken.' });

// ======================= Run & Floors group =======================
const REGION = { MET: 'Metro', ARC: 'Arcade', AMS: 'Amusement', RFT: 'Rift', HZM: 'Hazama', HVN: 'Heaven', LAS: 'Last' };
const FLOOR_SPEC = defList({
  key: 'floors', table: 'flrareas', eyebrow: 'Run & Floors', title: 'Floors', noun: 'areas', page: 120,
  name: r => lt(r.name) || r.areaid, id: r => r.areaid, tag: r => 'F' + esc(r.flrno),
  tabs: Object.entries(REGION).map(([k, l]) => [k, l, r => String(r.flrid).startsWith(k + '_')]),
  segs: [['all', 'All'], ['closed', 'Closed areas', r => r.is_closed_area], ['rec', 'Has recovery', r => r.rcvrymn > 0 || r.medal_recovery > 0]],
  sorts: [['floor', 'Lowest floor first', (a, b) => a.flrno - b.flrno || String(a.areaid).localeCompare(String(b.areaid))], ['floorDesc', 'Highest floor first', (a, b) => b.flrno - a.flrno]],
  inline: [['rcvrymn', 'Heal', { icon: 'Money_1', min: 0 }], ['medal_recovery', 'Heal', { icon: 'DMetal_1', min: 0 }], ['zmbatkup', 'Hater ATK', { after: () => '%' }], ['zmbdefup', 'Hater DEF', { after: () => '%' }]],
  bulkFields: [['rcvrymn', 'Recovery (Kill Coins)'], ['medal_recovery', 'Recovery (Death Metal)'], ['zmbatkup', 'Hater attack +%'], ['zmbdefup', 'Hater defence +%'], ['peatkup', 'Enemy attack +%'], ['pedefup', 'Enemy defence +%']],
  presets: [{ label: 'Free recovery', fn: (r, set) => { set('rcvrymn', 0); set('medal_recovery', 0); } }, { label: 'No Hater boosts', title: 'zmbatkup and zmbdefup 0', fn: (r, set) => { set('zmbatkup', 0); set('zmbdefup', 0); } }],
  badges: r => r.is_closed_area ? '<span class="badge">Closed</span>' : '',
  note: 'Per area: the price to heal (Kill Coins / Death Metal), and attack and defence boosts in % for Haters (zmb) and other enemies (pe) <span class="guess">guess</span>. Region names are read from the ids.',
});
const ELV_SPEC = defList({ key: 'elevators', table: 'elvs', eyebrow: 'Run & Floors', title: 'Elevators', noun: 'elevators', height: 300, name: r => r.name || r.id, id: r => r.id, inline: [['clridx', 'Colour', { min: 0 }], ['stopflrs', 'Stops', {}]], bulk: false, more: false });
const GATE_SPEC = defList({ key: 'gates', table: 'gates', eyebrow: 'Run & Floors', title: 'Gates', noun: 'gates', height: 300, name: r => lt(r.val1) ? `${r.id.replace(/^GATE_/, '')} (${lt(r.val1)})` : r.id, id: r => r.type,
  inline: [['val0', 'Value', { text: true }]], bulk: false, more: false, note: 'PAYMONEY gates: val0 is the Kill Coins to pass <span class="guess">guess</span>.' });
const ENEMY_LABELS = { HpMax: 'HP max', HpMin: 'HP min', KcMax: 'KC max', KcMin: 'KC min', SpMax: 'SPL max', SpMin: 'SPL min', EXP: 'EXP', hp: 'HP', exp: 'EXP', money_max: 'KC max', money_min: 'KC min', spirit_max: 'SPL max', spirit_min: 'SPL min', s_lvl: 'Decal lv', s_type: 'Decal type' };
const enemyName = t => lt('ENEMY.TXT_' + String(t).replace(/^ZAKO_/, '')) || ({ MBOSS1: 'Mid-boss 1', MBOSS2: 'Mid-boss 2', MBOSS3: 'Mid-boss 3', MBOSS4: 'Mid-boss 4', STAGE_BOSS1: 'Stage boss 1', STAGE_BOSS2: 'Stage boss 2', STAGE_BOSS3: 'Stage boss 3', STAGE_BOSS4: 'Stage boss 4' })[t] || String(t).replace(/^ZAKO_/, '').replace(/^\w/, c => c.toUpperCase());
function enemyEntries(table) {
  return (FILES.api.data[table] || []).map((e, i) => {
    const nm = enemyName(e.type), a = pisRows(table, i, 'pis', nm), b = pisRows(table, i, 'pfs', nm);
    a.rows.forEach((r, k) => Object.assign(r.cells, b.rows[k] ? b.rows[k].cells : {}));
    return { label: nm, rows: a.rows, cols: a.cols.concat(b.cols.filter(c => !a.cols.includes(c))) };
  });
}
const MBSS_LV = { key: 'mbss', eyebrow: 'Run & Floors', title: 'Mid-bosses & stage bosses', noun: 'bosses', everyLabel: 'Every boss', labels: ENEMY_LABELS, entries: () => enemyEntries('mbss'),
  note: 'Each level\'s stats (pis) then its AI numbers (pfs, the decimals). money and spirit are the Kill Coins and SPLithium it drops <span class="guess">guess</span>.' };
const ZAKO_LV = { key: 'zako', eyebrow: 'Run & Floors', title: 'Tubers & regular enemies', noun: 'enemies', everyLabel: 'Every enemy', labels: ENEMY_LABELS, entries: () => enemyEntries('zako'),
  note: 'KC and SPL min/max look like the Kill Coins and SPLithium dropped <span class="guess">guess</span>.' };
const FFM_LV = { key: 'fourforcemen', eyebrow: 'Run & Floors', title: 'The Four Forcemen', noun: 'Forcemen', everyLabel: 'All four', entries: () => enemyEntries('fourforcemen'), note: 'Mostly AI numbers. Use the filter to find a stat.' };
const BOS_SPEC = defList({ key: 'bos', table: 'bos', eyebrow: 'Run & Floors', title: 'Bosses', noun: 'bosses', height: 300, name: r => r.id.replace(/^[A-Z]+_BO_/, ''), id: r => r.id, more: false,
  inline: [['hp', 'HP', { min: 0 }]], presets: [{ label: 'HP ×0.5', fn: (r, set) => set('hp', roundLike(r.hp, r.hp / 2)) }] });
const HATER_SPEC = defList({ key: 'haters', table: 'zmbparams', eyebrow: 'Run & Floors', title: 'Haters by level', noun: 'levels', height: 360, name: r => 'Hater level ' + r.lvl, more: false,
  inline: [['clever', 'Clever', { min: 0 }], ['mstrlvl', 'Mastery', { min: 0 }], ['atkprob', 'Attack %', { min: 0, max: 100 }], ['grdprob', 'Guard %', { min: 0, max: 100 }], ['avdprob', 'Dodge %', { min: 0, max: 100 }]],
  note: 'How Haters of each level fight <span class="guess">guess</span>.' });
const ABP_SPEC = defList({ key: 'enmyabp', table: 'enmyabp', eyebrow: 'Run & Floors', title: 'Mastery points from enemies', noun: 'enemies', height: 260, name: r => r.id, more: false, inline: [['val', 'Points', { min: 0 }]], note: 'ABP looks like the weapon mastery points an enemy gives <span class="guess">guess</span>.' });
const STGABP_SPEC = defList({ key: 'stgabp', table: 'stgabp', eyebrow: 'Run & Floors', title: 'Mastery points by stage', noun: 'stages', height: 260, name: r => r.id, more: false, inline: [['val', 'Points', { min: 0 }]] });
const WHISTLE_SPEC = defList({ key: 'whistles', table: 'whistles', eyebrow: 'Run & Floors', title: 'Whistles', noun: 'whistles', name: r => lt('FORT_TERMINAL.' + r.name) || r.id, id: r => r.id, tag: r => 'Lv' + r.lvl,
  inline: [['price', 'Price', { min: 0 }], ['shop_open_floor', 'From floor', { min: 0 }], ['lvl', 'Level', { min: 1 }]],
  presets: [{ label: 'Half price', fn: (r, set) => set('price', halfUp(r.price)) }, { label: 'In the shop from floor 1', fn: (r, set) => set('shop_open_floor', Math.min(r.shop_open_floor, 1)) }],
  note: 'The price currency isn\'t named in the file; Death Metal fits the numbers <span class="guess">guess</span>.' });
const WGEN_SPEC = defList({ key: 'whistlegen', table: 'whistle_gens', eyebrow: 'Run & Floors', title: 'What each whistle calls', noun: 'spawns', name: r => `${lt('FORT_TERMINAL.' + ((FILES.api.data.whistles || []).find(w => w.id === r.whistle_id) || {}).name) || r.whistle_id} → ${enemyName(r.type)}`, id: r => r.id,
  selects: [['w', 'Whistle', () => (FILES.api.data.whistles || []).map(w => [w.id, (lt('FORT_TERMINAL.' + w.name) || w.id) + ' Lv' + w.lvl]), (r, v) => r.whistle_id === v]],
  inline: [['lvl', 'Level', { min: 1 }], ['num', 'Count', { min: 0 }], ['freq', 'Weight', { min: 0 }]], more: false });

// ======================= Fighters tab (class picker, grade, stats per level) =======================
const CLASS_NAMES = { BAL: 'All-rounder', DEF: 'Defender', TEC: 'Attacker', SHT: 'Shooter', COL: 'Collector', SKI: 'Skill Master', LUK: 'Lucky Star', BRE: 'Striker', OLD: 'OLD (unused)' };
const FT = { type: 'BAL', grade: 1, lb: 0 };
function ftGroups(type) {
  const d = FILES.api.data, g = new Map();
  (d.bodylvlsts || []).forEach((r, i) => { if (r.type !== type) return; const k = r.grade + '|' + r.limit_break; if (!g.has(k)) g.set(k, []); g.get(k).push(i); });
  return [...g.entries()].map(([k, idx]) => { const [grade, lb] = k.split('|').map(Number); return { grade, lb, rows: idx.map(i => ({ label: 'Lv ' + d.bodylvlsts[i].lvl, name: `${CLASS_NAMES[type] || type} G${grade} LB${lb} Lv ${d.bodylvlsts[i].lvl}`, cells: Object.fromEntries(['hp', 'str', 'dex', 'vit', 'stm', 'stmrecov', 'luk', 'skill', 'bag'].map(f => [f, ['bodylvlsts', i, f]])) })) }; })
    .sort((a, b) => a.grade - b.grade || a.lb - b.lb);
}
LVSPEC.fstats = { everyLabel: 'Every grade and limit break of this class', entries: () => ftGroups(FT.type) };
LVSPEC.fexp = { entries: () => { const d = FILES.api.data, gi = (d.bodylvlexpgrade || []).findIndex(g => g.grade === FT.grade); if (gi < 0) return [{ rows: [] }]; return [{ rows: d.bodylvlexpgrade[gi].lvlexps.map((l, li) => ({ label: 'Lv ' + l.lvl, name: `Grade ${FT.grade} EXP Lv ${l.lvl}`, cells: { exp: ['bodylvlexpgrade', gi, 'lvlexps', li, 'exp'], bloodnium: ['bodylvlexpgrade', gi, 'lvlexps', li, 'bloodnium'] } })) }]; } };
function renderFighters() {
  const d = FILES.api.data, types = [...new Set((d.body_detail || []).map(b => b.type))];
  if (!types.includes(FT.type)) FT.type = types[0];
  const det = (d.body_detail || []).map((r, i) => ({ r, i })).filter(x => x.r.type === FT.type);
  const grades = [...new Set(det.map(x => x.r.grade))].sort((a, b) => a - b); if (!grades.includes(FT.grade)) FT.grade = grades[0];
  const lbs = det.filter(x => x.r.grade === FT.grade).map(x => x.r.limit_break).sort((a, b) => a - b); if (!lbs.includes(FT.lb)) FT.lb = lbs[0];
  const cur = det.find(x => x.r.grade === FT.grade && x.r.limit_break === FT.lb);
  const groups = ftGroups(FT.type), gi = groups.findIndex(g => g.grade === FT.grade && g.lb === FT.lb);
  const lvst = lvState('fstats'); lvst.sel = Math.max(0, gi); if (!lvst.bc) lvst.bc = 'hp';
  const statRows = gi >= 0 ? groups[gi].rows : [];
  const lbItems = (d.bodylimitbreakitem || []).map((r, i) => ({ r, i })).filter(x => x.r.type === FT.type && x.r.grade === FT.grade && x.r.limit_break === FT.lb);
  const nm = `${CLASS_NAMES[FT.type] || FT.type} grade ${FT.grade}${FT.lb ? ' limit break ' + FT.lb : ''}`, P = f => ['body_detail', cur.i, f];
  const top = statRows[statRows.length - 1], dirty = t => [...CHANGES.values()].some(c => c.kind === 'api' && ['body_detail', 'bodylvlsts', 'bodylimitbreakitem'].includes(c.path[0]) && (FILES.api.data[c.path[0]][c.path[1]] || {}).type === t);
  const sec = (id, title, sum, body, open) => `<details class="fsec" ${open ? 'open' : ''} data-fsec="${id}"><summary><span class="fsec-title">${title}</span><span class="fsec-sum">${sum}</span></summary><div class="fsec-body">${body}</div></details>`;
  const fsOpen = FT.open || (FT.open = { profile: true, stats: true });
  return `<section class="block">
    <div class="block-head"><div><div class="eyebrow">Fighters</div><h2>Fighter classes</h2></div><span class="id">${types.length} classes</span></div>
    <div class="block-body">
      ${howTo('Each class has grades 1 to 6 and limit breaks. Pick one to edit its price, slots and stats per level.', 'body_detail holds each class, grade and limit break: its price at the Fighter Hall, bag, decal slots and rage. bodylvlsts holds the stats at every level, bodylimitbreakitem the items each limit break needs, and bodylvlexpgrade the EXP per level for each grade.')}
      <div class="charTabs">${types.map(t => `<div class="charTab ${t === FT.type ? 'active' : ''}" data-ft-type="${t}">${esc(CLASS_NAMES[t] || t)}${dirty(t) ? ' •' : ''}</div>`).join('')}</div>
      <div class="grid acctRow" style="margin-bottom:10px;">
        <div class="field"><label>Grade</label><select data-ft-grade>${grades.map(g => `<option value="${g}" ${g === FT.grade ? 'selected' : ''}>Grade ${g}</option>`).join('')}</select></div>
        <div class="field"><label>Limit break</label><select data-ft-lb>${lbs.map(g => `<option value="${g}" ${g === FT.lb ? 'selected' : ''}>${g ? 'Limit Break ' + g : 'None'}</option>`).join('')}</select></div>
      </div>
      <div class="decalSummary"><b>${esc(nm)}</b> · ${statRows.length} levels${top ? ` · at Lv ${statRows.length}: HP ${fmtNum(getAt(d, top.cells.hp))}, STR ${fmtNum(getAt(d, top.cells.str))}, DEX ${fmtNum(getAt(d, top.cells.dex))}` : ''}</div>
      ${cur ? sec('profile', 'Profile', `price ${fmtNum(cur.r.price)} KC · bag ${cur.r.bag_capacity} · rage ${cur.r.rage_capacity} · unlocks at floor ${cur.r.shop_open_floor}`, `<div class="grid acctRow">
        ${fieldHtml(P('price'), 'Price', { icon: iconSpan('Money_1', 20), l: nm + ' · price', min: 0 })}${fieldHtml(P('price_spirit'), 'Price', { icon: iconSpan('Spirit_1', 20), l: nm + ' · SPLithium price', min: 0 })}
        ${fieldHtml(P('shop_open_floor'), 'Unlocks at floor', { l: nm + ' · unlock floor', min: 0, tip: 'shop_open_floor: the Fighter Hall sells it once you reach this floor (guess).' })}${fieldHtml(P('param_lv_max'), 'Stat max', { l: nm + ' · stat max', min: 0, tip: 'param_lv_max. Guess: the most points one stat can take.' })}
        ${fieldHtml(P('bag_capacity'), 'Bag', { l: nm + ' · bag', min: 0 })}${fieldHtml(P('rage_capacity'), 'Rage', { l: nm + ' · rage', min: 0 })}${fieldHtml(P('battle_rate'), 'Battle rate', { l: nm + ' · battle rate', min: 0 })}${fieldHtml(P('discard_spirit'), 'Discard', { icon: iconSpan('Spirit_1', 20), l: nm + ' · discard SPLithium', min: 0, tip: 'discard_spirit. Guess: SPLithium back when you let the fighter go.' })}
        <div class="field cellBox ${changeCount('api', P('skill_slots')) ? 'changed' : ''}"><label>Decal slots</label>${cellInput('api', P('skill_slots'), cur.r.skill_slots, nm + ' · decal slots')}<div class="capNote">List (edit as JSON)</div></div>
        ${fieldHtml(P('initial_parts'), 'Starts with', { l: nm + ' · initial parts', note: esc(entityName(cur.r.initial_parts) || 'Part id') })}</div>
        <div class="toolbar" style="margin-top:6px;"><button class="subtle" data-ft-act="free" title="price and price_spirit 0 for every grade and limit break of this class">Make this class free</button><button class="subtle" data-ft-act="floor1" title="shop_open_floor 0 for every grade of this class">Unlock from the start</button></div>`, fsOpen.profile) : ''}
      ${sec('stats', 'Stats per level', `${statRows.length} levels · HP, STR, DEX, VIT, STM, LUK, decal slots and bag`, lvTableHtml('fstats', ['hp', 'str', 'dex', 'vit', 'stm', 'stmrecov', 'luk', 'skill', 'bag'], statRows, { hp: 'HP', str: 'STR', dex: 'DEX', vit: 'VIT', stm: 'STM', stmrecov: 'STM regen', luk: 'LUK', skill: 'Decal slots', bag: 'Bag' }), fsOpen.stats)}
      ${sec('lb', 'Limit break items', lbItems.length ? `${lbItems.length} steps` : 'none for this grade', lbItems.length ? `<table class="dg lvTable"><thead><tr><th>Level</th><th>Kind</th>${[1, 2, 3, 4].map(k => `<th>Item ${k}</th><th>×</th>`).join('')}</tr></thead><tbody>${lbItems.map(({ r, i }) => `<tr><td class="lvL">Lv ${r.lvl}</td><td class="faint">${esc(r.limit_break_type)}</td>${[1, 2, 3, 4].map(k => `<td class="${isChanged('api', ['bodylimitbreakitem', i, 'item' + k + 'id']) ? 'changed' : ''}" title="${esc(entityName(r['item' + k + 'id']) || '')}">${r['item' + k + 'id'] ? itemIcon(r['item' + k + 'id'], 18) : ''}${accInput(['bodylimitbreakitem', i, 'item' + k + 'id'], nm + ' LB item ' + k, {})}</td><td class="${isChanged('api', ['bodylimitbreakitem', i, 'item' + k + '_count']) ? 'changed' : ''}">${accInput(['bodylimitbreakitem', i, 'item' + k + '_count'], nm + ' LB item ' + k + ' count', { min: 0 })}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<div class="capNote">No limit-break items for this grade and limit break.</div>', fsOpen.lb)}
      ${sec('exp', 'EXP per level', `grade ${FT.grade}: EXP and Bloodnium for each level (shared by every class)`, lvTableHtml('fexp', ['exp', 'bloodnium'], LVSPEC.fexp.entries()[0].rows, { exp: 'EXP', bloodnium: 'Bloodnium' }), fsOpen.exp)}
    </div></section>`;
}
function fightersAfter() {
  kitWire(e => {
    const el = e.target.closest('[data-ft-type],[data-ft-act]'); if (!el) return;
    if (el.dataset.ftType) { FT.type = el.dataset.ftType; return renderTab(); }
    const d = FILES.api.data, rows = (d.body_detail || []).map((r, i) => ({ r, i })).filter(x => x.r.type === FT.type); let n = 0;
    batch(() => { for (const { r, i } of rows) { const set = (f, v) => { if (r[f] !== v) { setValue('api', ['body_detail', i, f], v, `${CLASS_NAMES[FT.type]} G${r.grade} LB${r.limit_break} · ${f}`); n++; } };
      if (el.dataset.ftAct === 'free') { set('price', 0); set('price_spirit', 0); } else set('shop_open_floor', 0); } });
    renderAll(); toast(n ? n + ' value' + (n === 1 ? '' : 's') + ' changed' : 'Nothing to change');
  }, e => {
    const t = e.target;
    if (t.dataset.ftGrade != null) { FT.grade = +t.value; return renderTab(); }
    if (t.dataset.ftLb != null) { FT.lb = +t.value; return renderTab(); }
  });
  document.querySelectorAll('[data-fsec]').forEach(d => d.addEventListener('toggle', () => { FT.open[d.dataset.fsec] = d.open; }));
}

// ======================= wiring: which screens each tab shows =======================
const TAB_SCREENS = {
  consts: { tables: ['const_ints', 'const_floats', 'const_strs'], blocks: () => [listBlock(CONST_SPEC)] },
  banks: { tables: ['freezer', 'waiting_reduce'], blocks: () => [listBlock(FREEZER_SPEC), listBlock(WAITR_SPEC)] },
  events: { tables: ['eventschedule'], blocks: () => [listBlock(EVENT_SPEC)] },
  hub: { tables: ['hubcustomize', 'hair_display'], blocks: () => [listBlock(HUB_SPEC), listBlock(HAIR_SPEC)] },
  radio: { tables: ['radio_channel', 'radio_music'], blocks: () => [listBlock(CHANNEL_SPEC), listBlock(SONG_SPEC)] },
  parts: { tables: ['pts', 'ptarmtps', 'partsrankp'], blocks: () => [listBlock(PTS_SPEC), listBlock(PTARMTP_SPEC), listBlock(RANKP_SPEC)] },
  research: { tables: ['partresearch'], blocks: () => [listBlock(RESEARCH_SPEC)] },
  decals: { tables: ['skls', 'skill_group', 'skill_gachas'], blocks: () => [listBlock(DECAL_SPEC), listBlock(SKGRP_SPEC), listBlock(GACHA_SPEC)] },
  stews: { tables: ['msrs', 'msrefcs', 'bsts'], blocks: () => [listBlock(MSR_SPEC), levelBlock(BST_LV), listBlock(MSREFC_SPEC)] },
  bags: { tables: ['mysterybagcontents'], blocks: () => [listBlock(BAG_SPEC)] },
  fighters: { tables: ['body_detail', 'bodylvlsts', 'bodylimitbreakitem', 'bodylvlexpgrade'], blocks: () => [renderFighters()], after: fightersAfter },
  quests: { tables: ['quests'], blocks: () => [listBlock(QUEST_SPEC)] },
  jackals: { tables: ['jkls', 'jklbodylvlsts'], blocks: () => [listBlock(JKL_SPEC), listBlock(JKLST_SPEC)] },
  tdm: { tables: ['tdmrank', 'warrwd', 'fortbreakbonus'], blocks: () => [listBlock(TDM_SPEC), listBlock(WAR_SPEC), listBlock(FORT_SPEC)] },
  floors: { tables: ['flrareas', 'elvs', 'gates'], blocks: () => [listBlock(FLOOR_SPEC), listBlock(ELV_SPEC), listBlock(GATE_SPEC)] },
  enemies: { tables: ['mbss', 'zako', 'fourforcemen', 'bos', 'zmbparams', 'enmyabp', 'stgabp'], blocks: () => [levelBlock(MBSS_LV), levelBlock(ZAKO_LV), levelBlock(FFM_LV), listBlock(BOS_SPEC), listBlock(HATER_SPEC), listBlock(ABP_SPEC), listBlock(STGABP_SPEC)] },
  whistles: { tables: ['whistles', 'whistle_gens'], blocks: () => [listBlock(WHISTLE_SPEC), listBlock(WGEN_SPEC)] },
};
for (const [id, s] of Object.entries(TAB_SCREENS)) {
  const t = TABS.find(x => x.id === id); if (!t) continue;
  delete t.views;
  t.render = () => s.blocks().join('');
  t.dirty = () => s.tables.some(tb => changeCount('api', [tb]) > 0);
  TAB_AFTER[id] = s.after || (() => kitWire());
  for (const tb of s.tables) KIT_HOME[tb] = Object.assign(KIT_HOME[tb] || {}, { tab: id });
}
// level-block tables jump to their tab with that entry picked
for (const [tb, key] of [['bsts', 'bsts'], ['mbss', 'mbss'], ['zako', 'zako'], ['fourforcemen', 'fourforcemen']]) KIT_HOME[tb].go = p => { lvState(key).sel = p[1]; };
for (const tb of ['body_detail', 'bodylvlsts', 'bodylimitbreakitem']) KIT_HOME[tb].go = p => { const r = FILES.api.data[tb][p[1]]; if (r) { FT.type = r.type; FT.grade = r.grade; FT.lb = r.limit_break; } };
KIT_HOME.bodylvlexpgrade.go = p => { const r = FILES.api.data.bodylvlexpgrade[p[1]]; if (r) FT.grade = r.grade; (FT.open || (FT.open = {})).exp = true; };
