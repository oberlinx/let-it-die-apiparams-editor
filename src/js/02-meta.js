// What each apiparams table and common column is. These are read from the names and the data, not confirmed in the
// game, so the page marks them "guess" until confirmed. Unknown tables still show and edit normally.
const TABLE_GROUPS = [
  ['Constants', { const_ints: 'Game constants (whole numbers)', const_floats: 'Game constants (decimals)', const_strs: 'Game constants (text): client version, start/end floor ids…', gameflg: 'Game flag names', flrstamps: 'Floors that have a stamp (Stamp Rally)' }],
  ['Items & shops', { items: 'Items: name, rarity, buy and sell prices', automaticShopLineup: 'Shop lineup: what each shop sells, stock, prices and discounts', automaticShopDiscountTerm: 'When the shop discount runs', prdprcs: 'Product prices', mysterybagcontents: 'Mystery bag contents', hubcustomize: 'Waiting room (hub) customisation items', magazines: 'Magazine volumes and pages' }],
  ['Weapons & armour', { pts: 'Weapons and armour: durability, prices, research and level-up costs', ptarms: 'Weapon cure values per part', ptarmtps: 'Weapon types (animations, grip, throwable…)', partresearch: 'R&D: materials, costs and waiting time to research, craft and level up each part', partsrankp: 'Points per weapon and armour rank', mstlvlrwd: 'Weapon mastery level rewards', mstlvlrwdtp: 'Weapon mastery reward types', atkscls: 'Attack scaling per move (STR/DEX rates, knockback…)', part_equipment: 'Underwear / eye defaults' }],
  ['Fighters', { bodies: 'Fighter body models', body_detail: 'Fighter types per grade: bag size, skill slots, prices', body_names: 'Random fighter names', bodylvlsts: 'Fighter stats per level, type and grade', bodylvlexpgrade: 'EXP needed per level, by grade', bodylimitbreakitem: 'Items needed to limit-break a fighter', gasmask: 'Gas mask models', hair_display: 'Hair models' }],
  ['Skills (decals)', { skls: 'Skill decals: price, rarity, values', skltps: 'Skill types', sklmvs: 'Skill moves (gauge cost, attack rate)', skill_category: 'Skill categories', skill_group: 'Skill groups and their caps', skill_gachas: 'Skill gacha banners', waiting_reduce: 'Waiting-time reduction rules' }],
  ['Mushrooms & beasts', { msrs: 'Mushrooms: effects raw / cooked, prices', msrefcs: 'Mushroom effects', msrefctps: 'Mushroom effect types', bsts: 'Beasts (Stews)', bstefcs: 'Beast effects' }],
  ['World & floors', { stgs: 'Stages and their map units', flrareas: 'Floor areas: floor number, enemy attack/defence boosts, recovery', elvs: 'Elevators and the floors they stop at', gates: 'Gates', lastfloor: 'Last floor messages', enmyabp: 'Enemy ability points', stgabp: 'Stage ability points', fortbreakbonus: 'Fort break bonus' }],
  ['Enemies', { mbss: 'Mid-bosses: stats and AI per level', fourforcemen: 'The Four Forcemen per level', zako: 'Regular enemies per level', zmbparams: 'Haters: behaviour per level', bos: 'Bosses: HP', jkls: 'Jackals: level, gear, rewards', jklbodylvlsts: 'Jackal stats per level', whistles: 'Whistles', whistle_gens: 'What each whistle spawns' }],
  ['Quests & events', { quests: 'Quests: conditions and rewards', questcategory: 'Quest categories', eventschedule: 'Event schedule (start and end times)', credit: 'End credits' }],
  ['Base & TDM', { safe: 'Safe (Kill Coin bank) levels', spirit_tank: 'SPLithium tank levels', prison: 'Prison sizes', freezer: 'Freezer sizes', tdmrank: 'Team Data Match ranks and bonuses', warrwd: 'Team Data Match war rewards' }],
  ['Radio', { radio_music: 'Radio songs', radio_channel: 'Radio channels', radio_yotsuyama: 'Radio Yotsuyama songs', radio_jingle: 'Radio jingles' }],
];
const TABLE_DESC = {}; const TABLE_GROUP = {};
for (const [g, m] of TABLE_GROUPS) for (const [t, d] of Object.entries(m)) { TABLE_DESC[t] = d; TABLE_GROUP[t] = g; }

// Column hints, by column name (exact) or by a word inside it. All guesses.
const COL_HINTS = {
  money: 'Kill Coins', spirit: 'SPLithium', medal: 'Death Metal', recycle: 'Recycle Points', recycle_point: 'Recycle Points',
  bloodnium: 'Bloodnium', metal: 'Death Metal', rarity: 'rarity', dur: 'durability', lvl: 'level', exp: 'EXP',
  freq: 'how often (weight)', stock: 'stock', start: 'start time (unix)', end: 'end time (unix)',
  start_date: 'start time (unix, -1 = none)', end_date: 'end time (unix, -1 = none)', sell_start_date: 'start time (unix)', sell_end_date: 'end time (unix)',
  waiting_minute: 'waiting minutes', init_waiting_minute: 'first wait (minutes)', add_waiting_minute: 'extra wait per level (minutes)',
  str: 'Strength', dex: 'Dexterity', vit: 'Vitality', stm: 'Stamina', luk: 'Luck', hp: 'HP', stmrecov: 'Stamina recovery',
  is_stable: 'always in stock? (1 = yes)', currency_type: 'currency (1-4?)', platform: '0 = all?', flrno: 'floor number',
};
function colHint(col) {
  if (COL_HINTS[col]) return COL_HINTS[col];
  const m = /(?:^|_)(money|spirit|medal|recycle|bloodnium|metal)(?:_|$)/.exec(col);
  if (m) return COL_HINTS[m[1]];
  return '';
}
// Columns that are unix times: shown as a date in the hint line.
const TIME_COL_RE = /^(start|end|start_date|end_date|sell_start_date|sell_end_date|discount_start_time|discount_end_time|inspires|expires)$/;
