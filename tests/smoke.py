"""니모 스모크 테스트: python3 smoke.py <URL> [electron]"""
import json, sys, time, os
from playwright.sync_api import sync_playwright

URL = sys.argv[1]; ELECTRON = len(sys.argv) > 2 and sys.argv[2] == 'electron'
SHOTS = os.environ.get('SHOTS', 'test-results'); TAG = 'app' if ELECTRON else 'web'
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok), detail)); print(('PASS' if ok else 'FAIL'), name, '|', detail)

MOCK = """
window.__saves = 0; window.__disk = null;
window.nativeStore = { load: () => window.__disk, save: d => { window.__saves++; window.__disk = JSON.parse(JSON.stringify(d)); }, path: () => 'C:/Users/me/AppData/Roaming/pagebook/pagebook-data.json' };
"""
os.makedirs(SHOTS, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1366, 'height': 860}, locale='ko-KR')
    if ELECTRON: ctx.add_init_script(MOCK)
    pg = ctx.new_page(); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and (errors.append(m.text), None))
    pg.goto(URL); pg.wait_for_timeout(800)

    # 1. 첫 화면
    check('1 첫 화면 로딩 (제목·기본 페이지)', pg.title() == '니모' and pg.locator('#tree').inner_text().count('시작하기') == 1,
          f"title={pg.title()}, 사이드바 페이지 {pg.locator('#tree .ti').count()}개")
    pg.screenshot(path=f'{SHOTS}/{TAG}-01-home.png')

    # 2. 새 페이지 + 제목
    n0 = pg.locator('#tree .ti').count()
    pg.click('#newPage'); pg.wait_for_timeout(200)
    pg.fill('input.ptitle', '포트폴리오 테스트 페이지'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    check('2 새 페이지 만들기', pg.locator('#tree').inner_text().count('포트폴리오 테스트 페이지') == 1,
          f"사이드바 {n0} → {pg.locator('#tree .ti').count()}개")

    # 3. / 메뉴로 블록 바꾸기
    ct = pg.locator('.blk .ct').first; ct.click()
    pg.keyboard.type('/할 일'); pg.wait_for_timeout(200)
    menu = pg.locator('#slash').inner_text() if pg.locator('#slash').is_visible() else ''
    pg.keyboard.press('Enter'); pg.keyboard.type('README 쓰기'); pg.wait_for_timeout(200)
    check('3 / 메뉴 → 할 일 블록', '할 일 목록' in menu and pg.locator('.blk.t-todo').count() >= 1,
          f"메뉴 표시={'할 일 목록' in menu}, todo 블록 {pg.locator('.blk.t-todo').count()}개")

    # 4. Enter 로 다음 블록 + 제목 블록
    pg.keyboard.press('Enter'); pg.keyboard.press('Enter')
    pg.keyboard.type('/제목 2'); pg.keyboard.press('Enter'); pg.keyboard.type('기능 정리'); pg.wait_for_timeout(200)
    check('4 Enter 새 블록 + 제목 블록', pg.locator('.blk.t-h2').count() >= 1, f"블록 {pg.locator('.blk').count()}개")

    # 5. 서식: 굵게
    pg.keyboard.press('Enter'); pg.keyboard.type('굵게 테스트')
    pg.keyboard.down('Shift'); [pg.keyboard.press('ArrowLeft') for _ in range(2)]; pg.keyboard.up('Shift')
    pg.keyboard.press('Control+b'); pg.wait_for_timeout(300)
    check('5 글자 굵게 (Ctrl+B)', pg.locator('.blk .ct b').count() >= 1, f"<b> {pg.locator('.blk .ct b').count()}개")

    # 6. 붙여넣기: 여러 줄 → 여러 블록, HTML 은 버리고 글자만
    pg.keyboard.press('End'); pg.keyboard.press('Enter')
    before = pg.locator('.blk').count()
    pg.evaluate("""() => { const c = document.activeElement; const dt = new DataTransfer();
        dt.setData('text/plain', '첫째 줄\\n둘째 줄\\n셋째 줄'); dt.setData('text/html', '<img src=x onerror="window.__p1=1">첫째 줄');
        c.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true})); }""")
    pg.wait_for_timeout(300)
    check('6 붙여넣기 (여러 줄 분리, HTML 차단)', pg.locator('.blk').count() - before >= 2 and not pg.evaluate('window.__p1') and pg.locator('.blk img[src="x"]').count() == 0,
          f"블록 +{pg.locator('.blk').count() - before}, 스크립트 실행={bool(pg.evaluate('window.__p1'))}")
    pg.screenshot(path=f'{SHOTS}/{TAG}-02-editor.png')

    # 7. 데이터베이스 보드
    pg.click('#tree >> text=할 일 관리'); pg.wait_for_timeout(400)
    cols = pg.locator('.board .col').count(); cards = pg.locator('.board .card').count()
    check('7 데이터베이스 보드 (열·카드)', cols >= 3 and cards >= 4, f"열 {cols}개, 카드 {cards}개")
    pg.screenshot(path=f'{SHOTS}/{TAG}-03-board.png')

    # 8. 검색
    pg.keyboard.press('Control+k'); pg.keyboard.type('아이디어'); pg.wait_for_timeout(400)
    tree = pg.locator('#tree').inner_text()
    check('8 검색 (Ctrl+K)', pg.evaluate("document.activeElement.id") == 'q' and '아이디어 노트' in tree and '포트폴리오 테스트 페이지' not in tree,
          f"검색 후 보이는 페이지: {tree.strip().splitlines()[:3]}")
    pg.fill('#q', ''); pg.wait_for_timeout(200)

    # 9. 테마 6종
    seen = []
    for label, key in [('라이트','light'),('다크','dark'),('세피아','sepia'),('🐠 어항','forest'),('🪴 온실','green')]:
        pg.click('#settings'); pg.wait_for_timeout(150); pg.locator('.seg button', has_text=label).first.click(); pg.wait_for_timeout(500)
        seen.append(pg.evaluate("document.documentElement.dataset.theme"))
        if key in ('dark','forest'): pg.keyboard.press('Escape'); pg.mouse.click(700, 500); pg.wait_for_timeout(600); pg.screenshot(path=f'{SHOTS}/{TAG}-04-theme-{key}.png')
        pg.keyboard.press('Escape'); pg.mouse.click(5, 850)
    check('9 테마 전환', seen == ['light','dark','sepia','forest','green'], f"{seen}")

    # 10. 대시보드 홈 (온실)
    pg.click('#newDash'); pg.wait_for_timeout(900)
    check('10 대시보드 홈 (위젯·온실 테마)', pg.locator('.wgrid .wcard').count() >= 3 and pg.evaluate("document.documentElement.dataset.theme") == 'green',
          f"위젯 {pg.locator('.wgrid .wcard').count()}개")
    pg.screenshot(path=f'{SHOTS}/{TAG}-05-dashboard.png')

    # 11. 저장 유지 (새로고침 후)
    pg.wait_for_timeout(400)
    if ELECTRON:
        saves = pg.evaluate('window.__saves'); disk = pg.evaluate('window.__disk')
        ls = pg.evaluate("localStorage.getItem('pagebook-v1')")
        titles = [v['title'] for v in disk['pages'].values()]
        check('11 저장 (데스크톱: nativeStore 로 파일 저장)', saves > 0 and '포트폴리오 테스트 페이지' in titles and ls is None,
              f"save 호출 {saves}회, localStorage 사용={ls is not None}")
    else:
        pg.reload(); pg.wait_for_timeout(800)
        check('11 저장 유지 (새로고침 후)', pg.locator('#tree').inner_text().count('포트폴리오 테스트 페이지') == 1, 'localStorage pagebook-v1')

    # 12. 악성 백업 파일 가져오기
    evil = {'pages': {'x': {'id':'x','parent':None,'title':'가져온 페이지','icon':'','cover':'','type':'page','kids':[],'ts':1,
            'blocks':[{'id':'b1','type':'p','ind':0,'html':'안녕 <img src=x onerror="window.__pwned=1"> <b/onmouseover="window.__pwned=2">굵게</b>'}]}},
            'roots':['x'], 'openId':'x', 'theme':'light', 'accent':'#2383e2', 'expanded':{}, 'size':'m'}
    path = os.path.join(SHOTS, 'evil-backup.json'); json.dump(evil, open(path,'w'))
    pg.click('#settings'); pg.wait_for_timeout(150)
    imp = pg.locator('.pop *', has_text='백업 가져오기').last; imp.click(); pg.wait_for_timeout(150)  # 실수 방지: 두 번 눌러야 열림
    with pg.expect_file_chooser() as fc: pg.locator('.pop *', has_text='한 번 더 누르면').last.click()
    fc.value.set_files(path); pg.wait_for_timeout(800)
    pg.locator('.blk .ct b').first.hover(); pg.wait_for_timeout(200)
    pw = pg.evaluate('window.__pwned'); html = pg.locator('.blk .ct').first.inner_html()
    csp = [e for e in errors if 'Content Security Policy' in e]; errors[:] = [e for e in errors if e not in csp]
    check('12 악성 백업 가져오기 차단', not pw and 'onerror' not in html and 'onmouseover' not in html,
          f"스크립트 실행={bool(pw)}, 남은 HTML={html!r}" + (f", CSP 차단 기록 {len(csp)}건" if csp else ''))

    check('13 콘솔 오류 없음', not errors, '; '.join(errors)[:200])
    b.close()

ok = sum(r[1] for r in results); print(f"\n{TAG}: {ok}/{len(results)} 통과")
json.dump([{'name':n,'ok':o,'detail':d} for n,o,d in results], open(f'{SHOTS}/{TAG}-results.json','w'), ensure_ascii=False, indent=1)
