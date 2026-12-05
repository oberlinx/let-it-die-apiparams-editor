// ==== Download: review every change first, then write the files the way they were loaded ====
function triggerDownload(text, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function reviewClose() { const o = $('#review-overlay'); if (o) o.remove(); }
// reviewAndDownload(kinds): the Download button. kinds: which files ('api', 'loc'); default every loaded file with changes
// (or every loaded file when nothing changed).
function reviewAndDownload(kinds) {
  if (!kinds) { kinds = ['api', 'loc'].filter(k => FILES[k] && changeCount(k)); if (!kinds.length) kinds = ['api', 'loc'].filter(k => FILES[k]); }
  if (!kinds.length) return toast('Load a file first', true);
  runCheck();
  const np = HEALTH.items.filter(x => x.level === 'problem').length;
  const sections = [];
  for (const k of kinds) {
    const groups = new Map();
    for (const c of CHANGES.values()) if (c.kind === k) { const g = c.path.length > 1 && Array.isArray(FILES[k].data[c.path[0]]) ? c.path[0] : c.path[0] === 'loc' ? 'Text: ' + (FILES.loc.data.loc.scts[c.path[2]] || {}).id : c.path[0] === 'sbt' ? 'Subtitles' : 'File header'; (groups.get(g) || groups.set(g, []).get(g)).push(c); }
    sections.push({ k, groups });
  }
  const total = kinds.reduce((a, k) => a + changeCount(k), 0);
  const body = sections.map(({ k, groups }) => `<div class="eyebrow" style="margin:6px 0;">${KIND_LABEL[k]} · ${changeCount(k)} change${changeCount(k) === 1 ? '' : 's'}</div>` + (groups.size ? [...groups].map(([g, list]) => `<details ${list.length <= 12 ? 'open' : ''} style="margin-bottom:8px;"><summary style="cursor:pointer;"><b>${esc(g)}</b> <span class="id">(${list.length})</span></summary><ul style="margin:6px 0 0 18px; padding:0; font-size:12px; line-height:1.6;">${list.slice(0, 300).map(c => `<li>${esc(c.label)}: ${esc(showVal(c.before))} → <b>${esc(showVal(c.after))}</b></li>`).join('')}${list.length > 300 ? `<li>…and ${list.length - 300} more</li>` : ''}</ul></details>`).join('') : '<div class="capNote" style="margin:0 0 8px;">No changes since you loaded it: the download is identical to the original.</div>')).join('');
  reviewClose();
  const ov = document.createElement('div'); ov.id = 'review-overlay'; ov.className = 'uiOverlay';
  ov.innerHTML = `<section class="block" style="max-width:860px;"><div class="block-head"><div><div class="eyebrow">Before you download</div><h2>Review changes</h2></div><div class="id">${total} change${total === 1 ? '' : 's'}</div></div><div class="block-body">
    ${np ? `<div class="warnNote">The File check found ${np} problem${np === 1 ? '' : 's'}. You can still download, but look at ${np === 1 ? 'it' : 'them'} first.</div>` : ''}
    <div class="capNote" style="margin-top:0;">Everything below differs from the files as you loaded them. Check it's what you meant before the game reads them.</div>
    <div style="max-height:52vh; overflow:auto; padding-right:6px;">${body}</div>
    <div class="capNote">Each file keeps its name (${kinds.map(k => '<b>' + esc(FILES[k].name) + '</b>').join(', ')}) and its exact formatting. Your browser may add (1) to the name if the folder already has one. Keep the originals somewhere safe.</div>
    <div class="toolbar" style="margin-top:10px;"><button class="action" id="review-go">⬇ Download ${kinds.length === 1 ? esc(FILES[kinds[0]].name) : kinds.length + ' files'}</button><button class="subtle" id="review-backup" title="The files exactly as you loaded them">Download a backup of the original${kinds.length === 1 ? '' : 's'}</button><button class="subtle" id="review-cancel">Cancel</button></div></div></section>`;
  document.body.appendChild(ov);
  ov.addEventListener('click', e => { if (e.target === ov || e.target.id === 'review-cancel') reviewClose(); });
  $('#review-backup').onclick = () => { for (const k of kinds) triggerDownload(FILES[k].text, FILES[k].name.replace(/(\.json)?$/i, '.backup$1')); toast('Saved a backup of the original' + (kinds.length === 1 ? '' : 's')); };
  $('#review-go').onclick = () => {
    for (const k of kinds) {
      const f = FILES[k], text = serialize(f.data, f.fmt);
      triggerDownload(text, f.name);
      DL_SIG[k] = changeSig(k);
      histRecord(k, f.name, text, changeCount(k));
    }
    reviewClose(); refreshChrome();
    toast('Downloaded ' + kinds.map(k => FILES[k].name).join(' and '));
  };
}

// ==== File report: plain text to paste when asking for help ====
const EDITOR_BUILD = '2026-12-05';
function reportText() {
  const L = [`LET IT DIE apiparams & locdat Editor (build ${EDITOR_BUILD})`, ''];
  for (const k of ['api', 'loc']) {
    const f = FILES[k]; if (!f) { L.push(`${KIND_LABEL[k]}: not loaded`); continue; }
    const d = f.data;
    L.push(`${KIND_LABEL[k]}: ${f.name}, ${fmtNum(f.size)} bytes, av ${d.av} dv ${d.dv} env ${d.env}${d.ctime ? ', made ' + fmtTime(d.ctime.sec) : ''}${f.roundTrips ? ', writes back identically' : ', writes back with different spacing'}`);
    if (k === 'api') { const v = (d.const_strs || []).find(x => x.id === 'CLIENT_VERSION'); if (v) L.push(`  CLIENT_VERSION ${v.value}`); }
    const n = changeCount(k); L.push(`  ${n} change${n === 1 ? '' : 's'}${n ? (DL_SIG[k] === changeSig(k) ? ' (downloaded)' : ' (not downloaded yet)') : ''}`);
    for (const c of [...CHANGES.values()].filter(c => c.kind === k).slice(0, 200)) L.push(`  - ${c.label}: ${showVal(c.before)} -> ${showVal(c.after)}`);
  }
  L.push('', 'File check:');
  if (!HEALTH.items.length) L.push('  OK');
  for (const it of HEALTH.items) L.push(`  [${it.level}] ${it.text.replace(/<[^>]*>/g, '')}`);
  return L.join('\n');
}
function openReport() {
  runCheck();
  const t = reportText();
  const ov = openOverlay('Help', 'File report', `<div class="capNote" style="margin-top:0;">Paste this when you ask for help. It lists the files, your changes and the File check; nothing from your account.</div><textarea class="jsonArea" readonly style="min-height:300px;">${esc(t)}</textarea><div class="toolbar" style="margin-top:10px;"><button class="action" id="rep-copy">Copy</button></div>`, true);
  $('#rep-copy', ov).onclick = async () => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { $('textarea', ov).select(); toast('Press Ctrl+C to copy'); } };
}
