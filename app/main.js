const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// 데이터 파일 위치: 사용자 데이터 폴더(app.getPath('userData'))/pagebook-data.json
const dataFile = () => path.join(app.getPath('userData'), 'pagebook-data.json');

function readData() {
  try { return JSON.parse(fs.readFileSync(dataFile(), 'utf8')); } catch (e) { return null; }
}
function writeData(d) {
  try {
    const f = dataFile(), tmp = f + '.tmp';
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(d));
    fs.renameSync(tmp, f); // 저장 도중 꺼져도 파일이 깨지지 않도록 임시 파일 후 교체
  } catch (e) { console.error('save failed', e); }
}

ipcMain.on('store:load', (e) => { e.returnValue = readData(); });
ipcMain.on('store:save', (e, d) => writeData(d));
ipcMain.on('store:path', (e) => { e.returnValue = dataFile(); });

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 760, minHeight: 520,
    title: '니모', backgroundColor: '#ffffff',
    icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

// 앱 이름이 바뀌어도 기존 노트 데이터가 그대로 보이도록 저장 폴더를 고정합니다
app.setPath('userData', path.join(app.getPath('appData'), 'pagebook'));
app.setAppUserModelId('local.pagebook.app');
app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
