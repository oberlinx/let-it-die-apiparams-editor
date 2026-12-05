// Start-up: loading files (buttons and drag and drop), clicks, keys.
async function loadFileObjects(files) {
  for (const file of files) {
    try {
      const text = await file.text();
      let data;
      try { data = JSON.parse(text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text); }
      catch (err) { throw new Error(file.name + ' is not valid JSON: ' + err.message); }
      const k = detectKind(data);
      if (k && FILES[k] && changeCount(k) && !confirm('Replace ' + FILES[k].name + '? Its ' + changeCount(k) + ' unsaved change(s) will be lost.')) continue;
      const got = loadText(text, file.name, data);
      toast('Loaded ' + file.name + ' as ' + KIND_LABEL[got] + (FILES[got].roundTrips ? '' : ' (download will reformat slightly)'));
    } catch (e) { toast(e.message || String(e), true); }
  }
  const any = FILES.api || FILES.loc;
  $('#app-locked').style.display = any ? 'none' : '';
  $('#app').style.display = any ? '' : 'none';
  renderTabbar(); renderTab();
}

function init() {
  try { applyTheme(localStorage.getItem('lidApiTheme') || 'dark'); } catch (e) { applyTheme('dark'); }
  $('#btn-theme').onclick = () => applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  for (const k of ['api', 'loc']) {
    $('#file-' + k).onchange = e => { loadFileObjects([...e.target.files]); e.target.value = ''; };
    $('#btn-dl-' + k).onclick = () => downloadKind(k);
  }
  $('#sb-chg').onclick = () => toggleDrawer();

  document.addEventListener('change', e => {
    if (e.target.matches && e.target.matches('input[data-load]')) { loadFileObjects([...e.target.files]); e.target.value = ''; return; }
    if (e.target.closest && e.target.closest('#panel-body') && e.target.dataset && e.target.dataset.p) onCellChange(e);
  });
  document.addEventListener('click', e => {
    const t = e.target;
    const tab = t.closest('.tabbtn[data-tab]'); if (tab) return showTab(tab.dataset.tab);
    const dl = t.closest('[data-dl]'); if (dl) return downloadKind(dl.dataset.dl);
    const ot = t.closest('[data-open-table]'); if (ot) return openTable(ot.dataset.openTable);
    const tg = t.closest('[data-tab-go]'); if (tg) return showTab(tg.dataset.tabGo);
    const nb = t.closest('.nestBtn'); if (nb) return openJsonEditor(nb.dataset.k, JSON.parse(nb.dataset.p), nb.dataset.l);
    const rb = t.closest('.rowBtn[data-row]'); if (rb) { const i = +rb.dataset.row; return openJsonEditor('api', [TBL.name, i], rowLabel(TBL.name, FILES.api.data[TBL.name][i], i)); }
    const jb = t.closest('[data-json-p]'); if (jb) return openJsonEditor(jb.dataset.jsonK, JSON.parse(jb.dataset.jsonP), pathStr(JSON.parse(jb.dataset.jsonP)));
    const th = t.closest('th[data-sort]'); if (th) { const c = th.dataset.sort; if (TBL.sortCol === c) TBL.sortDir = -TBL.sortDir; else { TBL.sortCol = c; TBL.sortDir = 1; } return drawTable(); }
    const pg = t.closest('[data-pg]'); if (pg) { TBL.page += +pg.dataset.pg; TBL.hlRow = null; drawTable(); $('#tgrid').scrollTop = 0; return; }
    const gt = t.closest('[data-gotext]'); if (gt) return goText(gt.dataset.gotext);
    const un = t.closest('[data-undo]'); if (un) { undoChange(un.dataset.undo); renderTab(); return; }
    if (t.id === 'dr-close') return toggleDrawer(false);
    if (t.id === 'dr-undoall') { if (confirm('Undo all ' + CHANGES.size + ' changes?')) { for (const k of [...CHANGES.keys()].reverse()) undoChange(k); renderTab(); } return; }
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      const ks = ['api', 'loc'].filter(k => FILES[k] && changeCount(k));
      if (!ks.length) return toast('Nothing changed yet');
      ks.forEach(downloadKind);
    }
    if (e.key === 'Escape' && $('#chg-drawer').style.display === 'flex') toggleDrawer(false);
    if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && (FILES.api || FILES.loc)) toggleDrawer();
  });
  window.addEventListener('beforeunload', e => { if (CHANGES.size) { e.preventDefault(); e.returnValue = ''; } });

  // drag and drop anywhere
  let depth = 0; const veil = $('#drop-veil');
  window.addEventListener('dragenter', e => { if (![...(e.dataTransfer.types || [])].includes('Files')) return; depth++; veil.style.display = 'flex'; });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) veil.style.display = 'none'; });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => { e.preventDefault(); depth = 0; veil.style.display = 'none'; if (e.dataTransfer.files.length) loadFileObjects([...e.dataTransfer.files]); });
  refreshChrome();
}
init();
