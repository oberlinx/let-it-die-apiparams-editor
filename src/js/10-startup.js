// ==== Start-up: loading files, header menus, one listener per event type, keys, drag and drop ====
async function loadTexts(list) {
  let loaded = 0;
  for (const { name, text } of list) {
    try {
      const data = parseJsonText(text, name), k = detectKind(data);
      if (!k) throw new Error(name + " doesn't look like apiparams or locdat.");
      if (FILES[k] && changeCount(k) && !confirm('Replace ' + FILES[k].name + '? Its ' + changeCount(k) + ' unsaved change(s) will be lost.')) continue;
      loadText(text, name, data); loaded++;
      if (k === 'api' && !lsGet('lidApi.tab')) activeTab = 'items';
      toast('Loaded ' + name + ' as ' + KIND_LABEL[k] + (FILES[k].roundTrips ? '' : ' (download will reformat slightly)'));
      recRemember(k, name, text);
    } catch (e) { toast(e.message || String(e), true); }
  }
  if (loaded) { for (const k in VS) delete VS[k]; CMP.diffs = null; runCheck(); }
  renderAll();
}
async function loadFileObjects(files) {
  const list = [];
  for (const f of files) { try { list.push({ name: f.name, text: await f.text() }); } catch (e) { toast('Could not read ' + f.name, true); } }
  await loadTexts(list);
}

function closeMenus(except) { document.querySelectorAll('.hmenu.open').forEach(m => { if (m !== except) { m.classList.remove('open'); const b = m.querySelector('.hmenuBtn'); if (b) b.setAttribute('aria-expanded', 'false'); } }); }

