"""Visual verify harness for HR Arcade.

Serves the site locally, opens every screen at four viewports (phone first: iPhone 11, then 390 px narrow) in headless Chromium (test mode ?test=1, so
Firebase runs on in-memory mocks), runs the objective checks in verify/checks.js, and saves screenshots plus
report.json to verify/out/. Exit code 1 when any check fails.

    python verify/run.py                 # everything
    python verify/run.py --only hub,run  # some screens
    python verify/run.py --vp iphone11   # one viewport (iphone11, narrow, desktop, tablet; mobile = narrow)
See VERIFY.md for what each check means and the taste rubric.
"""
import argparse, functools, http.server, io, json, pathlib, socketserver, sys, threading, time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'verify' / 'out'
CHECKS = (ROOT / 'verify' / 'checks.js').read_text(encoding='utf-8')
PHONE_CHECKS = (ROOT / 'verify' / 'phone-checks.js').read_text(encoding='utf-8')
VIEWPORTS = {  # phone first (PRD phone-first 7.1): the iPhone 11 is the reference device and runs first
    'iphone11': dict(viewport={'width': 414, 'height': 896}, is_mobile=True, has_touch=True, device_scale_factor=2),
    'narrow': dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2),
    'desktop': dict(viewport={'width': 1366, 'height': 768}),
    'tablet': dict(viewport={'width': 768, 'height': 1024}, has_touch=True),
    # what players really see (PRD phone-game-scale 4.4): Safari / Chrome with their toolbars, a laptop and a 1080p
    # monitor in Chrome with its tabs and address bar
    'iphone-safari': dict(viewport={'width': 414, 'height': 715}, is_mobile=True, has_touch=True, device_scale_factor=2),
    'narrow-safari': dict(viewport={'width': 390, 'height': 664}, is_mobile=True, has_touch=True, device_scale_factor=2),
    'laptop': dict(viewport={'width': 1366, 'height': 657}),
    'monitor': dict(viewport={'width': 1920, 'height': 969}),
}
VP_ALIAS = {'mobile': 'narrow'}  # old name for the 390x844 case
PHONE_VPS = ('iphone11', 'narrow', 'iphone-safari', 'narrow-safari')
# frame games (g2view with a world): art scale per viewport, compared across games at the end
FRAMES = {}
FRAME_JS = '''() => { const f = window.__frame, g = document.querySelector('.g2f'); if (!f || !g) return null;
  const r = g.querySelector('canvas').getBoundingClientRect(), kids = [...g.children].filter(e => !e.classList.contains('overlay') && getComputedStyle(e).position !== 'absolute');
  return { fit: !!f.world.fit, k: f.L.k, w: f.L.W, h: f.L.H, wh: f.world.h, ch: r.height - 6, bottom: Math.max(...kids.map(e => e.getBoundingClientRect().bottom)), vh: innerHeight }; }'''
# phone checks (keys on touch, thumb-zone controls, zoom, 12 px text, 390 px scroll) are warnings until the
# phone-first game work lands; flip this to make every phone finding a failure
PHONE_STRICT = False
FPS_WARN, FPS_THROTTLE, FPS_MS = 55, 4, 5000  # simulated: CPU slowed 4x, warn (never fail) under 55 fps
FPS_JS = """ms => new Promise(done => { const dts = []; let last = 0; const t0 = performance.now();
  const tick = now => { if (last) dts.push(now - last); last = now;
    if (now - t0 < ms) return requestAnimationFrame(tick);
    const avg = dts.reduce((a, b) => a + b, 0) / Math.max(1, dts.length);
    done({ fps: Math.round(10000 / avg) / 10, worst: Math.round(Math.max(0, ...dts) * 10) / 10, frames: dts.length }); };
  requestAnimationFrame(tick); })"""


def measure_fps(page):
    """Average fps and worst frame (ms) over 5 s of requestAnimationFrame with the CPU slowed 4x."""
    cdp = page.context.new_cdp_session(page)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': FPS_THROTTLE})
    try:
        return page.evaluate(FPS_JS, FPS_MS)
    finally:
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
        cdp.detach()
