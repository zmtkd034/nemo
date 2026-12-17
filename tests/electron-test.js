// 실제 Electron 으로 니모를 띄워서 확인: node electron-test.js <app 폴더>
const { _electron: electron } = require('playwright-core');
const fs = require('fs'), path = require('path'), os = require('os');
const APP = path.resolve(process.argv[2] || '.');
const out = [];
const check = (name, ok, detail) => { out.push({ name, ok: !!ok, detail }); console.log(ok ? 'PASS' : 'FAIL', name, '|', detail); };
(async () => {
  const launch = () => electron.launch({ args: [APP, '--no-sandbox'], cwd: APP });
  let app = await launch();
  let win = await app.firstWindow(); await win.waitForTimeout(1200);
  const dataFile = path.join(await app.evaluate(({ app }) => app.getPath('userData')), 'pagebook-data.json');
  try { fs.unlinkSync(dataFile); } catch (e) {}

  check('E1 창 열림', (await win.title()) === '니모', `title=${await win.title()}`);
  const iso = await win.evaluate(() => ({ require: typeof require, process: typeof process, store: Object.keys(window.nativeStore || {}).join(',') }));
  check('E2 화면 코드에서 Node 차단 (contextIsolation)', iso.require === 'undefined' && iso.process === 'undefined' && iso.store === 'load,save,path',
        `require=${iso.require}, process=${iso.process}, 열린 함수=${iso.store}`);
  // 테스트 도구가 CSP 를 우회하므로 설정값을 확인한다 (실제 차단은 브라우저 테스트 12번에서 확인)
  const csp = await win.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '');
  const scriptSrc = (csp.split(';').map(x => x.trim()).find(x => x.startsWith('script-src')) || '');
  check('E3 CSP 설정 (외부·인라인 스크립트 금지)', scriptSrc === "script-src 'self'", scriptSrc || '없음');

  await win.click('#newPage'); await win.fill('input.ptitle', 'Electron 저장 테스트'); await win.keyboard.press('Enter');
  await win.waitForTimeout(800);
  const saved = fs.existsSync(dataFile) && JSON.stringify(JSON.parse(fs.readFileSync(dataFile, 'utf8'))).includes('Electron 저장 테스트');
  check('E4 파일로 저장', saved, dataFile.replace(os.homedir(), '~'));
  const tmpLeft = fs.existsSync(dataFile + '.tmp');
  check('E5 임시 파일 남지 않음 (임시 파일→교체 방식)', !tmpLeft, `.tmp 존재=${tmpLeft}`);
  await win.screenshot({ path: process.env.SHOT || 'electron.png' });
  await app.close();

  app = await launch(); win = await app.firstWindow(); await win.waitForTimeout(1200);
  const tree = await win.locator('#tree').innerText();
  check('E6 다시 켜도 노트 유지', tree.includes('Electron 저장 테스트'), '앱 재시작 후 사이드바 확인');
  await app.close();
  console.log(`\nelectron: ${out.filter(r => r.ok).length}/${out.length} 통과`);
  fs.writeFileSync(process.env.RES || 'electron-results.json', JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
