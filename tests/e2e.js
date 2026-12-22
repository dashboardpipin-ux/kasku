// Jalankan: node tests/e2e.js <alur|light|dark> [folder-screenshot]  (butuh Playwright; ketiganya bisa berjalan bersamaan)
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const part = process.argv[2] || 'alur', out = process.argv[3], root = path.join(__dirname, '../docs'), G = require('./fake-google')();
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (f === '/') f = '/index.html'; fs.readFile(root + f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': mime[f.split('.').pop()] || 'text/plain' }); r.end(b); }); }).listen(0);
(async () => {
  const URL_ = 'http://localhost:' + srv.address().port + '/', b = await chromium.launch(), errs = [], { defaultBrowserType, ...dev } = devices['iPhone 13'];
  const open = async (scheme = 'light') => { const c = await b.newContext({ ...dev, colorScheme: scheme, locale: 'id-ID', timezoneId: 'Asia/Jakarta' }); await c.route('https://script.google.com/**', r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: G.post(r.request().postData()) })); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(URL_); await p.waitForSelector('#view'); return p; };
  const shot = (p, n) => out && p.screenshot({ path: path.join(out, n + '.png') });
  const nav = async (p, r) => { await p.evaluate(r => { location.hash = '#/' + r; }, r); await p.waitForTimeout(120); };
  const act = (p, a, i = '') => p.locator(`[data-act="${a}"]${i}`).first().click();

  if (part === 'alur') {
  const p = await open(); await shot(p, '00-kosong');
  // akun + transaksi lewat keypad
  await act(p, 'newAcc'); await p.fill('#f-name', 'BCA'); await p.locator('#f-opening').pressSequentially('1500000'); assert.equal(await p.inputValue('#f-opening'), '1.500.000'); await p.click('#form .btn'); await p.waitForSelector('.ov', { state: 'detached' });
  await act(p, 'newTx'); for (const k of ['2', '5', '000', '+', '5', '000']) await act(p, 'key', `[data-arg="${k}"]`);
  assert.match(await p.textContent('#amt'), /30\.000/); await act(p, 'txCat', '[data-id="c-makan"]'); await p.fill('#x-note', '=SUM(A1) <b>kopi</b>'); await shot(p, '01-input');
  await p.setInputFiles('[data-files]', path.join(root, 'icons/icon-512.png')); await p.waitForTimeout(100); await p.click('#txb .btn'); await p.waitForSelector('.ov', { state: 'detached' });
  assert.match(await p.textContent('.big'), /1\.470\.000/); assert.equal(await p.locator('.row b').count(), 0);
  // sambungkan
  await nav(p, 'pengaturan'); await act(p, 'connect'); await p.fill('#f-url', 'https://script.google.com/macros/s/AB/exec'); await p.fill('#f-token', 'salah'); await p.click('#form .btn'); await p.waitForFunction(() => /Token salah/.test(document.querySelector('#toast').textContent));
  await p.fill('#f-token', G.P.TOKEN_SUAMI); await p.click('#form .btn'); await p.waitForSelector('.ov', { state: 'detached' }); await p.waitForTimeout(300);
  let tx = G.sheets['Transaksi'].d; assert.equal(tx.length, 2); assert.equal(tx[1][tx[0].indexOf('note')], '=SUM(A1) <b>kopi</b>'); assert.equal(tx[1][tx[0].indexOf('amount')], 30000); assert.equal(Object.keys(G.files).length, 1); assert.equal(G.sheets['Kategori'].d.length, 24);
  // perangkat kedua menarik semua data
  const q = await open('dark'); const link = async (x, tok) => { await nav(x, 'pengaturan'); await act(x, 'connect'); await x.fill('#f-url', 'https://script.google.com/macros/s/AB/exec'); await x.fill('#f-token', tok); await x.click('#form .btn'); await x.waitForSelector('.ov', { state: 'detached' }); await x.waitForTimeout(200); };
  await link(q, G.P.TOKEN_ISTRI); await nav(q, 'beranda'); assert.match(await q.textContent('.big'), /1\.470\.000/); assert.equal(G.sheets['Kategori'].d.length, 24);
  // ubah langsung di Sheet, lalu tarik
  const s = G.sheets['Transaksi'], h = s.d[0]; await new Promise(r => setTimeout(r, 5)); s.d[1][h.indexOf('amount')] = 50000; G.g.onEdit({ range: s.getRange(2, h.indexOf('amount') + 1) });
  await act(q, 'sync'); await q.waitForTimeout(300); assert.match(await q.textContent('.big'), /1\.450\.000/);
  // baris baru dari Sheet tanpa id, dan notifikasi dari Pintasan
  const nr = h.map(k => ({ type: 'income', amount: 100000, date: '2026-12-01', accountId: s.d[1][h.indexOf('accountId')] }[k] ?? '')); s.getRange(3, 1, 1, h.length).setValues([nr]); G.g.onEdit({ range: s.getRange(3, 2) });
  assert.equal(JSON.parse(G.post(JSON.stringify({ token: G.P.TOKEN_ISTRI, action: 'notif', text: 'BCA: Pembayaran QRIS Rp 45.000,00 di KOPI SUDUT' }))).ok, true); assert.equal(JSON.parse(G.post('{"action":"sync"}')).ok, false);
  await nav(p, 'beranda'); await act(p, 'sync'); await p.waitForTimeout(400); assert.match(await p.textContent('.big'), /1\.550\.000/);
  // siapa mencatat apa
  assert.equal(G.P.TOKEN, undefined); assert.equal(G.P.TOKEN_SUAMI, 'token-lama'); assert.notEqual(G.P.TOKEN_ISTRI, G.P.TOKEN_SUAMI);
  const col = (n, k) => G.sheets[n].d.slice(1).map(r => r[G.sheets[n].d[0].indexOf(k)]);
  assert.equal(col('Transaksi', 'createdBy')[0], 'suami'); assert.equal(col('Transaksi', 'updatedBy')[0], 'sheet'); assert.equal(col('Lampiran', 'createdBy')[0], 'suami'); assert.equal(col('Notifikasi', 'createdBy')[0], 'istri');
  await nav(q, 'beranda'); await act(q, 'newTx'); for (const k of ['7', '000']) await act(q, 'key', `[data-arg="${k}"]`); await act(q, 'key', '[data-arg="✓"]'); await q.waitForSelector('.ov', { state: 'detached' }); await act(q, 'sync'); await q.waitForTimeout(300);
  await act(p, 'sync'); await p.waitForTimeout(300); assert.equal(await p.locator('#view .who.istri').count(), 1); await shot(p, '03-berdua');
  // catatan istri terkunci di HP suami, juga bila aplikasinya diakali
  await p.locator('.row', { has: p.locator('.who.istri') }).click(); assert.match(await p.textContent('.sheet'), /hanya Istri yang bisa mengubahnya/); assert.equal(await p.locator('.sheet input, [data-act="txDel"]').count(), 0); await act(p, 'copyTx'); assert.match(await p.textContent('#amt'), /7\.000/); await act(p, 'closeSheet');
  const force = await p.evaluate(async () => { const t = list('tx').find(t => t.createdBy === 'istri'); put('tx', { ...t, amount: 1, createdBy: 'suami' }); del('tx', t.id); await sync(); const n = get('tx', t.id); return [n && n.amount, n && n.createdBy, dirty.size, SYNC.error]; }); assert.deepEqual(force, [7000, 'istri', 0, '']);
  const iTx = G.sheets['Transaksi'].d.find(r => r.includes(7000)); assert.ok(iTx);
  assert.match(G.post(JSON.stringify({ token: G.P.TOKEN_ISTRI, action: 'unfile', driveId: 'd0' })), /milik pasangan/); assert.equal(Object.keys(G.files).length, 1);
  // pembuatnya sendiri tetap bisa mengubah; data bersama bisa diubah siapa saja; catatan finansial terkunci
  await q.evaluate(async () => { put('tx', { ...list('tx').find(t => t.createdBy === 'istri'), note: 'diubah istri' }); put('accounts', { ...list('accounts')[0], note: 'dari istri' }); put('notes', { id: 'cat', title: 'Rahasia dapur', body: 'isi' }); await sync(); });
  assert.deepEqual(await p.evaluate(async () => { await sync(); return [list('tx').some(t => t.note === 'diubah istri'), list('accounts')[0].note]; }), [true, 'dari istri']);
  await nav(p, 'catatan'); await act(p, 'editNote'); assert.equal(await p.locator('#form fieldset:disabled').count(), 1); assert.equal(await p.locator('#form .btn').count(), 0); await p.waitForTimeout(250); await shot(p, '04-kunci'); await act(p, 'closeSheet'); await nav(p, 'beranda');
  await act(p, 'who', '[data-arg="istri"]'); assert.equal(await p.locator('#view .row .who').count(), 1); await nav(p, 'laporan'); assert.match(await p.textContent('#view'), /7\.000/); await act(p, 'who', '[data-arg=""]');
  await q.evaluate(async () => { del('tx', list('tx').find(t => t.note === 'diubah istri').id); await sync(); }); await p.evaluate(() => sync());
  for (const x of [p, q]) { await nav(x, 'checkin'); if (x === q) { await x.evaluate(() => sync()); assert.match(await x.textContent('#view'), /Suami sudah check-in/); } await act(x, 'mood'); await x.evaluate(() => sync()); } assert.equal(G.sheets['Check-in'].d.length, 3);
  await nav(p, 'notifikasi'); assert.match(await p.textContent('#view'), /45\.000/); await act(p, 'nTake'); await p.waitForSelector('#txb .btn'); await p.click('#txb .btn:not(.g)'); await p.waitForSelector('.ov', { state: 'detached' });
  await act(p, 'nPaste'); await p.fill('#f-text', 'halo'); await act(p, 'closeSheet');
  await nav(p, 'beranda'); assert.match(await p.textContent('.big'), /1\.505\.000/);
  // hapus + urungkan, sinkron hapus
  await act(p, 'editTx'); await act(p, 'txDel'); await act(p, 'undoTx'); await p.waitForTimeout(100); assert.match(await p.textContent('.big'), /1\.505\.000/);
  // asisten
  await nav(p, 'asisten'); await p.fill('#askin', 'bensin 50rb pakai BCA'); await p.press('#askin', 'Enter'); await act(p, 'aiSave'); await p.fill('#askin', 'berapa pengeluaran bulan ini?'); await p.press('#askin', 'Enter'); await p.waitForTimeout(100); assert.match(await p.textContent('.msgs'), /Pengeluaran Desember|Pengeluaran \w+ \d{4}: Rp/); await shot(p, '02-asisten');
  // utang, target, investasi
  await nav(p, 'utang'); await act(p, 'newDebt'); await p.fill('#f-person', 'Ani'); await p.locator('#f-amount').pressSequentially('200000'); await p.selectOption('#f-accountId', { index: 1 }); await p.click('#form .btn'); await p.waitForSelector('.ov', { state: 'detached' });
  await nav(p, 'kripto'); await act(p, 'newInv'); await p.fill('#f-symbol', 'btc'); await p.click('#form .btn'); await p.waitForSelector('#f-qty'); await p.locator('#f-qty').pressSequentially('0.0015'); assert.equal(await p.inputValue('#f-qty'), '0,0015'); await p.locator('#f-price').pressSequentially('1000000000'); await p.click('#form .btn'); await p.waitForSelector('.ov', { state: 'detached' });
  await act(p, 'prices'); await p.waitForTimeout(500); assert.match(await p.textContent('#view'), /2\.400\.000/); await nav(p, 'makro'); assert.match(await p.textContent('#view'), /Bitcoin/);
  // banyak data + tulis ulang massal
  const big = await p.evaluate(async () => { putAll('tx', Array.from({ length: 5000 }, (_, i) => ({ id: 'z' + i, amount: 1000, date: addDays(today(), -(i % 700)), accountId: list('accounts')[0].id, categoryId: 'c-makan', note: '-' + i }))); await sync(); putAll('tx', list('tx').filter(t => t.id[0] === 'z').slice(0, 100).map(t => ({ ...t, amount: 2000 }))); await sync(); const t = performance.now(); render(); return [dirty.size, SYNC.error, Math.round(performance.now() - t)]; });
  assert.deepEqual(big.slice(0, 2), [0, '']); assert.equal(s.d.length - 1 >= 5000, true); assert.equal(s.d.find(r => r[0] === 'z7')[h.indexOf('note')], '-7'); console.log('5.000 transaksi tersinkron, tampilan', big[2], 'ms');
  G.g.emailHarian();
  // offline: service worker
  await p.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready); await p.context().setOffline(true); await p.reload(); await p.waitForSelector('#view'); await p.context().setOffline(false);
  await p.context().close(); await q.context().close();
  errs.splice(0, errs.length, ...errs.filter(e => !/ERR_INTERNET|Failed to load/.test(e)));
  }
  // semua halaman dengan data contoh, terang & gelap, tanpa geser samping
  for (const mode of ['light', 'dark'].filter(m => m === part)) { const d = await open(mode); await act(d, 'demo'); await d.waitForTimeout(200); await d.waitForTimeout(3100);
    for (const r of ['beranda', 'cari', 'laporan', 'anggaran', 'menu', 'akun', 'akun/demo-bca', 'kalender', 'kategori', 'label', 'koreksi', 'lampiran', 'checkin', 'notifikasi', 'notifikasi/jatuh-tempo', 'tagihan', 'langganan', 'kartu', 'utang', 'pajak', 'garansi', 'simpanan', 'keinginan', 'catatan', 'saham', 'obligasi', 'kripto', 'aset', 'makro', 'pengaturan', 'bantuan']) { await nav(d, r); const w = await d.evaluate(() => { const v = document.querySelector('#view'); return [v.scrollWidth - v.clientWidth, document.documentElement.scrollWidth - innerWidth, /undefined|NaN|\[object/.test(v.textContent)]; }); assert.deepEqual(w, [0, 0, false], r + ' ' + w); await shot(d, mode + '-' + r.replace('/', '_')); }
    await nav(d, 'laporan'); for (const t of ['kategori', 'tren', 'lanjut']) { await act(d, 'repTab', `[data-arg="${t}"]`); await d.waitForTimeout(80); await shot(d, mode + '-laporan-' + t); } await act(d, 'repPer', '[data-arg="year"]'); for (const t of ['tren', 'ringkas']) await act(d, 'repTab', `[data-arg="${t}"]`); await d.waitForTimeout(80); await shot(d, mode + '-laporan-tahun');
    await nav(d, 'saham'); await act(d, 'inv'); await shot(d, mode + '-inv'); await act(d, 'closeSheet'); await nav(d, 'beranda'); await act(d, 'newTx'); await d.waitForTimeout(300); await shot(d, mode + '-tx');
    if (mode === 'dark') { await d.reload(); await d.waitForSelector('#view'); await nav(d, 'pengaturan'); await act(d, 'demoOff'); assert.equal(await d.evaluate(() => COLLS.some(c => [...S[c].keys()].some(isDemo)) || [...dirty.keys()].some(k => k.includes('demo-'))), false); } }
  assert.deepEqual(errs, []); console.log('uji ' + part + ' lulus'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
