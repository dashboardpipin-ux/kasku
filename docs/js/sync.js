'use strict';
/* Sinkronisasi dengan Google Sheet lewat Apps Script */
let CFG = null, SYNC = { busy: false, last: 0, error: '' };
async function api(action, data = {}, cfg = CFG) {
  if (!cfg) throw new Error('Belum terhubung ke Google Sheet');
  let r;
  // text/plain menghindari pemeriksaan CORS yang tidak didukung Apps Script
  try { r = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: cfg.token, action, ...data }) }); }
  catch { throw new Error('Tidak bisa menghubungi Google. Cek internet dan izin akses "Anyone".'); }
  let j; try { j = await r.json(); } catch { throw new Error('Jawaban tidak dikenali. Cek alamat Web App dan izin akses "Anyone".'); }
  if (!j.ok) throw new Error(j.error || 'Gagal'); return j;
}
async function connect(url, token) {
  url = url.trim(); token = token.trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) throw new Error('Alamat harus diawali https://script.google.com dan diakhiri /exec');
  const info = await api('ping', {}, { url, token }), same = CFG && CFG.sheet === info.url;
  CFG = { url, token, sheet: info.url, name: info.name, ai: info.ai, me: info.me || '' };
  if (CFG.me) ME = CFG.me;
  await kvSet('cfg', CFG);
  if (!same) { VER++; await kvSet('since', 0); for (const c of COLLS) { for (const r of S[c].values()) if (!isDemo(r.id)) { if (r.updatedAt > 1) { r.createdBy ||= ME; r.updatedBy ||= ME; } dirty.set(c + '/' + r.id, r.updatedAt); } persist(c, [...S[c].values()]); } }
  return sync(true);
}
async function sync(loud) {
  if (!CFG || SYNC.busy || !navigator.onLine) { if (loud && !SYNC.busy) toast(CFG ? 'Sedang offline. Data aman di HP.' : 'Belum terhubung ke Google Sheet'); return; }
  SYNC.busy = true; SYNC.error = ''; paintSync(); let got = 0;
  try {
    do {
      const batch = [...dirty].slice(0, 400), changes = {};
      for (const [k] of batch) { const i = k.indexOf('/'), c = k.slice(0, i); (changes[c] ||= []).push(S[c].get(k.slice(i + 1))); }
      const r = await api('sync', { since: await kvGet('since') || 0, changes });
      for (const [k, u] of batch) if (dirty.get(k) === u) { dirty.delete(k); const i = k.indexOf('/'), c = k.slice(0, i); persist(c, [S[c].get(k.slice(i + 1))]); } // diubah lagi saat dikirim: tetap antre
      for (const k of r.denied || []) { const i = k.indexOf('/'), x = S[k.slice(0, i)]?.get(k.slice(i + 1)); dirty.delete(k); if (x) x.updatedAt = 0; } // ditolak: pakai lagi versi dari Sheet
      if (r.denied?.length) toast(r.denied.length + ' perubahan dibatalkan karena itu catatan pasangan');
      got += applyRemote(r.changes || {}); await kvSet('since', r.now);
      if (!batch.length) break;
    } while (dirty.size);
    await pushFiles();
    SYNC.last = Date.now(); await kvSet('lastSync', SYNC.last);
    if (loud) toast('Tersinkron dengan Google Sheet');
  } catch (e) { SYNC.error = e.message; if (loud) toast(e.message); }
  SYNC.busy = false; paintSync(); if (got) render();
}
let syncTimer; const syncSoon = () => { clearTimeout(syncTimer); if (CFG) syncTimer = setTimeout(sync, 2500); };

/* ---- Lampiran: disimpan di HP dulu, lalu naik ke Drive ---- */
const toB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
async function pushFiles() {
  for (const a of list('attachments')) if (!a.driveId && !isDemo(a.id)) {
    const b = await blobGet(a.id); if (!b) continue;
    const r = await api('upload', { name: a.name, mime: a.mime, data: await toB64(b) });
    put('attachments', { ...get('attachments', a.id) || a, driveId: r.driveId, url: r.url });
  }
}
async function shrink(file) { // foto struk diperkecil agar hemat kuota
  if (!/^image\//.test(file.type)) return file;
  try {
    const b = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const o = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); return o && o.size < file.size ? o : file;
  } catch { return file; }
}
async function addFile(ref, file) {
  if (!/^(image\/|application\/pdf$)/.test(file.type)) throw new Error('Hanya gambar atau PDF');
  if (file.size > 15e6) throw new Error('Ukuran file maksimal 15 MB');
  const b = await shrink(file), id = uid(); await blobSet(id, b);
  return put('attachments', { id, ref, name: b.type === 'image/jpeg' ? file.name.replace(/\.\w+$/, '') + '.jpg' : file.name, mime: b.type, size: b.size });
}
async function openFile(id) {
  const a = get('attachments', id); if (!a) return; let b = await blobGet(id);
  if (!b) { toast('Mengunduh dari Drive…'); const r = await api('file', { driveId: a.driveId }), s = atob(r.data); b = new Blob([Uint8Array.from(s, c => c.charCodeAt(0))], { type: r.mime }); await blobSet(id, b); }
  return URL.createObjectURL(b);
}
async function removeFile(id) {
  const a = get('attachments', id); if (!a) return; del('attachments', id); await blobDel(id);
  if (a.driveId && CFG) api('unfile', { driveId: a.driveId }).catch(e => toast('File di Drive belum terhapus: ' + e.message));
}

async function refreshPrices() {
  const inv = list('invests').filter(i => i.cls !== 'bond'), r = (await api('prices', { items: inv.map(i => ({ id: i.id, cls: i.cls, symbol: i.symbol })) })).prices, at = today() + ' ' + nowTime(); let n = 0;
  if (r._usd) setSetting('usdRate', r._usd.price);
  for (const i of inv) if (r[i.id]) { put('invests', { ...i, price: r[i.id].price, change: r[i.id].change, priceAt: at }); n++; }
  const g = k => r[k] ? r[k].price : 0, h = k => r[k] ? r[k].change : 0;
  if (['_usd', '_ihsg', '_spx', '_btc'].some(k => r[k])) put('macro', { id: today(), usd: g('_usd'), ihsg: g('_ihsg'), ihsgPct: h('_ihsg'), spx: g('_spx'), spxPct: h('_spx'), ndx: g('_ndx'), ndxPct: h('_ndx'), btc: g('_btc'), btcPct: h('_btc'), gold: g('_gold'), goldPct: h('_gold'), at });
  return { ok: n, miss: inv.length - n };
}
