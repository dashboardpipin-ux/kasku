'use strict';
/* Halaman inti: transaksi, laporan, anggaran, akun, kategori, label, kalender */
const catOf = t => t.type === 'transfer' ? { name: 'Transfer', icon: '🔁' } : get('categories', t.categoryId) || { name: { goal: 'Simpanan', 'debt-open': 'Utang piutang', 'debt-pay': 'Utang piutang', trade: 'Investasi', adjust: 'Koreksi saldo' }[t.refType] || 'Tanpa kategori', icon: { goal: '🎯', 'debt-open': '🤝', 'debt-pay': '🤝', trade: '📈', adjust: '⚖️' }[t.refType] || '❔' };
const accName = id => (get('accounts', id) || S.accounts.get(id) || { name: 'Akun dihapus' }).name;
function txRow(t) {
  const c = catOf(t), files = memo('refs', () => new Set(list('attachments').map(a => a.ref))).has(t.id);
  return html`<button class="row" data-act="editTx" data-id="${t.id}"><span class="e">${c.icon}</span><span class="m"><span class="t">${t.note || c.name}</span><br><span class="s">${t.type === 'transfer' ? accName(t.accountId) + ' → ' + accName(t.toAccountId) : (t.note ? c.name + ' · ' : '') + accName(t.accountId)}${files && ' · 📎'}</span>${t.createdBy && html` ${who(t.createdBy)}`}${t.labels.length > 0 && html`<br>${t.labels.map(l => get('labels', l)).filter(Boolean).map(l => html`<span class="tag">${l.name}</span>`)}`}</span><span class="r b ${t.type === 'income' ? 'in' : t.type === 'expense' ? 'out' : ''}">${rp(t.amount)}</span></button>`;
}
const txSorted = () => memo('txs', () => [...list('tx')].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.time || '').localeCompare(a.time || '') || b.createdAt - a.createdAt));
function txDays(a) {
  return [...groupBy(a, t => t.date)].map(([d, l]) => { const v = totals(flows(d, d, f => l.includes(f.t))); return html`<div class="day"><b>${+d.slice(8)}</b><span class="dim sm">${d === today() ? 'Hari ini' : fDay(d)}, ${fMon(d)} ${d.slice(0, 4)}</span><span class="x">${v.income > 0 && html`<span class="in">${rp(v.income)}</span>`}${v.expense > 0 && html`<span class="out">${rp(v.expense)}</span>`}</span></div><div class="card" style="margin:0 12px">${l.map(txRow)}</div>`; });
}
const monthNav = () => html`<span class="month"><button class="tap" data-act="month" data-arg="-1" aria-label="Bulan sebelumnya">${ic('left')}</button><button data-act="monthNow">${fMonth(UI.month)}</button><button class="tap" data-act="month" data-arg="1" aria-label="Bulan berikutnya">${ic('right')}</button></span>`;
ACT.month = (_, n) => { UI.month = addYm(UI.month, +n); UI.max = 0; render(); };
ACT.monthNow = () => { UI.month = ym(today()); render(); };
ACT.hide = () => { HIDE = !HIDE; kvSet('hide', HIDE); render(); };
ACT.sync = () => CFG ? sync(true) : go('pengaturan');
ACT.more = () => { UI.max = (UI.max || 200) + 200; render(); };

PAGES.beranda = {
  view() {
    const m = UI.month, w = byWho(UI.who), t = totals(flows(...monthRange(m), w)), all = txSorted().filter(x => ym(x.date) === m && (!w || w(x))), s = streak(), due = dueItems(addDays(today(), -30), addDays(today(), 7)).filter(d => d.date >= today() || d.amount), inbox = list('inbox').filter(i => i.status === 'new').length, max = UI.max || 200;
    const over = budgetStatus(ym(today())).filter(b => b.pct >= 80);
    return html`<header class="hero">${GUILLOCHE}<div class="bar">${monthNav()}<span style="display:flex"><button class="tap" data-act="hide" aria-label="Sembunyikan nominal">${ic('eye')}</button><button class="tap" data-go="cari" aria-label="Cari transaksi">${ic('search')}</button><button class="tap" id="syncb" data-act="sync" aria-label="Sinkronkan">${ic('sync', SYNC.busy ? 'spin' : '')}</button></span></div>
    <button data-go="akun" style="text-align:left;display:block;padding:6px 0 0"><span class="lbl">Kekayaan bersih</span><div class="big num">${rp(netWorth().total)}</div></button>
    <div class="trio"><div><span>Pemasukan</span><b>${rpShort(t.income)}</b></div><div><span>Pengeluaran</span><b>${rpShort(t.expense)}</b></div><div><span>Selisih</span><b>${rpShort(t.net)}</b></div></div></header>
    ${!list('accounts').length ? empty('wallet', 'Mulai dari akun pertama Anda', 'Tambahkan rekening, dompet, atau e-wallet beserta saldonya. Setelah itu setiap transaksi langsung mengubah saldo.', 'newAcc', 'Tambah akun') : ''}
    ${!list('accounts').length && html`<p class="c"><button class="btn g mini" style="margin:0 auto" data-act="demo">Lihat dengan data contoh</button></p>`}
    ${list('accounts').length > 0 && m === ym(today()) && html`<div style="margin:12px 12px 0">${card(
      !s.done && row({ icon: 'flame', t: 'Check-in hari ini', s: s.now ? `Rentetan ${s.now} hari. Jangan sampai putus.` : 'Catat kebiasaan setiap hari', go: 'checkin' }),
      inbox > 0 && row({ icon: 'bell', t: inbox + ' notifikasi bank menunggu', s: 'Periksa lalu jadikan transaksi', go: 'notifikasi' }),
      due.length > 0 && row({ icon: 'cal', t: due[0].title, s: fDue(due[0].date) + (due.length > 1 ? ` · ${due.length - 1} jatuh tempo lain` : ''), r: due[0].amount ? rp(due[0].amount) : '', go: 'notifikasi/jatuh-tempo' }),
      over.length > 0 && row({ icon: 'target', t: `Anggaran ${over[0].b.categoryId ? (get('categories', over[0].b.categoryId) || {}).name : 'total'} sudah ${pct(over[0].pct, 0)}`, s: over[0].left >= 0 ? 'Sisa ' + rp(over[0].left) : 'Lewat ' + rp(-over[0].left), go: 'anggaran' }))}</div>`}
    ${list('accounts').length > 0 && usePeople() && html`<div style="margin-top:12px">${whoChips()}</div>`}${all.length ? txDays(all.slice(0, max)) : list('accounts').length > 0 && empty('list', `Belum ada transaksi${UI.who ? ' ' + personName(UI.who) : ''} di ` + fMonth(m), 'Tekan tombol + untuk mencatat yang pertama.')}
    ${all.length > max && html`<div class="sec"><button class="btn g" data-act="more">Tampilkan ${Math.min(200, all.length - max)} lagi</button></div>`}`;
  }
};

