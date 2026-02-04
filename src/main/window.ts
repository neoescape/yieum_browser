import { BrowserWindow, screen } from 'electron';
import * as path from 'path';

export function createMainWindow(): BrowserWindow {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  // FHD = 1920x1080, maximize only if screen is FHD or smaller
  const isFHDOrSmaller = width <= 1920 && height <= 1080;

  const mainWindow = new BrowserWindow({
    width: isFHDOrSmaller ? width : 1400,
    height: isFHDOrSmaller ? height : 900,
    minWidth: 800,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#1a1a1a',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true,
      spellcheck: false,
    },
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    if (isFHDOrSmaller) {
      mainWindow.maximize();
    } else {
      mainWindow.center();
    }
    mainWindow.show();
  });

  mainWindow.loadFile(path.join(__dirname, '../../src/renderer/index.html'));

  return mainWindow;
}
