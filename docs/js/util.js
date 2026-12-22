'use strict';
/* Alat bantu: template HTML aman, format uang, tanggal, ikon */
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const raw = s => new Raw(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const part = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : (v === false || v == null) ? '' : esc(v);
// Semua nilai otomatis di-escape, kecuali hasil html`` lain atau raw()
const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + x + (i < v.length ? part(v[i]) : ''), ''));

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const sum = (a, f = x => x) => a.reduce((t, x) => t + (+f(x) || 0), 0);
const by = f => (a, b) => { const x = f(a), y = f(b); return x < y ? -1 : x > y ? 1 : 0; };
const groupBy = (a, f) => { const m = new Map(); for (const x of a) { const k = f(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return m; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const nfd = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 8 });
const num = n => nfd.format(+n || 0);
let HIDE = false;
const rp = n => HIDE ? 'Rp •••••' : (n < 0 && Math.round(n) !== 0 ? '-' : '') + 'Rp ' + nf.format(Math.abs(Math.round(+n || 0)));
const rpShort = n => {
  const a = Math.abs(n), s = n < 0 ? '-' : '', f = (x, u) => s + x.toLocaleString('id-ID', { maximumFractionDigits: x < 10 ? 1 : 0 }) + u;
  if (HIDE) return '•••';
  return a >= 1e12 ? f(a / 1e12, ' T') : a >= 1e9 ? f(a / 1e9, ' M') : a >= 1e6 ? f(a / 1e6, ' jt') : a >= 1e3 ? f(a / 1e3, ' rb') : s + nf.format(a);
};
const money = (n, cur) => cur === 'USD' ? (HIDE ? '$ •••' : (n < 0 ? '-' : '') + '$' + Math.abs(+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : rp(n);
const pct = (n, d = 1) => (Number.isFinite(n) ? n : 0).toLocaleString('id-ID', { maximumFractionDigits: d }) + '%';

/* Tanggal disimpan sebagai teks lokal YYYY-MM-DD, tanpa zona waktu */
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const today = () => iso(new Date());
const nowTime = () => { const d = new Date(); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const daysIn = (y, m) => new Date(y, m, 0).getDate(); // m: 1..12
// anchor = tanggal asal (mis. 31) supaya 31 Jan -> 28 Feb -> 31 Mar
const addMonths = (s, n, anchor) => {
  const [y, m, d] = s.split('-').map(Number), t = y * 12 + m - 1 + n, Y = Math.floor(t / 12), M = t % 12 + 1;
  return Y + '-' + p2(M) + '-' + p2(Math.min(anchor || d, daysIn(Y, M)));
};
const diffDays = (a, b) => Math.round((D(b) - D(a)) / 864e5); // b - a
const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '');
const ym = s => s.slice(0, 7);
const addYm = (m, n) => addMonths(m + '-01', n).slice(0, 7);
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const fMonth = m => BLN[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
const fMon = m => BLN[+m.slice(5, 7) - 1].slice(0, 3);
const fDate = s => isDate(s) ? +s.slice(8) + ' ' + fMon(s) + ' ' + s.slice(0, 4) : '-';
const fDay = s => HARI[D(s).getDay()];
const fDue = s => { const n = diffDays(today(), s); return n === 0 ? 'hari ini' : n === 1 ? 'besok' : n < 0 ? `lewat ${-n} hari` : n < 60 ? `${n} hari lagi` : fDate(s); };

/* "Rp1.250.000,50", "IDR 125,000.00", "1,5jt", "25rb", "25k" -> angka */
const parseAmount = s => {
  s = String(s ?? '').trim().toLowerCase();
  const m = s.match(/(\d[\d.,]*)\s*(rb|ribu|k|jt|juta|m|miliar|milyar)?(?![a-z])/);
  if (!m) return 0;
  let t = m[1].replace(/[.,]+$/, '');
  const mult = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6, m: 1e9, miliar: 1e9, milyar: 1e9 }[m[2]] || 1;
  const last = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  if (last >= 0) {
    const tail = t.length - last - 1, seps = t.match(/[.,]/g), mixed = new Set(seps).size > 1;
    // pemisah terakhir adalah desimal bila: ada satuan (1,5jt), dua jenis pemisah, atau ekornya bukan 3 digit
    const dec = mixed ? true : seps.length === 1 && (mult > 1 || tail !== 3);
    t = dec ? t.slice(0, last).replace(/[.,]/g, '') + '.' + t.slice(last + 1) : t.replace(/[.,]/g, '');
  }
  return Math.round(parseFloat(t) * mult * 1e8) / 1e8 || 0;
};
// Isian formulir: titik = ribuan, koma = desimal
const parseId = s => { const n = parseFloat(String(s ?? '').replace(/[^\d,\-]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const maskId = s => {
  const neg = /^\s*-/.test(s) ? '-' : ''; s = s.replace(/[^\d,]/g, '');
  const [a, ...b] = s.split(',');
  return neg + (a ? a.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, '.') : b.length ? '0' : '') + (b.length ? ',' + b.join('').slice(0, 8) : '');
};

const ICONS = {
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3', plus: 'M12 5v14M5 12h14',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v3M16 13.5h.01', card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  save: 'M12 3c3 0 5 2 5 2l-2 3H9L7 5s2-2 5-2zM9 8c-3 2-5 5-5 8 0 3 3 5 8 5s8-2 8-5c0-3-2-6-5-8', hand: 'M7 7h11l-3-3M17 17H6l3 3', clip: 'M20 11l-8 8a5 5 0 0 1-7-7l8-8a3.3 3.3 0 0 1 5 5l-8 8a1.6 1.6 0 0 1-2.500-2.300l7-7',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 2-10z', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  repeat: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  note: 'M5 3h10l4 4v14H5zM9 10h6M9 14h6', tax: 'M6 18L18 6M8 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  spark: 'M12 3l2 6 6 3-6 3-2 6-2-6-6-3 6-3z', heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', gold: 'M7 5h10l2 6H5zM3 13h8l2 6H1zM13 13h8l2 6H11z', coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 7.500h4a2.200 2.200 0 0 1 0 4.500h-4zM9.500 12h4.500a2.200 2.200 0 0 1 0 4.500H9.500zM11 6v1.500M11 16.500V18',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.400-1 .8-1 1.700M12 17h.01',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', sync: 'M20 11A8 8 0 0 0 6 6L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', check: 'M5 13l4 4L19 7', send: 'M4 12l16-8-6 16-3-6z', back: 'M20 12H5M11 5l-7 7 7 7', swap: 'M4 8h15l-4-4M20 16H5l4 4', sort: 'M7 4v16l-3-3M17 20V4l3 3', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'
};
const ic = (n, c = '') => raw(`<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.grid}"/></svg>`);
