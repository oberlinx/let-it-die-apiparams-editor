// ==== Core: loaded files, file format, change tracking, name lookups ====
// The two files are plain JSON. On load we remember exactly how the file was written (indent, line endings, whether
// "/" and non-ASCII characters are escaped) so that Download writes it back the same way: with no edits the download
// is byte-for-byte identical to what was loaded, and an edit only changes the values you touched.
'use strict';

// FILES.api / FILES.loc: { name, size, text (as loaded), data (edited copy), orig (as loaded, never changed), fmt, roundTrips, loadedAt }
const FILES = { api: null, loc: null };
// Every edit, keyed by file + path. before = value as loaded, after = current value.
const CHANGES = new Map();
// Signature of the changes at the last download, per file, so the status bar can say "downloaded".
const DL_SIG = { api: null, loc: null };
const KIND_LABEL = { api: 'apiparams.json', loc: 'locdat.json' };

function detectKind(obj) {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    if ('loc' in obj || 'sbt' in obj) return 'loc';
    if ('const_ints' in obj || 'items' in obj || 'pts' in obj) return 'api';
  }
  return null;
}
function parseJsonText(text, name) {
  try { return JSON.parse(text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text); }
  catch (e) { throw new Error(name + ' is not valid JSON: ' + e.message); }
}

function detectFormat(text) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const m = /^﻿?[\[{]\r?\n([ \t]+)/.exec(text);
  return {
    bom: text.charCodeAt(0) === 0xFEFF,
    nl, indent: m ? m[1] : '    ', compact: !/^﻿?[\[{]\r?\n/.test(text),
    escSlash: text.includes('\\/') || !/"[^"\n]*\/[^"\n]*"/.test(text),
    escUnicode: !/[^\x00-\x7f]/.test(text),
    trailingNl: /\r?\n$/.test(text),
    colon: /"\s*:\s/.test(text.slice(0, 2000)) ? ': ' : ':'
  };
}
function escStr(s, f) {
  let o = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i), ch = s[i];
    if (ch === '"') o += '\\"';
    else if (ch === '\\') o += '\\\\';
    else if (ch === '/' && f.escSlash) o += '\\/';
    else if (c === 8) o += '\\b';
    else if (c === 12) o += '\\f';
    else if (c === 10) o += '\\n';
    else if (c === 13) o += '\\r';
    else if (c === 9) o += '\\t';
    else if (c < 0x20 || (c >= 0x80 && f.escUnicode)) o += '\\u' + c.toString(16).padStart(4, '0');
    else o += ch;
  }
  return o + '"';
}
// serialize(): the file's text, written the way the loaded file was.
function serialize(v, f) {
  const parts = [];
  const nl = f.compact ? '' : f.nl, ind = f.compact ? '' : f.indent, colon = f.compact ? ':' : f.colon;
  (function w(v, pad) {
    if (v === null) { parts.push('null'); return; }
    switch (typeof v) {
      case 'string': parts.push(escStr(v, f)); return;
      case 'number': parts.push(Number.isFinite(v) ? String(v) : 'null'); return;
      case 'boolean': parts.push(String(v)); return;
    }
    const p2 = pad + ind;
    if (Array.isArray(v)) {
      if (!v.length) { parts.push('[]'); return; }
      parts.push('[' + nl);
      v.forEach((x, i) => { parts.push(p2); w(x, p2); parts.push(i < v.length - 1 ? ',' + nl : nl); });
      parts.push(pad + ']'); return;
    }
    const ks = Object.keys(v);
    if (!ks.length) { parts.push('{}'); return; }
    parts.push('{' + nl);
    ks.forEach((k, i) => { parts.push(p2 + escStr(k, f) + colon); w(v[k], p2); parts.push(i < ks.length - 1 ? ',' + nl : nl); });
    parts.push(pad + '}');
  })(v, '');
  let s = parts.join('');
  if (f.trailingNl) s += f.nl;
  if (f.bom) s = '﻿' + s;
  return s;
}

// loadText(): make a loaded file current. data may be passed when it was already parsed.
function loadText(text, name, data) {
  if (data === undefined) data = parseJsonText(text, name);
  const kind = detectKind(data);
  if (!kind) throw new Error(name + " doesn't look like apiparams or locdat (no const_ints / items, or loc / sbt, at the top).");
  const fmt = detectFormat(text);
  FILES[kind] = { name, size: text.length, text, data, orig: JSON.parse(JSON.stringify(data)), fmt, roundTrips: serialize(data, fmt) === text, loadedAt: Date.now() };
  for (const k of [...CHANGES.keys()]) if (k.startsWith(kind + '|')) CHANGES.delete(k);
  DL_SIG[kind] = null;
  if (kind === 'loc') buildLocIndex();
  buildEntityIndex();
  return kind;
}

// ---- paths ----
function getAt(root, path) { let v = root; for (const p of path) { if (v == null) return undefined; v = v[p]; } return v; }
function setAt(root, path, val) { let v = root; for (let i = 0; i < path.length - 1; i++) v = v[path[i]]; v[path[path.length - 1]] = val; }
function pathStr(path) { return path.map(p => typeof p === 'number' ? '[' + p + ']' : '.' + p).join('').replace(/^\./, ''); }
function chgKey(kind, path) { return kind + '|' + JSON.stringify(path); }
function same(a, b) { return a === b || JSON.stringify(a) === JSON.stringify(b); }
function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }

// setValue(): write one value and record it. label: a readable name for the Changes list.
// Inside batch() the screen is refreshed once at the end rather than after every value.
let BATCH = 0;
function setValue(kind, path, val, label) {
  const f = FILES[kind]; if (!f) return;
  setAt(f.data, path, clone(val));
  const key = chgKey(kind, path), before = getAt(f.orig, path);
  if (same(before, val)) CHANGES.delete(key);
  else {
    const prev = CHANGES.get(key);
    CHANGES.set(key, { kind, path, before: clone(before), after: clone(val), label: label || (prev && prev.label) || pathStr(path), at: Date.now() });
  }
  // an edit inside something that already has a whole-value change (or the reverse) is folded into one entry
  for (const [k, c] of CHANGES) {
    if (k === key || c.kind !== kind || c.path[0] !== path[0]) continue;
    const a = c.path, b = path;
    if (a.length > b.length && b.every((p, i) => a[i] === p)) CHANGES.delete(k);
    else if (b.length > a.length && a.every((p, i) => b[i] === p)) {
      CHANGES.delete(key);
      const now = getAt(f.data, a);
      if (same(now, c.before)) CHANGES.delete(k); else c.after = clone(now);
    }
  }
  if (!BATCH) onChanged();
}
function batch(fn) { BATCH++; try { fn(); } finally { BATCH--; } if (!BATCH) onChanged(); }
function undoChange(key) {
  const c = CHANGES.get(key); if (!c) return;
  setAt(FILES[c.kind].data, c.path, clone(c.before));
  CHANGES.delete(key); if (!BATCH) onChanged();
}
function isChanged(kind, path) {
  if (!FILES[kind]) return false;
  if (CHANGES.has(chgKey(kind, path))) return true;
  for (const c of CHANGES.values()) if (c.kind === kind && c.path.length < path.length && c.path.every((p, i) => path[i] === p)) return !same(getAt(FILES[kind].data, path), getAt(FILES[kind].orig, path));
  return false;
}
function changeCount(kind, prefix) {
  let n = 0;
  for (const c of CHANGES.values()) if ((!kind || c.kind === kind) && (!prefix || prefix.every((p, i) => c.path[i] === p))) n++;
  return n;
}
function changeSig(kind) { return JSON.stringify([...CHANGES.values()].filter(c => c.kind === kind).map(c => [c.path, c.after])); }

// ---- text lookups (locdat) ----
// apiparams names point into locdat as "SECTION.TXT_ID" (e.g. items[].name = "REWARDBOX.TXT_ITBACK").
let LOC_INDEX = new Map();   // "SECTION.TXT_ID" -> [sectionIndex, textIndex] (first one wins on duplicates)
function buildLocIndex() {
  LOC_INDEX = new Map();
  const scts = FILES.loc && FILES.loc.data.loc && FILES.loc.data.loc.scts || [];
  scts.forEach((s, si) => (s.txts || []).forEach((t, ti) => { const k = s.id + '.' + t.id; if (!LOC_INDEX.has(k)) LOC_INDEX.set(k, [si, ti]); }));
}
function locText(key) {
  if (typeof key !== 'string' || !FILES.loc) return null;
  const at = LOC_INDEX.get(key); if (!at) return null;
  const t = FILES.loc.data.loc.scts[at[0]].txts[at[1]];
  return t ? t.txt : null;
}
const LOC_KEY_RE = /^[A-Z0-9_]+\.[A-Za-z0-9_]+$/;

// ---- id lookups (apiparams) ----
// Many tables have an id and a name: items.itemId, pts.id, skls.id, quests.qid ... Any cell holding one of those ids
// shows the thing's name under it.
let ENTITY = new Map();   // id -> { table, row, nameField }
const ID_FIELDS = ['id', 'itemId', 'qid', 'areaid', 'flrid', 'music_id', 'catid'];
const NAME_FIELDS = ['name', 'c_name', 'title', 'bname', 'channel_name'];
function buildEntityIndex() {
  ENTITY = new Map();
  const d = FILES.api && FILES.api.data; if (!d) return;
  for (const [t, rows] of Object.entries(d)) {
    if (!Array.isArray(rows) || !rows.length || typeof rows[0] !== 'object' || rows[0] === null) continue;
    const idf = ID_FIELDS.find(k => k in rows[0] && typeof rows[0][k] === 'string');
    const nf = NAME_FIELDS.find(k => k in rows[0]);
    if (!idf) continue;
    rows.forEach((r, i) => { const id = r[idf]; if (id && !ENTITY.has(id)) ENTITY.set(id, { table: t, row: i, nameField: nf }); });
  }
}
function entityName(id) {
  const e = ENTITY.get(id); if (!e || !e.nameField) return null;
  const n = FILES.api.data[e.table][e.row][e.nameField];
  if (typeof n !== 'string' || n === id) return null;
  const t = locText(n); if (t != null) return t;
  // blueprints (items ITMP_xxx, name "RMAP") are named after the part they make: ITMP_ARM_WP001_001U -> PT_ARM_WP001_001
  if (/^ITMP_/.test(id)) {
    const pt = 'PT_' + id.slice(5), alt = pt.replace(/U$/, '');
    const pn = (ENTITY.has(pt) && entityName(pt)) || (ENTITY.has(alt) && entityName(alt));
    if (pn) return 'Blueprint: ' + pn;
  }
  return n;
}
// what to show under a cell: the text a loc key points to, or the name of the thing an id names
function resolveCell(v) {
  if (typeof v !== 'string' || !v) return null;
  if (LOC_KEY_RE.test(v)) { const t = locText(v); if (t != null) return t; }
  const n = entityName(v); if (n) return n;
  return null;
}
function oneLine(s, n) { s = String(s).replace(/\s*\n\s*/g, ' ⏎ '); return n && s.length > n ? s.slice(0, n - 1) + '…' : s; }