/* ---------- Editor transaksi ---------- */
const LOCKED = { trade: ['Transaksi ini dibuat dari portofolio. Ubah lewat halaman investasi.'], 'debt-open': ['Transaksi ini dibuat dari catatan utang piutang. Ubah lewat halaman tersebut.'] };
let T = null; // transaksi yang sedang diisi
const evalExp = e => { let r = 0; for (const x of e.match(/[+\-]?[^+\-]+/g) || []) { const p = x.replace(/^[+\-]/, '').split('×').map(n => parseFloat(n.replace(',', '.')) || 0); r += (x[0] === '-' ? -1 : 1) * p.reduce((a, b) => a * b, 1); } return Math.max(0, Math.round(r * 100) / 100); };
const fExp = e => e.replace(/\d+/g, (n, i) => e[i - 1] === ',' ? n : n.replace(/\B(?=(\d{3})+$)/g, '.'));
function editTx(v = {}, opt = {}) {
  if (!list('accounts').some(a => !a.archived)) { toast('Buat akun dulu'); return ACT.newAcc(); }
  const old = v.id && get('tx', v.id);
  if (old && LOCKED[old.refType]) return openSheet('Detail transaksi', html`${card(txRow(old))}<p class="note">${fDate(old.date)}. ${LOCKED[old.refType][0]}</p>`);
  if (old && !canEdit('tx', old)) {
    const s = openSheet('Detail transaksi', html`${lockNote(old)}${card(txRow(old))}<p class="note">${fDay(old.date)}, ${fDate(old.date)}${old.time && ' pukul ' + old.time}</p><div class="files" id="files"></div>${byLine(old)}<button class="btn g" style="margin-top:12px" data-act="copyTx" data-id="${old.id}">Salin jadi catatan saya</button>`);
    s.files = []; s.ref = old.id; s.lock = true; return paintFiles(s);
  }
  T = { type: 'expense', date: UI.month === ym(today()) || UI.route !== 'beranda' ? today() : UI.month + '-01', time: nowTime(), accountId: defAcc(), categoryId: '', note: '', labels: [], amount: 0, fee: 0, ...v, opt, old };
  T.labels = [...T.labels]; T.exp = T.amount ? String(T.amount).replace('.', ',') : ''; T.pad = !T.amount;
  const s = openSheet(old ? 'Ubah transaksi' : 'Transaksi baru', html`<form id="form"><div id="txb"></div></form>`, { foot: html`<div id="pad"></div>` });
  s.files = []; s.ref = T.id; s.submit = saveTx; s.onClose = () => { T = null; }; paintTx();
}
function keepTx() { const s = sheets.at(-1).el; for (const k of ['date', 'time', 'note', 'accountId', 'toAccountId']) { const e = s.querySelector('#x-' + k); if (e) T[k] = e.value; } const f = s.querySelector('#x-fee'); if (f) T.fee = parseId(f.value); const x = s.querySelector('#x-exclude'); if (x) T.exclude = x.checked; }
function paintTx() {
  const s = sheets.at(-1), lab = list('labels'), tr = T.type === 'transfer', sel = (k, o) => html`<select id="x-${k}">${o.map(([a, b]) => html`<option value="${a}" ${a === T[k] && raw('selected')}>${b}</option>`)}</select>`, accs = f => { const o = accOpts('', f); for (const id of [T.accountId, T.toAccountId]) if (id && !o.some(x => x[0] === id)) o.push([id, accName(id)]); return o; };
  $('#txb', s.el).innerHTML = html`${!T.refType && seg([['expense', 'Pengeluaran'], ['income', 'Pemasukan'], ['transfer', 'Transfer']], T.type, 'txType')}
  <button type="button" class="amtbox ${T.pad && 'on'}" data-act="padOn"><small id="exp">${/[+\-×]/.test(T.exp) ? fExp(T.exp) : ''}</small><b id="amt" class="${T.type === 'income' ? 'in' : T.type === 'expense' ? 'out' : ''}">Rp ${fExp(String(evalExp(T.exp)).replace('.', ','))}</b></button>
  ${!tr && (!T.refType || T.refType === 'bill') && html`<div class="cats">${list('categories').filter(c => c.kind === T.type).sort(by(c => c.order)).map(c => html`<button type="button" class="${c.id === T.categoryId && 'on'}" data-act="txCat" data-id="${c.id}"><i>${c.icon}</i>${c.name}</button>`)}<button type="button" data-act="newCat" data-arg="${T.type}"><i>➕</i>Baru</button></div>`}
  <div class="${tr && 'two'}" style="margin-top:12px"><label class="f"><span>${tr ? 'Dari akun' : 'Akun'}</span>${sel('accountId', accs())}</label>${tr && html`<label class="f"><span>Ke akun</span>${sel('toAccountId', [['', 'Pilih akun'], ...accs()])}</label>`}</div>
  <div class="two"><label class="f"><span>Tanggal</span><input type="date" id="x-date" value="${T.date}"></label><label class="f"><span>Jam</span><input type="time" id="x-time" value="${T.time}"></label></div>
  <label class="f"><span>Catatan</span><input id="x-note" value="${T.note}" placeholder="Misalnya: makan siang tim" autocomplete="off"></label>
  ${tr && html`<label class="f"><span>Biaya transfer</span><input id="x-fee" inputmode="decimal" data-mask value="${T.fee ? maskId(String(T.fee)) : ''}" placeholder="0"></label>`}
  <div class="f"><span>Label</span><div class="chips w">${lab.map(l => html`<button type="button" class="chip ${T.labels.includes(l.id) && 'on'}" data-act="txLabel" data-id="${l.id}">${l.name}</button>`)}<button type="button" class="chip" data-act="newLabel">+ Label</button></div></div>
  <div class="f"><span>Lampiran struk</span><div class="files" id="files"></div></div>
  ${!tr && !T.refType && html`<label class="sw"><span>Jangan hitung di laporan</span><input type="checkbox" id="x-exclude" ${T.exclude && raw('checked')}></label>`}
  ${byLine(T.old)}${T.old && html`<div class="btns"><button type="button" class="btn g" data-act="txCopy">Salin</button><button type="button" class="btn d" data-act="txDel">Hapus</button></div>`}${!T.pad && html`<button class="btn" style="margin-top:12px">Simpan</button>`}`;
  $('#pad', s.el).innerHTML = T.pad ? html`<div class="keys">${['7', '8', '9', '⌫', '4', '5', '6', '+', '1', '2', '3', '-', '000', '0', '×', '✓'].map(k => html`<button type="button" class="${'⌫+-×'.includes(k) ? 'op' : k === '✓' ? 'go' : ''}" data-act="key" data-arg="${k}" aria-label="${{ '⌫': 'Hapus angka', '✓': 'Simpan', '×': 'Kali', '+': 'Tambah', '-': 'Kurang' }[k] || k}">${k === '✓' ? 'Simpan' : k}</button>`)}</div>` : '';
  paintFiles(s);
}
ACT.key = (_, k) => {
  if (k === '✓') { $('#form', sheets.at(-1).el).requestSubmit(); return; }
  if (k === '⌫') T.exp = T.exp.slice(0, -1);
  else if ('+-×'.includes(k)) { if (T.exp) T.exp = T.exp.replace(/[+\-×]$/, '') + k; }
  else if (T.exp.replace(/.*[+\-×]/, '').length + k.length <= 13) { T.exp += k; T.exp = T.exp.replace(/(^|[+\-×])0+(?=\d)/g, '$1').replace(/(^|[+\-×])000$/, '$10'); }
  $('#amt').textContent = 'Rp ' + fExp(String(evalExp(T.exp)).replace('.', ',')); $('#exp').textContent = /[+\-×]/.test(T.exp) ? fExp(T.exp) : '';
};
document.addEventListener('focusin', e => { if (T && T.pad && e.target.matches('#x-note,#x-fee')) { $('#pad').innerHTML = ''; T.pad = false; $('.amtbox').classList.remove('on'); if (!$('#txb .btn:not(.g):not(.d)')) $('#txb').insertAdjacentHTML('beforeend', '<button class="btn" style="margin-top:12px">Simpan</button>'); } });
ACT.padOn = () => { keepTx(); T.pad = true; paintTx(); };
ACT.txType = (_, t) => { keepTx(); T.type = t; T.categoryId = ''; paintTx(); };
ACT.txCat = id => { keepTx(); T.categoryId = id; paintTx(); };
ACT.txLabel = id => { keepTx(); T.labels = T.labels.includes(id) ? T.labels.filter(x => x !== id) : [...T.labels, id]; paintTx(); };
ACT.txCopy = () => { keepTx(); const { id, old, opt, exp, pad, createdAt, createdBy, updatedBy, refType, refId, ...r } = T; closeSheet(); editTx({ ...r, date: today(), time: nowTime() }); };
ACT.copyTx = id => { const { type, amount, accountId, toAccountId, fee, categoryId, note, labels, exclude } = get('tx', id); closeSheet(); editTx({ type, amount, accountId, toAccountId, fee, categoryId, note, labels, exclude }); };
ACT.txDel = () => { const o = T.old; closeSheet(); removeTx(o); };
const logTx = (action, before, after) => put('audit', { id: uid(), txId: (after || before).id, action, at: today() + ' ' + nowTime(), before: before ? JSON.stringify(before) : '', after: after ? JSON.stringify(after) : '' });
function removeTx(o) { logTx('hapus', o); del('tx', o.id); toast('Transaksi dihapus', { label: 'Urungkan', act: 'undoTx', arg: o.id }); }
ACT.undoTx = (_, id) => { const r = S.tx.get(id); if (r) { put('tx', { ...r, deleted: false }); logTx('pulihkan', null, r); toast('Transaksi dikembalikan'); } };
async function saveTx() {
  keepTx(); const amount = evalExp(T.exp), { opt, old, exp, pad, ...r } = T;
  if (!amount) return toast('Isi nominalnya dulu');
  if (!isDate(r.date)) return toast('Tanggal belum benar');
  if (r.type === 'transfer') { if (!r.toAccountId || r.toAccountId === r.accountId) return toast('Pilih akun tujuan yang berbeda'); r.categoryId = ''; }
  else { r.toAccountId = ''; r.fee = 0; if (!r.categoryId && !r.refType) r.categoryId = (get('categories', r.type === 'income' ? 'i-lain' : 'c-lain') || list('categories').find(c => c.kind === r.type) || {}).id || ''; }
  const n = put('tx', { ...r, amount }); if (old) logTx('ubah', old, n);
  setSetting('lastAcc-' + ME, n.accountId); await saveFiles(sheets.at(-1), n.id); closeSheet(); if (opt.done) opt.done(n);
  const b = n.type === 'expense' && !n.exclude && budgetStatus(ym(n.date)).find(x => x.b.categoryId === n.categoryId && x.pct >= 80);
  toast(b ? `Tersimpan. Anggaran ${catOf(n).name} terpakai ${pct(b.pct, 0)}` : 'Tersimpan');
}
ACT.newTx = () => editTx(UI.route === 'akun' && UI.args[0] ? { accountId: UI.args[0] } : UI.route === 'kalender' && UI.day ? { date: UI.day } : {});
ACT.editTx = id => editTx(get('tx', id));

