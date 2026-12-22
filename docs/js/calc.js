'use strict';
/* Semua rumus keuangan. Tidak menyentuh tampilan sehingga bisa diuji terpisah. */
const isCredit = a => a && (a.type === 'card' || a.type === 'paylater');

function balances(upTo) { // Map akun -> saldo
  return memo('bal:' + (upTo || ''), () => {
    const b = new Map(list('accounts').map(a => [a.id, a.opening])), add = (id, n) => b.has(id) && b.set(id, b.get(id) + n);
    for (const t of list('tx')) {
      if (upTo && t.date > upTo) continue;
      if (t.type === 'income') add(t.accountId, t.amount);
      else if (t.type === 'expense') add(t.accountId, -t.amount);
      else { add(t.accountId, -t.amount - t.fee); add(t.toAccountId, t.amount); }
    }
    return b;
  });
}
const balOf = id => balances().get(id) || 0;

/* Arus kas untuk laporan: transfer & transaksi "exclude" tidak dihitung, biaya transfer dihitung */
function flows(from, to, filter) {
  const all = memo('flows', () => {
    const o = [];
    for (const t of list('tx')) {
      if (t.type === 'transfer') { if (t.fee > 0) o.push({ t, kind: 'expense', amount: t.fee, categoryId: 'c-admin', date: t.date }); }
      else if (!t.exclude) o.push({ t, kind: t.type, amount: t.amount, categoryId: t.categoryId, date: t.date });
    }
    return o.sort(by(x => x.date));
  });
  return all.filter(f => f.date >= from && f.date <= to && (!filter || filter(f)));
}
const totals = fl => { const income = sum(fl.filter(f => f.kind === 'income'), f => f.amount), expense = sum(fl.filter(f => f.kind === 'expense'), f => f.amount); return { income, expense, net: income - expense }; };
const monthRange = m => [m + '-01', m + '-' + p2(daysIn(+m.slice(0, 4), +m.slice(5, 7)))];
const monthTotals = m => memo('mt:' + m, () => totals(flows(...monthRange(m))));
const byCategory = (fl, kind) => [...groupBy(fl.filter(f => f.kind === kind), f => f.categoryId)].map(([id, a]) => ({ id, amount: sum(a, f => f.amount), n: a.length })).sort((a, b) => b.amount - a.amount);

/* Anggaran: anggaran khusus bulan tertentu mengalahkan anggaran tetap */
function budgetStatus(m) {
  const pick = new Map();
  for (const b of list('budgets')) if (!b.month || b.month === m) { const o = pick.get(b.categoryId); if (!o || b.month) pick.set(b.categoryId, b); }
  const cat = new Map(byCategory(flows(...monthRange(m)), 'expense').map(c => [c.id, c.amount]));
  return [...pick.values()].map(b => { const spent = b.categoryId ? cat.get(b.categoryId) || 0 : monthTotals(m).expense; return { b, spent, left: b.amount - spent, pct: b.amount ? spent / b.amount * 100 : 0 }; }).sort((a, b) => !a.b.categoryId ? -1 : !b.b.categoryId ? 1 : b.pct - a.pct);
}

const goalSaved = id => sum(list('tx').filter(t => t.refType === 'goal' && t.refId === id), t => t.type === 'expense' ? t.amount : -t.amount);
const debtPaid = id => sum(list('tx').filter(t => t.refType === 'debt-pay' && t.refId === id), t => t.amount);
const debtLeft = d => Math.max(0, d.amount - debtPaid(d.id));
const instPaid = i => Math.min(i.tenor, i.paidBefore + list('tx').filter(t => t.refType === 'inst' && t.refId === i.id).length);