# any of these in a request URL while in test mode = a real backend was hit -> fail
REAL_BACKENDS = ('firebasedatabase.app', 'firebaseio.com', 'gstatic.com/firebasejs', 'identitytoolkit')
# console errors we accept, with the reason
ALLOW_CONSOLE = [
    ('fonts.googleapis.com', 'web font may be blocked offline/CI; the page falls back to system fonts'),
    ('fonts.gstatic.com', 'web font files, same as above'),
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Server(socketserver.ThreadingTCPServer):
    request_queue_size = 128  # games load many small sprites at once; the default backlog of 5 refuses connections


def serve():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = Server(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{httpd.server_address[1]}'


def canvas_blank(page, selector):
    """True when the canvas screenshot is a single flat colour (nothing rendered)."""
    from PIL import Image
    png = page.locator(selector).first.screenshot()
    im = Image.open(io.BytesIO(png)).convert('RGB').resize((64, 40))
    px = im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()
    return len(set(px)) < 8


# ---------- screens: name -> steps(page, base, shot) ----------
def to_tower(page):
    """leave the village for ตึกออฟฟิศ the way a player does: the switch over the map (behind 🧭 on phones), or the tab"""
    if page.is_visible('#hub.vil-on .vil-nav [data-nav=more]'):
        page.click('.vil-nav [data-nav=more]')
    if page.is_visible('.vil-nav [data-nav=tower]'):
        try:
            page.click('.vil-nav [data-nav=tower]', timeout=4000)
        except Exception as e:
            info = page.evaluate('''() => { const r = document.querySelector('.vil-nav [data-nav=tower]').getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
              return [Math.round(r.x), Math.round(r.y), t ? t.tagName + '.' + t.className + ' ' + (t.textContent || '').slice(0, 40) : null] }''')
            raise AssertionError('ตึกออฟฟิศ switch not clickable: ' + json.dumps(info, ensure_ascii=False)) from e
    else:
        page.click('[data-view=tower]')


def hub(page, base, shot):
    page.goto(base + '/index.html?test=1')
    page.wait_for_function("window.__app && document.querySelector('#arcGo, .solo-grid .scard')", timeout=3000)
    page.wait_for_timeout(600)  # mock DB callbacks fill the online box / feed / champions
    page.click('#helpBtn')
    page.wait_for_selector('.overlay .help', timeout=2000)
    shot('hub-help')
    page.click('.overlay .help .btn.primary')
    shot('hub')  # last: its full-page capture resets touch emulation


def news(page, base, shot):
    """'มีอะไรใหม่' popup (every release adds an entry, see CLAUDE.md): it opens on entry, the newest entry is first
    and marked ใหม่, 3–7 lines, and โอเค closes it."""
    page.goto(base + '/index.html?test=1&news')
    page.wait_for_function("window.__app && typeof News !== 'undefined'", timeout=5000)
    page.wait_for_timeout(1200)   # a brand-new test player counts as having seen it (onboarding instead), so open it like the 📰 button does
    page.evaluate("document.querySelectorAll('.overlay').forEach(o => o.remove()); News.open()")
    page.wait_for_selector('.overlay .news', timeout=3000)
    page.wait_for_timeout(400)
    st = page.evaluate("(() => { const s = document.querySelector('.overlay .news section'); return { top: NEWS[0].id, latest: News.latest, n: NEWS[0].items.length, h: s && s.querySelector('h3').textContent, ids: NEWS.map(x => x.id) }; })()")
    bad = []
    if st['top'] != st['latest'] or 'ใหม่' not in (st['h'] or '') or not 3 <= st['n'] <= 7 or st['ids'] != sorted(st['ids'], reverse=True) or len(set(st['ids'])) != len(st['ids']):
        bad.append(['news popup', st])
    shot('news')
    page.click('.overlay .news .btn.primary')
    page.wait_for_function("!document.querySelector('.overlay .news')", timeout=2000)
    if bad:
        raise AssertionError(bad)


def solo(game, play_ms=1200):
    def run(page, base, shot):
        page.goto(base + '/index.html?test=1')
        page.wait_for_function('window.__app', timeout=3000)
        page.evaluate(f'__app.open({json.dumps(game)})')
        page.wait_for_selector('.overlay .btn.primary', timeout=3000)
        shot(f'{game}-intro')
        page.evaluate('__app.start()')
        page.wait_for_function("__app.state().started", timeout=3000)
        page.wait_for_timeout(play_ms)
        shot(f'{game}-play', running=True, frame=True)
    return run


def dungeon(page, base, shot):
    """Dungeon (13 Nov 2026): play, clear a floor, leave, then check the hub's results: ranked by deepest floor,
    pay = round(score / 20) with no x2 and no bricks, progress saved in prog.dgn, combat XP in prog.sk."""
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate('TIME_PAY.lo = TIME_PAY.hi = 0')  # score pay alone here; time pay has its own check below
    page.evaluate("store.set('name', 'ทดสอบ')")
    page.evaluate('__app.open("dungeon")')
    page.wait_for_selector('.overlay .btn.primary', timeout=3000)
    shot('dungeon-intro')
    page.evaluate('__app.start()')
    page.wait_for_function('window.__dgn && __dgn.state().mode === "play"', timeout=5000)
    page.wait_for_timeout(1500)
    page.evaluate('__dgn.god(true)')  # the 5 s frame-rate sample must not end the run (fainting leaves play mode)
    shot('dungeon-play', running=True)
    # floor chests must open by walking up to them with any build (15 Nov 2026: only a sword/axe swing opened them)
    page.evaluate("__dgn.god(true); const a = __dgn.state().arms; for (const k in a) delete a[k]; __dgn.give('dagger', 1)")
    for c in page.evaluate('__dgn.chests()'):
        n0 = len(page.evaluate('__dgn.chests()'))
        if any(page.evaluate(f"__dgn.toCell({c['cx'] + dx}, {c['cy'] + dy})") for dx, dy in ((0, 1), (-1, 0), (1, 0), (0, -1))):
            page.wait_for_timeout(400)
            if page.evaluate('__dgn.state().mode') == 'pick': page.evaluate('__dgn.pick(0)')
            if len(page.evaluate('__dgn.chests()')) >= n0: raise AssertionError(f"dungeon: chest at {c} didn't open with a dagger build")
    page.evaluate("__dgn.give('sword', 1)")
    page.evaluate('__dgn.god(true); __dgn.toMon()')
    page.wait_for_timeout(2500)
    for _ in range(6):
        if page.evaluate('__dgn.state().mode') == 'pick':
            page.evaluate('__dgn.pick(0)'); page.wait_for_timeout(250)
    page.evaluate('__dgn.openDoor(); __dgn.toExit()')
    page.wait_for_function('__dgn.state().depth === 2', timeout=5000)
    st = page.evaluate('__dgn.state()')
    page.evaluate("document.querySelector('.dgn-pick')?.remove()")
    if page.query_selector('.dgn-menu'): page.click('.dgn-menu')  # touch: the leave button lives in the เมนู sheet
    page.click('.dgn-hud .q')
    page.wait_for_selector('.overlay.res, .overlay .res', timeout=5000)
    shot('dungeon-result')
    res = page.evaluate("""() => { const p = Prog.get(), r = document.querySelector('.res');
      return { score: +r.querySelector('.score').textContent.replace(/\\D/g, ''), unit: r.querySelector('.muted').textContent,
        reward: r.querySelector('.reward b').textContent, bricks: /🧱/.test(r.querySelector('.reward').textContent),
        codex: !!(p.dgn && p.dgn.codex && p.dgn.codex.runs), cp: p.dgn && p.dgn.cp, sk: (p.sk && p.sk.xp && p.sk.xp.combat) || 0 }; }""")
    want = max(2, round(st['score'] / 20))
    errs = []
    if res['score'] != 2: errs.append(f"ranked number should be the deepest floor 2, got {res['score']}")
    if 'ชั้นลึกสุด' not in res['unit']: errs.append('unit should read ชั้นลึกสุด')
    if f'+{want} ' not in res['reward'] + ' ': errs.append(f"pay should be {want} (score {st['score']} / 20), got {res['reward']}")
    if res['bricks']: errs.append('the dungeon must not show or give bricks')
    if not res['codex']: errs.append('armoury record not saved in prog.dgn')
    if not res['sk']: errs.append('combat skill XP not saved in prog.sk')
    # time pay (9 Dec 2026): 10 active minutes pay ~1,000 (weak round; base min 2 → 1,040) to 1,500 (decent round); score pay wins when higher
    tp = page.evaluate('''() => { TIME_PAY.lo = 100; TIME_PAY.hi = 150;
      return [Prog.award('conga', 0, 1, 600).coins, Prog.award('conga', 300, 1, 600).coins, Prog.award('conga', 300, 1, 0).coins,
        Prog.award('conga', 0, 2, 600).coins, Prog.award('conga', 0, 1, 600).tp]; }''')
    if tp != [1040, 1500, 50, 2080, 10]: errs.append(f'time pay [weak 10 min, decent 10 min, no time, featured, minutes] should be [1040, 1500, 50, 2080, 10], got {tp}')
    if errs: raise AssertionError('dungeon: ' + '; '.join(errs))


def dungeon_leave(page, base, shot):
    """Dungeon, every way out (18 Nov 2026: a ~1,000,000-point run left through 🏠 paid nothing and never ranked).
    The run is banked after each cleared floor; 🏠 and the pause card ask first and end on the result screen;
    another screen opening mid-run pays in full; a killed tab is paid on the next visit and ranked."""
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate("store.set('name', 'ทดสอบ')")
    page.evaluate('TIME_PAY.lo = TIME_PAY.hi = 0')  # score pay alone here; time pay has its own check below
    errs = []
    coins = lambda: page.evaluate('Prog.get().coins')
    pend = lambda: page.evaluate("store.get('pend', null)")
    runs = lambda: page.evaluate('(Prog.get().dgn && Prog.get().dgn.codex && Prog.get().dgn.codex.runs) || 0')

    # CI (2 Dec 2026): this test timed out on GitHub's runner every run since 18 Nov but passes locally. Waits now
    # allow 15 s and a timeout names the step plus what the page was showing, so the CI log says where it stuck.
    STATE_JS = '''() => { const s = window.__dgn && __dgn.state(), o = document.querySelector('.overlay');
      return (s ? `mode=${s.mode} depth=${s.depth}` : 'no __dgn') + ' overlay=' + (o ? o.innerText.replace(/\\s+/g, ' ').slice(0, 60) : '-'); }'''
    def wait_js(js, step, timeout=15000):
        try: page.wait_for_function(js, timeout=timeout)
        except Exception: raise AssertionError(f'{step}: timed out after {timeout // 1000}s; {page.evaluate(STATE_JS)}') from None

    def new_run(step):
        page.evaluate('__app.open("dungeon")')
        page.wait_for_selector('.overlay .btn.primary', timeout=3000)
        page.evaluate('__app.start()')
        wait_js('window.__dgn && __dgn.state().mode === "play"', f'run {step} start')
        page.evaluate('__dgn.god(true); __dgn.openDoor()')  # clears B1: the run must be banked now
        page.wait_for_timeout(300)
        if page.evaluate('__dgn.state().mode') == 'pick': page.evaluate('__dgn.pick(0)'); page.wait_for_timeout(200)
        st = page.evaluate('__dgn.state()'); p = pend()
        if not p or p.get('g') != 'dungeon' or p.get('score') != st['depth'] or (p.get('stats') or {}).get('award') != st['score']:
            errs.append(f"floor clear didn't bank the run: pend={p}, state depth {st['depth']} score {st['score']}")
        return st

    def want(score): return max(2, round(score / 20))  # test scores stay under the soft cap's first band

    # the exit button players see: phones get the corner ออก (#gmExit, the top bar is hidden), PCs the top bar's 🏠
    def exit_btn(): return '#gmExit' if page.evaluate("getComputedStyle(document.querySelector('#gmExit')).display !== 'none'") else '#homeBtn'

    # 1) 🏠 asks first; เล่นต่อ goes back; ออกและรับรางวัล ends on the result screen and ranks the floor
    st = new_run(1)
    page.click(exit_btn())
    page.wait_for_selector('.dgn-leave', timeout=2000)
    shot('dungeon-leave-confirm')
    if page.evaluate('__dgn.state().mode') != 'menu': errs.append('the game must freeze while the leave question is open')
    page.click('.dgn-leave .go')
    page.wait_for_timeout(200)
    if page.query_selector('.dgn-leave') or page.evaluate('__dgn.state().mode') != 'play': errs.append('เล่นต่อ must close the question and resume')
    c0 = coins(); page.click(exit_btn()); page.wait_for_selector('.dgn-leave .q', timeout=2000); page.click('.dgn-leave .q')
    page.wait_for_selector('.overlay .res', timeout=5000)
    shot('dungeon-leave-result')
    got = coins() - c0
    if got != want(st['score']): errs.append(f"🏠 → leave paid {got}, want {want(st['score'])}")
    if pend(): errs.append('pend must be cleared once the run is paid')
    wait_js("document.querySelector('.res [data-a=rk]').textContent.includes('#')", 'run 1 rank on result')
    page.evaluate('__app.home()')

    # 2) another screen opened mid-run (goHome straight, no question): full pay, armoury run recorded, toast
    st = new_run(2); c0, r0 = coins(), runs()
    page.evaluate('__app.home()')
    page.wait_for_timeout(300)
    got = coins() - c0
    if got != want(st['score']): errs.append(f"leaving through another screen paid {got}, want {want(st['score'])}")
    if runs() != r0 + 1: errs.append('leaving through another screen must finish the run (armoury runs +1)')
    if 'บันทึกรอบ' not in (page.evaluate("[...document.querySelectorAll('#toast div')].map(t => t.textContent).join(' | ')") or ''):
        errs.append('leaving through another screen must say the run was saved')
    if pend(): errs.append('pend left behind after leaving through another screen')

    # 3) phone locked / app switched: banked at once; the pause card's home button asks first too
    st = new_run(3)
    page.evaluate("__dgn.give('sword', 1)")
    page.evaluate("""() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }""")
    page.wait_for_selector('#pauseOv', timeout=2000)
    p = pend()
    if not p or (p.get('stats') or {}).get('award') != page.evaluate('__dgn.state().score'): errs.append(f'hiding the tab must bank the run, pend={p}')
    page.click('#pauseOv .btn:not(.primary)')
    page.wait_for_selector('.dgn-leave', timeout=2000)
    if page.query_selector('#pauseOv'): errs.append('the pause card must close when the leave question opens')
    page.click('.dgn-leave .go')

    # 4) the tab is killed (reload with the run still banked): paid on the next visit and ranked
    banked = pend(); c0 = coins()
    page.reload()
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate('TIME_PAY.lo = TIME_PAY.hi = 0')  # score pay alone here; time pay has its own check below
    wait_js("store.get('pend', null) === null", 'killed tab paid on next visit')
    got = coins() - c0
    if not banked or got != want(banked['stats']['award']): errs.append(f"killed tab: paid {got} for banked {banked}")
    rows = page.evaluate("loadRank().then(R => R.board('dungeon', 'd'))")
    if not any(r.get('n') == 'ทดสอบ' and r.get('s', 0) >= 1 for r in rows): errs.append(f'killed tab: floor not ranked, board={rows}')
    if errs: raise AssertionError('dungeon leave: ' + '; '.join(errs))


def party2d(page, base, shot):
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate("localStorage.setItem('hra_name', JSON.stringify('ทดสอบ'))")
    page.evaluate('__app.open("party")')
    page.wait_for_selector('[data-k=go]', timeout=5000)
    shot('party-join')
    page.click('[data-k=go]')
    page.wait_for_selector('.pt-stage canvas', timeout=5000)
    page.wait_for_timeout(800)
    if canvas_blank(page, '.pt-stage canvas'):
        raise AssertionError('party lobby canvas is blank')
    shot('party-lobby')


def party3d(page, base, shot):
    page.goto(base + '/party3d.html?test=1')
    page.wait_for_selector('#loading', state='detached', timeout=20000)  # three.js + GLB models
    page.wait_for_selector('.overlay [data-go]', timeout=5000)
    shot('party3d-join')
    page.click('.overlay [data-go]')
    page.wait_for_timeout(2500)
    if canvas_blank(page, '#stage canvas'):
        raise AssertionError('3D room canvas is blank (WebGL)')
    shot('party3d-room')


def office(page, base, shot):
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate("localStorage.setItem('hra_name', JSON.stringify('ทดสอบ'))")
    page.evaluate("document.querySelector('#officeBtn').click()")   # like the village menu does: the bar itself hides once the player has a name
    page.wait_for_selector('.office .shop-grid', timeout=3000)
    page.wait_for_timeout(600)
    shot('office')


def farm(page, base, shot):
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate("localStorage.setItem('hra_name', JSON.stringify('ทดสอบ'))")
    page.evaluate("document.querySelector('#farmBtn').click()")
    page.wait_for_selector('.farm .shop-grid', timeout=3000)
    page.mouse.click(*page.evaluate("(()=>{const r=document.querySelector('.farm canvas').getBoundingClientRect();return [r.left+r.width*.15,r.top+r.height*.4]})()"))
    page.wait_for_timeout(700)
    if canvas_blank(page, '.farm canvas'):
        raise AssertionError('farm canvas is blank')
    shot('farm')
    # basket: the pink button never sells; + / − picks per crop, one bulk sell; "pick all" keeps what village deliveries need; selling those warns first
    page.evaluate("""() => { const p = Prog.get(); p.farm.bag = { wat: 8, 'wat.w': 2, bok: 22, let: 5, car: 5, tom: 6, chi: 4, cor: 3 }; Prog.put(p); __farm.f.bag = { ...p.farm.bag }; }""")
    page.click('.farm [data-t=bag]')
    page.wait_for_selector('.farm [data-qb=sell]', timeout=3000)
    b0 = page.evaluate("() => ({ exp: 3 * mktPrice('wat') + mktPrice('wat.w'), c: Prog.get().coins, smart: (__farm.smart(Date.now()).html || '').replace(/<img[^>]*>/g, ''), keep: __farm.keepFor(), bag: { ...__farm.f.bag } })")
    for _ in range(3):
        page.click('.farm [data-qp="wat"]')
    page.click('.farm [data-qp="wat.w"]')
    sell_txt = page.inner_text('.farm [data-qb=sell]')
    page.click('.farm [data-qb=sell]')
    b1 = page.evaluate("() => ({ c: Prog.get().coins, bag: { ...Prog.get().farm.bag } })")
    page.click('.farm [data-qb=all]')
    keep = page.evaluate("() => { const K = __farm.keepFor(); const o = {}; for (const k of Object.keys(__farm.f.bag)) o[k] = (K.job[k] | 0) + (K.house[k] | 0); return o; }")
    page.click('.farm [data-qb=sell]')
    b2 = page.evaluate("() => ({ ...Prog.get().farm.bag })")
    kept_job = [k for k, n in keep.items() if n]
    warn = None
    if kept_job:
        k = kept_job[0]
        page.click('.farm [data-qa="%s"]' % k)
        page.click('.farm [data-qb=sell]')
        warn = [page.locator('.farm .bag-warn').count(), page.evaluate("k => Prog.get().farm.bag[k] | 0", k)]
        shot('farm-bag')
        page.click('.farm [data-qb=sell]')
        warn.append(page.evaluate("k => Prog.get().farm.bag[k] | 0", k))
    else:
        shot('farm-bag')
    checks = {'no sell on pink': 'ขาย' not in b0['smart'], 'bar text': '4 ชิ้น +%s' % format(b0['exp'], ',') in sell_txt, 'coins': b1['c'] - b0['c'] == b0['exp'],
              'left after sell': [b1['bag'].get('wat'), b1['bag'].get('wat.w')] == [5, 1], 'pick all keeps': all(b2.get(k, 0) == n for k, n in keep.items()),
              'something kept': sum(keep.values()) > 0, 'warn then sell': bool(warn) and warn[0] == 1 and warn[1] > 0 and warn[2] == 0}
    bad = [k for k, v in checks.items() if not v]
    if bad:
        raise AssertionError('basket wrong: ' + ', '.join(bad) + ' ' + json.dumps([sell_txt, b1, keep, b2, warn], ensure_ascii=False))
    market(page, shot)


# market: orders fill at the resting price (buyer gets the difference back), claims pay the resting side, cancel and timers give back
# what was held, NPC vendors fill on placing and fill resting orders later (even ones placed before you came back)
MARKET_TEST = """async () => {
  const w = ms => new Promise(r => setTimeout(r, ms)), M = await import('/verify/mocks/firebase-database.js'), F = __farm, now = Date.now(), P = mktPer(now);
  // coins earned also count for the shared office; if that crosses an office level, everyone gets a +20 gift (hubroom.js),
  // which would land inside the coin checks below. Pause office points while the market is tested.
  const office = Prog.office; Prog.office = () => {};
  try {
  const set = (k, v) => M.set(M.ref(null, k), v), val = async k => (await M.get(M.ref(null, k))).val();
  // no vendors for wat / tom so the player orders below are the only ones
  const bt = {}; for (const id of ['wat', 'tom', 'car']) for (let q = P - 13; q <= P; q++) for (const o of npcSlots(id, q)) bt[o.id] = o.q;
  await set('rooms/_mkt/bt', bt); await set('rooms/_mkt/o', null); await set('rooms/_mkt/c', null); await w(50);
  const mw = mktAt('wat'), mt = mktAt('tom'), out = {};
  await set('rooms/_mkt/o/x1', { s: 'b', c: 'wat', q: 2, l: 2, p: mw + 10, k: 'บอท', n: 'บอท', d: 4, t: now - 6e4 });
  await set('rooms/_mkt/o/x2', { s: 's', c: 'tom', q: 4, l: 4, p: mt, k: 'บอท', n: 'บอท', d: 4, t: now - 6e4 });
  await w(50);
  const pr = Prog.get(); pr.coins = 5000; pr.farm.bag = { wat: 5 }; Prog.put(pr); F.f.bag = { wat: 5 };
  // sell 3 at market: 2 go to the bid at mw+10, 1 rests
  let c0 = Prog.get().coins; out.sell = [await F.mktPlace('s', 'wat', 3, mw), Prog.get().coins - c0 === 2 * (mw + 10), Prog.get().farm.bag.wat, F.mineOpen().length];
  out.claimBot = Object.values((await val('rooms/_mkt/c/บอท')) || {}).map(v => [v.s, v.c, v.u, v.p === mw + 10]);
  // buy 2 at mt+5 against the ask at mt: pay mt each, 2 left on the bot order
  c0 = Prog.get().coins; out.buy = [await F.mktPlace('b', 'tom', 2, mt + 5), c0 - Prog.get().coins === 2 * mt, Prog.get().farm.bag.tom, (await val('rooms/_mkt/o/x2')).l];
  // someone took my resting wat sell: the claim pays me
  c0 = Prog.get().coins; await set('rooms/_mkt/c/ทดสอบ/z1', { s: 's', c: 'wat', u: 1, p: mw, n: 'เอ', t: now }); await w(300);
  out.claim = [Prog.get().coins - c0 === mw, !Object.keys((await val('rooms/_mkt/c/ทดสอบ')) || {}).length];
  // cancel my resting order: crops come back
  const mine = F.mineOpen(); const b0 = Prog.get().farm.bag.wat | 0; if (mine[0]) await F.mktCancel(mine[0].id); out.cancel = [mine.length, (Prog.get().farm.bag.wat | 0) - b0, F.mineOpen().length];
  // timer: a 1 h order from 2 h ago vanishes and the 3 carrots come back
  await set('rooms/_mkt/o/x3', { s: 's', c: 'car', q: 3, l: 3, p: mktAt('car'), k: 'ทดสอบ', n: 'ทดสอบ', d: 1, t: now - 2 * 3600e3 }); await w(50);
  out.hiddenFromBook = !F.ordersOf('car').some(o => o.id === 'x3');
  await F.mktHouse(); await w(50); out.expire = [await val('rooms/_mkt/o/x3'), Prog.get().farm.bag.car | 0];
  // NPC: find a crop whose vendor is buying right now; selling at its price fills from the vendor
  const pick = Object.keys(CROPS).map(id => [id, npcOpen(id, {}, now).filter(o => o.s === 'b').sort((a, b) => b.p - a.p)[0]]).find(x => x[1] && !['wat', 'tom', 'car'].includes(x[0]));
  if (pick) { const [id, v] = pick; for (const o of npcOpen(id, {}, now)) await set('rooms/_mkt/bt/' + o.id, null); await w(30);
    const pp = Prog.get(); pp.farm.bag[id] = 3; Prog.put(pp); F.f.bag[id] = 3; c0 = Prog.get().coins;
    const got = await F.mktPlace('s', id, 1, Math.min(v.p, mktBand(id)[1])); out.npc = [got, Prog.get().coins - c0 === v.p, (await Promise.all(npcOpen(id, {}, now).filter(o => o.s === 'b' && o.p === v.p).map(o => val('rooms/_mkt/bt/' + o.id)))).reduce((a, n) => a + (n | 0), 0) === 1]; }   // two vendors can tie on price: either may fill
  // NPC later: a vendor that was buying while my order rested (placed before it opened) fills it on the next housekeeping
  let late = null; for (const id of Object.keys(CROPS)) { if (['wat', 'tom', 'car'].includes(id)) continue;
    const v = npcOpen(id, {}, now - 10 * 3600e3, now - 6e4).find(o => o.s === 'b' && o.from > now - 10 * 3600e3 + 6e5 && o.to < now); if (v) { late = [id, v]; break; } }
  if (late) { const [id, v] = late; await set('rooms/_mkt/bt/' + v.id, null); c0 = Prog.get().coins;
    await set('rooms/_mkt/o/x4', { s: 's', c: id, q: 1, l: 1, p: v.p, k: 'ทดสอบ', n: 'ทดสอบ', d: 24, t: v.from - 6e5 }); await w(50);
    await F.mktHouse(); await w(50); out.late = [await val('rooms/_mkt/o/x4'), Prog.get().coins - c0 === v.p]; }
  // leave one resting order and a bot order for the screenshots
  await set('rooms/_mkt/o/x5', { s: 'b', c: 'wat', q: 3, l: 3, p: mw - 2, k: 'ทดสอบ', n: 'ทดสอบ', d: 12, t: now - 3e5 });
  return out; } finally { Prog.office = office; } }"""


def market(page, shot):
    page.click('.farm [data-t=mkt]')
    page.wait_for_selector('.farm .mk-board', timeout=3000)
    r = page.evaluate(MARKET_TEST)
    want = {'sell': [2, True, 2, 1], 'claimBot': [['b', 'wat', 2, True]], 'buy': [2, True, 2, 2], 'claim': [True, True], 'cancel': [1, 1, 0],
            'hiddenFromBook': True, 'expire': [None, 3], 'npc': [1, True, True], 'late': [None, True]}
    bad = [k for k, v in want.items() if r.get(k) != v]
    if bad:
        raise AssertionError('market wrong: ' + json.dumps({k: r.get(k) for k in bad}, ensure_ascii=False))
    page.evaluate("() => __farm.setTab('mkt')")
    page.wait_for_timeout(200)
    shot('farm-market')
    page.click('.farm [data-mc="wat"]')
    page.wait_for_selector('.farm .mk-form', timeout=3000)
    page.wait_for_timeout(200)
    shot('farm-stall')



TOWER_SEED = """async () => {
  localStorage.setItem('hra_name', JSON.stringify('ทดสอบ'));
  const M = await import('/verify/mocks/firebase-database.js'), now = Date.now(), P = {}, F = {};
  [['พี่ฝน', 14, 18, now - 36e5], ['เอ', 12, 15, 0], ['แบงค์', 9, 12, 0], ['ทดสอบ', 6, 12, 0], ['ใหม่', 2, 12, 0]].forEach(([n, lv, w, rt]) => {
    P[n] = { n, lv, ti: 'พนักงาน', who: 'adam', rt, t: now, room: { wall: 'wall_pink', floor: 'floor_wood', w, items: [['plant_pot', 2, 8], ['sofa_red', 5, 7]] } };
    F[n] = { nm: n, who: 'adam', n: 4, plots: [{ c: 'tom', t: now - 6e4, w: 0 }, { c: 'bok', t: now - 6e5, w: 0 }, 0, 0], t: now }; });
  M.set(M.ref(null, 'rooms/_prof'), P); M.set(M.ref(null, 'rooms/_farm'), F);
}"""


def tower(page, base, shot):
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate(TOWER_SEED)
    to_tower(page)
    page.evaluate('Tower.refresh()')
    page.wait_for_selector('.tower-signs .door-s', timeout=3000)
    page.wait_for_timeout(600)
    shot('tower')
    page.locator('.door-s', has_text='พี่ฝน').first.click()
    page.wait_for_selector('.knock [data-a=water]', timeout=2000)
    shot('tower-knock')
    page.click('.knock [data-a=water]')
    page.wait_for_function("!document.querySelector('.knock [data-a=water]')", timeout=2000)
    # last: an element capture taller than the viewport resizes it and drops touch emulation
    if canvas_blank(page, '.tower-wrap canvas'):
        raise AssertionError('tower canvas is blank')


VILLAGE_SEED = """async () => {
  localStorage.setItem('hra_name', JSON.stringify('ทดสอบ'));
  const M = await import('/verify/mocks/firebase-database.js');
  M.set(M.ref(null, 'rooms/_vil/lots'), { 1: { k: 'พี่ฝน', n: 'พี่ฝน', who: 'amelia', stage: 5, g: 18 }, 2: { k: 'จ๋า', n: 'จ๋า', who: 'alex', stage: 3 },
    4: { k: 'ทดสอบ', n: 'ทดสอบ', who: 'adam', stage: 2 }, 5: { k: 'เอ', n: 'เอ', who: 'bob', stage: 1 }, 7: { k: 'นก', n: 'นก', stage: 4 } });
}"""


def village(page, base, shot):
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    # open to everyone (9 Nov 2026): a real player with no flag stored sees the tab; ?village=0 (flag false) hides it
    seen = page.evaluate("(() => { const t = window.__TEST__; window.__TEST__ = false; localStorage.removeItem('hra_vilFlag'); const a = Village.on(); store.set('vilFlag', false); const b = Village.on(); localStorage.removeItem('hra_vilFlag'); window.__TEST__ = t; return [a, b] })()")
    if seen != [True, False]:
        raise AssertionError('village tab for real players wrong (want shown, hidden with ?village=0): ' + json.dumps(seen))
    page.evaluate(VILLAGE_SEED)
    if page.is_visible('[data-view=village]'):   # the tabs are hidden while the village is already open
        page.click('[data-view=village]')
    page.wait_for_function('Village._dbg.ready', timeout=8000)
    page.wait_for_timeout(500)
    shot('village')
    # camera at eye level (2 Dec 2026): once settled, you stand mid-way in the open area under the status panel
    cam = page.evaluate("(() => { const W = Village._dbg.W, c0 = window.__cb.tick(0).split(' ')[0].split(',').map(Number); W.warp([36, 26]); window.__cb.tick(90); const r = document.querySelector('.vil-mmo .vm-col').getBoundingClientRect(), w = document.querySelector('.vil-wrap').getBoundingClientRect(), m = Village.meAt(); return { top: r.width > w.width * .4 ? r.bottom - w.top : 0, h: w.height, y: m ? m[1] - w.top : null, at: window.__cb.tick(0), ti: Village._dbg.topInset(), back: (W.warp(c0), window.__cb.tick(30)) } })()")
    mid = (cam['top'] + cam['h']) / 2   # meAt is your head; feet are ~41 world px (2-5 screen px each) lower
    if cam['y'] is None or not (mid - 41 * 5 - 20 <= cam['y'] <= mid - 41 * 2 + 20):
        raise AssertionError('camera not at eye level: ' + json.dumps(cam))
    shot('village-cam')
    # bricks: a weak round gives 1, a good one 3, never more than 12 a day
    b = page.evaluate("(() => { const got = [Prog.award('spot', 60).bricks]; for (let i = 0; i < 6; i++) got.push(Prog.award('spot', 2000).bricks); Village.show(); return { got, ...Prog.bricks() } })()")
    if b['got'][:2] != [1, 3] or sum(b['got']) != 12 or b['got'][-1] != 0 or b['n'] != 12 or b['today'] != 12:
        raise AssertionError('bricks wrong: ' + json.dumps(b))
    # a second player in another tab (same mock DB): they must show up and walk in this tab
    p2 = page.context.new_page()
    try:
        p2.goto(base + '/index.html?test=1')
        p2.wait_for_function('window.__app', timeout=3000)
        p2.evaluate("store.set('name', 'เพื่อนบี')")
        if p2.is_visible('[data-view=village]'):
            p2.click('[data-view=village]')
        p2.wait_for_function('Village._dbg.ready', timeout=8000)
        p2.evaluate('Village.show()')   # re-sends presence with the name set above (the tab click used to do this)
        p2.evaluate('Village._dbg.goTo([16, 8])')
        page.evaluate("store.set('name', 'ทดสอบ')")  # same localStorage: give this tab its own name back
        try:
            page.wait_for_function("Object.values(Village._dbg.others).length > 0", timeout=3000)   # both tabs share localStorage, so the name can read back as either
        except Exception:
            raise AssertionError('other player missing: ' + json.dumps([page.evaluate("Object.values(Village._dbg.others).map(a => a.p.n)"), p2.evaluate("[document.getElementById('hub').className, Village._dbg.ready, store.get('name')]")], ensure_ascii=False))
        page.wait_for_timeout(1200)
        shot('village-live')
        if page.evaluate("Object.values(Village._dbg.others)[0].x") < 6:  # spawned at the tower door (x 5), walking to x 16
            raise AssertionError('the other player did not walk: ' + json.dumps(page.evaluate("Object.values(Village._dbg.others).map(a => [a.x, a.y, a.to, a.path.length, a.p.vx, a.p.vy, a.p.v])")))
    finally:
        p2.close()
    # keyboard (cozy engine, 11 Nov 2026): holding an arrow / WASD walks smoothly in pixels and stops when let go
    page.evaluate('() => { const D = Village._dbg; D.me.path.length = 0; D.me.x = Math.round(D.me.x); D.me.y = Math.round(D.me.y); }')
    k0 = page.evaluate('() => [Village._dbg.me.x, Village._dbg.me.y]')
    page.keyboard.down('ArrowRight'); page.wait_for_timeout(700); page.keyboard.up('ArrowRight'); page.wait_for_timeout(600)
    k1 = page.evaluate('() => [Village._dbg.me.x, Village._dbg.me.y, Village._dbg.me.path.length]')
    page.keyboard.down('a'); page.wait_for_timeout(400); page.keyboard.up('a'); page.wait_for_timeout(600)
    k2 = page.evaluate('() => [Village._dbg.me.x, Village._dbg.me.y, Village._dbg.me.path.length, [...Village._dbg.held].length]')
    if not (k1[0] >= k0[0] + 1 and abs(k1[1] - k0[1]) < .3 and k1[2] == 0 and k2[0] < k1[0] - .5 and k2[2] == 0 and k2[3] == 0):
        raise AssertionError('arrow keys wrong: ' + json.dumps([k0, k1, k2]))
    # road pickups: 3 bricks + 4 extras a day (2 x 15 coins, 1 vegetable, a clover 40); walking over one picks it up, each only once
    # (the arrow-key walk above can cross a spot, and spots move daily: start from none picked today, 14 Dec 2026)
    fl = page.evaluate('''async () => { const D = Village._dbg, w = ms => new Promise(r => setTimeout(r, ms)), p0 = Prog.get(); if (p0.vil) { p0.vil.fp = []; Prog.put(p0); }
      const b0 = Prog.bricks().n, c0 = Prog.get().coins;
      const veg = () => Object.values((Prog.get().farm || {}).bag || {}).reduce((a, n) => a + n, 0), v0 = veg();
      for (const f of D.floorSpots()) { for (let i = 0; i < 2; i++) { D.me.path.length = 0; D.me.x = f.x; D.me.y = f.y; await w(150); } }
      return { spots: D.floorSpots().length, got: Prog.bricks().n - b0, coins: Prog.get().coins - c0, veg: veg() - v0, fp: Prog.get().vil.fp } }''')
    if fl['spots'] != 7 or fl['got'] != 3 or fl['coins'] != 70 or fl['veg'] != 1:
        raise AssertionError('road pickups wrong: ' + json.dumps(fl))
    # full build path with fast timers (1 build hour = 100 ms): race, reserve, 4 stages, help a coworker
    r = page.evaluate('''async () => {
      const D = Village._dbg, M = await import('/verify/mocks/firebase-database.js'), w = ms => new Promise(r => setTimeout(r, ms));
      const L = id => D.LOTS.find(l => l.id === id), until = async f => { for (let i = 0; i < 100 && !f(); i++) await w(100); return f(); };
      D.fast = 100; await M.set(M.ref(null, 'rooms/_vil/lots/4'), null);
      const p = Prog.get(); p.lv = 12; p.room = { ...(p.room || {}), w: 22 }; p.coins = 70000; p.vil.bricks = 70; p.vil.g = 0; p.farm = { ...(p.farm || {}), bag: { tom: 40 }, plots: Array.from({ length: 10 }, (_, i) => ({ c: i % 2 ? 'tom' : 'bok', t: Date.now() - i * 60e3, w: i % 3 ? 1 : 0 })) }; Prog.put(p);
      const before = JSON.stringify(Prog.get().farm.plots), nBefore = Farm.n();
      const out = {};
      // someone else took lot 6 a moment ago but this tab still shows it empty: the transaction must refuse
      await M.set(M.ref(null, 'rooms/_vil/lots/6'), { k: 'คนอื่น', n: 'คนอื่น', stage: 1 }); Object.assign(L(6), { stage: 0, k: '' });
      await D.reserve(L(6)); out.race = [Prog.get().coins, (await M.get(M.ref(null, 'rooms/_vil/lots/6'))).val().k];
      await D.reserve(L(3)); await until(() => D.myLot()); out.res = [D.myLot() && D.myLot().id, Prog.get().coins, Prog.get().vil.lot];
      // starter house rules: the farm moves at จองที่ดิน (same 10 plots, same crops), no 18-plot upgrade before the garden stage
      await w(300); out.early = [Farm.home(), Farm.n(), L(3).g, D.gSize(L(3)), JSON.stringify(Prog.get().farm.plots) === before, D.movedIn(L(3))];
      D.act(L(3)); out.stages = [];
      for (let s = 1; s < 5; s++) { await D.next(L(3)); await until(() => L(3).stage === s + 1);
        out.stages.push(L(3).stage); if (s === 1) { out.card = !!document.querySelector('.vil-card:not([hidden]) .vil-pb'); out.notYet = D.movedIn(L(3)); }
        await until(() => !(L(3).end > Date.now()));
        if (s === 1) { out.moved = D.movedIn(L(3)); out.jobsHome = D.jobs().length === 3; await w(2300); out.deco = !!document.querySelector('.vil-card:not([hidden]) .vil-deco'); out.dbg = [document.querySelector('.vil-card').hidden, document.querySelector('.vil-card').innerText.slice(0, 50), D.movedIn(L(3)), L(3).stage, Date.now() - L(3).end, D.W.scene() && D.W.scene().title]; } }
      const q = Prog.get(); out.after = [q.coins, q.vil.bricks, q.farm.bag.tom || 0, L(3).g];
      out.move = [nBefore, Farm.n(), Farm.home(), JSON.stringify(q.farm.plots) === before];
      // colours: first choice free, then repaint 300, extra 200, removing free; the lot record keeps rc / wc / xs
      const k0 = Prog.get().coins, dc = () => k0 - Prog.get().coins, lotDb = async () => (await M.get(M.ref(null, 'rooms/_vil/lots/3'))).val();
      await D.decorate(L(3), { r: 'teal' }); await until(() => L(3).rc === 'teal'); const c1 = dc();
      await D.decorate(L(3), { w: 'white' }); await until(() => L(3).wc === 'white'); const c2 = dc();
      await D.decorate(L(3), { x: 't' }); await until(() => L(3).xs === 't'); const c3 = dc();
      await D.decorate(L(3), { x: 't' }); await until(() => L(3).xs === ''); const c4 = dc();
      await D.decorate(L(3), { x: 'o' }); await until(() => L(3).xs === 'o'); const v = await lotDb();
      out.decor = [c1, c2, c3, c4, dc(), v.rc, v.wc, v.xs, v.cz];
      const pc = Prog.get(); pc.coins = k0; Prog.put(pc);   // back to the old total so the later coin checks stay the same
      // help: not on my own house; once a day on a coworker's house that is building
      const end = Date.now() + 60000; await M.set(M.ref(null, 'rooms/_vil/lots/7'), { k: 'นก', n: 'นก', stage: 4, end }); await until(() => L(7).end === end);
      const c0 = Prog.get().coins; await D.help(L(7)); await until(() => L(7).end < end);
      out.help = [end - L(7).end, Prog.get().coins - c0, Object.keys((L(7).hp || {}).by || {}).length];
      await D.help(L(7)); out.help2 = Prog.get().coins - c0;
      D.fast = false; D.act(L(7)); return out; }''')
    want = {'race': [70000, 'คนอื่น'], 'res': [3, 60000, 3], 'stages': [2, 3, 4, 5], 'after': [20000, 22, 10, 14], 'move': [10, 14, 14, True], 'help': [200, 5, 1], 'help2': 5, 'early': [10, 10, 10, 10, True, False], 'notYet': False, 'moved': True, 'jobsHome': True, 'deco': True, 'decor': [0, 300, 500, 500, 700, 'teal', 'white', 'o', 1]}
    if any(r.get(k) != v for k, v in want.items()) or not r.get('card'):
        raise AssertionError('build path wrong: ' + json.dumps(r.get('dbg'), ensure_ascii=False) + json.dumps({k: [r.get(k), v] for k, v in want.items() if r.get(k) != v}, ensure_ascii=False) + (' no card' if not r.get('card') else ''))
    page.wait_for_timeout(1500)
    shot('village-card')
    if canvas_blank(page, '.vil-wrap .vil-world'):
        raise AssertionError('village canvas is blank')
    # step 6: pet. Adopt 6,000 (first day's food included), can't overfeed, hungry → naps, first meal of the day +50,
    # premium digs up a vegetable, dye 300, rename free; others see it (presence pe + lot record)
    page.evaluate("document.querySelector('.vil-card [data-a=close]').click()")
    # full-screen map (2 Dec 2026): with a name the map fills the window (no page header, profile bar or tabs);
    # the header's buttons are in the map's menu; ⛶ is the browser's own full screen, shown only where the browser has it
    fs = page.evaluate('''() => { const r = document.querySelector('.vil-wrap').getBoundingClientRect(), d = document;
      return [d.querySelector('header.top').offsetParent === null, Math.round(r.left), Math.round(innerWidth - r.right), Math.round(innerHeight - r.bottom), Math.round(r.top),
        !!d.querySelector('.vil-nav [data-px=setBtn]') && !!d.querySelector('.vil-nav [data-px=rankBtn]'), !!d.querySelector('.vil-mmo [data-a=full]') === !!(d.fullscreenEnabled || d.webkitFullscreenEnabled)]; }''')
    if fs != [True, 0, 0, 0, 0, True, True]:
        raise AssertionError('full-screen map wrong [header hidden, gap left/right/bottom/top, header buttons in menu, ⛶ matches browser]: ' + json.dumps(fs))
    pt = page.evaluate('''async () => { const D = Village._dbg, M = await import('/verify/mocks/firebase-database.js'), w = ms => new Promise(r => setTimeout(r, ms));
      const c = () => Prog.get().coins, out = { c0: c() }, bag = () => Object.values(Prog.get().farm.bag).reduce((a, n) => a + n, 0);
      D.act('pet'); out.adoptBtn = !!document.querySelector('.vil-card [data-a=adopt]:not([disabled])');
      D.adopt(); out.adopt = [out.c0 - c(), !!D.myPet(), D.myPet().fed > Date.now()];
      D.feedPet('b'); out.full = out.c0 - c();                                     // still full: nothing happens
      const pp = Prog.get(); pp.vil.pet.fed = Date.now() - 1000; Prog.put(pp); await w(300);
      out.hungry = document.querySelector('.vil-mmo .vm-b[data-a=pet]').textContent.includes('💤');
      const b0 = bag(), c1 = c(); D.feedPet('p'); out.prem = [c1 - c(), bag() - b0, Prog.get().vil.pet.prem];
      const p2 = Prog.get(); p2.vil.pet.fed = Date.now() - 1000; Prog.put(p2); const c2 = c(); D.feedPet('b'); out.second = c2 - c();
      const c3 = c(); D.dyePet('black'); out.dyePv = [c3 - c(), Prog.get().vil.pet.coat]; D.dyePet('black', true); out.dye = [c3 - c(), Prog.get().vil.pet.coat];   // 1st tap previews free, 🎨 pays
      D.act('pet'); await w(100); const inp = document.querySelector('#vilPetName'); inp.value = 'ข้าวตัง'; document.querySelector('.vil-card [data-a=rename]').click();
      await w(600); out.name = Prog.get().vil.pet.n;
      const p3 = Prog.get(); p3.coins += 7000; Prog.put(p3); const c4 = c();   // pet book: buy a dog, the cat naps at home; swapping back is free and keeps its name/coat/meals
      D.act('pet'); await w(100); document.querySelector('.vil-card [data-a=pty][data-k=dog]').click(); await w(50); document.querySelector('.vil-card [data-a=adopt]').click(); await w(300);
      out.dog = [c4 - c(), Prog.get().vil.pet.type, Object.keys(Prog.get().vil.pets).sort().join()];
      const c5 = c(); D.swapPet('cat'); await w(600); const q = Prog.get().vil.pet; out.back = [c5 - c(), q.type, q.n, q.coat, q.ml];
      out.lot = (await M.get(M.ref(null, 'rooms/_vil/lots/3'))).val().pet;
      out.pres = Object.values((await M.get(M.ref(null, 'rooms/_hub/on'))).val() || {}).some(v => Array.isArray(v.pe) && v.pe[1] === 'ข้าวตัง' && v.pe[0] === 'black' && v.pe[2] === 1);
      return out; }''')
    want = {'adopt': [6000, True, True], 'full': 6000, 'hungry': True, 'prem': [350, 1, 1], 'second': 150, 'dyePv': [0, 'orange'], 'dye': [300, 'black'], 'name': 'ข้าวตัง', 'lot': {'c': 'black', 'n': 'ข้าวตัง', 'y': 'cat', 'o': [['dog', 'orange', 'ตูบ']]}, 'dog': [6000, 'dog', 'cat,dog'], 'back': [0, 'cat', 'ข้าวตัง', 'black', 2], 'pres': True}
    if any(pt.get(k) != v for k, v in want.items()) or not pt.get('adoptBtn'):
        raise AssertionError('pet wrong: ' + json.dumps(pt, ensure_ascii=False))
    page.wait_for_timeout(1500)
    shot('village-pet')
    # step 5: the farm moved in. Tower balcony shows the sign, the farm screen has 14 plots, buying 18 updates the lot
    page.evaluate("document.querySelector('.vil-card [data-a=close]').click()")
    to_tower(page)
    page.evaluate('scrollTo(0, 0)')
    page.wait_for_timeout(800)
    shot('village-tower')
    page.evaluate("startGame('farm')")
    page.wait_for_selector('.farm [data-a=garden]', timeout=3000)
    page.wait_for_timeout(600)
    shot('village-farm14')
    page.click('.farm [data-a=garden]')
    g = page.evaluate('''async () => { const M = await import('/verify/mocks/firebase-database.js'); await new Promise(r => setTimeout(r, 400));
      return [Farm.n(), Prog.get().coins, (await M.get(M.ref(null, 'rooms/_vil/lots/3'))).val().g, (await M.get(M.ref(null, 'rooms/_farm/' + Village._dbg.myLot().k))).val()] }''')
    if g[0] != 18 or g[1] != 4205 or g[2] != 18:  # 20,000 after the house + 5 helping − pet 6,000 − 400 + 50 − 150 − 300 + 7,000 − dog 6,000 − garden 10,000
        raise AssertionError('garden upgrade wrong: ' + json.dumps(g[:3]))
    page.wait_for_timeout(1200)
    fr = page.evaluate('''async () => { const M = await import('/verify/mocks/firebase-database.js'); const v = (await M.get(M.ref(null, 'rooms/_farm/' + Village._dbg.myLot().k))).val(); return v && [v.n, v.plots.length, v.plots.filter(Boolean).length] }''')
    if fr != [18, 18, 10]:
        raise AssertionError('public farm copy wrong: ' + json.dumps(fr))
    shot('village-farm18')
    if canvas_blank(page, '.farm canvas'):
        raise AssertionError('farm canvas is blank')
    # step 7: deliveries. 3 jobs a day (same list every call), never to your own house; pay = qty x round(sell x 1.56),
    # plain crops are used before mutated ones, each job once a day
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate('''async () => { const M = await import('/verify/mocks/firebase-database.js');   // the mock DB is per page load: seed two moved-in houses (one mine)
      await M.set(M.ref(null, 'rooms/_vil/lots'), { 1: { k: 'พี่ฝน', n: 'พี่ฝน', who: 'amelia', stage: 5, g: 18 }, 3: { k: 'ทดสอบ', n: 'ทดสอบ', who: 'adam', stage: 5, g: 18 } }) }''')
    if page.is_visible('[data-view=village]'):
        if page.is_visible('[data-view=village]'):
            page.click('[data-view=village]')
    page.wait_for_function('Village._dbg.ready && Village._dbg.myLot()', timeout=8000)
    page.wait_for_timeout(600)
    d = page.evaluate('''async () => { const D = Village._dbg, w = ms => new Promise(r => setTimeout(r, ms)), out = {};
      const J = D.jobs(); out.n = J.length; out.same = JSON.stringify(J.map(j => [j.c, j.q, j.name])) === JSON.stringify(D.jobs().map(j => [j.c, j.q, j.name]));
      out.own = J.some(j => j.to.L && j.to.L.k === D.myLot().k); out.payOk = J.every(j => j.pay === j.q * Math.round(CROPS[j.c][3] * 1.56));
      D.act('board'); await w(100); out.board = document.querySelectorAll('.vil-card [data-a=goto]').length;
      const p = Prog.get(); p.farm.bag = {}; for (const j of J) { p.farm.bag[j.c] = 20; p.farm.bag[j.c + '.g'] = 2; } Prog.put(p);
      const c0 = Prog.get().coins; let sum = 0;
      for (const j of J) { document.querySelector(`.vil-card [data-a=goto][data-k="${j.j}"]`) || D.act('board'); await w(50);
        const g = document.querySelector(`.vil-card [data-a=goto][data-k="${j.j}"]`); g.click(); await w(100);
        const b = document.querySelector(`.vil-card [data-a=deliver][data-k="${j.j}"]`); if (!b) { out.noBtn = j.j; break; } b.click(); sum += j.pay; await w(50); D.act('board'); await w(50); }
      out.paid = [Prog.get().coins - c0, sum]; out.done = D.jobsDone().length;
      out.gold = J.every(j => (Prog.get().farm.bag[j.c + '.g'] | 0) === 2);
      const c1 = Prog.get().coins; D.deliver(J[0].j); out.again = Prog.get().coins - c1;
      D.act('board'); await w(100); return out; }''')
    if d.get('n') != 3 or not d.get('same') or d.get('own') or not d.get('payOk') or d.get('board') != 3 or d.get('noBtn') is not None             or not 0 <= d['paid'][0] - d['paid'][1] < 60 or d.get('done') != 3 or not d.get('gold') or d.get('again') != 0:
        raise AssertionError('deliveries wrong: ' + json.dumps(d, ensure_ascii=False))
    page.wait_for_timeout(800)
    shot('village-board')
    # moving house (11 Nov 2026): tap an empty lot → preview, second tap moves the whole lot record; first move free,
    # then 5,000 and once a week; a leftover old lot (failed second write) is freed by the newer one
    page.evaluate("document.querySelector('.vil-card [data-a=close]')?.click()")
    mv = page.evaluate('''async () => { const D = Village._dbg, M = await import('/verify/mocks/firebase-database.js'), w = ms => new Promise(r => setTimeout(r, ms)), out = {};
      const L = id => D.LOTS.find(l => l.id === id), db = async id => (await M.get(M.ref(null, 'rooms/_vil/lots/' + id))).val(), q = s => document.querySelector('.vil-card ' + s);
      const until = async f => { for (let i = 0; i < 60 && !(await f()); i++) await w(50); };
      const p0 = Prog.get(); p0.coins = 20000; p0.vil.mvN = 0; delete p0.vil.mvT; Prog.put(p0);
      await M.set(M.ref(null, 'rooms/_vil/lots/3'), { ...(await db(3)), rc: 'teal', wc: 'white', xs: 'o', cz: 1 }); await until(() => L(3).rc === 'teal');
      D.act(L(3)); await w(100); out.hint = !!q('[data-a=movehint]') && q('[data-a=movehint]').textContent.includes('ฟรี');
      D.act(L(2)); await w(100); out.first = q('[data-a=move]').textContent;
      q('[data-a=move]').click(); await w(100); out.preview = [q('[data-a=move]').textContent.includes('ยืนยัน'), (q('p small') || {}).textContent || '', await db(2), Prog.get().coins];
      q('[data-a=move]').click(); await until(async () => !(await db(3)));
      const n2 = await db(2); out.moved = [n2 && n2.k, n2 && n2.stage, n2 && n2.g, n2 && n2.rc, n2 && n2.xs, await db(3), Prog.get().coins, Prog.get().vil.lot, Prog.get().vil.mvN, D.myLot().id];
      D.act(L(4)); await w(100); out.week = [!!q('[data-a=move]'), document.querySelector('.vil-card').textContent];
      const p1 = Prog.get(); p1.vil.mvT = Date.now() - 8 * 864e5; Prog.put(p1);
      D.act(L(6)); D.act(L(4)); await w(100); out.fee = q('[data-a=move]').textContent; q('[data-a=move]').click(); await w(50); q('[data-a=move]').click();
      await until(async () => !(await db(2)));
      out.second = [(await db(4) || {}).k, await db(2), 20000 - Prog.get().coins, D.myLot().id];
      await M.set(M.ref(null, 'rooms/_vil/lots/2'), { ...(await db(4)), mv: 1 }); await until(async () => !(await db(2)));
      out.heal = [await db(2), (await db(4) || {}).k];
      out.taken = (await M.set(M.ref(null, 'rooms/_vil/lots/6'), { k: 'คนอื่น', n: 'คนอื่น', stage: 1 }), await w(50), await D.moveHouse(L(6)), [(await db(6)).k, Prog.get().vil.lot]);
      D.act(L(7)); await w(50); return out; }''')
    want = {'hint': True, 'moved': ['ทดสอบ', 5, 18, 'teal', 'o', None, 20000, 2, 1, 2], 'second': ['ทดสอบ', None, 5000, 4],
            'heal': [None, 'ทดสอบ'], 'taken': ['คนอื่น', 4]}
    bad = {k: [mv.get(k), v] for k, v in want.items() if mv.get(k) != v}
    if 'ครั้งแรกฟรี' not in mv['first'] or not mv['preview'][0] or 'สวน 18' not in mv['preview'][1] or mv['preview'][2] or mv['preview'][3] != 20000             or mv['week'][0] or 'สัปดาห์ละครั้ง' not in mv['week'][1] or '5,000' not in mv['fee']:
        bad['card'] = [mv.get('first'), mv.get('preview'), mv.get('week'), mv.get('fee')]
    if bad:
        raise AssertionError('moving house wrong: ' + json.dumps(bad, ensure_ascii=False))
    page.evaluate("(() => { const p = Prog.get(); p.vil.mvT = Date.now() - 8 * 864e5; Prog.put(p); const D = Village._dbg; D.act(D.LOTS.find(l => l.id === 5)); })()")  # the preview, for the screenshot
    page.wait_for_timeout(300)
    page.evaluate("document.querySelector('.vil-card [data-a=move]')?.click()")
    page.wait_for_timeout(800)
    shot('village-move')
    # community farm online (11 Nov 2026): two tabs, one shared farm. Plant shows up for the other player, they water it,
    # anyone may pick a ripe crop, the plot stays tilled (no resets), a taken plot can't be planted twice, the order bar is shared
    page.wait_for_function('Village._dbg.W && Village._dbg.W.LIVE', timeout=8000)
    FARM_JS = '''async ([nm, steps]) => { store.set('name', nm); const W = Village._dbg.W, M = await import('/verify/mocks/firebase-database.js'), w = ms => new Promise(r => setTimeout(r, ms));
      const P = (x, y) => W.PLOTS().find(p => !p.home && p.x === x && p.y === y), db = async k => (await M.get(M.ref(null, 'rooms/_vil/cfarm/' + k))).val(), out = {};
      const bag = id => W.BAG.reduce((s, x) => s + (x && x.id === id ? x.n : 0), 0);
      for (const [k, tool, x, y, seed] of steps) {
        if (tool === 'ripe') { const v = await db(x + '_' + y); await M.set(M.ref(null, 'rooms/_vil/cfarm/' + x + '_' + y), { ...v, t: Date.now() - 3e8 }); await w(100); out[k] = 1; continue; }
        if (tool === 'give') { const b0 = bag('bok'); W.giveOrder('bok', x); await w(200); out[k] = [bag('bok') - b0, (await M.get(M.ref(null, 'rooms/_vil/corder'))).val(), W.F.paid | 0]; continue; }
        if (tool === 'seed') W.BAG[5] = { id: 's:' + seed, n: 10 };
        const b0 = bag('bok'), r = await W.doAct(P(x, y), tool, seed); await w(100);
        out[k] = [!!r.ok, r.m, await db(x + '_' + y), bag('bok') - b0]; }
      out.see = (p => p && [p.o, p.c, p.by, p.fw.length])(P(23, 37)); return out; }'''
    a1 = page.evaluate(FARM_JS, ['ทดสอบ', [['hoe', 'hoe', 23, 37], ['plant', 'seed', 23, 37, 'bok']]])
    p2 = page.context.new_page()
    try:
        p2.goto(base + '/index.html?test=1')
        p2.wait_for_function('window.__app', timeout=3000)
        p2.evaluate("store.set('name', 'เพื่อนบี')")
        if p2.is_visible('[data-view=village]'):
            p2.click('[data-view=village]')
        p2.wait_for_function("Village._dbg.W && Village._dbg.W.LIVE", timeout=8000)
        # the mock copies the tree to a new tab only while that tab is empty, so tab 1 sends the farm again (a real DB needs nothing here)
        page.evaluate("(async () => { const M = await import('/verify/mocks/firebase-database.js'); const v = (await M.get(M.ref(null, 'rooms/_vil/cfarm'))).val(); await M.set(M.ref(null, 'rooms/_vil/cfarm'), v) })()")
        p2.wait_for_function("Village._dbg.W && Village._dbg.W.LIVE && Village._dbg.W.PLOTS().some(p => p.x === 23 && p.y === 37 && p.c === 'bok')", timeout=8000)
        b1 = p2.evaluate(FARM_JS, ['เพื่อนบี', [['water', 'can', 23, 37], ['water2', 'can', 23, 37], ['ripe', 'ripe', 23, 37], ['pick', 'hand', 23, 37]]])
        a2 = page.evaluate(FARM_JS, ['ทดสอบ', [['replant', 'seed', 23, 37, 'let']]])
        b2 = p2.evaluate(FARM_JS, ['เพื่อนบี', [['taken', 'seed', 23, 37, 'car']]])
        a3 = page.evaluate(FARM_JS, ['ทดสอบ', [['give', 'give', 20, 0]]])
        b3 = p2.evaluate(FARM_JS, ['เพื่อนบี', [['give', 'give', 15, 0]]])
        page.evaluate("document.querySelector('.vil-card [data-a=close]')?.click(); Village._dbg.W.closeCard(); Village._dbg.W.place([26, 38])")
        page.wait_for_timeout(1500)
        shot('village-cfarm')
    finally:
        p2.close()
    bad = []
    if a1['hoe'][0] is not True or a1['plant'][0] is not True or (a1['plant'][2] or {}).get('c') != 'bok' or (a1['plant'][2] or {}).get('by') != 'ทดสอบ':
        bad.append(['plant', a1])
    if b1['water'][0] is not True or (b1['water'][2] or {}).get('fw') != ['เพื่อนบี'] or b1['water2'][0] is not False:
        bad.append(['water', b1.get('water'), b1.get('water2')])
    pk = b1['pick']
    if pk[0] is not True or pk[3] != 2 or (pk[2] or {}).get('o') != 'v' or (pk[2] or {}).get('c') or (pk[2] or {}).get('hk') != 'เพื่อนบี':
        bad.append(['anyone picks, plot stays tilled', pk])
    if a2['replant'][0] is not True or b2['taken'][0] is not False or (b2['taken'][2] or {}).get('c') != 'let':
        bad.append(['one crop per plot', a2, b2])
    o1, o2 = a3['give'], b3['give']
    if (o1[1] or {}).get('n') != 20 or o2[0] != 5 or (o2[1] or {}).get('i') != 1 or ((o2[1] or {}).get('h') or {}).get('o0') != {'ทดสอบ': 20, 'เพื่อนบี': 10} or o2[2] != 1:
        bad.append(['order', o1, o2])
    if bad:
        raise AssertionError('community farm online wrong: ' + json.dumps(bad, ensure_ascii=False))
    page.evaluate("store.set('name', 'ทดสอบ')")


# 🌲 skills phase 2 (2 Dec 2026): gate → village project fund → forest → forage, shake, fish, book (mock DB only)
FX_ST = "(() => { const W = Village._dbg.W, x = (Prog.get().fx || {}); return { here: W.forest.here(), gate: Forest.gateOpen(), fish: Forest.fishOpen(), path: Forest.have('path'), pier: Forest.have('pier'), fp: (x.fp || []).length, sh: (x.sh || []).length, bag: x.bag || {}, book: x.book || {}, xf: Skills.xp('forage'), xs: Skills.xp('fish'), card: document.querySelector('.vil-card:not([hidden]) h4')?.textContent || '', F: Forest._test.fishing() && Forest._test.fishing().ph, coins: Prog.get().coins } })()"
def forest(page, base, shot):
    page.goto(base + '/index.html?test=1')
    page.wait_for_function('window.__app', timeout=3000)
    page.evaluate(VILLAGE_SEED)
    page.evaluate("(async () => { const M = await import('/verify/mocks/firebase-database.js'); await M.set(M.ref(null, 'rooms/_vil/proj'), {}); await M.set(M.ref(null, 'rooms/_vil/trees'), {}); const p = Prog.get(); p.coins = 200000; p.fx = null; Prog.put(p); })()")
    if page.is_visible('[data-view=village]'):
        page.click('[data-view=village]')
    page.wait_for_function("Village._dbg.ready && Village._dbg.W && Village._dbg.W.forest && typeof Forest !== 'undefined'", timeout=8000)
    bad = []
    # TAPS (3 Dec 2026): one list of everything tappable; none may hide another at its centre, no farm plot under a box,
    # and each place has its kinds (village buildings/shop, arcade cabinets, forest door/trees/spots/mine)
    tp = page.evaluate("(() => { const W = Village._dbg.W; return { hidden: W.forest.tapHidden(), taps: W.forest.taps() }; })()")
    kinds = {(t['sc'], t['k']) for t in tp['taps']}
    need = {('village', k) for k in ('fgate', 'tower', 'board', 'enter', 'shop', 'orders', 'chest')} | {('forest', k) for k in ('fgate', 'ftree', 'fspot', 'fmine')} | {('arcade', 'mach')}
    if tp['hidden'] or not need <= kinds:
        bad.append(['tappables', {'hidden': tp['hidden'], 'missing': sorted(need - kinds)}])
    # closed gate: tapping the arch itself (not only its pill) opens the project card (3 Dec 2026)
    page.evaluate("Village._dbg.W.warp([1, 9]); Village._dbg.W.forest.tapTile(-2, 10)")
    page.wait_for_timeout(900)
    if 'โครงการหมู่บ้าน' not in page.evaluate(FX_ST)['card']:
        bad.append(['tap on the gate arch', page.evaluate(FX_ST)])
    # closed gate: the pill opens the project card
    page.evaluate("Village._dbg.W.warp([1, 9]); Village._dbg.act({ fx: 'gate' })")
    page.wait_for_timeout(900)
    s0 = page.evaluate(FX_ST)
    if s0['gate'] or 'โครงการหมู่บ้าน' not in s0['card']:
        bad.append(['closed gate', s0])
    shot('forest-gate')
    page.click('.vil-card [data-a=fxGive][data-n="10000"]')
    page.wait_for_function("Forest.have('path') === 10000", timeout=3000)
    page.evaluate("(async () => { const M = await import('/verify/mocks/firebase-database.js'); await M.set(M.ref(null, 'rooms/_vil/proj/path'), { n: 149500, by: { x: 139500 }, nm: { x: 'คนอื่น' } }); })()")
    page.wait_for_function("Forest.have('path') === 149500", timeout=3000)
    page.click('.vil-card [data-a=fxGive][data-n="500"]')
    page.wait_for_function("Forest.gateOpen()", timeout=3000)
    s1 = page.evaluate(FX_ST)
    if s1['coins'] != 200000 - 10000 - 500:
        bad.append(['fund coins', s1])
    page.click('.vil-card [data-a=fxEnter]')
    page.wait_for_function("Village._dbg.W.forest.here()", timeout=8000)
    page.wait_for_timeout(700)
    shot('forest')
    # map check (3 Dec 2026): every stand tile (spots, trees, mine, door) open and reachable from the entry; the
    # same check must catch made-up mistakes (wall in the way, point in a wall, outside, repeated id, no trees)
    mc = page.evaluate("""(() => { const f = Village._dbg.W.forest, G = ['.....', '.###.', '.#.#.', '.###.', '.....'];
      const c = (p, rows) => f.checkGrid(rows || G, [0, 4], p).join(' | ');
      return { live: f.check(), closed: f.closedReach(), trees: f.trees.length, spots: f.spots.length, ok: c([{ id: 'a', x: 4, y: 0 }]), walled: c([{ id: 'in', x: 2, y: 2 }]),
        wall: c([{ id: 'w', x: 1, y: 1 }]), out: c([{ id: 'o', x: 9, y: 0 }]), dup: c([{ id: 'd', x: 0, y: 0 }, { id: 'd', x: 4, y: 4 }]) }; })()""")
    if mc['live'] or mc['closed'] or mc['trees'] < 8 or mc['spots'] != 5:
        bad.append(['map check (live forest)', mc])
    for k, want in (('ok', ''), ('walled', 'cannot walk there'), ('wall', 'stand tile blocked'), ('out', 'outside the map'), ('dup', 'repeated id')):
        if (want == '' and mc[k]) or (want and want not in mc[k]):
            bad.append(['map check missed ' + k, mc[k]])
    # forage: walk onto a find; shake the first tree
    page.evaluate("(() => { const f = Forest._test.finds()[0]; Village._dbg.W.place([f.x, f.y]); })()")
    page.wait_for_function("((Prog.get().fx || {}).fp || []).length === 1", timeout=3000)
    # finds are shared (3 Dec 2026): mine is marked taken in the DB; a coworker takes find 1 first → it is gone for me
    sh = page.evaluate("""(async () => { const M = await import('/verify/mocks/firebase-database.js'), r = M.ref(null, 'rooms/_vil/finds'), v = (await M.get(r)).val() || {};
      const mine = !!(v.p && v.p[0]); v.p = v.p || {}; v.p[1] = { k: 'x', n: 'พี่ฝน' }; await M.set(r, v);
      await new Promise(z => setTimeout(z, 300)); const f = Forest._test.finds()[1]; Village._dbg.W.place([f.x, f.y]);
      await new Promise(z => setTimeout(z, 900)); return { mine, taken: Object.keys(Forest._test.taken()), fp: Prog.get().fx.fp.length }; })()""")
    if not sh['mine'] or '1' not in sh['taken'] or sh['fp'] != 1:
        bad.append(['shared finds', sh])
    # tap the tree's crown in the world (not its pill): you walk to it and shake it
    page.evaluate("(() => { const W = Village._dbg.W, t = W.forest.trees[0]; W.place([t.x, t.y + 1]); W.forest.tapTile(t.x, t.y - 1); })()")
    page.wait_for_function("((Prog.get().fx || {}).sh || []).length === 1", timeout=4000)
    s2 = page.evaluate(FX_ST)
    if s2['xf'] < 10 or sum(s2['bag'].values()) < 1:
        bad.append(['forage', s2])
    # chopping (3 Dec 2026): a shaken tree asks for an axe → buy → chop → 🪵 ไม้, and the tree rests for everyone (mock DB)
    page.evaluate("Village._dbg.act({ fx: 'tree', i: 0 })")
    page.wait_for_timeout(300)
    if 'ตัดไม้' not in page.evaluate(FX_ST)['card']:
        bad.append(['axe card', page.evaluate(FX_ST)])
    c0 = page.evaluate("Prog.get().coins")
    page.click('.vil-card [data-a=fxAxe]')   # buying starts the chop on the tree you tapped
    page.wait_for_function("Forest._test.chop()", timeout=3000)
    page.wait_for_timeout(600)
    shot('forest-chop')
    page.evaluate("Forest._test.chopNow()")
    page.wait_for_function("((Prog.get().fx || {}).bag || {}).wood >= 1 && Forest._test.restLeft(0) > 60000", timeout=4000)
    ch = page.evaluate("(async () => { const M = await import('/verify/mocks/firebase-database.js'); const v = (await M.get(M.ref(null, 'rooms/_vil/trees/0'))).val(); Village._dbg.act({ fx: 'tree', i: 0 }); return { coins: Prog.get().coins, axe: Prog.get().fx.axe, ch: Prog.get().fx.ch, db: v && v.u > Date.now(), again: !!Forest._test.chop(), xf: Skills.xp('forage') } })()")
    if ch['coins'] != c0 - 1000 or ch['axe'] != 1 or ch['ch'] != 1 or not ch['db'] or ch['again'] or ch['xf'] < s2['xf'] + 8:
        bad.append(['chop', ch])
    page.wait_for_timeout(300)
    shot('forest-rest')
    # the 🎒 bag shows the forest basket; its button opens the basket card
    BAGC = "[...document.querySelectorAll('*')].find(e => e.shadowRoot && e.shadowRoot.getElementById('card')).shadowRoot.getElementById('card')"
    page.evaluate("Village._dbg.W.bag()")
    page.wait_for_timeout(300)
    bh = page.evaluate(BAGC + ".innerHTML")
    if 'ของป่า' not in bh or 'data-a="fxbag"' not in bh:
        bad.append(['forest finds in the 🎒 bag', bh[:300]])
    shot('forest-bag')
    page.evaluate(BAGC + ".querySelector('[data-a=fxbag]').click()")
    page.wait_for_timeout(400)
    if 'ตะกร้าของป่า' not in page.evaluate(FX_ST)['card']:
        bad.append(['bag → forest basket', page.evaluate(FX_ST)])
    page.evaluate("Village._dbg.close && Village._dbg.close()")
    # fishing: locked until 🎣 ท่าน้ำ is funded, then cast → early pull scares it → cast → bite → pull = caught
    page.evaluate("(() => { const W = Village._dbg.W, s = W.forest.spots.find(x => x.id === 'rw'); W.place([s.x, s.y]); Village._dbg.act({ fx: 'spot', id: 'rw' }); })()")
    page.wait_for_timeout(400)
    if 'โครงการ' not in page.evaluate(FX_ST)['card']:
        bad.append(['fishing locked', page.evaluate(FX_ST)])
    page.evaluate("(async () => { const M = await import('/verify/mocks/firebase-database.js'); await M.set(M.ref(null, 'rooms/_vil/proj/pier'), { n: 200000, by: {}, nm: {} }); })()")
    page.wait_for_function("Forest.fishOpen()", timeout=3000)
    page.evaluate("Village._dbg.act({ fx: 'spot', id: 'rw' })")
    page.wait_for_function("Forest._test.fishing() && Forest._test.fishing().ph === 'ready'", timeout=3000)
    page.click('.vil-card [data-a=fxPull]')
    page.click('.vil-card [data-a=fxPull]')
    early = page.evaluate("Forest._test.fishing().ph")
    page.click('.vil-card [data-a=fxPull]')
    page.evaluate("Forest._test.bite()")
    page.wait_for_function("Forest._test.fishing().ph === 'bite'", timeout=3000)
    page.dispatch_event('.vil-card [data-a=fxPull]', 'pointerdown')   # the button pulses, so a normal click waits past the window
    s3 = page.evaluate(FX_ST)
    if early != 'early' or s3['F'] != 'got' or sum(s3['book'].values()) != 1 or s3['xs'] < 28:
        bad.append(['fishing', early, s3])
    page.wait_for_timeout(500)
    shot('forest-fish')
    page.click('.vil-card [data-a=fxBook]')
    page.wait_for_timeout(300)
    shot('forest-book')
    page.evaluate("(() => { const f = Village._dbg.W.forest, d = f.room.door; f.tapTile(d[0], d[1] - 1); })()")   # tap the way out itself
    page.wait_for_function("!Village._dbg.W.forest.here()", timeout=3000)
    if bad:
        raise AssertionError('forest wrong: ' + json.dumps(bad, ensure_ascii=False))


def welcome(page, base, shot):
    """First visit: pick a name, arrive in the village under that name. Then error reports: recorded once, no nickname, noise ignored, shown on stats.html."""
    page.goto(base + '/index.html?test=1&onboard')
    page.wait_for_selector('.onb input', timeout=5000)
    page.wait_for_timeout(500)
    shot('welcome')
    if page.evaluate("document.querySelector('.onb [data-go]').getBoundingClientRect().height") > 70:
        raise AssertionError('welcome button is huge (the .panel .big emoji size)')
    if page.locator('.overlay').count() != 1:
        raise AssertionError('first visit: only the welcome may be open')
    page.fill('.onb input', 'น้องใหม่')
    with page.expect_navigation(wait_until='commit'):   # the greeting shows for 2 s and may be gone before a slow page counts as loaded
        page.click('.onb [data-go]')
    page.wait_for_function("document.body && /ยินดีต้อนรับ น้องใหม่/.test(document.body.innerText)", timeout=15000)
    page.wait_for_function("window.__app && typeof Village !== 'undefined' && Village._dbg.ready && Village._dbg.me", timeout=15000)
    st = page.evaluate("() => ({ n: Village._dbg.W.me.el.textContent, onb: !!document.querySelector('.onb'), vil: !!document.querySelector('.vil-wrap')?.getBoundingClientRect().height })")
    if 'น้องใหม่' not in (st['n'] or '') or st['onb'] or not st['vil']:
        raise AssertionError('new player in the village: ' + json.dumps(st, ensure_ascii=False))
    shot('welcome-village')
    # error reports. Dispatched events, not thrown errors: a real throw would (rightly) fail this harness
    r = page.evaluate("""async () => {
      const err = (message, filename) => dispatchEvent(new ErrorEvent('error', { message, filename, lineno: 12, colno: 3 })), here = location.origin + '/farm.js?v=9';
      err('TypeError: boom for น้องใหม่', here); err('TypeError: boom for น้องใหม่', here);
      err('Script error.', ''); err('ResizeObserver loop limit exceeded', here); err('x is not defined', 'chrome-extension://abc/x.js');
      dispatchEvent(new PromiseRejectionEvent('unhandledrejection', { promise: Promise.resolve(), reason: new DOMException('play() failed', 'NotAllowedError') }));
      dispatchEvent(new PromiseRejectionEvent('unhandledrejection', { promise: Promise.resolve(), reason: undefined }));
      const before = ErrLog.read().length, saved = JSON.stringify(localStorage.getItem('errq') || ''); await ErrLog.send();
      const M = await import('/verify/mocks/firebase-database.js'), all = (await M.get(M.ref(null, 'rooms/_stat'))).val() || {}, x = Object.values(all).flatMap(d => Object.values(d.x || {}));
      for (let i = 0; i < 9; i++) err('flood ' + i, here);
      return { before, left: ErrLog.read().length, x, saved }; }""")
    x = r['x']
    if r['before'] != 2 or len(x) != 2 or 'น้องใหม่' in json.dumps([x, r['saved']], ensure_ascii=False) or r['left'] != 3:
        raise AssertionError('error reports: ' + json.dumps(r, ensure_ascii=False))
    b = [e for e in x if 'boom' in e['m']][0]
    if b['f'] != 'farm.js:12:3' or b['n'] != 1 or len(b['p']) != 1 or not b['v'] or b['s'] != 'hub':
        raise AssertionError('error report fields: ' + json.dumps(b, ensure_ascii=False))
    # the owner's page: this tab keeps the mock database alive for the second one
    p2 = page.context.new_page()
    try:
        p2.goto(base + '/stats.html?test=1')
        p2.wait_for_selector('td.err', timeout=8000)
        if 'boom' not in p2.inner_text('body') or 'farm.js:12:3' not in p2.inner_text('body'):
            raise AssertionError('stats page does not show the error report')
        p2.evaluate("document.querySelector('td.err').scrollIntoView({ block: 'center' })")
        p2.screenshot(path=str(OUT / f'welcome-stats-{page.viewport_size["width"]}.png'))
    finally:
        p2.close()


PRANK_SEED = """async () => {
  localStorage.setItem('hra_name', JSON.stringify('ทดสอบ'));
  const M = await import('/verify/mocks/firebase-database.js'), now = Date.now(), d = Prank.day(), y = new Date(now + 7 * 3600e3 - 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const items = [['window_big',5,0,0],['pc_desk',2,4,0],['chair_red',3,5,0],['plant_pot',10,3,0],['sofa_grey',6,6,0],['table_wood',12,5,0],['jar',12,5,0],['bookshelf',16,3,0],['rug_blue',8,7,0],['pic_cat',2,0,0],['tree',19,4,0]];
  const P = (n, who, lv, h, w, wall) => ({ n, who, lv, h, f: '', ti: 'พนักงาน', t: now - lv * 36e5, room: { wall, floor: 'floor_wood', w, items: items.filter(i => i[1] < w - 2) } });
  M.set(M.ref(null, 'rooms/_prof'), { 'พี่ฝน': P('พี่ฝน','amelia',30,'cap',22,'wall_pink'), 'จ๋า': P('จ๋า','alex',12,'',15,'wall_mint'), 'เอ': P('เอ','bob',58,'',22,'wall_grey'), 'noknoi': P('Noknoi','amelia',71,'cap',18,'wall_yellow'), 'บอย': P('บอย','adam',4,'',12,'wall_mint') });
  M.set(M.ref(null, 'rooms/_prank/r/เอ'), { id: 'z', d, t: now, st: 'new' }); M.set(M.ref(null, 'rooms/_prank/off/บอย'), 1);
  M.set(M.ref(null, 'rooms/_prank/log/' + y), { a: { o: 'พี่ฝน', b: 'เอ', c: 0, g: 2, p: 'จ๋า' }, b: { o: 'จ๋า', b: 'ลุงยาม', c: 1, g: 3, p: 'ลุงยาม' } });
  M.set(M.ref(null, 'rooms/_prank/log/' + d), { s: { o: 'เอ', b: 'ความลับวันนี้', c: 0, g: 1, p: 'จ๋า' } });
  M.push(M.ref(null, 'rooms/_hub/feed'), { m: '🎉 พี่ฝน เลื่อนขั้นเป็น Lv 30', t: now - 864e5 });
  const p = Prog.get(); p.room.w = 22; p.room.items = items; p.coins = 1000; Prog.put(p);
}"""


def prank(page, base, shot):
    """ใครแอบเข้าห้องฉัน?: fair villager pranks, solve one (spot + guess), prank a coworker, get pranked, the paper, privacy of results."""
    page.goto(base + '/index.html?test=1')
    page.wait_for_function("window.__app && typeof Prank !== 'undefined'", timeout=5000)
    page.evaluate(PRANK_SEED)
    # rules: every generated prank has 3 allowed, visible changes on 3 different things, each can be tapped inside the room
    bad = page.evaluate("""async () => { const C = PrankCore, bad = [], full = C.cleanRoom(Prog.get().room), small = C.cleanRoom(STARTER); await C.ready(full); await C.ready(small);
      for (const [nm, room] of [['full', full], ['starter', small]]) for (let s = 0; s < 12; s++) { const ch = C.auto(room, C.rng(nm + s)), had = JSON.stringify(room.items);
        if (ch.length !== 3) bad.push([nm, s, 'changes', ch.length]); if (!C.allShow(room, ch)) bad.push([nm, s, 'hidden']); if (ch.filter(c => c.k === 'rm').length > 1) bad.push([nm, s, 'too many gone']);
        ch.forEach((c, k) => { if (C.why(room, ch.slice(0, k), c)) bad.push([nm, s, C.why(room, ch.slice(0, k), c)]); const sp = C.spots(room, ch, k); if (!sp.length) bad.push([nm, s, 'no spot']);
          for (const b of sp) { const x = b.x + b.w / 2, y = b.y + b.h / 2; if (x < 0 || y < 0 || x > room.w * RC || y > RROWS * RC) bad.push([nm, s, 'spot outside', b]); if (C.hit(room, ch, x, y, 12) < 0) bad.push([nm, s, 'spot not tappable']); } });
        if (JSON.stringify(room.items) !== had) bad.push([nm, s, 'room itself changed']); }
      const evil = C.cleanRoom({ w: 9999, wall: 'x" onerror="1', items: [['../../x', 1, 2, 0], ['jar', 3, 4, 0], null] }); if (evil.w !== 22 || evil.wall !== 'wall_mint' || evil.items.length !== 1) bad.push(['unclean room', evil]);
      if (C.show(C.hide('น้อง A')) !== 'น้อง A') bad.push('name code'); return bad; }""")
    if bad:
        raise AssertionError('prank rules: ' + json.dumps(bad[:6], ensure_ascii=False))
    page.evaluate("Prank.boot()")
    page.wait_for_timeout(300)

    def tap(x, y):   # room pixels -> a real click, scrolling the room sideways first like a player would
        p = page.evaluate("""([x, y]) => { const cv = document.querySelector('.prank canvas'), b = cv.parentNode, k = cv.getBoundingClientRect().width / (RC * +cv.style.getPropertyValue('--cols')); b.scrollLeft = x * k - b.clientWidth / 2; cv.scrollIntoView({ block: 'center' });
          const r = cv.getBoundingClientRect(); return [r.left + x * k, r.top + y * k]; }""", [x, y])
        page.mouse.click(*p)

    def solve(cid_js, pick_js, wrong=False, label=''):
        page.click('.prank [data-open]')
        page.wait_for_selector('.prank canvas', timeout=8000)
        page.wait_for_timeout(500)
        cs = page.evaluate("async () => { const c = await Prank.open(await loadOnline()); window.__cs = c; return c.ch.map((_, k) => { const b = PrankCore.spots(c.room, c.ch, k).pop(); return [b.x + b.w / 2, b.y + b.h / 2]; }); }")
        if label:
            shot(label + '-spot')
            page.click('.prank [data-photo]')
            page.wait_for_timeout(400)
            shot(label + '-photo')
            page.wait_for_function("!document.querySelector('.pk-say').textContent.includes('📸')", timeout=8000)
        if wrong:   # three taps on empty wall/floor: the hearts run out, the answers show, the guess still opens
            miss = page.evaluate("() => { const c = __cs, o = []; for (let y = 90; y < 280 && o.length < 3; y += 24) for (let x = 30; x < c.room.w * RC - 30 && o.length < 3; x += 48) if (PrankCore.hit(c.room, c.ch, x, y, 60) < 0) o.push([x, y]); return o; }")
            for m in miss:
                tap(*m)
                page.wait_for_timeout(120)
        else:
            for c in cs:
                tap(*c)
                page.wait_for_timeout(150)
        page.wait_for_selector('.prank [data-next]', timeout=3000)
        if label:
            page.wait_for_timeout(900)
            shot(label + '-found')
        page.click('.prank [data-next]')
        page.wait_for_selector('.pk-sus [data-p]')
        i = page.evaluate(pick_js)
        page.click(f'.pk-sus [data-p="{i}"]')
        if label:
            page.locator('.pk-s summary').first.click()
            shot(label + '-guess')
        page.click('.prank [data-go]')
        page.wait_for_selector('.pk-end', timeout=3000)

    before = page.evaluate("() => [Prog.get().coins, JSON.stringify(Prog.get().room)]")
    # entry a player can see without hunting: the labelled button under the name card, inside the screen and on top
    page.wait_for_selector('.vm-pk.on', timeout=8000)
    if not page.evaluate("() => { const b = document.querySelector('.vm-pk'), r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= 44 && r.left >= 0 && r.bottom <= innerHeight && b.contains(t); }"):
        raise AssertionError('village prank button is hidden or covered')
    shot('prank-entry')
    page.click('.vm-pk')
    page.wait_for_selector('.pk-list [data-t]', timeout=3000)
    page.wait_for_selector('.pk-mast', timeout=3000)
    st = page.evaluate("() => ({ who: [...document.querySelectorAll('.pk-who')].map(b => [b.querySelector('b').textContent, b.disabled]), paper: document.querySelector('.pk-paper').textContent })")
    if ['เอ', True] not in st['who'] or any(w[0] in ('บอย', 'ทดสอบ') for w in st['who']):
        raise AssertionError('prank targets wrong: ' + json.dumps(st['who'], ensure_ascii=False))
    if 'ความลับวันนี้' in st['paper'] or 'ลอยนวล' not in st['paper'] or 'เลื่อนขั้น' not in st['paper']:
        raise AssertionError('paper wrong: ' + st['paper'])
    shot('prank')
    # phones: the fixed exit button must not sit on the page (it hid the hearts once, and no layout check saw it)
    hid = page.evaluate("() => { const e = document.querySelector('#gmExit'), r = e && e.getBoundingClientRect(); return !!(r && r.width && document.querySelector('.prank > *').getBoundingClientRect().top + scrollY < r.bottom); }")
    if hid:
        raise AssertionError('exit button covers the top of the prank screen')
    # 1) today's villager prank: find all three, name the right one
    solve('', "() => __cs.sus.findIndex(s => s.n === __cs.by)", label='prank')
    shot('prank-end')
    r = page.evaluate("() => [Prog.get().coins, JSON.stringify(Prog.get().room), Prank.last(), Prank.waiting()]")
    if r[0] - before[0] < 300 or r[1] != before[1] or not r[2]['ok'] or r[2]['g'] != 3 or r[3]:
        raise AssertionError('villager case: ' + json.dumps([before[0], r[0], r[1] == before[1], r[2], r[3]], ensure_ascii=False))
    # 2) prank พี่ฝน through the screen: hide one thing, slip one in, move one; then a clue
    page.click('.prank [data-home]')
    page.locator('.pk-who', has_text='พี่ฝน').click()
    page.wait_for_selector('.pk-tray', timeout=5000)
    page.wait_for_timeout(300)
    mid = lambda n: page.evaluate("n => { const r = PrankCore.cleanRoom({ w: 22, items: [['window_big',5,0,0],['pc_desk',2,4,0],['chair_red',3,5,0],['plant_pot',10,3,0],['sofa_grey',6,6,0],['table_wood',12,5,0],['jar',12,5,0],['bookshelf',16,3,0],['rug_blue',8,7,0],['pic_cat',2,0,0],['tree',19,4,0]] }), it = r.items.find(i => i[0] === n), b = PrankCore.box(r, r.items, it); return [b.x + b.w / 2, b.y + b.h / 2]; }", n)
    tap(*mid('bookshelf'))
    page.wait_for_selector('.prank [data-m=rm]', timeout=2000)
    shot('prank-make')
    page.click('.prank [data-m=rm]')
    page.click('.prank [data-ad=pizza]')
    page.wait_for_selector('.prank [data-x]')
    shot('prank-place')
    tap(15.5 * 32, 8.5 * 32)
    tap(*mid('tree'))
    page.click('.prank [data-m=mv]')
    tap(20.5 * 32, 7.5 * 32)
    page.wait_for_selector('.prank [data-next]', timeout=2000)
    page.click('.prank [data-next]')
    page.wait_for_selector('.pk-clues [data-c]')
    shot('prank-clue')
    page.locator('.pk-clues [data-c]').last.click()
    page.wait_for_selector('.pk-end', timeout=3000)
    rec = page.evaluate("""async () => { const M = await import('/verify/mocks/firebase-database.js'), v = (await M.get(M.ref(null, 'rooms/_prank/r/พี่ฝน'))).val(), O = await loadOnline();
      return { ch: v.ch.map(c => c.k), sus: v.sus.length, me: v.sus.some(s => s.n === 'ทดสอบ'), open: JSON.stringify([v.by, v.clue]).includes('ทดสอบ'), by: PrankCore.show(v.by), true_clue: PrankCore.matches(v.clue, v.sus.filter(s => s.n === 'ทดสอบ')) === 1, again: await O.prankPut('พี่ฝน', { id: 'q', d: Prank.day() }), made: Prank.madeToday() }; }""")
    if rec != {'ch': ['rm', 'ad', 'mv'], 'sus': 4, 'me': True, 'open': False, 'by': 'ทดสอบ', 'true_clue': True, 'again': False, 'made': True}:
        raise AssertionError('prank record: ' + json.dumps(rec, ensure_ascii=False))
    # 3) a coworker pranks me: it arrives live, a wrong guess lets them off, they are told, nobody is paid twice
    page.evaluate("""async () => { const M = await import('/verify/mocks/firebase-database.js'), C = PrankCore, r = C.rng('x'), room = C.cleanRoom(Prog.get().room), ps = await (await loadOnline()).listProfiles(20), by = ps.find(p => p.n === 'พี่ฝน');
      M.set(M.ref(null, 'rooms/_prank/r/ทดสอบ'), { id: 'real1', d: Prank.day(), t: Date.now(), st: 'new', by: C.hide('พี่ฝน'), room, ch: C.auto(room, r), clue: ['wall', 'wall_pink'], sus: C.suspects(by, ps.filter(p => p.n !== 'พี่ฝน'), r) }); }""")
    page.wait_for_function("!!Prank.human()", timeout=2000)
    page.click('.prank [data-home]')
    solve('', "() => __cs.sus.findIndex(s => s.n !== __cs.by)", wrong=True)
    shot('prank-lost')
    e = page.evaluate("""async () => { const O = await loadOnline(), t = await O.prankResults('พี่ฝน'), txt = document.querySelector('.pk-end').textContent; return { told: t.map(x => [x.o, x.c]), twice: (await O.prankResults('พี่ฝน')).length, close: await O.prankClose('ทดสอบ', 'real1'), leak: txt.includes('พี่ฝน') && !txt.includes('ไม่ใช่ พี่ฝน'), human: !!Prank.human(), room: JSON.stringify(Prog.get().room) }; }""")
    if e['told'] != [['ทดสอบ', 0]] or e['twice'] or e['close'] or e['leak'] or e['human'] or e['room'] != before[1]:
        raise AssertionError('pranked by a coworker: ' + json.dumps({k: v for k, v in e.items() if k != 'room'}, ensure_ascii=False))
    # 4) a damaged record is cleared instead of blocking the room, and the once-only popup leads to the desk
    page.evaluate("async () => { const M = await import('/verify/mocks/firebase-database.js'); M.set(M.ref(null, 'rooms/_prank/r/ทดสอบ'), { id: 'bad1', d: Prank.day(), t: Date.now(), st: 'new', by: '', ch: [{ k: 'zz' }] }); }")
    page.wait_for_function("!!Prank.human()", timeout=2000)
    if page.evaluate("async () => { const c = await Prank.open(await loadOnline()); return c || Prank.human(); }"):
        raise AssertionError('a damaged prank record was not cleared')
    page.evaluate("goHome()")
    page.evaluate("async () => { const M = await import('/verify/mocks/firebase-database.js'); M.set(M.ref(null, 'rooms/_prank/r/ทดสอบ'), { id: 'real2', d: Prank.day(), t: Date.now(), st: 'new' }); }")
    page.wait_for_function("!!Prank.human() && document.querySelector('.vil-nav [data-px=prankBtn]').classList.contains('vn-dot')", timeout=2000)
    page.evaluate("() => { document.querySelectorAll('.overlay').forEach(o => o.remove()); Prank.popup(); Prank.popup(); }")
    if page.locator('.pk-pop').count() != 1:
        raise AssertionError('prank popup must show exactly once')
    shot('prank-popup')
    page.click('.pk-pop [data-go]')
    page.wait_for_selector('.pk-case.hot', timeout=3000)


FIND_ALL = """(only) => { const F = __find, sc = F.sc, W = FindScene.W, H = FindScene.H, cnt = new Map(), bad = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = sc.at(x, y); if (q && q.want) { const a = cnt.get(q) || []; a.push([x, y]); cnt.set(q, a); } }
  sc.targets.forEach((t, i) => { if (F.st.got[i] || (only && t.kind !== only)) return; const a = cnt.get(t), p = a[a.length >> 1]; F.look(p[0], p[1], 2.2); const s = F.toS(...p);
    if (document.elementFromPoint(...s)?.id !== 'cv') bad.push(i + ' covered'); F.tap(...s); if (!F.st.got[i]) bad.push(i); }); return bad; }"""


def find(page, base, shot):
    """เพื่อนอยู่ไหน?: village button, find everything once for coins, hide, come back, tomorrow's paper, boss key from inside the frame."""
    def frame():
        page.wait_for_selector('.game-find iframe', timeout=5000)
        for _ in range(100):
            f = next((f for f in page.frames if '/find.html' in f.url), None)
            try:
                if f and f.evaluate('!!window.__find'):
                    return f
            except Exception:
                pass
            page.wait_for_timeout(100)
        raise AssertionError('find.html did not start')

    def fits(f, label):
        bad = f.evaluate("""() => { const o = [], vis = e => e.getBoundingClientRect().width > 0; if (document.documentElement.scrollWidth > innerWidth) o.push('sideways');
          document.querySelectorAll('button').forEach(b => { if (!vis(b)) return; const r = b.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth + 1 || r.height < 43.5 || r.width < 43.5) o.push([b.id || b.className, r.width | 0, r.height | 0]); if (b.scrollWidth > b.clientWidth + 1) o.push('cut: ' + b.textContent); }); return o; }""")
        if bad:
            raise AssertionError(f'{label} layout: ' + json.dumps(bad[:5], ensure_ascii=False))

    page.goto(base + '/index.html?test=1')
    page.wait_for_function("window.__app && typeof Find !== 'undefined'", timeout=5000)
    page.evaluate("() => { store.set('name', 'ทดสอบ'); store.set('news', NEWS[0].id); }")
    page.reload()
    page.wait_for_selector('.vm-fd.on', timeout=8000)
    page.evaluate("() => document.querySelectorAll('body>.overlay').forEach(o => o.remove())")
    if not page.evaluate("() => { const b = document.querySelector('.vm-fd'), r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= 44 && r.left >= 0 && r.bottom <= innerHeight && b.contains(t); }"):
        raise AssertionError('village find button is hidden or covered')
    shot('find-entry')
    page.click('.vm-fd')
    f = frame()
    fits(f, 'intro')
    shot('find-intro')
    f.click('#modal .go')
    page.wait_for_timeout(400)
    fits(f, 'play')
    ex = page.evaluate("() => { const e = document.querySelector('#gmExit').getBoundingClientRect(), d = document.querySelector('.game-find iframe').getBoundingClientRect(); return e.width ? e.right - d.left : 0; }")
    if ex and f.evaluate("document.querySelector('#title').getBoundingClientRect().left") < ex:
        raise AssertionError('exit button covers the counter')
    shot('find-play')
    # coins: 5 x 60, paid once
    econ = "() => Prog.get().coins + 0"
    c0 = page.evaluate("() => { window.__paid = []; const g = Prog.give; Prog.give = (n, x, s) => { if (s === 'find') __paid.push(n); return g(n, x, s); }; return Prog.get().coins; }")
    bad = f.evaluate(FIND_ALL, 'friend')
    if bad:
        raise AssertionError(f'friends not tappable: {bad}')
    f.wait_for_selector('#modal .tm', timeout=4000)
    if page.evaluate("__paid.reduce((a, b) => a + b, 0)") != 300 or page.evaluate(econ) < c0 + 300:
        raise AssertionError('friends pay: ' + str(page.evaluate('__paid')))
    fits(f, 'friends')
    shot('find-friends')
    # boss key pressed while the game has the keyboard
    f.focus('#modal .go')
    page.keyboard.press('Escape')
    if page.evaluate("document.querySelector('#boss').hidden"):
        raise AssertionError('boss key does not work inside the game')
    page.keyboard.press('Escape')
    if not page.evaluate("document.querySelector('#boss').hidden"):
        raise AssertionError('boss key does not close again')
    # hide for tomorrow, then carry on with today
    f.click('#modal .go')
    page.wait_for_timeout(300)
    ok = f.evaluate("() => { for (let k = 0; k < 400; k++) { __find.look(1200, 300, 2); __find.tap(...__find.toS(900 + (k * 37) % 700, 130 + (k * 53) % 440)); if (__find.mine.q.ok) return true; } return false; }")
    if not ok:
        raise AssertionError('no hiding spot found')
    fits(f, 'hide')
    shot('find-hide')
    f.click('#hide [data-ok]')
    if f.locator('[data-skip]').count():
        raise AssertionError('players can skip to tomorrow')
    f.click('#modal [data-more]')
    page.wait_for_timeout(200)
    if f.evaluate("Object.keys(__find.st.got).length") != 5:
        raise AssertionError('progress lost after hiding')
    bad = f.evaluate(FIND_ALL, '')
    if bad:
        raise AssertionError(f'items not tappable: {bad}')
    f.wait_for_selector('#modal .nums', timeout=4000)
    fits(f, 'all')
    shot('find-all')
    f.click('#modal [data-home]')
    page.wait_for_selector('.vm-fd', timeout=5000)
    paid = page.evaluate("__paid.reduce((a, b) => a + b, 0)")
    if paid != 1150:
        raise AssertionError(f'a full day pays {paid}, not 1150')
    # same day again: nothing left to earn
    page.evaluate("() => Find.go()")
    f = frame()
    f.wait_for_selector('#modal .nums', timeout=3000)
    f.click('#modal [data-home]')
    if page.evaluate("__paid.reduce((a, b) => a + b, 0)") != 1150:
        raise AssertionError('reopening paid again')
    # three days later (a weekend): the paper still comes, once
    page.evaluate("() => { const D = Date.now; Date.now = () => D() + 3 * 864e5; Find.go(); }")
    f = frame()
    f.wait_for_selector('.paper', timeout=3000)
    fits(f, 'paper')
    if 'ตัวละครในเกม' not in f.inner_text('.paper'):
        raise AssertionError('the paper must say the searchers are characters')
    shot('find-paper')
    f.click('#modal .go')
    if f.evaluate("Object.keys(__find.st.got).length") or 'เริ่มหา' not in f.inner_text('#modal .go'):
        raise AssertionError('new day did not start fresh')
    page.evaluate("() => { goHome(); Find.go(); }")
    f = frame()
    if f.locator('.paper').count():
        raise AssertionError('paper shown twice')


SCREENS = {'office': office, 'prank': prank, 'find': find, 'farm': farm, 'hub': hub, 'news': news, 'welcome': welcome, 'tower': tower, 'village': village, 'forest': forest, 'spot': solo('spot'), 'run': solo('run'), 'whack': solo('whack'), 'stack': solo('stack', 600),
           'tetris': solo('tetris'), 'stamp': solo('stamp'), 'barista': solo('barista', 2500), 'toss': solo('toss'), 'slack': solo('slack', 2000), 'conga': solo('conga', 2000), 'prism': solo('prism'), 'desk': solo('desk'), 'dungeon': dungeon, 'dungeon-leave': dungeon_leave,
           'party': party2d}


def main():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--vp', default='')
    ap.add_argument('--engine', default='chromium', choices=('chromium', 'webkit'), help='webkit = the Safari engine')
    a = ap.parse_args()
    screens = [s for s in SCREENS if not a.only or s in a.only.split(',')]
    want = {VP_ALIAS.get(v, v) for v in a.vp.split(',') if v}
    if want - set(VIEWPORTS):
        sys.exit(f"unknown viewport {', '.join(sorted(want - set(VIEWPORTS)))}; use {', '.join(VIEWPORTS)} (mobile = narrow)")
    vps = [v for v in VIEWPORTS if not want or v in want]
    OUT.mkdir(parents=True, exist_ok=True)
    httpd, base = serve()
    report, failed = [], 0
    with sync_playwright() as pw:
        args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
        browser = None
        # bundled Chromium (CI); some Windows PCs block its exe ("spawn UNKNOWN"), so fall back to installed Edge/Chrome
        if a.engine == 'webkit':
            browser = pw.webkit.launch()
            print(f'browser: webkit {browser.version}')
        for channel in (() if browser else (None, 'msedge', 'chrome')):
            try:
                browser = pw.chromium.launch(args=args, **({'channel': channel} if channel else {}))
                print(f'browser: {channel or "bundled chromium"} {browser.version}')
                break
            except Exception as e:
                print(f'browser {channel or "bundled chromium"} unavailable: {str(e).splitlines()[0][:90]}')
        if not browser:
            sys.exit('no Chromium-based browser could be launched')
        for vp in vps:
            for name in screens:
                ctx = browser.new_context(**VIEWPORTS[vp], locale='th-TH')
                page = ctx.new_page()
                errors, backend, shots = [], [], []
                page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
                page.on('console', lambda m: m.type == 'error' and not any(k in (m.text + str(m.location)) for k, _ in ALLOW_CONSOLE) and errors.append(f'console: {m.text[:200]}'))

                def route(r, backend=backend):
                    if any(h in r.request.url for h in REAL_BACKENDS):
                        backend.append(r.request.url[:120]); return r.abort()
                    r.continue_()
                page.route('**/*', route)

                findings = {'fail': [], 'warn': [], 'phone': [], 'fps': []}

                def shot(label, running=False, frame=False, page=page, vp=vp, shots=shots, findings=findings, name=name):
                    # measure only after entrance animations (e.g. dialog pop-in scale) have settled
                    # the level-up popup is a 9-second celebration with its own buttons; close it so it never hides the screen under test
                    page.evaluate("document.querySelectorAll('.pf-up').forEach(e => e.remove())")
                    page.wait_for_function("document.getAnimations().every(a => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity)", timeout=3000)
                    res = page.evaluate(CHECKS, VIEWPORTS[vp].get('has_touch', False))
                    findings['fail'] += [f'[{label}] {x}' for x in res['fail']]
                    findings['warn'] += [f'[{label}] {x}' for x in res['warn']]
                    if vp in PHONE_VPS:
                        ph = page.evaluate(PHONE_CHECKS, {'running': running, 'keys': running or label.startswith('village'),
                                                          'narrow': VIEWPORTS[vp]['viewport']['width'] <= 390})
                        findings['phone'] += [f'[{label}] {x}' for x in ph]
                        findings['fail' if PHONE_STRICT else 'warn'] += [f'[{label}] phone: {x}' for x in ph]
                    if frame:
                        fr = page.evaluate(FRAME_JS)
                        if fr:
                            if not fr['fit']:   # a whole-room game (toss) has its own scale
                                FRAMES.setdefault(vp, {})[name] = fr['k']
                            if not fr['fit'] and fr['ch'] > fr['wh'] * fr['k'] + 2:
                                findings['fail'].append(f"[{label}] frame: stage {fr['ch']:.0f} px tall, world {fr['wh']} x scale {fr['k']} = {fr['wh'] * fr['k']:.0f}")
                            if fr['bottom'] > fr['vh'] + 1:
                                findings['fail'].append(f"[{label}] frame: deck ends at {fr['bottom']:.0f} px, below the window ({fr['vh']} px)")
                    f = OUT / f'{label}@{vp}{"-wk" if a.engine == "webkit" else ""}.png'
                    # full-page capture resizes the emulated viewport and drops touch emulation for later checks,
                    # so only the hub (its first shot) is captured full length
                    page.screenshot(path=str(f), full_page=(label == 'hub'))
                    shots.append({'label': label, 'file': f.name, 'height': res['height']})
                    if running and a.engine == 'chromium':  # frame rate (CPU throttling is Chromium only) while the game runs (after the screenshot, so the shot shows early play)
                        fr = measure_fps(page)
                        findings['fps'].append({'label': label, **fr})
                        if fr['fps'] < FPS_WARN:
                            findings['warn'].append(f"[{label}] {fr['fps']} fps < {FPS_WARN} (worst frame {fr['worst']} ms, CPU {FPS_THROTTLE}x slower, simulated)")

                t0 = time.time()
                try:
                    SCREENS[name](page, base, shot)
                except Exception as e:  # readiness timeout, blank canvas, ...
                    findings['fail'].append(f'[{name}] {type(e).__name__}: {str(e).splitlines()[0][:200]}' + ''.join(f' @run.py:{f.lineno}' for f in __import__('traceback').extract_tb(e.__traceback__) if f.filename.endswith('run.py'))[-40:])
                    try: page.screenshot(path=str(OUT / f'{name}-ERROR@{vp}.png'), full_page=True)
                    except Exception: pass
                findings['fail'] += errors + [f'real backend hit: {u}' for u in backend]
                ok = not findings['fail']
                failed += not ok
                report.append({'screen': name, 'viewport': vp, 'ok': ok, 'secs': round(time.time() - t0, 1), **findings, 'shots': shots})
                fps = ''.join(f", {f['fps']} fps worst {f['worst']} ms" for f in findings['fps'])
                ph = f", {len(findings['phone'])} phone" if vp in PHONE_VPS else ''
                print(f"{'PASS' if ok else 'FAIL'}  {name:8} {vp:8} {len(findings['fail'])} fail, {len(findings['warn'])} warn{ph}{fps}")
                for x in findings['fail'][:8]: print('      -', x)
                ctx.close()
        browser.close()
    httpd.shutdown()
    for vp, ks in FRAMES.items():
        if len(set(ks.values())) > 1:
            failed += 1
            print(f'FAIL  frame    {vp:8} art scale differs between games: ' + ', '.join(f'{g} {k}' for g, k in ks.items()))
        elif ks:
            print(f'frame scale {vp}: {next(iter(ks.values()))} ({len(ks)} games)')
    (OUT / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    fr = [(r['screen'], r['viewport'], f) for r in report for f in r['fps']]
    if fr:
        print(f'\nframe rate (CPU {FPS_THROTTLE}x slower, {FPS_MS // 1000} s, simulated; warn under {FPS_WARN}):')
        for sc, vp, f in fr:
            print(f"  {f['label']:14} {vp:8} {f['fps']:6.1f} fps  worst {f['worst']:6.1f} ms{'  < ' + str(FPS_WARN) if f['fps'] < FPS_WARN else ''}")
    print(f'\n{len(report) - failed}/{len(report)} passed · screenshots + report.json in {OUT}')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