/* ---------- Pencarian ---------- */
let Q = { q: '', type: '', label: '', acc: '', who: '', from: '', to: '' };
const setQ = k => v => { Q[k] = v; UI.max = 0; render(); };
Object.assign(INPUT, { q: setQ('q'), qtype: setQ('type'), qlabel: setQ('label'), qacc: setQ('acc'), qwho: setQ('who'), qfrom: setQ('from'), qto: setQ('to') });
PAGES.cari = {
  title: 'Cari transaksi', view() {
    const q = Q.q.toLowerCase().trim(), n = parseAmount(q), max = UI.max || 200, sel = (id, k, o) => html`<select id="${id}" data-change="${id}" aria-label="${k}">${o.map(([a, b]) => html`<option value="${a}" ${a === Q[id.slice(1)] && raw('selected')}>${b}</option>`)}</select>`;
    const a = txSorted().filter(t => (!Q.type || t.type === Q.type) && (!Q.label || t.labels.includes(Q.label)) && (!Q.acc || t.accountId === Q.acc || t.toAccountId === Q.acc) && (!Q.who || t.createdBy === Q.who) && (!Q.from || t.date >= Q.from) && (!Q.to || t.date <= Q.to) && (!q || (t.note + ' ' + catOf(t).name + ' ' + accName(t.accountId)).toLowerCase().includes(q) || (n && t.amount === n)));
    return html`<div class="sec"><input id="q" data-input="q" type="search" value="${Q.q}" placeholder="Catatan, kategori, akun, atau nominal"><div class="two" style="margin-top:8px;gap:8px">${sel('qtype', 'Jenis', [['', 'Semua jenis'], ['expense', 'Pengeluaran'], ['income', 'Pemasukan'], ['transfer', 'Transfer']])}${sel('qacc', 'Akun', [['', 'Semua akun'], ...accOpts()])}${sel('qlabel', 'Label', [['', 'Semua label'], ...list('labels').map(l => [l.id, l.name])])}${sel('qwho', 'Dicatat oleh', [['', 'Semua orang'], ...PEOPLE.map(p => [p, personName(p)])])}<label class="f"><span>Dari</span><input id="qfrom" type="date" data-change="qfrom" value="${Q.from}"></label><label class="f"><span>Sampai</span><input id="qto" type="date" data-change="qto" value="${Q.to}"></label></div></div>
    <p class="note">${a.length} transaksi. Masuk ${rp(sum(a.filter(t => t.type === 'income'), t => t.amount))}, keluar ${rp(sum(a.filter(t => t.type === 'expense'), t => t.amount))}</p>${txDays(a.slice(0, max))}${a.length > max && html`<div class="sec"><button class="btn g" data-act="more">Tampilkan lagi</button></div>`}`;
  }
};

