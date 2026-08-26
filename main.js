const { app, BrowserWindow, globalShortcut, clipboard, screen, ipcMain, net, Tray, Menu, nativeImage } = require('electron');
const path = require('path');

const POPUP_WIDTH = 320;
const POPUP_MIN_HEIGHT = 120;
const POPUP_MAX_HEIGHT = 420;
const CURSOR_OFFSET_X = 16;
const CURSOR_OFFSET_Y = 20;

let popupWindow = null;
let hideTimer = null;
let tray = null;
let isQuitting = false; // phân biệt "đóng popup" với "thoát app thật sự"

function createPopupWindow() {
  popupWindow = new BrowserWindow({
    width: POPUP_WIDTH,
    height: POPUP_MIN_HEIGHT,
    frame: false,
    transparent: false,
    backgroundColor: '#1f1f24',
    resizable: false,
    movable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    focusable: true,
    roundedCorners: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  popupWindow.loadFile('index.html');
  popupWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  popupWindow.on('blur', () => {
    hidePopupWindow();
  });

  // Nếu người dùng bấm nút X (hiếm khi xảy ra vì popup không có khung),
  // chỉ ẩn chứ không hủy cửa sổ, trừ khi đang thoát app thật sự
  popupWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      popupWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  const trayIcon = nativeImage.createFromPath(iconPath);

  // Trên macOS, resize nhỏ lại cho vừa menu bar (khuyến nghị ~16-22px)
  const icon = process.platform === 'darwin'
    ? trayIcon.resize({ width: 18, height: 18 })
    : trayIcon;

  tray = new Tray(icon);
  tray.setToolTip('Dịch Tiếng Nhật Nhanh (Alt+Q)');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Dịch Tiếng Nhật Nhanh', enabled: false },
    { type: 'separator' },
    { label: 'Phím tắt: Alt + Q', enabled: false },
    { type: 'separator' },
    {
      label: 'Khởi động cùng hệ thống',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (menuItem) => {
        app.setLoginItemSettings({ openAtLogin: menuItem.checked });
      },
    },
    { type: 'separator' },
    {
      label: 'Thoát',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    tray.popUpContextMenu();
  });
}

function clampPositionToDisplay(x, y, height) {
  const display = screen.getDisplayNearestPoint({ x, y });
  const { x: dx, y: dy, width, height: screenHeight } = display.workArea;

  let targetX = x + CURSOR_OFFSET_X;
  let targetY = y + CURSOR_OFFSET_Y;

  if (targetX + POPUP_WIDTH > dx + width) {
    targetX = x - POPUP_WIDTH - CURSOR_OFFSET_X;
  }
  if (targetY + height > dy + screenHeight) {
    targetY = y - height - CURSOR_OFFSET_Y;
  }

  targetX = Math.max(dx, Math.min(targetX, dx + width - POPUP_WIDTH));
  targetY = Math.max(dy, Math.min(targetY, dy + screenHeight - height));

  return { x: Math.round(targetX), y: Math.round(targetY) };
}

function hidePopupWindow() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  if (popupWindow && !popupWindow.isDestroyed() && popupWindow.isVisible()) {
    popupWindow.webContents.send('update-translation', { fading: true });
    setTimeout(() => {
      if (popupWindow && !popupWindow.isDestroyed()) popupWindow.hide();
    }, 180);
  }
}

async function translateJaToVi(text) {
  const url = 'http://localhost:5000/translate';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      q: text,
      source: 'ja',
      target: 'vi',
      format: 'text',
    }),
  });

  if (!response.ok) {
    throw new Error(`LibreTranslate API trả về lỗi HTTP ${response.status}`);
  }

  const data = await response.json();

  // LibreTranslate trả về kết quả trong field translatedText
  return data.translatedText || '(Không có kết quả dịch)';
}

function registerShortcut() {
  const ret = globalShortcut.register('Alt+Q', async () => {
    const rawText = clipboard.readText();
    const text = (rawText || '').trim();
    const cursorPosition = screen.getCursorScreenPoint();

    if (!popupWindow || popupWindow.isDestroyed()) return;

    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }

    if (!text) return;

    const { x, y } = clampPositionToDisplay(cursorPosition.x, cursorPosition.y, POPUP_MIN_HEIGHT);
    popupWindow.setBounds({ x, y, width: POPUP_WIDTH, height: POPUP_MIN_HEIGHT });

    popupWindow.showInactive();
    popupWindow.webContents.send('show-popup', { text, position: { x, y } });

    try {
      const translated = await translateJaToVi(text);
      if (!popupWindow || popupWindow.isDestroyed()) return;
      popupWindow.webContents.send('update-translation', { translated });
    } catch (err) {
      console.error('Chi tiết lỗi dịch:', err);
      if (!popupWindow || popupWindow.isDestroyed()) return;
      popupWindow.webContents.send('update-translation', {
        error: 'Không thể dịch. Vui lòng kiểm tra kết nối mạng.',
      });
    }

    hideTimer = setTimeout(hidePopupWindow, 6000);
  });

  if (!ret) {
    console.error('Đăng ký phím tắt Alt+Q thất bại (có thể đã bị ứng dụng khác chiếm dụng).');
  }
}

ipcMain.on('resize-popup', (event, contentHeight) => {
  if (!popupWindow || popupWindow.isDestroyed()) return;

  const newHeight = Math.min(Math.max(Math.ceil(contentHeight), POPUP_MIN_HEIGHT), POPUP_MAX_HEIGHT);
  const currentBounds = popupWindow.getBounds();

  popupWindow.setBounds({
    x: currentBounds.x,
    y: currentBounds.y,
    width: POPUP_WIDTH,
    height: newHeight,
  });
});

ipcMain.on('hide-popup', () => {
  hidePopupWindow();
});

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    app.dock.hide(); // ẩn icon dưới Dock trên macOS, chỉ hiện ở tray (menu bar)
  }

  createPopupWindow();
  createTray();
  registerShortcut();
});

// Không thoát app khi đóng cửa sổ popup — app phải sống trong tray
app.on('window-all-closed', (e) => {
  e.preventDefault();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});