// Jalankan: node tests/calc.test.js
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['util', 'db', 'calc'].map(f => fs.readFileSync(path.join(__dirname, '../docs/js', f + '.js'), 'utf8').replace("'use strict';", '')).join('\n');
const names = 'put,putAll,del,get,list,S,dirty,applyRemote,seed,normalize,balances,balOf,flows,totals,monthTotals,budgetStatus,goalSaved,debtLeft,holding,portfolio,assetValue,netWorth,nextDue,payBill,runAuto,cardInfo,dueItems,streak,taxCalc,duplicates,parseText,parseNotif,parseAmount,parseId,maskId,addMonths,addDays,today,html,setSetting,ym,diffDays';
const A = vm.runInNewContext(src + `;({${names}})`, { console, Intl });
const eq = (a, b, m) => assert.strictEqual(typeof a === 'number' ? Math.round(a * 1e6) / 1e6 : a, b, m);
let n = 0; const test = (name, f) => { for (const c in A.S) for (const id of [...A.S[c].keys()]) A.S[c].delete(id); A.dirty.clear(); A.put('labels', { id: 'x' }); f(); n++; console.log('ok', name); };

test('nominal', () => {
  for (const [s, v] of [['1.250.000', 1250000], ['Rp50.000,00', 50000], ['125,000.00', 125000], ['1,5jt', 1500000], ['25rb', 25000], ['25k', 25000], ['1.500', 1500], ['2 juta', 2000000], ['99,95', 99.95], ['1.234.567,89', 1234567.89]]) eq(A.parseAmount(s), v, s);
  eq(A.maskId('1250000'), '1.250.000'); eq(A.maskId('0,0025'), '0,0025'); eq(A.parseId('1.250.000,5'), 1250000.5);
});
test('tanggal', () => { eq(A.addMonths('2026-01-31', 1), '2026-02-28'); eq(A.addMonths('2026-02-28', 1, 31), '2026-03-31'); eq(A.addMonths('2026-12-15', 1), '2027-01-15'); eq(A.addMonths('2026-01-15', -1), '2025-12-15'); eq(A.addDays('2026-02-28', 1), '2026-03-01'); });
test('html aman', () => eq(String(A.html`<b>${'<img onerror=1>'}</b>${A.html`<i>${'"'}</i>`}`), '<b>&lt;img onerror=1&gt;</b><i>&quot;</i>'));
const acc = () => { A.seed(); A.put('accounts', { id: 'bca', name: 'BCA', opening: 1000 }); A.put('accounts', { id: 'gp', name: 'GoPay', opening: 0, type: 'ewallet' }); };
test('saldo, transfer, biaya, exclude', () => {
  acc(); A.putAll('tx', [{ id: '1', type: 'income', amount: 500, date: '2026-05-01', accountId: 'bca', categoryId: 'i-gaji' }, { id: '2', type: 'expense', amount: 200, date: '2026-05-02', accountId: 'bca', categoryId: 'c-makan' }, { id: '3', type: 'transfer', amount: 300, fee: 10, date: '2026-05-03', accountId: 'bca', toAccountId: 'gp' }, { id: '4', type: 'income', amount: 50, exclude: true, date: '2026-05-04', accountId: 'gp' }]);
  eq(A.balOf('bca'), 990); eq(A.balOf('gp'), 350); const t = A.monthTotals('2026-05'); eq(t.income, 500); eq(t.expense, 210);
  A.del('tx', '2'); eq(A.balOf('bca'), 1190);
});
test('anggaran', () => { acc(); A.put('tx', { id: '1', amount: 80, date: '2026-05-01', accountId: 'bca', categoryId: 'c-makan' }); A.put('budgets', { id: 'a', categoryId: 'c-makan', amount: 100 }); A.put('budgets', { id: 'b', categoryId: 'c-makan', amount: 160, month: '2026-05' }); const s = A.budgetStatus('2026-05'); eq(s.length, 1); eq(s[0].pct, 50); eq(A.budgetStatus('2026-06')[0].b.amount, 100); });
test('utang, tabungan, kekayaan bersih', () => {
  acc(); eq(A.netWorth().total, 1000);
  A.put('debts', { id: 'd', kind: 'utang', person: 'Ani', amount: 400 }); A.put('tx', { id: 'o', type: 'income', exclude: true, amount: 400, date: '2026-01-01', accountId: 'bca', refType: 'debt-open', refId: 'd' }); eq(A.netWorth().total, 1000);
  A.put('tx', { id: 'p', type: 'expense', exclude: true, amount: 150, date: '2026-01-02', accountId: 'bca', refType: 'debt-pay', refId: 'd' }); eq(A.debtLeft(A.get('debts', 'd')), 250); eq(A.netWorth().total, 1000);
  A.put('goals', { id: 'g', target: 500 }); A.put('tx', { id: 'q', type: 'expense', exclude: true, amount: 100, date: '2026-01-02', accountId: 'bca', refType: 'goal', refId: 'g' }); eq(A.goalSaved('g'), 100); eq(A.netWorth().total, 1000);
});
test('portofolio', () => {
  A.put('invests', { id: 'i', cls: 'idx', price: 120 }); A.putAll('trades', [{ id: '1', invId: 'i', side: 'buy', date: '2026-01-01', qty: 100, price: 100 }, { id: '2', invId: 'i', side: 'buy', date: '2026-01-02', qty: 100, price: 110 }, { id: '3', invId: 'i', side: 'sell', date: '2026-01-03', qty: 50, price: 125, fee: 5 }]);
  const h = A.holding(A.get('invests', 'i')); eq(h.qty, 150); eq(h.avg, 105); eq(h.realized, 995); eq(h.pl, 2250);
  A.put('invests', { id: 'b', cls: 'bond', price: 101 }); A.put('trades', { id: '4', invId: 'b', side: 'buy', date: '2026-01-01', qty: 1e7, price: 100 }); const b = A.holding(A.get('invests', 'b')); eq(b.value, 10100000); eq(b.avg, 100);
  A.setSetting('usdRate', 16000); A.put('invests', { id: 'u', cls: 'us', cur: 'USD', price: 10 }); A.put('trades', { id: '5', invId: 'u', side: 'buy', date: '2026-01-01', qty: 2, price: 8 }); eq(A.holding(A.get('invests', 'u')).valueIdr, 320000);
});
test('tagihan', () => {
  acc(); const t = A.today(); A.put('bills', { id: 'b', name: 'Wifi', amount: 300, accountId: 'bca', freq: 'monthly', nextDue: A.addMonths(t, -1), auto: true }); eq(A.runAuto(), 2); eq(A.runAuto(), 0); assert(A.get('bills', 'b').nextDue > t); eq(A.list('tx').length, 2);
  let b = { freq: 'monthly', nextDue: '2026-01-31' }; b = { ...b, day: 31, nextDue: A.nextDue(b) }; eq(b.nextDue, '2026-02-28'); eq(A.nextDue(b), '2026-03-31');
});
test('kartu kredit', () => {
  A.put('accounts', { id: 'k', type: 'card', limit: 1000, stDay: 20, dueDay: 5 });
  A.putAll('tx', [{ id: '1', amount: 300, date: '2026-05-10', accountId: 'k' }, { id: '2', amount: 100, date: '2026-05-25', accountId: 'k' }, { id: '3', type: 'transfer', amount: 120, date: '2026-05-28', toAccountId: 'k' }]);
  const c = A.cardInfo(A.get('accounts', 'k'), '2026-05-30'); eq(c.used, 280); eq(c.stmt, '2026-05-20'); eq(c.bill, 180); eq(c.due, '2026-06-05');
});
test('pajak', () => { // 120 jt, TK/0: 120 - 6 - 54 = 60 jt x 5% = 3 jt
  eq(A.taxCalc({ gross: 120e6 }).tax, 3e6); eq(A.taxCalc({ gross: 400e6 }).tax, 60e6 * .05 + 190e6 * .15 + 90e6 * .25); eq(A.taxCalc({ gross: 50e6 }).tax, 0); eq(A.taxCalc({ mode: 'umkm', gross: 700e6 }).tax, 1e6);
});
test('aset & streak', () => { eq(A.assetValue({ value: 100, valueDate: '2025-01-01', rate: -10 }, '2026-01-01'), 90); const t = A.today(); for (const d of [0, 1, 2, 5]) A.put('checkins', { id: A.addDays(t, -d) }); const s = A.streak(); eq(s.now, 3); eq(s.done, true); });
test('kalimat bebas', () => {
  acc(); let p = A.parseText('kopi 25rb pakai gopay kemarin'); eq(p.amount, 25000); eq(p.accountId, 'gp'); eq(p.categoryId, 'c-makan'); eq(p.date, A.addDays(A.today(), -1)); eq(p.note, 'Kopi');
  p = A.parseText('gaji masuk 8,5jt ke BCA'); eq(p.type, 'income'); eq(p.amount, 8500000); eq(p.categoryId, 'i-gaji'); eq(p.accountId, 'bca'); eq(A.parseText('halo apa kabar'), null); eq(A.parseText('bensin 50000').amount, 50000);
});
test('notifikasi bank', () => {
  acc(); let p = A.parseNotif('BCA: Pembayaran QRIS Rp 45.000,00 di KOPI KENANGAN pada 12/05'); eq(p.amount, 45000); eq(p.type, 'expense'); eq(p.accountId, 'bca'); eq(p.note, 'KOPI KENANGAN');
  p = A.parseNotif('Dana masuk IDR 1,250,000.00 dari BUDI'); eq(p.type, 'income'); eq(p.amount, 1250000);
});
test('sinkron: data terbaru menang', () => {
  A.put('notes', { id: 'n', title: 'lokal' }); const u = A.get('notes', 'n').updatedAt; A.applyRemote({ notes: [{ id: 'n', title: 'lama', updatedAt: u - 5 }] }); eq(A.get('notes', 'n').title, 'lokal'); eq(A.dirty.has('notes/n'), true);
  A.applyRemote({ notes: [{ id: 'n', title: 'baru', updatedAt: u + 5 }] }); eq(A.get('notes', 'n').title, 'baru'); eq(A.dirty.has('notes/n'), false);
  A.applyRemote({ notes: [{ id: 'n', title: 'baru', updatedAt: u + 9, deleted: 'TRUE' }] }); eq(A.get('notes', 'n'), undefined);
  const x = A.normalize('tx', { id: 5, amount: '1500', labels: '["a"]', exclude: 'FALSE', note: 123 }); eq(x.amount, 1500); eq(x.labels[0], 'a'); eq(x.exclude, false); eq(x.note, '123');
});
test('duplikat', () => { acc(); for (const id of ['1', '2']) A.put('tx', { id, amount: 5, date: '2026-01-01', accountId: 'bca' }); eq(A.duplicates().length, 1); });
console.log(n + ' kelompok uji lulus');