const usdRate = () => +setting('usdRate', 16500) || 16500;
/* Portofolio dengan metode harga rata-rata. Obligasi: harga dalam % dari nominal. */
function holding(inv) {
  let qty = 0, cost = 0, realized = 0, income = 0;
  const f = inv.cls === 'bond' ? 0.01 : 1;
  for (const t of list('trades').filter(t => t.invId === inv.id).sort((a, b) => by(x => x.date)(a, b) || a.updatedAt - b.updatedAt)) {
    if (t.side === 'buy') { qty += t.qty; cost += t.qty * t.price * f + t.fee; }
    else if (t.side === 'sell') { const q = Math.min(t.qty, qty), c = qty ? cost * q / qty : 0; realized += q * t.price * f - t.fee - c; qty -= q; cost -= c; if (qty < 1e-9) qty = cost = 0; }
    else income += t.amount;
  }
  const fx = inv.cur === 'USD' ? usdRate() : 1, avg = qty ? cost / qty / f : 0, value = qty * (inv.price || avg) * f;
  return { inv, qty, cost, avg, value, realized, income, pl: value - cost, plPct: cost ? (value - cost) / cost * 100 : 0, fx, valueIdr: value * fx, costIdr: cost * fx };
}
const portfolio = () => memo('pf', () => list('invests').map(holding));
const tradeCash = (inv, t) => { const g = t.qty * t.price * (inv.cls === 'bond' ? 0.01 : 1); return (t.side === 'buy' ? g + t.fee : t.side === 'sell' ? g - t.fee : t.amount) * (inv.cur === 'USD' ? usdRate() : 1); };

/* Nilai aset berubah majemuk per tahun: rate negatif = penyusutan */
const assetValue = (a, at = today()) => Math.max(0, a.value * Math.pow(1 + clamp(a.rate, -99, 1000) / 100, Math.max(0, diffDays(a.valueDate || at, at)) / 365));

function netWorth() {
  return memo('nw', () => {
    const b = balances(), acc = list('accounts').filter(a => a.inNet), v = a => b.get(a.id) || 0;
    const r = { cash: sum(acc.filter(a => v(a) > 0), v), credit: sum(acc.filter(a => v(a) < 0), v), goals: sum(list('goals'), g => goalSaved(g.id)), invest: sum(portfolio(), h => h.valueIdr), assets: sum(list('assets'), a => assetValue(a)), piutang: sum(list('debts').filter(d => d.kind === 'piutang'), debtLeft), utang: -sum(list('debts').filter(d => d.kind === 'utang'), debtLeft) };
    r.total = sum(Object.values(r)); return r;
  });
}

const FREQ = { weekly: 'Mingguan', monthly: 'Bulanan', quarterly: '3 bulanan', yearly: 'Tahunan', once: 'Sekali' };
const nextDue = b => b.freq === 'weekly' ? addDays(b.nextDue, 7) : addMonths(b.nextDue, { monthly: 1, quarterly: 3, yearly: 12 }[b.freq] || 1, b.day || +b.nextDue.slice(8));
const perMonth = b => b.amount * ({ weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }[b.freq] || 0);
function payBill(b, o = {}) {
  const due = b.nextDue;
  // id tetap per jatuh tempo: dua perangkat tidak akan membuat pembayaran dobel
  const t = put('tx', { id: `bill-${b.id}-${due}`, deleted: false, type: 'expense', amount: o.amount ?? b.amount, date: o.date || today(), time: nowTime(), accountId: o.accountId || b.accountId, categoryId: b.categoryId || (b.kind === 'sub' ? 'c-langganan' : 'c-tagihan'), note: b.name, refType: 'bill', refId: b.id });
  put('bills', b.freq === 'once' ? { ...b, active: false } : { ...b, nextDue: nextDue(b), day: b.day || +due.slice(8) });
  return t;
}
function runAuto() { // tagihan otomatis yang jatuh tempo
  let n = 0;
  for (let b of list('bills')) for (let i = 0; i < 60 && b.auto && b.active && b.accountId && isDate(b.nextDue) && b.nextDue <= today(); i++) { payBill(b, { date: b.nextDue }); n++; b = get('bills', b.id); }
  return n;
}

