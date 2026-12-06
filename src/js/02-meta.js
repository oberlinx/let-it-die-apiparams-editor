// ==== What's in the files: tab groups, tabs, the table views on each tab, labels ====
// Meanings are read from the names and the data, not confirmed in the game. Where a label is a guess the page says so.

// The six top-level sections, like the save editor's five (number keys 1-6).
const TAB_GROUPS = [
  { id: 'account', label: 'Account' },
  { id: 'items', label: 'Items' },
  { id: 'fighters', label: 'Fighters' },
  { id: 'run', label: 'Run & Floors' },
  { id: 'text', label: 'Text' },
  { id: 'tools', label: 'Tools' },
];

// Labels for coded values.
const CUR_TYPE = { 0: 'Kill Coins', 1: 'Death Metal', 2: 'SPLithium', 3: 'Recycle Points', 4: 'Bloodnium' };
const PT_TYPE = { PTTP_ARM: 'Weapon', PTTP_HEAD: 'Head', PTTP_BODY: 'Body', PTTP_LEGS: 'Legs', PTTP_MASK: 'Mask', PTTP_PANTS: 'Pants' };
const ITEM_TYPE = { ITTP_RMAP: 'Blueprint', ITTP_MATERIAL: 'Material', ITTP_HEAL: 'Healing', ITTP_BACK: 'Escape', ITTP_BIV: 'Bivouac', ITTP_WOOD: 'Wood' };
const DECAL_CAT = { SKCTG_ASSIST: 'Quest support', SKCTG_RESOURCE: 'Resource accrual', SKCTG_CONDITION: 'Special strengthening', SKCTG_RESIST: 'Resistance', SKCTG_STATUS: 'Athleticism-related' };
const RARITY = { 0: '★0', 1: '★1', 2: '★2', 3: '★3', 4: '★4', 5: '★5' };
const lbl = map => v => map[v] != null ? map[v] : String(v);
const stripPrefix = re => v => String(v).replace(re, '');

