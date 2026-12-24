/* Live connection to the laptop: always the newest state, a shared clock, and actions that never throw. */
(function () {
  'use strict';
  const Net = { state: null, offset: 0, online: false, now: () => Date.now() + Net.offset };
  let es = null; let opts = null; let heard = 0; let hiddenAt = 0; let retry = null;

  function status(ok, code) { if (ok === Net.online && !code) return; Net.online = ok; document.documentElement.classList.toggle('offline', !ok); if (opts.onStatus) opts.onStatus(ok, code); }
  function open() {
    clearTimeout(retry); if (es) es.close(); heard = Date.now();
    es = new EventSource('/events?role=' + opts.role + (opts.token ? '&token=' + encodeURIComponent(opts.token()) : '') + (opts.pin ? '&pin=' + encodeURIComponent(opts.pin()) : ''));
    es.onmessage = (ev) => { heard = Date.now(); const s = JSON.parse(ev.data); Net.offset = s.now - Date.now(); Net.state = s; status(true); opts.onState(s); };
    es.addEventListener('ping', () => { heard = Date.now(); });
    es.onerror = () => { status(false); if (es.readyState === 2) retry = setTimeout(open, 1500); }; // refused outright: the browser won't retry by itself
  }
  Net.connect = (o) => {
    opts = o; open();
    setInterval(() => { if (Date.now() - heard > 25000) open(); }, 5000);
    // A phone that slept may hold a dead connection without knowing it.
    document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (Date.now() - hiddenAt > 2500) open(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) open(); }); window.addEventListener('online', open);
  };
  Net.reconnect = () => open();
  Net.close = () => { clearTimeout(retry); if (es) es.close(); };
  Net.post = async (url, data) => {
    const stop = new AbortController(); const t = setTimeout(() => stop.abort(), 7000);
    try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: stop.signal }); return { status: r.status, ok: r.ok, ...(await r.json()) }; } catch { return { ok: false, status: 0, error: 'No connection to the laptop. Check the Wi-Fi and tap again.' }; } finally { clearTimeout(t); }
  };
  window.Net = Net;
})();