/* Kartu kredit / paylater */
const dayInMonth = (m, d) => m + '-' + p2(Math.min(d, daysIn(+m.slice(0, 4), +m.slice(5, 7))));
function cardInfo(a, now = today()) {
  const used = Math.max(0, -balOf(a.id)); let stmt = null, bill = 0, due = '';
  if (a.stDay) {
    stmt = dayInMonth(ym(now), a.stDay); if (stmt > now) stmt = dayInMonth(addYm(ym(now), -1), a.stDay);
    const paid = sum(list('tx').filter(t => t.date > stmt && t.date <= now && ((t.type === 'transfer' && t.toAccountId === a.id) || (t.type === 'income' && t.accountId === a.id))), t => t.amount);
    bill = Math.max(0, -(balances(stmt).get(a.id) || 0) - paid);
    if (a.dueDay) { due = dayInMonth(ym(stmt), a.dueDay); if (due <= stmt) due = dayInMonth(addYm(ym(stmt), 1), a.dueDay); }
  } else if (a.dueDay) { bill = used; due = dayInMonth(ym(now), a.dueDay); if (due < now) due = dayInMonth(addYm(ym(now), 1), a.dueDay); }
  return { used, left: Math.max(0, a.limit - used), pct: a.limit ? used / a.limit * 100 : 0, stmt, bill, due };
}

/* Semua yang akan jatuh tempo, dipakai di beranda, kalender, dan pusat notifikasi */
function dueItems(from, to) {
  const o = [], add = (date, title, amount, route, icon) => isDate(date) && date >= from && date <= to && o.push({ date, title, amount, route, icon });
  for (const b of list('bills')) if (b.active) {
    let x = b; // tampilkan juga pengulangan di dalam rentang
    for (let i = 0; i < 60 && isDate(x.nextDue) && x.nextDue <= to; i++) { add(x.nextDue, b.name, b.amount, b.kind === 'sub' ? 'langganan' : 'tagihan', b.kind === 'sub' ? 'repeat' : 'bill'); if (b.freq === 'once') break; x = { ...x, day: x.day || +x.nextDue.slice(8), nextDue: nextDue(x) }; }
    if (b.trial) add(b.trial, 'Masa coba habis: ' + b.name, b.amount, 'langganan', 'repeat');
  }
  for (const a of list('accounts')) if (isCredit(a) && !a.archived) { const c = cardInfo(a); if (c.bill > 0) add(c.due, 'Tagihan ' + a.name, c.bill, 'kartu', 'card'); }
  for (const i of list('installments')) { const n = instPaid(i); if (n < i.tenor && isDate(i.start)) add(addMonths(i.start, n), `Cicilan ${i.name} (${n + 1}/${i.tenor})`, i.monthly, 'kartu', 'card'); }
  for (const d of list('debts')) if (debtLeft(d) > 0) add(d.due, (d.kind === 'utang' ? 'Bayar utang ke ' : 'Tagih piutang ') + d.person, debtLeft(d), 'utang', 'hand');
  for (const w of list('warranties')) add(w.endDate, (w.kind === 'garansi' ? 'Garansi habis: ' : 'Kedaluwarsa: ') + w.name, 0, 'garansi', 'shield');
  for (const h of portfolio()) if (h.inv.cls === 'bond' && h.qty) add(h.inv.maturity, 'Obligasi jatuh tempo: ' + (h.inv.name || h.inv.symbol), h.valueIdr, 'obligasi', 'gold');
  for (const g of list('goals')) if (goalSaved(g.id) < g.target) add(g.deadline, 'Target tabungan: ' + g.name, g.target - goalSaved(g.id), 'simpanan', 'save');
  for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) add(y + '-03-31', 'Batas lapor SPT Tahunan pribadi', 0, 'pajak', 'tax');
  return o.sort(by(x => x.date));
}

