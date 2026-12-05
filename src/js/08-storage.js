// ==== Recent files and Download history (IndexedDB, this browser only) ====
// Storage is a convenience: every call is wrapped so a blocked or full store never stops the editor.
const IDB = { name: 'lid-api-editor', ver: 1 };
const REC_MAX = 6, HIST_MAX = 8;
function idbOpen() {
  return new Promise((res, rej) => {
    let rq; try { rq = indexedDB.open(IDB.name, IDB.ver); } catch (e) { rej(e); return; }
    rq.onupgradeneeded = () => { const db = rq.result; for (const s of ['recent', 'history']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function idbDo(store, mode, fn) {
  const db = await idbOpen();
  return new Promise((res, rej) => { const tx = db.transaction(store, mode), st = tx.objectStore(store); let out; fn(st, v => { out = v; }); tx.oncomplete = () => { db.close(); res(out); }; tx.onerror = () => { db.close(); rej(tx.error); }; });
}
const idbAll = store => idbDo(store, 'readonly', (st, done) => { const r = st.getAll(); r.onsuccess = () => done((r.result || []).sort((a, b) => b.at - a.at)); });
const idbGet = (store, id) => idbDo(store, 'readonly', (st, done) => { const r = st.get(id); r.onsuccess = () => done(r.result); });
const idbDel = (store, id) => idbDo(store, 'readwrite', st => st.delete(id));
const idbPut = (store, rec) => idbDo(store, 'readwrite', st => st.put(rec));
const storeOn = s => lsGet('lidApi.' + s + '.on') !== '0';
function sizeTxt(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }

async function idbTrim(store, max) { const all = await idbAll(store); for (const r of all.slice(max)) await idbDel(store, r.id); }
async function recRemember(kind, name, text) {
  if (!storeOn('recent')) return;
  try {
    for (const r of await idbAll('recent')) if (r.name === name && r.size === text.length) await idbDel('recent', r.id);
    await idbPut('recent', { id: Date.now() + Math.random(), kind, name, size: text.length, at: Date.now(), text });
    await idbTrim('recent', REC_MAX);
  } catch (e) { console.warn('recent files not kept', e); }
}
async function histRecord(kind, name, text, nChanges) {
  if (!storeOn('history')) return;
  try { await idbPut('history', { id: Date.now() + Math.random(), kind, name, size: text.length, at: Date.now(), n: nChanges, text }); await idbTrim('history', HIST_MAX); }
  catch (e) { console.warn('download history not kept', e); }
}
async function openStoreList(store) {
  const isRec = store === 'recent';
  let list = []; try { list = await idbAll(store); } catch (e) { /* unavailable */ }
  const rows = list.map(r => `<div class="listRow"><span class="name">${esc(r.name)} <span class="badge">${KIND_LABEL[r.kind]}</span><div class="id">${new Date(r.at).toLocaleString()} · ${sizeTxt(r.size)}${r.n != null ? ' · ' + r.n + ' change' + (r.n === 1 ? '' : 's') : ''}</div></span>
    ${isRec ? `<button class="action" data-st-load="${r.id}">Load</button>` : `<button class="action" data-st-dl="${r.id}">⬇ Download again</button><button class="subtle" data-st-load="${r.id}">Load</button>`}<button class="subtle" data-st-del="${r.id}">Remove</button></div>`).join('');
  const ov = openOverlay(isRec ? 'This browser' : 'This browser', isRec ? 'Recent files' : 'Download history',
    `<div class="listBlock" style="max-height:50vh;">${rows || '<div class="listRow muted">Nothing yet.</div>'}</div>
     <div class="toolbar" style="margin-top:10px;"><label class="muted" style="font-size:12px;"><input type="checkbox" id="st-on" ${storeOn(store) ? 'checked' : ''}> ${isRec ? 'Keep the last ' + REC_MAX + ' files I load' : 'Keep the last ' + HIST_MAX + ' files I download'}</label><span style="flex:1"></span>${list.length ? '<button class="subtle" id="st-clear">Clear all</button>' : ''}</div>
     <div class="capNote">Kept only in this browser, never uploaded. apiparams.json is about 20 MB, so this uses some disk space.</div>`);
  ov.addEventListener('click', async e => {
    const t = e.target, id = v => Number(v);
    try {
      if (t.dataset.stLoad) { const r = await idbGet(store, id(t.dataset.stLoad)); closeOverlay(); if (r) await loadTexts([{ name: r.name, text: r.text }]); }
      else if (t.dataset.stDl) { const r = await idbGet(store, id(t.dataset.stDl)); if (r) triggerDownload(r.text, r.name); }
      else if (t.dataset.stDel) { await idbDel(store, id(t.dataset.stDel)); openStoreList(store); }
      else if (t.id === 'st-clear') { for (const r of list) await idbDel(store, r.id); openStoreList(store); }
    } catch (err) { toast('Browser storage failed: ' + err.message, true); }
  });
  $('#st-on').onchange = e => lsSet('lidApi.' + store + '.on', e.target.checked ? '1' : '0');
}
