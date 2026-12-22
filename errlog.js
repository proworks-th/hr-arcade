/* Error reports: when the game breaks in someone's browser, note what broke so it can be fixed (read on stats.html).
   Loaded first, before every other script. Anonymous: message, file:line, screen, device and version. Never the nickname.
   A report waits in localStorage until it is sent, so a crash that stops the page from starting arrives on the next visit. */
const ErrLog = (() => {
  const KEY = 'errq', MAX = 5, seen = new Set();   // key without the hra_ prefix: it must not travel with cloud saves
  // not our bug, or nothing we could act on: extensions, muted autoplay, a resize warning, a dropped connection
  const SKIP = /^Script error\.?$|ResizeObserver loop|-extension:|NotAllowedError|AbortError|Failed to fetch$|NetworkError|Load failed$|client is offline/i;
  const read = () => { try { const q = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(q) ? q : []; } catch (e) { return []; } };
  const write = q => { try { q.length ? localStorage.setItem(KEY, JSON.stringify(q.slice(-10))) : localStorage.removeItem(KEY); } catch (e) {} };
  const ls = k => { try { return JSON.parse(localStorage.getItem('hra_' + k)) || ''; } catch (e) { return ''; } };
  const get = f => { try { return f(); } catch (e) { return ''; } };   // the page may be only half loaded
  const short = u => String(u || '').replace(/[?#][^:]*/g, '').split('/').slice(-1)[0].replace(/^(?=:|$)/, 'index.html');   // file name only, no ?query
  const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
  const browser = () => { const u = navigator.userAgent, os = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : '?';
    return `${/Line\//.test(u) ? 'LINE' : /FBA[NV]/.test(u) ? 'Facebook' : /Edg/.test(u) ? 'Edge' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : '?'} · ${os}`; };
  function add(msg, at) {
    msg = String(msg || 'unknown').slice(0, 300); at = String(at || '');
    if (SKIP.test(msg) || /-extension:/.test(at) || navigator.onLine === false) return;
    const nm = String(ls('name')).trim(); if (nm.length > 1) msg = msg.split(nm).join('…');
    msg = msg.replace(/https?:\/\/\S+/g, short).slice(0, 160); at = at.slice(0, 80);
    const id = hash(msg + at); if (seen.has(id) || seen.size >= MAX) return; seen.add(id);
    write([...read(), { id, m: msg, f: at, b: browser(), v: String(get(() => NEWS[0].id)), s: String(get(() => current ? current.g.id : 'hub')) || 'start' }]);
    clearTimeout(add.t); add.t = setTimeout(send, 1500);
  }
  // our own first line of the stack is the most useful place to look
  const place = e => { const m = /((?:https?:)[^\s()]+:\d+:\d+)/.exec(e && e.stack || ''); return m ? (/-extension:/.test(e.stack) ? 'x-extension:' : short(m[1])) : ''; };
  let busy = false;
  async function send() {
    if (busy || !read().length) return; if (!window.__TEST__ && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;   // never report a developer's own machine
    busy = true;
    try { const O = await loadOnline(), q = read(); let aid = ls('aid') || 'x';
      for (const r of q) { await O.errAdd(r, aid); write(read().filter(x => x.id !== r.id)); } } catch (e) {} finally { busy = false; }   // offline or not started: kept for the next visit
  }
  addEventListener('error', e => {
    if (e.target && e.target !== window) { if (e.target.tagName === 'SCRIPT') add('script did not load', short(e.target.src)); return; }
    add(e.message, e.filename ? /-extension:/.test(e.filename) ? 'x-extension:' : `${short(e.filename)}:${e.lineno}:${e.colno}` : place(e.error));
  }, true);
  addEventListener('unhandledrejection', e => { const r = e.reason; add(r && (r.name && r.message != null ? `${r.name}: ${r.message}` : r.message) || r, place(r)); });
  addEventListener('load', () => setTimeout(send, 4000));
  return { add, send, read };
})();