/* Check-in harian: rentetan hari berturut-turut */
const ciId = (d = today(), w = ME) => w ? d + '~' + w : d; // setiap orang check-in sendiri
function streak(now = today(), who = ME) {
  const days = new Set(list('checkins').map(c => c.id.replace(/^demo-/, '').split('~')).filter(x => !x[1] || !who || x[1] === who).map(x => x[0])); let d = days.has(now) ? now : addDays(now, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = ''; for (const x of [...days].sort()) { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  return { now: n, best, done: days.has(now), total: days.size, days };
}

/* PPh 21 orang pribadi: tarif Pasal 17 UU HPP dan PTKP PMK 101/2016 */
const PTKP = { 'TK/0': 54e6, 'TK/1': 58.5e6, 'TK/2': 63e6, 'TK/3': 67.5e6, 'K/0': 58.5e6, 'K/1': 63e6, 'K/2': 67.5e6, 'K/3': 72e6 };
const BRACKETS = [[60e6, .05], [190e6, .15], [250e6, .25], [4500e6, .30], [Infinity, .35]];
function taxCalc({ mode = 'karyawan', gross = 0, months = 12, ptkp = 'TK/0', pension = 0, zakat = 0, norma = 50, paid = 0 }) {
  if (mode === 'umkm') { const base = Math.max(0, gross - 500e6), tax = Math.round(base * .005); return { gross, base, tax, paid, due: tax - paid, rows: [{ base, rate: .005, tax }] }; }
  const cost = mode === 'karyawan' ? Math.min(gross * .05, 5e5 * clamp(months, 1, 12)) : gross * (1 - norma / 100);
  const net = Math.max(0, gross - cost - pension - zakat), free = PTKP[ptkp] || PTKP['TK/0'], pkp = Math.floor(Math.max(0, net - free) / 1000) * 1000;
  let rest = pkp, tax = 0; const rows = [];
  for (const [w, r] of BRACKETS) { if (rest <= 0) break; const b = Math.min(rest, w), t = b * r; rows.push({ base: b, rate: r, tax: t }); tax += t; rest -= b; }
  return { gross, cost, net, ptkp: free, pkp, tax, paid, due: tax - paid, rows, eff: gross ? tax / gross * 100 : 0 };
}

/* Kemungkinan transaksi dobel: nominal, tanggal, akun, dan jenis sama */
const duplicates = () => [...groupBy(list('tx').filter(t => !t.refType), t => [t.type, t.amount, t.date, t.accountId, t.toAccountId].join('|')).values()].filter(a => a.length > 1);

/* ---- Pembaca kalimat bebas dan notifikasi bank ---- */
const KEYWORDS = {
  'c-makan': 'makan|sarapan|siang|malam|kopi|ngopi|minum|bakso|nasi|ayam|mie|resto|warung|gofood|grabfood|shopeefood|jajan|snack|teh|kfc|mcd', 'c-transport': 'bensin|pertalite|pertamax|gojek|grab|goride|gocar|ojek|ojol|parkir|tol|kereta|krl|mrt|bus|taksi|pesawat|tiket pesawat|spbu|transport',
  'c-tagihan': 'listrik|pln|token|pdam|air pam|internet|wifi|indihome|pulsa|paket data|telkomsel|xl|bpjs', 'c-langganan': 'netflix|spotify|youtube|icloud|disney|langganan|premium|chatgpt|claude', 'c-dapur': 'sembako|beras|sayur|indomaret|alfamart|supermarket|pasar|galon|gas|sabun|minyak',
  'c-sehat': 'obat|dokter|apotek|rumah sakit|klinik|vitamin', 'c-didik': 'sekolah|kuliah|spp|buku|kursus|les', 'c-hiburan': 'bioskop|nonton|film|game|konser|liburan|hotel|steam', 'c-rumah': 'kos|kontrakan|sewa|kpr|renovasi', 'c-rawat': 'potong rambut|salon|skincare|barber|gym',
  'c-donasi': 'zakat|sedekah|infaq|infak|donasi|sumbangan', 'c-pajak': 'pajak|pbb|stnk', 'c-admin': 'biaya admin|admin bank', 'c-keluarga': 'ibu|bapak|anak|orang tua|adik|kakak|susu bayi|popok', 'c-belanja': 'belanja|beli|baju|sepatu|tokopedia|shopee|lazada|tiktok shop|celana|tas',
  'i-gaji': 'gaji|gajian|payroll|salary', 'i-bonus': 'bonus|thr', 'i-usaha': 'jualan|omzet|penjualan|laku', 'i-lepas': 'freelance|proyek|project|honor', 'i-invest': 'dividen|kupon|bunga|imbal hasil', 'i-hadiah': 'hadiah|angpao|kado|cashback'
};
const hasWord = (s, w) => new RegExp('(^|[^a-z0-9])(' + w + ')($|[^a-z0-9])').test(s);
const guessCat = (s, kind) => { const p = kind === 'income' ? 'i-' : 'c-'; for (const [id, w] of Object.entries(KEYWORDS)) if (id.startsWith(p) && hasWord(s, w) && get('categories', id)) return id; return get('categories', p + 'lain') ? p + 'lain' : (list('categories').find(c => c.kind === kind) || {}).id || ''; };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const guessAcc = s => (list('accounts').filter(a => !a.archived && a.name).sort((a, b) => b.name.length - a.name.length).find(a => hasWord(s, reEsc(a.name.toLowerCase()))) || {}).id;
const defAcc = () => { const l = setting('lastAcc-' + ME); return get('accounts', l) && !get('accounts', l).archived ? l : (list('accounts').filter(a => !a.archived).sort((a, b) => (b.owner === ME) - (a.owner === ME) || a.order - b.order)[0] || {}).id || ''; };

function parseText(text) { // "kopi 25rb pakai gopay kemarin"
  const s = text.toLowerCase(); let date = today(), t = s, m;
  if (/kemarin lusa/.test(s)) date = addDays(date, -2); else if (/kemarin|semalam/.test(s)) date = addDays(date, -1);
  else if ((m = s.match(/(?:tgl|tanggal)\s*(\d{1,2})(?!\d)/)) && +m[1] >= 1 && +m[1] <= 31) { date = dayInMonth(ym(date), +m[1]); if (date > today()) date = dayInMonth(addYm(ym(today()), -1), +m[1]); t = s.replace(m[0], ' '); }
  const am = t.match(/(?:rp\.?|idr)?\s*\d[\d.,]*\s*(?:rb|ribu|k|jt|juta|miliar|milyar)(?![a-z])/) || t.match(/(?:rp\.?|idr)\s*\d[\d.,]*/) || t.match(/(?:^|\s)\d[\d.,]{2,}(?=\s|$)/);
  if (!am) return null;
  const amount = parseAmount(am[0].replace(/rp\.?|idr/, '')); if (!amount) return null;
  const type = hasWord(s, 'gaji|gajian|terima|diterima|dapat|dapet|masuk|bonus|thr|dividen|pemasukan|cashback|jualan|honor') && !hasWord(s, 'bayar|beli|kirim') ? 'income' : 'expense';
  const accountId = guessAcc(s) || defAcc(), an = (get('accounts', accountId) || {}).name || '';
  let note = text.replace(new RegExp(reEsc(am[0].trim()), 'i'), ' ').replace(/\b(kemarin lusa|kemarin|semalam|hari ini|tadi|(tgl|tanggal)\s*\d{1,2})\b/gi, ' ');
  if (an) note = note.replace(new RegExp('\\b(pakai|pake|via|dari|ke|lewat|dengan)?\\s*' + reEsc(an) + '\\b', 'i'), ' ');
  note = note.replace(/\s+/g, ' ').trim();
  return { type, amount, date, time: nowTime(), accountId, categoryId: guessCat(s, type), note: note.charAt(0).toUpperCase() + note.slice(1) };
}
function parseNotif(text) { // SMS / notifikasi / email bank
  const s = text.toLowerCase(), m = s.match(/(?:rp\.?|idr)\s*(\d[\d.,]*)/); if (!m) return null;
  const amount = parseAmount(m[1]); if (!amount) return null;
  const type = hasWord(s, 'diterima|menerima|masuk|kredit|cr|dana masuk|top ?up berhasil|refund|cashback') && !hasWord(s, 'kartu kredit|pembayaran|pembelian|debit|db|transfer ke') ? 'income' : 'expense';
  const to = text.match(/(?:\bdi|\bke|\bkepada|\bdari|merchant)\s+([A-Z0-9][\w&.'\- ]{2,28})/);
  return { type, amount, date: today(), time: nowTime(), accountId: guessAcc(s) || defAcc(), categoryId: guessCat(s, type), note: to ? to[1].replace(/\s+(pada|tgl|tanggal|sebesar|senilai|rp|ref|via)\b.*$/i, '').trim() : text.slice(0, 40) };
}
