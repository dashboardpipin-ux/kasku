'use strict';
/* Penyimpanan: semua data ada di HP (IndexedDB), lalu disinkronkan ke Google Sheet */
const SCHEMA = {
  tx: { type: 'expense', amount: 0, date: '', time: '', accountId: '', toAccountId: '', fee: 0, categoryId: '', note: '', labels: [], exclude: false, refType: '', refId: '', createdAt: 0 },
  accounts: { name: '', type: 'bank', opening: 0, icon: '🏦', limit: 0, stDay: 0, dueDay: 0, inNet: true, owner: '', archived: false, order: 0, note: '' },
  categories: { name: '', kind: 'expense', icon: '📦', slot: 0, order: 0, taxable: false },
  budgets: { categoryId: '', amount: 0, month: '' },
  goals: { name: '', icon: '🎯', target: 0, deadline: '', note: '' },
  debts: { kind: 'utang', person: '', amount: 0, date: '', due: '', accountId: '', note: '' },
  bills: { kind: 'bill', name: '', amount: 0, categoryId: '', accountId: '', freq: 'monthly', nextDue: '', day: 0, auto: false, active: true, trial: '', note: '' },
  warranties: { name: '', kind: 'garansi', buyDate: '', endDate: '', price: 0, store: '', serial: '', note: '' },
  notes: { title: '', body: '', pinned: false, date: '' },
  labels: { name: '' },
  wishes: { name: '', price: 0, priority: 'sedang', url: '', done: false, note: '' },
  assets: { name: '', type: 'kendaraan', buyPrice: 0, buyDate: '', value: 0, valueDate: '', rate: 0, note: '' },
  invests: { cls: 'idx', symbol: '', name: '', cur: 'IDR', price: 0, priceAt: '', change: 0, coupon: 0, maturity: '', note: '' },
  trades: { invId: '', side: 'buy', date: '', qty: 0, price: 0, fee: 0, amount: 0, accountId: '' },
  installments: { accountId: '', name: '', total: 0, tenor: 0, monthly: 0, start: '', paidBefore: 0 },
  checkins: { mood: '', note: '' },
  inbox: { text: '', source: '', at: '', status: 'new', txId: '' },
  attachments: { ref: '', name: '', mime: '', size: 0, driveId: '', url: '' },
  audit: { txId: '', action: '', at: '', before: '', after: '' },
  macro: { usd: 0, ihsg: 0, ihsgPct: 0, spx: 0, spxPct: 0, ndx: 0, ndxPct: 0, btc: 0, btcPct: 0, gold: 0, goldPct: 0, at: '' },
  settings: { value: '' }
};
const COLLS = Object.keys(SCHEMA);
const S = {}, dirty = new Map(); // dirty: "coll/id" -> updatedAt
let ME = ''; // pemakai HP ini: 'suami' atau 'istri', ditentukan oleh token
let VER = 0; const memoStore = new Map();
for (const c of COLLS) S[c] = new Map();
// Hasil hitungan disimpan sampai data berubah
const memo = (key, f) => { const h = memoStore.get(key); if (h && h.v === VER) return h.r; const r = f(); memoStore.set(key, { v: VER, r }); return r; };
const list = c => memo('list:' + c, () => [...S[c].values()].filter(r => !r.deleted));
const get = (c, id) => { const r = S[c].get(id); return r && !r.deleted ? r : undefined; };

function normalize(c, r) {
  const o = { id: String(r.id) };
  for (const [k, d] of Object.entries(SCHEMA[c])) {
    let v = r[k];
    if (v === undefined || v === null || v === '') v = Array.isArray(d) ? [] : d;
    else if (typeof d === 'number') { v = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.\-eE]/g, '')); if (!Number.isFinite(v)) v = d; }
    else if (typeof d === 'boolean') v = v === true || /^(true|ya|1)$/i.test(String(v));
    else if (Array.isArray(d)) { if (!Array.isArray(v)) { try { v = JSON.parse(v); } catch { v = String(v).split(',').map(x => x.trim()).filter(Boolean); } } if (!Array.isArray(v)) v = []; }
    else v = String(v);
    o[k] = v;
  }
  o.updatedAt = +r.updatedAt || 0; o.createdBy = String(r.createdBy || ''); o.updatedBy = String(r.updatedBy || '');
  o.deleted = r.deleted === true || /^(true|ya|1)$/i.test(String(r.deleted ?? ''));
  return o;
}