// A view is one table shown on a tab:
//   table, title, note: what it is;  key: the id column (icon and name come from it);  icon: which icon to show;
//   cols: [[field or a.b path, label, {hint}]] the columns shown (the row's detail has every field);
//   facets: [[field, label, valueLabel?]] drop-down filters;  presets: one-click bulk edits on the rows shown.
const V = {
  items: { table: 'items', title: 'Items', key: 'itemId', icon: 'item', note: 'Materials, blueprints, healing items. Prices to buy and sell them.',
    cols: [['rarity', 'Rarity'], ['buy_money', 'Buy: Kill Coins'], ['buy_spirit', 'Buy: SPLithium'], ['buy_medal', 'Buy: Death Metal'], ['buy_recycle_point', 'Buy: Recycle'], ['buy_bloodnium', 'Buy: Bloodnium'], ['sell_money', 'Sell: Kill Coins'], ['sell_recycle_point', 'Sell: Recycle'], ['is_hub_sale', 'Sold in hub']],
    facets: [['itemType', 'Type', lbl(ITEM_TYPE)], ['rarity', 'Rarity', lbl(RARITY)]] },
  shop: { table: 'automaticShopLineup', title: 'Shop lineup', key: 'type_id', icon: 'any', note: 'What the shops sell. currency_type says which price is used (0 Kill Coins, 1 Death Metal, 3 Recycle Points, 4 Bloodnium, read from which price each row fills in).',
    cols: [['lineup_id', 'Lineup'], ['entity_type', 'Kind'], ['currency_type', 'Currency', { show: lbl(CUR_TYPE) }], ['stock', 'Stock'], ['pack_count', 'Pack'], ['is_stable', 'Always'], ['freq', 'Weight'], ['money', 'Kill Coins'], ['medal', 'Death Metal'], ['recycle', 'Recycle'], ['bloodnium', 'Bloodnium'], ['discount_money', 'Sale: KC'], ['discount_medal', 'Sale: DM'], ['discount_recycle', 'Sale: Recycle'], ['discount_bloodnium', 'Sale: Blood']],
    facets: [['lineup_id', 'Lineup'], ['entity_type', 'Kind'], ['currency_type', 'Currency', lbl(CUR_TYPE)]],
    presets: [{ label: 'Make shown rows free', cols: ['money', 'medal', 'recycle', 'bloodnium', 'discount_money', 'discount_medal', 'discount_recycle', 'discount_bloodnium'], op: 'set', val: 0 }] },
  discount: { table: 'automaticShopDiscountTerm', title: 'Shop sale dates', cols: [['discount_start_time', 'Starts'], ['discount_end_time', 'Ends']] },
  prdprcs: { table: 'prdprcs', title: 'Product prices', key: 'id', cols: [['price', 'Kill Coins'], ['spirit', 'SPLithium'], ['medal', 'Death Metal']] },
  pts: { table: 'pts', title: 'Weapons & Armor', key: 'id', icon: 'part', note: 'Every weapon and armour piece: durability, attack/defence, level limit, prices. The other 80 or so fields are in each row\'s details.',
    cols: [['rarity', 'Rarity'], ['grp', 'Grade?'], ['dur', 'Durability'], ['atk', 'Attack'], ['def', 'Defence'], ['lvllmt', 'Level limit'], ['price_s', 'Sell KC'], ['spirit_s', 'Sell SPL'], ['price_b', 'Buy KC'], ['medal_s', 'Sell DM'], ['recycle_s', 'Recycle'], ['is_drop', 'Drops'], ['init_waiting_minute', 'First wait (min)'], ['add_waiting_minute', 'Wait +/lvl']],
    facets: [['type', 'Type', lbl(PT_TYPE)], ['rarity', 'Rarity', lbl(RARITY)], ['series', 'Series'], ['platform', 'Platform']],
    presets: [{ label: 'Max durability ×2 (shown)', cols: ['dur'], op: 'mul', val: 2 }] },
  research: { table: 'partresearch', title: 'R&D research', key: 'ptid', icon: 'part', note: 'For each part: the materials, SPLithium and Kill Coins to research, craft and level it up, and the waiting time. mate1-5 / item1-5 are the materials.',
    cols: [['is_initial', 'Known at start'], ['is_open', 'Open'], ['craft_spirit', 'Craft SPL'], ['craft_money', 'Craft KC'], ['lvup_spirit', 'Level-up SPL'], ['lvup_money', 'Level-up KC'], ['init_waiting_minute', 'First wait (min)'], ['add_waiting_minute', 'Wait +/lvl'], ['mate1_id', 'Material 1'], ['craft_mate1_num', '×'], ['mate2_id', 'Material 2'], ['craft_mate2_num', '×'], ['mate3_id', 'Material 3'], ['craft_mate3_num', '×']],
    facets: [['is_open', 'Open'], ['is_initial', 'Known at start']],
    presets: [{ label: 'No waiting (shown)', cols: ['init_waiting_minute', 'add_waiting_minute'], op: 'set', val: 0 }] },
  partsrankp: { table: 'partsrankp', title: 'Rank points per part', cols: [['rank', 'Rank'], ['weapon_point', 'Weapon'], ['armor_point', 'Armour']] },
  ptarmtps: { table: 'ptarmtps', title: 'Weapon types', key: 'id', icon: 'mastery', cols: [['grip', 'Grip'], ['throwable', 'Throwable'], ['usable', 'Usable'], ['eatable', 'Eatable'], ['sklmv', 'Skill move']] },
  ptarms: { table: 'ptarms', title: 'Weapon cure values', key: 'id', icon: 'part', cols: [['subtype', 'Subtype'], ['cure0', 'Cure 0'], ['cure1', 'Cure 1'], ['cure2', 'Cure 2']] },
  mastery: { table: 'mstlvlrwd', title: 'Weapon mastery rewards', key: 'ptarmtp', icon: 'mastery', nameField: 'name', cols: [['lvl', 'Level'], ['type', 'Reward', { show: stripPrefix(/^MASTER_LVL_RWDTP_/) }], ['abp', 'ABP'], ['val0', 'Value'], ['val1', 'Value 2']], facets: [['ptarmtp', 'Weapon type'], ['type', 'Reward', stripPrefix(/^MASTER_LVL_RWDTP_/)]] },
  decals: { table: 'skls', title: 'Skill Decals', key: 'id', icon: 'decal', note: 'Decals: price, rarity and values (vals). platform 1 = PlayStation only.',
    cols: [['no', 'Book no.'], ['rarity', 'Rarity'], ['premium', 'Premium'], ['buy_money', 'Buy KC'], ['buy_spirit', 'Buy SPL'], ['sell_money', 'Sell KC'], ['buy_recycle_point', 'Buy Recycle'], ['sell_recycle_point', 'Sell Recycle'], ['battle_rate', 'Battle rate'], ['vals', 'Values'], ['is_display', 'Shown']],
    facets: [['category', 'Category', lbl(DECAL_CAT)], ['rarity', 'Rarity', lbl(RARITY)], ['platform', 'Platform'], ['premium', 'Premium']] },
  skltps: { table: 'skltps', title: 'Decal types', key: 'id', cols: [['group', 'Group']] },
  sklmvs: { table: 'sklmvs', title: 'Skill moves', key: 'id', cols: [['gauge_cost', 'Gauge cost'], ['atk_rate', 'Attack rate']] },
  skill_group: { table: 'skill_group', title: 'Decal groups and caps', key: 'id', cols: [['max_value', 'Cap'], ['desc', 'Description']] },
  gachas: { table: 'skill_gachas', title: 'Decal gachas', key: 'id', cols: [['type', 'Type'], ['menu_priority', 'Order'], ['is_fest', 'Fest'], ['platform', 'Platform'], ['inspires', 'Starts'], ['expires', 'Ends']] },
  msrs: { table: 'msrs', title: 'Mushrooms', key: 'id', icon: 'msr', note: 'c_ = raw, r_ = roasted (guess). pefcid / nefcid are the good and bad effects.',
    cols: [['price_b', 'Buy'], ['price_s_money', 'Sell KC'], ['price_s_medal', 'Sell DM'], ['price_s_recycle', 'Sell Recycle'], ['recvhung', 'Fills stomach'], ['enable_roast', 'Roastable'], ['c_pefcid', 'Raw: good'], ['c_nefcid', 'Raw: bad'], ['c_nefcrate', 'Raw: bad %'], ['r_pefcid', 'Roast: good'], ['r_nefcid', 'Roast: bad'], ['r_nefcrate', 'Roast: bad %']] },
  msrefcs: { table: 'msrefcs', title: 'Mushroom effects', key: 'id', cols: [['type', 'Type'], ['vals', 'Values'], ['rndfreq', 'Random weight'], ['tmmin', 'Min time'], ['tmmax', 'Max time'], ['enefcrate', 'Rate']], facets: [['type', 'Type']] },
  bsts: { table: 'bsts', title: 'Beasts (Stews)', key: 'id', icon: 'bst', note: 'lvls holds each level\'s stats (price, exp, str, dex...) as name/value lists.', cols: [['rwdmsrid', 'Gives mushroom'], ['efcs', 'Effects'], ['befcs', 'Grilled effects'], ['lvls', 'Levels']] },
  bstefcs: { table: 'bstefcs', title: 'Beast effects', key: 'id', cols: [['type', 'Type'], ['vals', 'Values']] },
  bags: { table: 'mysterybagcontents', title: 'Mystery bag contents', cols: [['name', 'Name'], ['rarity', 'Rarity'], ['type', 'Type']] },
  bodies: { table: 'body_detail', title: 'Fighter types', note: 'Per fighter type and grade: bag size, decal slots, rage, price at the Fighter Hall.', cols: [['type', 'Type'], ['grade', 'Grade'], ['limit_break', 'Limit break'], ['shop_open_floor', 'Unlocks at floor'], ['param_lv_max', 'Stat max'], ['bag_capacity', 'Bag'], ['skill_slots', 'Decal slots'], ['rage_capacity', 'Rage'], ['battle_rate', 'Battle rate'], ['price', 'Price KC'], ['price_spirit', 'Price SPL']], facets: [['type', 'Type'], ['grade', 'Grade']] },
  bodylvl: { table: 'bodylvlsts', title: 'Fighter stats per level', cols: [['type', 'Type'], ['grade', 'Grade'], ['limit_break', 'LB'], ['lvl', 'Level'], ['hp', 'HP'], ['str', 'STR'], ['dex', 'DEX'], ['vit', 'VIT'], ['stm', 'STM'], ['stmrecov', 'STM regen'], ['luk', 'LUK'], ['skill', 'Skill'], ['bag', 'Bag']], facets: [['type', 'Type'], ['grade', 'Grade'], ['limit_break', 'Limit break']] },
  bodyexp: { table: 'bodylvlexpgrade', title: 'EXP per level', cols: [['grade', 'Grade'], ['lvlexps', 'EXP list']] },
  limitbreak: { table: 'bodylimitbreakitem', title: 'Limit break items', cols: [['type', 'Type'], ['grade', 'Grade'], ['limit_break', 'LB'], ['lvl', 'Level'], ['item1id', 'Item 1'], ['item1_count', '×'], ['item2id', 'Item 2'], ['item2_count', '×'], ['item3id', 'Item 3'], ['item3_count', '×'], ['item4id', 'Item 4'], ['item4_count', '×']], facets: [['type', 'Type'], ['grade', 'Grade']] },
  quests: { table: 'quests', title: 'Quests', key: 'qid', nameField: 'name', note: 'Conditions and rewards. first_rwd is the first clear\'s reward, rwd the repeat reward (guess).', cols: [['no', 'No.'], ['lvl', 'Level'], ['cond_flr', 'Floor'], ['prgmax', 'Goal'], ['first_rwd.type', '1st reward'], ['first_rwd.num', '1st ×'], ['rwd.type', 'Reward'], ['rwd.num', '×'], ['start_date', 'Starts'], ['end_date', 'Ends']], facets: [['cat', 'Category', stripPrefix(/^QUESTCAT_/)], ['type', 'Type', stripPrefix(/^QUESTTP_/)]] },
  jackals: { table: 'jkls', title: 'Jackals', key: 'type', cols: [['lvl', 'Level'], ['exp', 'EXP'], ['rwd', 'Rewards'], ['bodylvl', 'Stats'], ['pspts', 'Gear'], ['eqpts', 'Equipped']] },
  jklstats: { table: 'jklbodylvlsts', title: 'Jackal stats per level', cols: [['lvl', 'Level'], ['type', 'Type'], ['grade', 'Grade'], ['hp', 'HP'], ['str', 'STR'], ['dex', 'DEX'], ['vit', 'VIT'], ['stm', 'STM'], ['luk', 'LUK']] },
  tdmrank: { table: 'tdmrank', title: 'TDM ranks', key: 'id', icon: 'tdm', nameField: 'name', cols: [['point_min', 'From pts'], ['point_max', 'To pts'], ['win_bns_money', 'Win KC'], ['win_bns_spirit', 'Win SPL'], ['def_bns_money', 'Defend KC'], ['def_bns_spirit', 'Defend SPL'], ['weekly_bns_money', 'Weekly KC'], ['weekly_bns_spirit', 'Weekly SPL'], ['weekly_bns_bags', 'Weekly bags']] },
  warrwd: { table: 'warrwd', title: 'War rewards', key: 'id', cols: [['type', 'Type'], ['cond_min', 'From'], ['cond_max', 'To'], ['win_money', 'Win KC'], ['win_spirit', 'Win SPL'], ['win_medal', 'Win DM'], ['lose_money', 'Lose KC'], ['lose_spirit', 'Lose SPL']] },
  fortbonus: { table: 'fortbreakbonus', title: 'Fort break bonus', key: 'id', cols: [['rate_min', 'From %'], ['rate_max', 'To %'], ['bonus_rate', 'Bonus %']] },
  safe: { table: 'safe', title: 'Kill Coin bank (safe)', icon: 'money', cols: [['level', 'Level'], ['price', 'Upgrade price'], ['limit', 'Holds'], ['rob_limit', 'Can be stolen'], ['hp', 'HP'], ['rank_point', 'Rank pts'], ['waiting_minute', 'Wait (min)']], presets: [{ label: 'Instant upgrades', cols: ['waiting_minute'], op: 'set', val: 0 }] },
  tank: { table: 'spirit_tank', title: 'SPLithium tank', icon: 'spirit', cols: [['level', 'Level'], ['price', 'Upgrade price'], ['limit', 'Holds'], ['rob_limit', 'Can be stolen'], ['hp', 'HP'], ['rank_point', 'Rank pts'], ['waiting_minute', 'Wait (min)']], presets: [{ label: 'Instant upgrades', cols: ['waiting_minute'], op: 'set', val: 0 }] },
  prison: { table: 'prison', title: 'Restroom (prison) sizes', cols: [['number', 'Size'], ['price', 'Price'], ['count', 'Count'], ['rank_point', 'Rank pts'], ['waiting_minute', 'Wait (min)']] },
  freezer: { table: 'freezer', title: 'Freezer sizes', cols: [['number', 'Size'], ['price', 'Price'], ['count', 'Count'], ['rank_point', 'Rank pts'], ['waiting_minute', 'Wait (min)']] },
  waiting: { table: 'waiting_reduce', title: 'Waiting-time reduction', cols: [['reduce_id', 'Id'], ['min_minute', 'From min'], ['max_minute', 'To min'], ['add_rate', 'Rate'], ['fix_add', 'Fixed']] },
  events: { table: 'eventschedule', title: 'Event schedule', key: 'id', note: 'Times are unix seconds; the date under each is in UTC.', cols: [['type', 'Type'], ['val0', 'Value'], ['val1', 'Value 2'], ['val2', 'Value 3'], ['start', 'Starts'], ['end', 'Ends']], facets: [['type', 'Type']] },
  hub: { table: 'hubcustomize', title: 'Waiting room items', key: 'id', nameField: 'name', cols: [['site', 'Spot'], ['pettern', 'Pattern'], ['sort', 'Order'], ['product_id', 'Product'], ['sell_start_date', 'Sale starts'], ['sell_end_date', 'Sale ends'], ['platform', 'Platform']], facets: [['site', 'Spot']] },
  hair: { table: 'hair_display', title: 'Hair styles', key: 'id', cols: [['asset', 'Assets']] },
  stamps: { table: 'flrstamps', title: 'Stamp Rally floors', note: 'Floors that have a stamp.' },
  floors: { table: 'flrareas', title: 'Floor areas', key: 'areaid', nameField: 'name', note: 'Per area: floor number, enemy and player attack/defence boosts (%), Kill Coin recovery cost.', cols: [['flrid', 'Floor id'], ['flrno', 'Floor'], ['rcvrymn', 'Recovery KC'], ['zmbatkup', 'Hater ATK+'], ['zmbdefup', 'Hater DEF+'], ['peatkup', 'Player ATK+'], ['pedefup', 'Player DEF+'], ['medal_recovery', 'Recovery DM'], ['is_closed_area', 'Closed'], ['esc_direction', 'Escape']], facets: [['flrid', 'Floor', v => String(v).replace(/_FLR_/, ' ')]] },
  elevators: { table: 'elvs', title: 'Elevators', key: 'id', cols: [['clridx', 'Colour'], ['stopflrs', 'Stops']] },
  stages: { table: 'stgs', title: 'Stages', key: 'id', cols: [['name', 'Name'], ['units', 'Map units']] },
  gates: { table: 'gates', title: 'Gates', key: 'id', cols: [['type', 'Type'], ['val0', 'Value'], ['val1', 'Value 2']] },
  lastfloor: { table: 'lastfloor', title: 'Last floor', cols: [['flrid', 'Floor'], ['areaid', 'Area'], ['msg', 'Message'], ['isLast', 'Last']] },
  abp: { table: 'enmyabp', title: 'Enemy ABP', key: 'id', cols: [['val', 'Value']] },
  stgabp: { table: 'stgabp', title: 'Stage ABP', key: 'id', cols: [['val', 'Value']] },
  mbss: { table: 'mbss', title: 'Mid-bosses', note: 'lvls holds each level\'s stats (pis: hp, exp, money and SPLithium drops...) and AI numbers (pfs).', cols: [['type', 'Type'], ['lvls', 'Levels'], ['ai_params', 'AI']] },
  forcemen: { table: 'fourforcemen', title: 'The Four Forcemen', cols: [['type', 'Type'], ['lvls', 'Levels']] },
  zako: { table: 'zako', title: 'Regular enemies', cols: [['type', 'Type'], ['lvls', 'Levels']] },
  bosses: { table: 'bos', title: 'Bosses', key: 'id', cols: [['hp', 'HP']] },
  haters: { table: 'zmbparams', title: 'Haters per level', cols: [['lvl', 'Level'], ['clever', 'Clever'], ['mstrlvl', 'Mastery'], ['atkprob', 'Attack %'], ['grdprob', 'Guard %'], ['avdprob', 'Dodge %']] },
  whistles: { table: 'whistles', title: 'Whistles', key: 'id', cols: [['group', 'Group'], ['lvl', 'Level'], ['price', 'Price'], ['shop_open_floor', 'In shop from floor']] },
  whistlegen: { table: 'whistle_gens', title: 'What whistles spawn', key: 'id', cols: [['whistle_id', 'Whistle'], ['type', 'Spawns'], ['lvl', 'Level'], ['num', 'Count'], ['freq', 'Weight']], facets: [['whistle_id', 'Whistle']] },
  radio_music: { table: 'radio_music', title: 'Songs', key: 'music_id', cols: [['title', 'Title'], ['artist', 'Artist']] },
  radio_channel: { table: 'radio_channel', title: 'Channels', cols: [['channel', 'Channel'], ['channel_name', 'Name'], ['rand_grp', 'Group'], ['music', 'Songs']] },
};

