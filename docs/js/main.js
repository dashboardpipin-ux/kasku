'use strict';
/* Mulai aplikasi */
window.addEventListener('error', e => { window.lastErr = e.message + ' @' + e.lineno; });
window.addEventListener('unhandledrejection', e => { window.lastErr = String(e.reason && e.reason.message || e.reason); });
(async () => {
  try { await openDb(); } catch (e) { console.error(e); setTimeout(() => toast('Penyimpanan HP tidak bisa dibuka. Matikan mode privat Safari.'), 500); }
  CFG = await kvGet('cfg') || null; SYNC.last = await kvGet('lastSync') || 0; ME = CFG && CFG.me || await kvGet('me') || ''; HIDE = !!await kvGet('hide');
  const th = await kvGet('theme'); if (th) document.documentElement.dataset.theme = th;
  seed(); runAuto(); render(); sync();
  window.addEventListener('hashchange', () => { UI.max = 0; closeSheet(true); render(); });
  window.addEventListener('online', () => sync());
  setInterval(() => { if (document.visibilityState === 'visible' && !sheets.length) sync(); }, 60000); // ambil catatan pasangan
  let day = today();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (day !== today()) { day = today(); UI.month = ym(day); UI.day = ''; VER++; render(); } runAuto(); sync(); } });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
})();