let idb = null;
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function openDb() {
  const r = indexedDB.open('kasku', 1);
  r.onupgradeneeded = () => { for (const s of ['rec', 'kv', 'blobs']) r.result.createObjectStore(s); };
  idb = await req(r);
  const rows = await req(idb.transaction('rec').objectStore('rec').getAll());
  for (const { c, r: rec, d } of rows) if (S[c]) { const n = normalize(c, rec); S[c].set(n.id, n); if (d) dirty.set(c + '/' + n.id, n.updatedAt); }
  VER++;
}
const store = (s, mode) => idb.transaction(s, mode).objectStore(s);
const kvGet = async k => idb ? req(store('kv').get(k)) : undefined;
const kvSet = async (k, v) => { if (idb) await req(store('kv', 'readwrite').put(v, k)); };
const blobGet = async k => idb ? req(store('blobs').get(k)) : undefined;
const blobSet = async (k, v) => { if (idb) await req(store('blobs', 'readwrite').put(v, k)); };
const blobDel = async k => { if (idb) await req(store('blobs', 'readwrite').delete(k)); };
const failSave = () => { if (typeof toast === 'function') toast('Gagal menyimpan di HP. Cek ruang penyimpanan.'); };
function persist(c, recs) {
  if (!idb) return;
  const t = idb.transaction('rec', 'readwrite'), st = t.objectStore('rec');
  for (const r of recs) st.put({ c, r, d: dirty.has(c + '/' + r.id) }, c + '/' + r.id);
  t.onerror = t.onabort = failSave;
}
const isDemo = id => String(id).startsWith('demo-');
let onChange = () => { };
function putAll(c, recs, stamp) {
  const out = recs.map(r => {
    const old = S[c].get(r.id) || {}, n = normalize(c, { ...old, ...r, id: r.id || uid() });
    // selalu lebih baru dari versi sebelumnya, walau jam HP mundur
    n.updatedAt = stamp || Math.max(Date.now(), (old.updatedAt || 0) + 1);
    if (!stamp) { n.createdBy = old.createdBy || r.createdBy || ME; n.updatedBy = ME || n.createdBy; }
    if (c === 'tx' && !n.createdAt) n.createdAt = n.updatedAt;
    S[c].set(n.id, n); if (!isDemo(n.id)) dirty.set(c + '/' + n.id, n.updatedAt);
    return n;
  });
  VER++; persist(c, out); onChange(); return out;
}
const put = (c, r) => putAll(c, [r])[0];
const del = (c, id) => { const r = S[c].get(id); if (r) put(c, { ...r, deleted: true }); };
const setting = (k, d = '') => { const r = get('settings', k); if (!r || r.value === '') return d; try { return JSON.parse(r.value); } catch { return r.value; } };
const setSetting = (k, v) => put('settings', { id: k, value: JSON.stringify(v) });

/* Terapkan perubahan dari Sheet: yang updatedAt-nya terbaru menang */
function applyRemote(ch) {
  let n = 0;
  for (const c of COLLS) {
    const recs = [];
    for (const r of ch[c] || []) {
      if (!r || !r.id) continue;
      const x = normalize(c, r), k = c + '/' + x.id, loc = S[c].get(x.id);
      if (loc && loc.updatedAt > x.updatedAt) continue;
      if (loc && dirty.has(k) && loc.updatedAt === x.updatedAt) dirty.delete(k);
      if (loc && JSON.stringify(loc) === JSON.stringify(x)) { recs.push(x); continue; }
      dirty.delete(k); S[c].set(x.id, x); recs.push(x); n++;
    }
    if (recs.length) persist(c, recs);
  }
  if (n) VER++;
  return n;
}

/* Kategori bawaan memakai id tetap agar tidak dobel saat dipakai di dua perangkat */
const SEED = [
  ['c-makan', 'Makan & Minum', 'expense', '🍜'], ['c-transport', 'Transportasi', 'expense', '🛵'], ['c-belanja', 'Belanja', 'expense', '🛍️'], ['c-dapur', 'Kebutuhan Rumah', 'expense', '🧺'],
  ['c-tagihan', 'Tagihan', 'expense', '💡'], ['c-hiburan', 'Hiburan', 'expense', '🎬'], ['c-sehat', 'Kesehatan', 'expense', '💊'], ['c-didik', 'Pendidikan', 'expense', '📚'],
  ['c-keluarga', 'Keluarga', 'expense', '👨‍👩‍👧'], ['c-langganan', 'Langganan', 'expense', '📺'], ['c-rumah', 'Tempat Tinggal', 'expense', '🏠'], ['c-rawat', 'Perawatan Diri', 'expense', '🧴'],
  ['c-donasi', 'Zakat & Donasi', 'expense', '🤲'], ['c-pajak', 'Pajak', 'expense', '🧾'], ['c-admin', 'Biaya Admin', 'expense', '🏧'], ['c-lain', 'Lainnya', 'expense', '📦'],
  ['i-gaji', 'Gaji', 'income', '💼', true], ['i-bonus', 'Bonus & THR', 'income', '🎁', true], ['i-usaha', 'Usaha', 'income', '🏪', true], ['i-lepas', 'Kerja Lepas', 'income', '💻', true],
  ['i-invest', 'Hasil Investasi', 'income', '📈'], ['i-hadiah', 'Hadiah', 'income', '🧧'], ['i-lain', 'Lainnya', 'income', '💰']
];
const PEOPLE = ['suami', 'istri'];
const personName = id => id === 'sheet' ? 'Google Sheet' : (setting('names', {})[id]) || { suami: 'Suami', istri: 'Istri' }[id] || '';
// Jenis catatan yang hanya bisa diubah pembuatnya. Apps Script menegakkan aturan yang sama.
const LOCKED_COLLS = ['tx', 'attachments', 'notes', 'debts', 'trades', 'checkins', 'audit'];
const canEdit = (c, r) => !ME || !r || !LOCKED_COLLS.includes(c) || !PEOPLE.includes(r.createdBy) || r.createdBy === ME;
const byWho = w => w ? f => (f.t || f).createdBy === w : undefined; // penyaring arus kas atau transaksi per orang
function seed() {
  if (S.categories.size) return;
  putAll('categories', SEED.map(([id, name, kind, icon, taxable], i) => ({ id, name, kind, icon, taxable: !!taxable, slot: i % 8, order: i })), 1);
}