function init() {
  applyTheme(lsGet('lidApi.theme') || 'dark');
  wireSearch();
  for (const k of ['api', 'loc']) {
    $('#file-' + k).onchange = e => { loadFileObjects([...e.target.files]); e.target.value = ''; };
    $('#btn-dl-' + k).onclick = () => { closeMenus(); reviewAndDownload([k]); };
  }
  $('#btn-download').onclick = () => reviewAndDownload();
  $('#sb-dl').onclick = () => reviewAndDownload();
  $('#btn-report').onclick = openReport;
  $('#btn-theme').onclick = () => applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  $('#btn-keys').onclick = () => { closeMenus(); openHelp(); };
  $('#btn-tour').onclick = () => { closeMenus(); tourStart(); };
  $('#btn-recent').onclick = () => { closeMenus(); openStoreList('recent'); };
  $('#btn-history').onclick = () => { closeMenus(); openStoreList('history'); };
  $('#btn-guide-edit').onclick = () => { closeMenus(); openEditGuide(); };
  $('#btn-guide-files').onclick = () => { closeMenus(); openFilesGuide(); };
  $('#sb-chg').onclick = () => toggleDrawer();
  $('#sb-check').onclick = jumpProblem;
  document.querySelectorAll('.hmenu > .hmenuBtn').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); const m = b.parentElement, on = !m.classList.contains('open'); closeMenus(m); m.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on));
  }));

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.p && t.dataset.k) return onCellChange(t);
    if (t.dataset && t.dataset.vfacet) { const st = vstate(t.dataset.view); st.facets[t.dataset.vfacet] = t.value; st.page = 0; return drawView(t.dataset.view); }
    if (t.dataset && t.dataset.vchanged) { const st = vstate(t.dataset.vchanged); st.onlyChanged = t.checked; st.page = 0; return drawView(t.dataset.vchanged); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset && t.dataset.vq) { const st = vstate(t.dataset.vq); st.q = t.value; st.page = 0; clearTimeout(st.timer); st.timer = setTimeout(() => drawView(t.dataset.vq), 200); }
  });
  document.addEventListener('toggle', e => { if (e.target.id === 'health-panel') HEALTH.open = e.target.open; }, true);
  document.addEventListener('click', e => {
    const t = e.target;
    if (!t.closest('.hmenu')) closeMenus();
    const q = s => t.closest(s);
    let el;
    if ((el = q('[data-grp]'))) return goGroup(el.dataset.grp);
    if ((el = q('[data-tab-btn]'))) return showTab(el.dataset.tabBtn);
    if ((el = q('[data-go-tab]'))) { closeOverlay(); return showTab(el.dataset.goTab); }
    if ((el = q('[data-subview]'))) { VIEW_TAB[el.dataset.subtab] = el.dataset.subview; return renderTab(); }
    if ((el = q('.nestBtn'))) return openJsonEditor(el.dataset.k, JSON.parse(el.dataset.p), el.dataset.l);
    if ((el = q('[data-json-p]'))) return openJsonEditor(el.dataset.jsonK, JSON.parse(el.dataset.jsonP), el.dataset.jsonL || pathStr(JSON.parse(el.dataset.jsonP)));
    if ((el = q('[data-vsort]'))) { const st = vstate(el.dataset.view), c = el.dataset.vsort; if (st.sort === c) st.dir = -st.dir; else { st.sort = c; st.dir = 1; } return drawView(el.dataset.view); }
    if ((el = q('[data-vpage]'))) { const st = vstate(el.dataset.view); st.page += +el.dataset.vpage; drawView(el.dataset.view); $('#vgrid').scrollTop = 0; return; }
    if ((el = q('[data-vopen]'))) { const st = vstate(el.dataset.view), i = +el.dataset.vopen; if (st.open.has(i)) st.open.delete(i); else st.open.add(i); return drawView(el.dataset.view); }
    if ((el = q('[data-row-revert]'))) { const p = JSON.parse(el.dataset.rowRevert); batch(() => { for (const [k, c] of [...CHANGES]) if (c.kind === 'api' && c.path[0] === p[0] && c.path[1] === p[1]) undoChange(k); }); return renderAll(); }
    if ((el = q('[data-bulk]'))) {
      const v = Number($('#bk-val').value); if ($('#bk-val').value.trim() === '' || !Number.isFinite(v)) return toast('Type a number to apply', true);
      const n = bulkApply(el.dataset.bulk, $('#bk-col').value, $('#bk-op').value, v); renderAll(); return toast(n ? 'Changed ' + n + ' row' + (n === 1 ? '' : 's') : 'Nothing to change');
    }
    if ((el = q('[data-preset]'))) {
      const view = viewOf(el.dataset.view), p = view.presets[+el.dataset.preset]; let n = 0;
      batch(() => { for (const c of p.cols) n += bulkApply(el.dataset.view, c, p.op, p.val); }); renderAll(); return toast(n ? p.label + ': ' + n + ' value' + (n === 1 ? '' : 's') + ' changed' : 'Nothing to change');
    }
    if ((el = q('[data-gotext]'))) return goText(el.dataset.gotext);
    if ((el = q('.hit[data-hk]'))) return jumpTo(el.dataset.hk, JSON.parse(el.dataset.hp));
    if ((el = q('[data-raw-go]'))) { RAW.path = JSON.parse(el.dataset.rawGo); return renderTab(); }
    if ((el = q('[data-cmp-use]'))) { const x = CMP.diffs[+el.dataset.cmpUse]; setValue(CMP.kind, x.path, x.theirs, x.label + ' (from ' + CMP.name + ')'); CMP.diffs = null; return renderAll(); }
    if ((el = q('[data-cmp-go]'))) { const x = CMP.diffs[+el.dataset.cmpGo]; return jumpTo(CMP.kind, x.path); }
    if ((el = q('[data-undo]'))) { undoChange(el.dataset.undo); return renderAll(); }
    if ((el = q('[data-health-go]'))) { e.preventDefault(); const it = HEALTH.items[+el.dataset.healthGo]; return jumpTo(it.kind, it.path); }
    if ((el = q('[data-health-undo]'))) { e.preventDefault(); const it = HEALTH.items[+el.dataset.healthUndo]; undoChange(chgKey(it.kind, it.path)); runCheck(); return renderAll(); }
    if (t.id === 'health-recheck') { e.preventDefault(); runCheck(); renderAll(); return toast('Checked'); }
    if (t.id === 'dr-close') return toggleDrawer(false);
    if (t.id === 'dr-dl') { toggleDrawer(false); return reviewAndDownload(); }
    if (t.id === 'dr-undoall') { if (confirm('Undo all ' + CHANGES.size + ' changes?')) { batch(() => { for (const k of [...CHANGES.keys()].reverse()) undoChange(k); }); renderAll(); } }
  });
  const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (FILES.api || FILES.loc) reviewAndDownload(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#qs').focus(); return; }
    if (e.key === 'Escape') { if ($('#review-overlay')) return reviewClose(); if ($('#ui-overlay')) return closeOverlay(); if ($('#chg-drawer').style.display === 'flex') return toggleDrawer(false); closeMenus(); return; }
    if (typing() || e.ctrlKey || e.metaKey || e.altKey || $('#ui-overlay') || $('#review-overlay')) return;
    const any = FILES.api || FILES.loc;
    if (e.key === '/') { e.preventDefault(); $('#qs').focus(); }
    else if (e.key === '?') openHelp();
    else if (any && (e.key === 'c' || e.key === 'C')) toggleDrawer();
    else if (any && e.key === '[') stepTab(-1);
    else if (any && e.key === ']') stepTab(1);
    else if (any && /^[1-6]$/.test(e.key)) { const g = TAB_GROUPS[+e.key - 1]; if (g) goGroup(g.id); }
    else if (any && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && document.activeElement && document.activeElement.dataset.tabBtn) { e.preventDefault(); stepTab(e.key === 'ArrowLeft' ? -1 : 1); }
  });
  window.addEventListener('beforeunload', e => { if (['api', 'loc'].some(k => changeCount(k) && DL_SIG[k] !== changeSig(k))) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('resize', () => { if (TOUR.on) tourShow(); });

  let depth = 0; const veil = $('#drop-veil');
  window.addEventListener('dragenter', e => { if (![...(e.dataTransfer.types || [])].includes('Files')) return; depth++; veil.style.display = 'flex'; });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) veil.style.display = 'none'; });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => { e.preventDefault(); depth = 0; veil.style.display = 'none'; if (e.dataTransfer.files.length) loadFileObjects([...e.dataTransfer.files]); });
  renderAll();
  tourAuto();
}
init();