/* ---------- Laporan ---------- */
const slotVar = c => c && c.slot >= 0 ? '--s' + c.slot % 8 : '--so';
const repRange = () => UI.rp === 'year' ? [UI.month.slice(0, 4) + '-01-01', UI.month.slice(0, 4) + '-12-31'] : monthRange(UI.month);
ACT.repTab = (_, t) => { UI.tab = t; render(); }; ACT.repPer = (_, p) => { UI.rp = p; render(); }; ACT.repKind = (_, k) => { UI.kind = k; render(); };
ACT.repMove = (_, n) => { UI.month = addYm(UI.month, n * (UI.rp === 'year' ? 12 : 1)); render(); };
const rankBars = (a, total, act) => card(a.map(x => html`<button class="row" data-act="${act}" data-id="${x.id}"><span class="e">${x.icon}</span><span class="m"><span class="t">${x.c && html`<i class="sq" style="background:var(${x.c})"></i>`}${x.name}</span><div class="meter"><i style="width:${total ? x.v / total * 100 : 0}%;background:var(${x.c || '--s0'})"></i></div></span><span class="r"><span class="b">${rp(x.v)}</span><br><span class="s">${pct(total ? x.v / total * 100 : 0)}</span></span></button>`));
PAGES.laporan = {
  title: 'Laporan', view() {
    const [a, b] = repRange(), yr = UI.rp === 'year', W = byWho(UI.who), mt = m => totals(flows(...monthRange(m), W)), fl = flows(a, b, W), t = totals(fl), tab = UI.tab || 'ringkas', kind = UI.kind || 'expense';
    const prev = yr ? [String(+a.slice(0, 4) - 1) + '-01-01', String(+a.slice(0, 4) - 1) + '-12-31'] : monthRange(addYm(UI.month, -1)), pf = flows(...prev, W), pt = totals(pf), delta = (x, y) => y ? signed((x - y) / y * 100) : 'baru';
    const head = html`<div class="sec" style="margin-top:4px"><div class="bar" style="display:flex;justify-content:space-between;align-items:center"><span class="month" style="margin-left:-10px"><button class="tap" data-act="repMove" data-arg="-1" aria-label="Sebelumnya">${ic('left')}</button>${yr ? a.slice(0, 4) : fMonth(UI.month)}<button class="tap" data-act="repMove" data-arg="1" aria-label="Berikutnya">${ic('right')}</button></span><div style="width:136px;flex:none">${seg([['month', 'Bulan'], ['year', 'Tahun']], yr ? 'year' : 'month', 'repPer')}</div></div></div>${chips([['ringkas', 'Ringkasan'], ['kategori', 'Kategori'], ['tren', 'Tren'], ['lanjut', 'Lanjutan']], tab, 'repTab')}<div style="margin-top:8px">${whoChips()}</div>`;
    let body;
    const cats = byCategory(fl, kind), tot = kind === 'expense' ? t.expense : t.income, cn = c => get('categories', c.id) || { name: 'Tanpa kategori', icon: '❔', slot: -1 };
    if (tab === 'ringkas') {
      const M = yr ? Array.from({ length: 12 }, (_, i) => a.slice(0, 5) + p2(i + 1)) : Array.from({ length: 6 }, (_, i) => addYm(UI.month, i - 5));
      body = html`<div class="sec">${stats([['Pemasukan', rp(t.income), 'in'], ['Pengeluaran', rp(t.expense), 'out'], ['Selisih', rp(t.net), cls(t.net)], ['Rasio menabung', t.income ? pct(t.net / t.income * 100, 0) : '-']])}</div>
      ${sec('Pemasukan dan pengeluaran', card(html`<div class="pad">${barChart(M.map(m => { const x = mt(m); return { l: fMon(m).slice(0, yr ? 1 : 3), f: fMonth(m), v: [x.income, x.expense] }; }), [['Pemasukan', '--bin'], ['Pengeluaran', '--bout']])}</div>`))}
      ${sec('Dibanding ' + (yr ? 'tahun lalu' : 'bulan lalu'), card(row({ t: 'Pemasukan', s: 'Sebelumnya ' + rp(pt.income), r: delta(t.income, pt.income) }), row({ t: 'Pengeluaran', s: 'Sebelumnya ' + rp(pt.expense), r: delta(t.expense, pt.expense), rc: t.expense > pt.expense && pt.expense ? 'out' : '' })))}`;
    } else if (tab === 'kategori') {
      // warna mengikuti kategori; bila dua kategori teratas bentrok, yang kedua memakai warna bebas berikutnya
      const used = new Set(), top = cats.slice(0, 6).map(c => { let s = cn(c).slot; if (s < 0 || used.has(s)) s = [0, 1, 2, 3, 4, 5, 6, 7].find(k => !used.has(k)); used.add(s); return { ...c, c: '--s' + s }; }), rest = sum(cats.slice(6), c => c.amount);
      body = html`<div class="sec">${seg([['expense', 'Pengeluaran'], ['income', 'Pemasukan']], kind, 'repKind')}</div>${cats.length ? html`<div class="sec">${card(html`<div class="pad c">${donut([...top.map(c => ({ l: cn(c).name, v: c.amount, c: c.c })), { l: 'Kategori lain', v: rest, c: '--so' }], tot, 'Total')}</div>`)}</div><div class="sec">${rankBars(cats.map((c, i) => ({ id: c.id, name: cn(c).name, icon: cn(c).icon, v: c.amount, c: i < 6 ? top[i].c : '--so' })), tot, 'repCat')}</div>` : empty('chart', 'Belum ada data', 'Catat transaksi di periode ini untuk melihat pembagiannya.')}`;
    } else if (tab === 'tren') {
      const end = b < today() ? b : a > today() ? a : today(); let acc = 0; const days = [], m = new Map(byDay(fl)); if (!yr) for (let d = a; d <= end; d = addDays(d, 1)) { acc += m.get(d) || 0; days.push({ l: String(+d.slice(8)), f: fDate(d), v: acc }); }
      const NW = Array.from({ length: 12 }, (_, i) => addYm(UI.month, i - 11)), first = list('tx').reduce((x, y) => y.date < x ? y.date : x, today()), pts = NW.filter(x => x >= ym(first) && x <= ym(today())).map(x => ({ l: fMon(x), f: fMonth(x), v: sum(list('accounts').filter(q => q.inNet), q => balances(monthRange(x)[1]).get(q.id) || 0) }));
      body = html`${yr ? sec('Pengeluaran per bulan', card(html`<div class="pad">${barChart(Array.from({ length: 12 }, (_, i) => { const x = a.slice(0, 5) + p2(i + 1); return { l: fMon(x)[0], f: fMonth(x), v: [mt(x).expense] }; }), [['Pengeluaran', '--bout']])}</div>`)) : sec('Pengeluaran terkumpul bulan ini', card(html`<div class="pad">${lineChart(days, '--bout')}</div>`))}${sec('Total saldo akun', card(html`<div class="pad">${lineChart(pts)}</div>`))}`;
    } else {
      const ex = fl.filter(f => f.kind === 'expense'), nd = Math.max(1, diffDays(a, b < today() ? b : today()) + 1), full = diffDays(a, b) + 1, running = a <= today() && b >= today(), wd = [1, 2, 3, 4, 5, 6, 0].map(d => ({ l: HARI[d].slice(0, 3), f: HARI[d], v: [sum(ex.filter(f => D(f.date).getDay() === d), f => f.amount)] }));
      const lab = list('labels').map(l => ({ id: l.id, name: l.name, icon: '🏷️', v: sum(ex.filter(f => f.t.labels.includes(l.id)), f => f.amount) })).filter(x => x.v).sort((x, y) => y.v - x.v), ac = [...groupBy(ex, f => f.t.accountId)].map(([id, x]) => ({ id, name: accName(id), icon: (get('accounts', id) || {}).icon || '🏦', v: sum(x, f => f.amount) })).sort((x, y) => y.v - x.v);
      const ch = cats => new Map(cats.map(c => [c.id, c.amount])), now = ch(byCategory(fl, 'expense')), was = ch(byCategory(pf, 'expense')), mv = [...new Set([...now.keys(), ...was.keys()])].map(id => ({ id, d: (now.get(id) || 0) - (was.get(id) || 0) })).filter(x => x.d).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 5), big = ex.slice().sort((x, y) => y.amount - x.amount).slice(0, 5);
      const avg3 = sum([1, 2, 3], i => mt(addYm(ym(today()), -i)).expense) / 3, nw = netWorth();
      body = html`<div class="sec">${stats([['Rata-rata per hari', rp(t.expense / nd)], running && ['Perkiraan akhir periode', rp(t.expense / nd * full)], ['Jumlah transaksi', num(fl.length)], avg3 > 0 && ['Dana bertahan', (nw.cash / avg3).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' bulan']])}</div>
      ${sec('Pengeluaran per hari', card(html`<div class="pad">${barChart(wd, [['Pengeluaran', '--s0']])}</div>`))}
      ${usePeople() && !UI.who && sec('Per orang', rankBars([...PEOPLE, ''].map(p => ({ id: p, name: personName(p) || 'Tanpa nama', icon: { suami: '👨', istri: '👩' }[p] || '❔', v: sum(ex.filter(f => (PEOPLE.includes(f.t.createdBy) ? f.t.createdBy : '') === p), f => f.amount) })).filter(x => x.v), t.expense, 'repWho'))}
      ${mv.length > 0 && sec('Perubahan terbesar', card(mv.map(x => { const c = cn(x); return row({ icon: c.icon, t: c.name, s: x.d > 0 ? 'Naik dari periode lalu' : 'Turun dari periode lalu', r: (x.d > 0 ? '+' : '') + rp(x.d), rc: x.d > 0 ? 'out' : 'in', act: 'repCat', id: x.id }); })))}
      ${big.length > 0 && sec('Pengeluaran terbesar', card(big.map(f => txRow(f.t))))}${lab.length > 0 && sec('Per label', rankBars(lab, t.expense, 'repLabel'))}${ac.length > 0 && sec('Per akun', rankBars(ac, t.expense, 'repAcc'))}
      <div class="sec"><button class="btn g" data-act="csv">Unduh CSV periode ini</button></div>`;
    }
    return html`${head}${body}`;
  }
};
const byDay = fl => [...groupBy(fl.filter(f => f.kind === 'expense'), f => f.date)].map(([d, a]) => [d, sum(a, f => f.amount)]);
ACT.repCat = id => { const l = flows(...repRange(), f => f.categoryId === id && (!UI.who || f.t.createdBy === UI.who)), c = get('categories', id) || { name: 'Tanpa kategori' }; openSheet(c.name, html`<p class="b" style="margin-bottom:8px">${rp(sum(l, f => f.amount))} dari ${l.length} transaksi</p>${card(l.reverse().slice(0, 300).map(f => txRow(f.t)))}`); };
const toSearch = o => { const [from, to] = repRange(); Q = { q: '', type: 'expense', label: '', acc: '', who: UI.who || '', from, to, ...o }; go('cari'); };
ACT.repLabel = id => toSearch({ label: id }); ACT.repWho = id => id && toSearch({ who: id }); ACT.repAcc = id => toSearch({ acc: id });
function download(name, text, type) { const f = new File([text], name, { type }); if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] }).catch(() => { }); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
ACT.csv = () => { const [a, b] = repRange(), q = v => { v = String(v); if (/^[=+@-]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, rows = [['Tanggal', 'Jam', 'Jenis', 'Nominal', 'Biaya', 'Kategori', 'Akun', 'Ke akun', 'Catatan', 'Label', 'Dicatat oleh'], ...txSorted().filter(t => t.date >= a && t.date <= b).map(t => [t.date, t.time, { income: 'Pemasukan', expense: 'Pengeluaran', transfer: 'Transfer' }[t.type], t.amount, t.fee, catOf(t).name, accName(t.accountId), t.toAccountId ? accName(t.toAccountId) : '', t.note, t.labels.map(l => (get('labels', l) || {}).name || '').join(', '), personName(t.createdBy)])]; download(`kasku-${a}-${b}.csv`, '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv'); };

/* ---------- Anggaran ---------- */
PAGES.anggaran = {
  title: 'Anggaran', add: 'newBudget', view() {
    const m = UI.month, st = budgetStatus(m), left = m === ym(today()) ? daysIn(+m.slice(0, 4), +m.slice(5)) - +today().slice(8) + 1 : 0;
    return html`<div class="sec" style="margin-top:0">${monthNav()}</div>${st.length ? html`<div class="sec" style="margin-top:4px">${card(st.map(x => { const c = x.b.categoryId ? get('categories', x.b.categoryId) || { name: 'Kategori dihapus', icon: '❔' } : { name: 'Semua pengeluaran', icon: '💳' }; return row({ icon: c.icon, t: c.name, s: x.left >= 0 ? `Sisa ${rp(x.left)}${left ? ', ' + rp(x.left / left) + ' per hari' : ''}` : `Lewat ${rp(-x.left)}`, r: rp(x.spent), r2: 'dari ' + rp(x.b.amount), bar: x.pct, act: 'editBudget', id: x.b.id }); }))}</div><p class="note">Batang berubah kuning saat terpakai 80% dan merah saat lewat batas.</p>` : empty('target', 'Belum ada anggaran', 'Tentukan batas belanja per kategori. KasKu memberi tahu saat sudah terpakai 80%.', 'newBudget', 'Buat anggaran')}`;
  }
};
const budgetForm = (v = {}) => openForm({ title: v.id ? 'Ubah anggaran' : 'Anggaran baru', v, fields: [{ k: 'categoryId', l: 'Kategori', t: 'select', o: catOpts('expense', 'Semua pengeluaran') }, { k: 'amount', l: 'Batas per bulan', t: 'num', req: 1 }, { k: 'month', l: 'Berlaku', t: 'select', o: [['', 'Setiap bulan'], [UI.month, 'Hanya ' + fMonth(UI.month)], ...(v.month && v.month !== UI.month ? [[v.month, 'Hanya ' + fMonth(v.month)]] : [])] }], save: o => { if (list('budgets').some(b => b.id !== o.id && b.categoryId === o.categoryId && b.month === o.month)) { toast('Anggaran untuk kategori ini sudah ada'); return false; } return put('budgets', o); }, del: v.id && (() => del('budgets', v.id)) });
ACT.newBudget = () => budgetForm(); ACT.editBudget = id => budgetForm(get('budgets', id));

/* ---------- Akun ---------- */
const ATYPE = { cash: ['Tunai', '💵'], bank: ['Bank', '🏦'], ewallet: ['E-wallet', '📱'], saving: ['Tabungan & deposito', '🐷'], invest: ['Rekening investasi', '📈'], card: ['Kartu kredit', '💳'], paylater: ['Paylater', '🛒'] };
const accForm = (v = {}) => { const cr = isCredit(v); return openForm({ title: v.id ? 'Ubah akun' : cr ? 'Kartu atau paylater baru' : 'Akun baru', v: { type: 'bank', inNet: true, ...v, opening: cr ? Math.abs(v.opening || 0) : v.opening }, fields: [{ k: 'name', l: 'Nama', req: 1, ph: cr ? 'Misalnya: BCA Everyday' : 'Misalnya: BCA, GoPay, Dompet' }, { k: 'type', l: 'Jenis', t: 'select', o: Object.entries(ATYPE).filter(([k]) => cr === isCredit({ type: k }) || (!v.id && !v.type)).map(([k, x]) => [k, x[1] + ' ' + x[0]]) }, { k: 'opening', l: cr ? 'Tagihan berjalan saat ini' : 'Saldo awal', t: 'num', neg: !cr, hint: v.id ? 'Saldo sebelum transaksi pertama di KasKu. Untuk menyamakan saldo sekarang, pakai Koreksi.' : '' }, cr && { k: 'limit', l: 'Limit', t: 'num' }, cr && { k: 'stDay', l: 'Tanggal cetak tagihan (1–31)', t: 'num' }, cr && { k: 'dueDay', l: 'Tanggal jatuh tempo (1–31)', t: 'num' }, { k: 'owner', l: 'Milik', t: 'select', o: [['', 'Bersama'], ...PEOPLE.map(p => [p, personName(p)])] }, { k: 'inNet', l: 'Hitung di kekayaan bersih', t: 'bool' }, v.id && { k: 'archived', l: 'Arsipkan', hint: 'Disembunyikan dari pilihan, riwayat tetap ada', t: 'bool' }], save: o => { if (o.stDay > 31 || o.dueDay > 31) { toast('Tanggal harus 1 sampai 31'); return false; } if (isCredit(o)) o.opening = -Math.abs(o.opening); return put('accounts', { ...o, icon: ATYPE[o.type][1], order: v.id ? v.order : S.accounts.size }); }, del: v.id && (() => { if (list('tx').some(t => t.accountId === v.id || t.toAccountId === v.id)) { put('accounts', { ...v, archived: true }); toast('Akun punya transaksi, jadi diarsipkan'); } else del('accounts', v.id); }) }); };
ACT.newAcc = () => accForm(); ACT.newCard = () => accForm({ type: 'card' }); ACT.editAcc = id => accForm(get('accounts', id));
PAGES.akun = {
  title: id => id ? accName(id) : 'Akun', get add() { return UI_acc() ? '' : 'newAcc'; }, view(id) {
    if (id) {
      const a = get('accounts', id); if (!a) return empty('wallet', 'Akun tidak ditemukan', '');
      const l = txSorted().filter(t => t.accountId === id || t.toAccountId === id), max = UI.max || 200;
      return html`<div class="sec">${card(html`<div class="pad"><span class="dim sm">${isCredit(a) ? 'Terpakai' : 'Saldo'}</span><div class="big b num" style="font-size:30px">${rp(isCredit(a) ? -balOf(id) : balOf(id))}</div><div class="btns"><button class="btn g mini" data-act="adjust" data-id="${id}">Koreksi saldo</button><button class="btn g mini" data-act="transfer" data-id="${id}">Transfer</button><button class="btn g mini" data-act="editAcc" data-id="${id}">Ubah</button></div></div>`)}</div>${l.length ? txDays(l.slice(0, max)) : empty('list', 'Belum ada transaksi', 'Transaksi dari akun ini muncul di sini.')}${l.length > max && html`<div class="sec"><button class="btn g" data-act="more">Tampilkan lagi</button></div>`}`;
    }
    const w = netWorth(), g = groupBy(list('accounts').filter(a => !a.archived).sort(by(a => a.order)), a => a.type), arc = list('accounts').filter(a => a.archived);
    if (!list('accounts').length) return empty('wallet', 'Belum ada akun', 'Tambahkan rekening, dompet, atau e-wallet.', 'newAcc', 'Tambah akun');
    return html`<div class="sec">${stats([['Kekayaan bersih', rp(w.total)], ['Uang tersedia', rp(w.cash)], w.credit && ['Kartu & paylater', rp(w.credit), 'out'], w.goals && ['Simpanan', rp(w.goals)], w.invest && ['Investasi', rp(w.invest)], w.assets && ['Aset', rp(w.assets)], w.piutang && ['Piutang', rp(w.piutang)], w.utang && ['Utang', rp(w.utang), 'out']])}</div>
    ${Object.keys(ATYPE).filter(k => g.has(k)).map(k => sec(html`<span>${ATYPE[k][0]}</span><span class="num dim">${rp(sum(g.get(k), a => balOf(a.id)))}</span>`, card(g.get(k).map(a => row({ icon: a.icon, t: a.name, s: who(a.owner), r: rp(balOf(a.id)), rc: balOf(a.id) < 0 ? 'out' : '', go: 'akun/' + a.id })))))}${arc.length > 0 && sec('Diarsipkan', card(arc.map(a => row({ icon: a.icon, t: a.name, r: rp(balOf(a.id)), go: 'akun/' + a.id }))))}`;
  }
};
const UI_acc = () => (location.hash.slice(2).split('/')[1] || '') !== '';
ACT.transfer = id => editTx({ type: 'transfer', accountId: id });
ACT.adjust = id => { const a = get('accounts', id), cur = balOf(id), cr = isCredit(a); openForm({ title: 'Koreksi saldo ' + a.name, v: { real: Math.abs(cur) }, fields: [{ t: 'info', l: `Saldo di KasKu: ${rp(cur)}. Isi saldo sebenarnya, KasKu akan membuat transaksi koreksi sebesar selisihnya.` }, { k: 'real', l: cr ? 'Tagihan terpakai sebenarnya' : 'Saldo sebenarnya', t: 'num', neg: !cr }, { k: 'count', l: 'Hitung selisih di laporan', hint: 'Nyalakan bila selisihnya memang belanja yang lupa dicatat', t: 'bool' }], save: o => { const d = Math.round(((cr ? -o.real : o.real) - balOf(id)) * 100) / 100; if (!d) { toast('Saldo sudah sama'); return false; } const t = put('tx', { id: uid(), type: d > 0 ? 'income' : 'expense', amount: Math.abs(d), date: today(), time: nowTime(), accountId: id, note: 'Koreksi saldo', categoryId: o.count ? (d > 0 ? 'i-lain' : 'c-lain') : '', exclude: !o.count, refType: 'adjust' }); logTx('koreksi saldo', null, t); } }); };

/* ---------- Kategori & label ---------- */
PAGES.kategori = { title: 'Kategori', add: 'newCat', view: () => ['expense', 'income'].map(k => sec(k === 'expense' ? 'Pengeluaran' : 'Pemasukan', card(list('categories').filter(c => c.kind === k).sort(by(c => c.order)).map(c => row({ icon: c.icon, t: c.name, s: c.taxable ? 'Dihitung sebagai penghasilan kena pajak' : '', act: 'editCat', id: c.id }))))) };
const catForm = (v = {}) => openForm({ title: v.id ? 'Ubah kategori' : 'Kategori baru', v: { kind: 'expense', icon: '⭐', ...v }, fields: [{ k: 'name', l: 'Nama', req: 1 }, { k: 'icon', l: 'Ikon (emoji)', req: 1 }, !v.id && { k: 'kind', l: 'Jenis', t: 'select', o: [['expense', 'Pengeluaran'], ['income', 'Pemasukan']] }, (v.kind === 'income' || !v.id) && { k: 'taxable', l: 'Penghasilan kena pajak', hint: 'Hanya untuk pemasukan', t: 'bool' }], save: o => { const n = put('categories', { ...o, slot: v.id ? v.slot : S.categories.size % 8, order: v.id ? v.order : S.categories.size }); if (T && !v.id) { T.type = n.kind; T.categoryId = n.id; setTimeout(paintTx); } return n; }, del: v.id && (() => del('categories', v.id)), delText: 'Transaksi lama tetap ada, tetapi menjadi tanpa kategori.' });
ACT.newCat = (_, k) => { if (T) keepTx(); catForm(k ? { kind: k } : {}); }; ACT.editCat = id => catForm(get('categories', id));
PAGES.label = { title: 'Label', add: 'newLabel', view() { const l = list('labels'); return l.length ? html`<div class="sec">${card(l.map(x => { const t = list('tx').filter(t => t.labels.includes(x.id)); return row({ icon: 'tag', t: x.name, s: t.length + ' transaksi', r: rp(sum(t.filter(t => t.type === 'expense'), t => t.amount)), act: 'editLabel', id: x.id }); }))}</div>` : empty('tag', 'Belum ada label', 'Label mengelompokkan transaksi lintas kategori, misalnya "Liburan Bali" atau "Kantor".', 'newLabel', 'Buat label'); } };
const labelForm = (v = {}) => openForm({ title: v.id ? 'Ubah label' : 'Label baru', v, fields: [{ k: 'name', l: 'Nama label', req: 1 }], extra: v.id && html`<button type="button" class="btn g" style="margin-top:8px" data-act="labelTx" data-id="${v.id}">Lihat transaksinya</button>`, save: o => { const n = put('labels', o); if (T && !v.id) { T.labels.push(n.id); setTimeout(paintTx); } return n; }, del: v.id && (() => del('labels', v.id)) });
ACT.newLabel = () => { if (T) keepTx(); labelForm(); }; ACT.editLabel = id => labelForm(get('labels', id));
ACT.labelTx = id => { closeSheet(); Q = { q: '', type: '', label: id, acc: '', who: '', from: '', to: '' }; go('cari'); };

/* ---------- Kalender ---------- */
ACT.pickDay = (_, d) => { UI.day = d; render(); };
PAGES.kalender = {
  title: 'Kalender transaksi', view() {
    const m = UI.month, [a, b] = monthRange(m), g = groupBy(flows(a, b), f => f.date), due = groupBy(dueItems(a, b), d => d.date), pad = (D(a).getDay() + 6) % 7, t = monthTotals(m); if (!UI.day || ym(UI.day) !== m) UI.day = ym(today()) === m ? today() : a;
    const l = txSorted().filter(x => x.date === UI.day), dd = due.get(UI.day) || [];
    return html`<div class="sec" style="margin-top:0;display:flex;justify-content:space-between;align-items:center">${monthNav()}<span class="b num ${cls(t.net)}">${rpShort(t.net)}</span></div><div class="calg">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<div class="w">${HARI[d].slice(0, 3)}</div>`)}${Array.from({ length: pad }, () => html`<div></div>`)}${Array.from({ length: +b.slice(8) }, (_, i) => { const d = m + '-' + p2(i + 1), v = totals(g.get(d) || []); return html`<button class="${d === today() && 'now'} ${d === UI.day && 'sel'}" data-act="pickDay" data-arg="${d}"><b>${i + 1}</b>${v.income > 0 && html`<span class="in">${rpShort(v.income)}</span><br>`}${v.expense > 0 && html`<span class="out">${rpShort(v.expense)}</span><br>`}${due.has(d) && html`<span class="dot" title="Jatuh tempo"></span>`}</button>`; })}${Array.from({ length: (7 - (pad + +b.slice(8)) % 7) % 7 }, () => html`<div></div>`)}</div>
    <p class="note"><span class="dot"></span> Ada yang jatuh tempo</p>${sec(fDay(UI.day) + ', ' + fDate(UI.day), l.length || dd.length ? card(dd.map(x => row({ icon: x.icon, t: x.title, s: 'Jatuh tempo', r: x.amount ? rp(x.amount) : '', go: x.route })), l.map(txRow)) : html`<p class="dim">Tidak ada transaksi.</p>`)}`;
  }
};