// TABS: id, label, group, keywords (for search), and what the tab shows: views (tables), or its own render.
const TABS = [
  { id: 'account', label: 'Account', group: 'account', needs: 'api', keywords: 'account server version tdm rank team bank safe tank kill coins splithium bloodnium cap mastery weapon restroom prison', render: () => renderAccount(), dirty: () => accountDirty() },
  { id: 'consts', label: 'Constants', group: 'account', needs: 'api', keywords: 'const ints floats strs rules settings numbers version', render: () => renderConsts() },
  { id: 'banks', label: 'Base upgrades', group: 'account', needs: 'api', keywords: 'freezer upgrade waiting reduce', views: ['freezer', 'waiting'] },
  { id: 'events', label: 'Events & Dates', group: 'account', needs: 'api', keywords: 'event schedule season date sale discount gacha time', views: ['events', 'discount', 'gachas'] },
  { id: 'hub', label: 'Waiting Room', group: 'account', needs: 'api', keywords: 'hub customise waiting room hair', views: ['hub', 'hair'] },
  { id: 'radio', label: 'Radio', group: 'account', needs: 'api', keywords: 'radio music song channel', views: ['radio_music', 'radio_channel'] },
  { id: 'items', label: 'Items', group: 'items', needs: 'api', keywords: 'materials blueprint price buy sell death metal recycle bloodnium not for sale', render: () => renderItems(), dirty: () => itemsDirty() },
  { id: 'shop', label: 'Shop', group: 'items', needs: 'api', keywords: 'shop lineup stock price death metal bloodnium recycle sale discount products services continue expand', render: () => renderShop(), dirty: () => shopDirty() },
  { id: 'parts', label: 'Weapons & Armor', group: 'items', needs: 'api', keywords: 'weapon armour armor part durability attack defence', views: ['pts', 'ptarmtps', 'ptarms', 'partsrankp'] },
  { id: 'research', label: 'Research', group: 'items', needs: 'api', keywords: 'r&d research craft level up materials waiting', views: ['research'] },
  { id: 'decals', label: 'Decals', group: 'items', needs: 'api', keywords: 'skill decal gacha', views: ['decals', 'skltps', 'sklmvs', 'skill_group'] },
  { id: 'stews', label: 'Mushrooms & Stews', group: 'items', needs: 'api', keywords: 'mushroom beast stew effect', views: ['msrs', 'msrefcs', 'bsts', 'bstefcs'] },
  { id: 'bags', label: 'Mystery Bags', group: 'items', needs: 'api', keywords: 'mystery bag', views: ['bags'] },
  { id: 'fighters', label: 'Fighters', group: 'fighters', needs: 'api', keywords: 'fighter body grade level stats limit break exp', views: ['bodies', 'bodylvl', 'bodyexp', 'limitbreak'] },
  { id: 'quests', label: 'Quests', group: 'fighters', needs: 'api', keywords: 'quest reward', views: ['quests'] },
  { id: 'jackals', label: 'Jackals', group: 'fighters', needs: 'api', keywords: 'jackal', views: ['jackals', 'jklstats'] },
  { id: 'tdm', label: 'TDM', group: 'fighters', needs: 'api', keywords: 'tdm team data match rank war raid defense fort', views: ['tdmrank', 'warrwd', 'fortbonus'] },
  { id: 'floors', label: 'Floors', group: 'run', needs: 'api', keywords: 'floor area elevator stage gate location', views: ['floors', 'elevators', 'stages', 'gates', 'lastfloor', 'stamps'] },
  { id: 'enemies', label: 'Enemies', group: 'run', needs: 'api', keywords: 'enemy boss hater mid-boss forcemen abp', views: ['mbss', 'forcemen', 'zako', 'bosses', 'haters', 'abp', 'stgabp'] },
  { id: 'whistles', label: 'Whistles', group: 'run', needs: 'api', keywords: 'whistle spawn', views: ['whistles', 'whistlegen'] },
  { id: 'text', label: 'Text', group: 'text', needs: 'loc', keywords: 'locdat text translation strings words', render: () => renderText() },
  { id: 'subs', label: 'Subtitles', group: 'text', needs: 'loc', keywords: 'subtitle sbt voice timing', render: () => renderSubs() },
  { id: 'tables', wide: true, label: 'All tables', group: 'tools', needs: 'api', keywords: 'table grid raw every', render: () => renderTables() },
  { id: 'find', wide: true, label: 'Find', group: 'tools', keywords: 'find search where used id', render: () => renderFind() },
  { id: 'compare', wide: true, label: 'Compare', group: 'tools', keywords: 'compare diff version other file copy', render: () => renderCompare() },
  { id: 'raw', wide: true, label: 'Raw data', group: 'tools', keywords: 'raw json path', render: () => renderRaw() },
];

