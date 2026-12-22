'use strict';
/* Kerangka tampilan: navigasi, lembar formulir, grafik */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ACT = {}, INPUT = {}, PAGES = {}, UI = { month: ym(today()), route: '', args: [] };
let toastTimer;
function toast(msg, act) { // act: {label, act, arg}
  const t = $('#toast'); if (!t) return;
  t.innerHTML = html`<span>${msg}</span>${act && html`<button data-act="${act.act}" data-arg="${act.arg}">${act.label}</button>`}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.innerHTML = ''; }, act ? 6000 : 3000);
}
const go = r => { location.hash = '#/' + r; };
const TABS = [['beranda', 'list', 'Transaksi'], ['laporan', 'chart', 'Laporan'], null, ['anggaran', 'target', 'Anggaran'], ['menu', 'grid', 'Menu']];
let trail = [];
function render() {
  const [route, ...args] = (location.hash.slice(2) || 'beranda').split('/').map(decodeURIComponent), P = Object.hasOwn(PAGES, route) ? PAGES[route] : PAGES.beranda, key = route + '/' + args.join('/');
  const v = $('#view'), same = UI.key === key, y = same && v ? v.scrollTop : 0, foc = same && document.activeElement && document.activeElement.id;
  const typed = foc && 'value' in document.activeElement && document.activeElement.type !== 'checkbox' ? document.activeElement.value : null; // jangan sampai ketikan hilang saat layar digambar ulang
  let sel; if (foc) try { sel = document.activeElement.selectionStart; } catch { /* bukan kolom teks */ }
  if (!same) { trail = TABS.some(t => t && t[0] === route) ? [key] : trail.at(-2) === key ? trail.slice(0, -1) : [...trail, key]; }
  Object.assign(UI, { route, args, key });
  const tab = TABS.some(t => t && t[0] === route);
  $('#app').innerHTML = html`${P.title && html`<div class="top">${tab ? html`<span class="sp"></span>` : html`<button class="tap" data-act="back" aria-label="Kembali">${ic('back')}</button>`}<h1>${typeof P.title === 'function' ? P.title(...args) : P.title}</h1>${P.add && html`<button class="tap" data-act="${P.add}" aria-label="Tambah">${ic('plus')}</button>`}</div>`}
  <main id="view">${P.view(...args)}</main>${P.foot && P.foot()}
  ${!P.foot && html`<nav class="tabs">${TABS.map(t => t ? html`<button class="${route === t[0] && 'on'}" data-go="${t[0]}">${ic(t[1])}${t[2]}</button>` : html`<button class="add" data-act="newTx" aria-label="Tambah transaksi"><span>${ic('plus')}</span></button>`)}</nav>`}`;
  $('#view').scrollTop = P.bottom && !same ? 1e9 : y;
  if (foc) { const e = document.getElementById(foc); if (e) { if (typed !== null) e.value = typed; e.focus(); try { e.setSelectionRange(sel, sel); } catch { /* bukan kolom teks */ } } }
  loadThumbs($('#app'));
}
ACT.back = () => go(trail.length > 1 ? trail.at(-2).replace(/\/$/, '') : 'menu');
let rq = 0; onChange = () => { syncSoon(); if (!rq) rq = requestAnimationFrame(() => { rq = 0; render(); }); };
const paintSync = () => { const e = $('#syncb'); if (e) e.firstElementChild.classList.toggle('spin', SYNC.busy); if (UI.route === 'pengaturan') render(); };

/* Komponen */
const row = o => html`<button class="row" data-act="${o.act}" data-id="${o.id}" data-arg="${o.arg}" data-go="${o.go}">${o.icon && html`<span class="e">${ICONS[o.icon] ? ic(o.icon) : o.icon}</span>`}<span class="m"><span class="t">${o.t}</span>${o.s && html`<br><span class="s">${o.s}</span>`}${o.bar != null && meter(o.bar, o.good)}</span>${(o.r != null && o.r !== '') && html`<span class="r"><span class="b ${o.rc}">${o.r}</span>${o.r2 && html`<br><span class="s">${o.r2}</span>`}</span>`}</button>`;
const meter = (p, good) => html`<div class="meter ${!good && (p >= 100 ? 'x' : p >= 80 ? 'w' : '')}"><i style="width:${clamp(p, 0, 100)}%"></i></div>`;
const card = (...x) => html`<div class="card">${x}</div>`;
const sec = (h, body, act) => html`<section class="sec"><h2>${h}${act && html`<button data-act="${act[1]}" data-arg="${act[2]}" data-go="${act[3]}">${act[0]}</button>`}</h2>${body}</section>`;
const empty = (icon, h, p, act, label) => html`<div class="empty">${ic(icon)}<h3>${h}</h3><p>${p}</p>${act && html`<button class="btn" data-act="${act}">${label}</button>`}</div>`;
const stats = a => card(html`<div class="stat">${a.filter(Boolean).map(([l, v, c]) => html`<div><span>${l}</span><b class="${c}">${v}</b></div>`)}</div>`);
const chips = (a, cur, act) => html`<div class="chips">${a.map(([k, l]) => html`<button class="chip ${k === cur && 'on'}" data-act="${act}" data-arg="${k}">${l}</button>`)}</div>`;
const seg = (a, cur, act) => html`<div class="seg">${a.map(([k, l]) => html`<button type="button" class="${k === cur && 'on'}" data-act="${act}" data-arg="${k}">${l}</button>`)}</div>`;
const signed = n => (n > 0 ? '+' : '') + pct(n, 2), cls = n => n > 0 ? 'in' : n < 0 ? 'out' : '';

/* Siapa yang mencatat */
const who = id => personName(id) ? html`<span class="who ${id === 'sheet' ? 'gs' : id}">${personName(id)}</span>` : '';
const usePeople = () => !!ME || memo('ppl', () => list('tx').some(t => PEOPLE.includes(t.createdBy)));
const whoChips = () => usePeople() ? chips([['', 'Semua'], ...PEOPLE.map(p => [p, personName(p)])], UI.who || '', 'who') : '';
ACT.who = (_, w) => { UI.who = w; UI.max = 0; render(); };
const fStamp = t => t > 1 ? new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const byLine = (r, verb = 'Dicatat') => r && r.createdBy ? html`<p class="sm dim" style="margin:12px 0 4px">${verb} oleh ${who(r.createdBy)}${r.updatedBy && html`. Terakhir diubah ${who(r.updatedBy)} ${fStamp(r.updatedAt)}`}</p>` : '';

/* Lembar bawah */
const sheets = [];
function openSheet(title, body, o = {}) {
  const el = document.createElement('div'); el.className = 'ov';
  el.innerHTML = html`<div class="sheet" role="dialog" aria-modal="true" aria-label="${title}"><header><h2>${title}</h2><button class="tap" data-act="closeSheet" aria-label="Tutup">${ic('x')}</button></header><div class="bd">${body}</div>${o.foot}</div>`;
  document.body.append(el); const s = { el, ...o }; sheets.push(s); loadThumbs(el); return s;
}
function closeSheet(all) { do { const s = sheets.pop(); if (s) { s.el.remove(); s.onClose && s.onClose(); } } while (all && sheets.length); }
ACT.closeSheet = () => closeSheet();
function confirmSheet(title, text, label, fn, danger = true) { const s = openSheet(title, html`<p>${text}</p><div class="btns"><button class="btn g" data-act="closeSheet">Batal</button><button class="btn" data-act="doConfirm" ${danger && raw('style="background:var(--bout);color:#fff"')}>${label}</button></div>`); s.fn = fn; }
ACT.doConfirm = () => { const f = sheets.at(-1).fn; closeSheet(); f(); };

/* Formulir: {k:nama kolom, l:label, t:jenis, o:pilihan, req, hint} */
const accOpts = (none, f = () => true) => [...(none ? [['', none]] : []), ...list('accounts').filter(a => !a.archived && f(a)).sort(by(a => a.order)).map(a => [a.id, a.icon + ' ' + a.name])];
const catOpts = (kind, none) => [...(none ? [['', none]] : []), ...list('categories').filter(c => c.kind === kind).sort(by(c => c.order)).map(c => [c.id, c.icon + ' ' + c.name])];
function field(f, v) {
  const id = 'f-' + f.k, val = v ?? '';
  if (f.t === 'bool') return html`<label class="sw"><span>${f.l}${f.hint && html`<br><span class="sm dim">${f.hint}</span>`}</span><input type="checkbox" id="${id}" name="${f.k}" ${val === true && raw('checked')}></label>`;
  if (f.t === 'files') return html`<div class="f"><span>${f.l || 'Lampiran'}</span><div class="files" id="files"></div></div>`;
  if (f.t === 'info') return html`<p class="sm dim" style="margin-bottom:12px">${f.l}</p>`;
  const inp = f.t === 'select' ? html`<select id="${id}" name="${f.k}">${f.o.map(([k, l]) => html`<option value="${k}" ${String(k) === String(val) && raw('selected')}>${l}</option>`)}</select>`
    : f.t === 'area' ? html`<textarea id="${id}" name="${f.k}" placeholder="${f.ph}">${val}</textarea>`
      : f.t === 'num' ? html`<input id="${id}" name="${f.k}" inputmode="${f.neg ? 'text' : 'decimal'}" autocomplete="off" data-mask value="${val === 0 || val === '' ? '' : maskId(String(val).replace('.', ','))}" placeholder="${f.ph || '0'}">`
        : html`<input id="${id}" name="${f.k}" type="${f.t || 'text'}" value="${val}" placeholder="${f.ph}" autocomplete="off">`;
  return html`<label class="f"><span>${f.l}</span>${inp}${f.hint && html`<small>${f.hint}</small>`}</label>`;
}
const lockNote = r => html`<div class="warnbox" style="margin-bottom:12px">Dicatat oleh ${personName(r.createdBy)}, jadi hanya ${personName(r.createdBy)} yang bisa mengubahnya.</div>`;
function openForm({ c, title, fields, v = {}, save, del: rm, delText, label = 'Simpan', extra }) {
  const fs = fields.filter(Boolean);
  const lock = c && v.id && !canEdit(c, v);
  if (lock) { rm = null; title = title.replace(/^Ubah/, 'Lihat'); }
  const s = openSheet(title, html`<form id="form">${lock && html`${lockNote(v)}<fieldset disabled>`}${fs.map(f => field(f, v[f.k] ?? f.d))}${lock ? raw('</fieldset>') : html`<button class="btn">${label}</button>`}${extra}${v.id && byLine(v)}${rm && html`<button type="button" class="btn d" data-act="formDel">Hapus</button>`}</form>`);
  s.files = []; s.ref = v.id; s.lock = lock;
  if (fs.some(f => f.t === 'files')) paintFiles(s);
  if (!lock) s.submit = async () => {
    const o = { ...v };
    for (const f of fs) if (f.k && f.t !== 'files') {
      const e = s.el.querySelector('#f-' + f.k); o[f.k] = f.t === 'bool' ? e.checked : f.t === 'num' ? parseId(e.value) : e.value.trim();
      if (f.req && !o[f.k]) { toast(f.l + ' belum diisi'); e.focus(); return; }
      if (f.t === 'num' && !f.neg && o[f.k] < 0) { toast(f.l + ' tidak boleh minus'); e.focus(); return; }
    }
    const r = await save(o); if (r === false) return; // false = tetap terbuka
    await saveFiles(s, r && r.id); closeSheet(); toast('Tersimpan'); 
  };
  s.fn = () => confirmSheet('Hapus?', delText || 'Data ini akan dihapus dari HP dan ditandai terhapus di Sheet.', 'Hapus', () => { rm(); closeSheet(true); });
  return s;
}
ACT.formDel = () => sheets.at(-1).fn();
document.addEventListener('submit', async e => { e.preventDefault(); const s = sheets.at(-1); if (!s || !s.submit || s.wait) return; s.wait = true; try { await s.submit(); } catch (x) { toast(x.message); } s.wait = false; });

/* Lampiran di dalam lembar */
function paintFiles(s) {
  const box = s.el.querySelector('#files'); if (!box) return; const old = s.ref ? list('attachments').filter(a => a.ref === s.ref) : [];
  box.innerHTML = html`${old.map(a => html`<button type="button" data-act="viewFile" data-id="${a.id}" ${a.mime.startsWith('image') && raw(`data-th="${esc(a.id)}"`)}>${a.mime.startsWith('image') ? ic('clip') : 'PDF'}</button>`)}${s.files.map((f, i) => html`<button type="button" data-act="dropFile" data-arg="${i}" aria-label="Batalkan ${f.name}">${f.type.startsWith('image') ? html`<img src="${f.u ||= URL.createObjectURL(f)}" alt="">` : 'PDF'}</button>`)}${!s.lock && html`<label aria-label="Tambah lampiran">${ic('plus')}<input type="file" accept="image/*,application/pdf" multiple data-files></label>`}`;
  loadThumbs(box);
}
const saveFiles = async (s, ref) => { if (ref) for (const f of s.files || []) await addFile(ref, f); };
ACT.dropFile = (id, i) => { const s = sheets.at(-1); s.files.splice(+i, 1); paintFiles(s); };
async function loadThumbs(root) { for (const e of $$('[data-th]', root)) { const b = await blobGet(e.dataset.th); if (b && e.isConnected) { const im = new Image(); im.alt = ''; im.src = URL.createObjectURL(b); im.onload = () => URL.revokeObjectURL(im.src); e.replaceChildren(im); } } }
ACT.viewFile = async id => {
  const a = get('attachments', id), u = await openFile(id); if (!u) return;
  openSheet(a.name, html`${a.mime.startsWith('image') ? html`<img src="${u}" alt="${a.name}" style="width:100%;border-radius:12px">` : html`<a class="btn g" href="${u}" target="_blank" rel="noopener">Buka PDF</a>`}${byLine(a, 'Diunggah')}<p class="note">${a.driveId ? 'Tersimpan di Google Drive.' : 'Masih di HP ini. Naik ke Drive saat sinkron.'}</p>${/^https:/.test(a.url) && html`<a class="btn g" href="${a.url}" target="_blank" rel="noopener">Buka di Drive</a>`}${canEdit('attachments', a) && html`<button class="btn d" data-act="delFile" data-id="${id}">Hapus lampiran</button>`}`, { onClose: () => URL.revokeObjectURL(u) });
};
ACT.delFile = id => { closeSheet(); removeFile(id).then(() => { const s = sheets.at(-1); if (s) paintFiles(s); }); };

/* Satu pendengar untuk semua ketukan */
document.addEventListener('click', e => {
  if (e.target.classList.contains('ov')) return closeSheet();
  const b = e.target.closest('[data-act],[data-go]'); if (!b) return;
  if (b.dataset.act) { const f = ACT[b.dataset.act]; if (f) Promise.resolve().then(() => f(b.dataset.id, b.dataset.arg, b)).catch(x => { console.error(x); toast(x.message); }); }
  else if (b.dataset.go) { closeSheet(true); go(b.dataset.go); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if ('mask' in t.dataset) { const v = e.data === '.' ? t.value.slice(0, t.selectionStart - 1) + ',' + t.value.slice(t.selectionStart) : t.value, end = v.length - t.selectionStart; t.value = maskId(v); const p = Math.max(0, t.value.length - end); t.setSelectionRange(p, p); }
  if (t.dataset.input) INPUT[t.dataset.input](t.value, t);
});
document.addEventListener('change', e => { if ('files' in e.target.dataset) { const s = sheets.at(-1); s.files.push(...e.target.files); paintFiles(s); } else if (e.target.dataset.change) INPUT[e.target.dataset.change](e.target.value, e.target); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheets.length) closeSheet(); });

/* ---- Grafik SVG ---- */
const tip = t => raw(`class="hit" data-act="tip" data-arg="${esc(t)}"`);
ACT.tip = (_, a, b) => { const c = b.closest('.plot').querySelector('.cap'); if (c) c.textContent = a; };
const plot = (svg, cap = 'Ketuk grafik untuk melihat angkanya') => html`<div class="plot">${svg}<div class="cap">${cap}</div></div>`;
const niceMax = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(k => k * p >= v) * p; };
const topBar = (x, y, w, h) => { const r = Math.min(4, w / 2, h); return h <= 0 ? '' : `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; };
function barChart(data, series) { // data: [{l, v:[..]}], series: [[nama, warna]]
  const W = 340, H = 170, L = 46, B = 22, max = niceMax(Math.max(...data.flatMap(d => d.v))), bw = (W - L) / data.length, w = Math.min(18, (bw - 8) / series.length), y = v => 8 + (H - B - 8) * (1 - v / max);
  return plot(html`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik batang">${[0, .5, 1].map(k => html`<line class="grid" x1="${L}" x2="${W}" y1="${y(max * k)}" y2="${y(max * k)}"/><text x="${L - 6}" y="${y(max * k) + 4}" text-anchor="end">${rpShort(max * k)}</text>`)}
  ${data.map((d, i) => html`${d.v.map((v, j) => html`<path d="${topBar(L + bw * i + (bw - (w + 2) * series.length) / 2 + j * (w + 2), y(v), w, H - B - y(v))}" fill="var(${series[j][1]})"/>`)}<text x="${L + bw * (i + .5)}" y="${H - 5}" text-anchor="middle">${d.l}</text><rect ${tip((d.f || d.l) + ': ' + d.v.map((v, j) => series[j][0].toLowerCase() + ' ' + rp(v)).join(', '))} x="${L + bw * i}" y="0" width="${bw}" height="${H}"/>`)}</svg>${series.length > 1 && html`<div class="leg">${series.map(s => html`<span><i style="background:var(${s[1]})"></i>${s[0]}</span>`)}</div>`}`);
}
function lineChart(pts, color = '--s0', fmt = rp, short = rpShort) { // pts: [{l, f, v}]
  if (pts.length < 2) return html`<p class="note c">Grafik muncul setelah ada minimal dua titik data.</p>`;
  const W = 340, H = 160, L = 50, B = 22, vs = pts.map(p => p.v); let lo = Math.min(...vs), hi = Math.max(...vs); const g = (hi - lo || Math.abs(hi) || 1) * .12; lo = lo >= 0 && lo < hi / 2 ? 0 : lo - g; hi += g;
  const x = i => L + 4 + (W - L - 12) * i / (pts.length - 1), y = v => 6 + (H - B - 6) * (1 - (v - lo) / (hi - lo)), step = Math.ceil(pts.length / 6), bw = (W - L) / pts.length;
  return plot(html`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik garis">${[0, .5, 1].map(k => { const v = lo + (hi - lo) * k; return html`<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`; })}<path d="M${pts.map((p, i) => x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join('L')}" fill="none" stroke="var(${color})" stroke-width="2" stroke-linejoin="round"/><circle cx="${x(pts.length - 1)}" cy="${y(vs.at(-1))}" r="4" fill="var(${color})" stroke="var(--card)" stroke-width="2"/>
  ${pts.map((p, i) => html`${(pts.length - 1 - i) % step === 0 && html`<text x="${clamp(x(i), L + 12, W - 14)}" y="${H - 5}" text-anchor="middle">${p.l}</text>`}<rect ${tip((p.f || p.l) + ': ' + fmt(p.v))} x="${x(i) - bw / 2}" y="0" width="${bw}" height="${H}"/>`)}</svg>`);
}
function donut(items, total, mid) { // items: [{l, v, c}]
  let a = -Math.PI / 2; const R = 70, r = 46, C = 80;
  const seg = items.filter(i => i.v > 0).map(i => { const d = i.v / total * Math.PI * 2, b = a + Math.min(d, Math.PI * 2 - .0001), p = (k, t) => (C + k * Math.cos(t)).toFixed(2) + ' ' + (C + k * Math.sin(t)).toFixed(2), big = d > Math.PI ? 1 : 0, path = `M${p(R, a)}A${R} ${R} 0 ${big} 1 ${p(R, b)}L${p(r, b)}A${r} ${r} 0 ${big} 0 ${p(r, a)}Z`; a = b; return html`<path d="${path}" fill="var(${i.c})" stroke="var(--card)" stroke-width="2" data-act="tip" data-arg="${i.l}: ${rp(i.v)} (${pct(i.v / total * 100)})"/>`; });
  return plot(html`<svg class="ch" viewBox="0 0 160 160" style="max-width:220px;margin:0 auto" role="img" aria-label="Grafik kategori">${seg}<text x="80" y="76" text-anchor="middle" style="font-size:10px">${mid}</text><text x="80" y="92" text-anchor="middle" style="font-size:14px;font-weight:700;fill:var(--ink)">${rpShort(total)}</text></svg>`, 'Ketuk potongan untuk melihat angkanya');
}
/* Garis gilos seperti ukiran uang kertas */
const GUILLOCHE = (() => { let s = ''; for (let k = 0; k < 9; k++) { let p = ''; for (let i = 0; i <= 240; i++) { const t = i / 240 * Math.PI * 2, r = 74 + 30 * Math.cos(9 * t + k * .7) + 16 * Math.cos(4 * t - k * .5); p += (i ? 'L' : 'M') + (150 + r * Math.cos(t)).toFixed(1) + ' ' + (150 + r * Math.sin(t)).toFixed(1); } s += `<path d="${p}Z"/>`; } return raw(`<svg class="g" viewBox="0 0 300 300" aria-hidden="true">${s}</svg>`); })();
