// ==== File check: like the save editor's Save check, for things an edit can break ====
// It only looks at what the editor understands, and only reports what your edits introduced: problems the files
// already had when loaded are not your doing and are left alone.
const HEALTH = { items: [], ranAt: 0, open: null, at: 0 };
const BIG_ID_TABLES = new Set(['items', 'pts', 'skls', 'quests', 'msrs', 'bsts', 'flrareas', 'tdmrank', 'eventschedule']);

function idDups(t, rows) {
  if (!Array.isArray(rows) || !rows.length || !rows[0] || typeof rows[0] !== 'object') return null;
  const k = ID_FIELDS.find(f => f in rows[0] && typeof rows[0][f] === 'string'); if (!k) return null;
  const seen = new Map(), dups = [];
  rows.forEach((r, i) => { const v = r && r[k]; if (seen.has(v)) dups.push([v, i]); else seen.set(v, i); });
  return { key: k, dups };
}
function runCheck() {
  const items = [];
  const add = (level, text, kind, path) => items.push({ level, text, kind, path });
  for (const c of CHANGES.values()) {
    const f = FILES[c.kind], now = getAt(f.data, c.path), sp = shapeProblem(c.before, now), where = c.label;
    if (sp) add('problem', `<b>${esc(where)}</b>: ${esc(sp)} The game may not read this.`, c.kind, c.path);
    if (typeof c.before === 'number' && typeof now === 'number' && c.before >= 0 && now < 0) add('warning', `<b>${esc(where)}</b> is now negative (${now}); it was ${c.before}.`, c.kind, c.path);
    if (typeof c.before === 'string' && typeof now === 'string' && c.kind === 'api' && now !== c.before) {
      const was = resolveCell(c.before) != null || ENTITY.has(c.before), is = resolveCell(now) != null || ENTITY.has(now);
      if (was && !is && now !== '') add('warning', `<b>${esc(where)}</b> now points to <code>${esc(now)}</code>, which isn't an id or text key in the loaded files (it was <code>${esc(c.before)}</code>).`, c.kind, c.path);
    }
    if (c.kind === 'loc' && c.path[0] === 'loc' && c.path[c.path.length - 1] === 'txt' && typeof now === 'string' && typeof c.before === 'string') {
      const lb = c.before.split('\n').length, ln = now.split('\n').length;
      if (ln > lb || now.length > c.before.length * 1.5 + 10) add('note', `<b>${esc(where)}</b> is longer than before (${now.length} characters, ${ln} line${ln === 1 ? '' : 's'}; was ${c.before.length}, ${lb}). Check it fits on screen.`, c.kind, c.path);
      if (now === '' && c.before !== '') add('warning', `<b>${esc(where)}</b> is now empty.`, c.kind, c.path);
    }
    if (c.kind === 'loc' && c.path[0] === 'loc' && c.path[c.path.length - 1] === 'id' && FILES.api) {
      const s = FILES.loc.data.loc.scts[c.path[2]];
      const old = c.path.length === 6 ? s.id + '.' + c.before : null;   // a text's id (not a section's)
      if (old &&JSON.stringify(FILES.api.data).includes('"' + old + '"')) add('warning', `Text id <b>${esc(old)}</b> was renamed, but apiparams still uses it.`, c.kind, c.path);
    }
  }
  // duplicate ids, only where the table had none when loaded
  if (FILES.api) {
    const tables = new Set([...CHANGES.values()].filter(c => c.kind === 'api').map(c => c.path[0]));
    for (const t of tables) {
      const now = idDups(t, FILES.api.data[t]), was = idDups(t, FILES.api.orig[t]);
      if (now && now.dups.length && !(was && was.dups.length)) for (const [v, i] of now.dups.slice(0, 5)) add('problem', `<b>${esc(t)}</b> has two rows with ${esc(now.key)} <code>${esc(v)}</code>. Ids must be unique.`, 'api', [t, i]);
    }
  }
  for (const k of ['api', 'loc']) if (FILES[k] && !FILES[k].roundTrips) add('note', `${KIND_LABEL[k]} is written slightly differently from how it was loaded (spacing or escaping). The values are the same.`, k, null);
  const order = { problem: 0, warning: 1, note: 2 };
  items.sort((a, b) => order[a.level] - order[b.level]);
  HEALTH.items = items; HEALTH.ranAt = Date.now();
}
function blockHealth() {
  if (!FILES.api && !FILES.loc) return '';
  const items = HEALTH.items, n = { problem: 0, warning: 0, note: 0 };
  for (const it of items) n[it.level]++;
  const open = HEALTH.open != null ? HEALTH.open : n.problem > 0;
  const color = n.problem ? 'var(--accent-bright)' : n.warning ? 'var(--warn)' : 'var(--good-bright)';
  const summary = !items.length ? 'No problems found' : [n.problem && `${n.problem} problem${n.problem === 1 ? '' : 's'}`, n.warning && `${n.warning} warning${n.warning === 1 ? '' : 's'}`, n.note && `${n.note} note${n.note === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
  const badge = { problem: '<span class="hcBadge hcProblem">Problem</span>', warning: '<span class="hcBadge hcWarn">Warning</span>', note: '<span class="hcBadge hcNote">Note</span>' };
  return `<details class="healthPanel" id="health-panel" ${open ? 'open' : ''} style="border-color:${color};">
    <summary><span style="color:${color}; font-weight:bold;">File check:</span> ${summary}<span style="flex:1;"></span><button class="subtle" id="health-recheck">Re-check</button></summary>
    <div class="healthBody">${items.length ? items.slice(0, 60).map((it, i) => `<div class="healthRow">${badge[it.level]}<div class="healthText">${it.text}</div>${it.path ? `<button class="subtle" data-health-go="${i}">Open</button>` : ''}${it.path && CHANGES.has(chgKey(it.kind, it.path)) ? `<button class="action" data-health-undo="${i}">Undo it</button>` : ''}</div>`).join('') : '<div style="font-size:12px; color:var(--text-dim);">Nothing the editor knows to look for is wrong with your edits.</div>'}
      <div class="capNote" style="margin:6px 0 0;">Checked ${HEALTH.ranAt ? new Date(HEALTH.ranAt).toLocaleTimeString() : 'never'}. It looks at your edits: changed types, duplicate ids, ids and text keys that don't exist, negative numbers, longer text. It can't prove the game accepts a file.</div></div></details>`;
}
function jumpProblem() {
  const list = HEALTH.items.filter(x => x.level !== 'note' && x.path); if (!list.length) return;
  HEALTH.at = HEALTH.at % list.length; const it = list[HEALTH.at++];
  jumpTo(it.kind, it.path);
}