// Column hints by name, for the All tables tab. All guesses.
const COL_HINTS = {
  money: 'Kill Coins', spirit: 'SPLithium', medal: 'Death Metal', recycle: 'Recycle Points', recycle_point: 'Recycle Points',
  bloodnium: 'Bloodnium', metal: 'Death Metal', dur: 'durability', lvl: 'level', exp: 'EXP',
  freq: 'weight', start: 'start (unix)', end: 'end (unix)', start_date: 'start (unix, -1 none)', end_date: 'end (unix, -1 none)',
  init_waiting_minute: 'first wait (min)', add_waiting_minute: 'extra wait per level', currency_type: '0 KC 1 DM 3 RP 4 Blood',
  str: 'Strength', dex: 'Dexterity', vit: 'Vitality', stm: 'Stamina', luk: 'Luck', hp: 'HP', flrno: 'floor number',
};
function colHint(col) {
  if (COL_HINTS[col]) return COL_HINTS[col];
  const m = /(?:^|_)(money|spirit|medal|recycle|bloodnium|metal)(?:_|$)/.exec(col);
  return m ? COL_HINTS[m[1]] : '';
}
// Columns that are unix times: their date shows under the value.
const TIME_COL_RE = /^(start|end|start_date|end_date|sell_start_date|sell_end_date|discount_start_time|discount_end_time|inspires|expires)$/;
