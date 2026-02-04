import { app, BrowserWindow, session, webContents } from 'electron';
import * as path from 'path';
import { createMainWindow } from './window';
import { setupIPC } from './ipc';

// Disable hardware acceleration for low-spec PCs (can be toggled)
const lowSpecMode = process.argv.includes('--low-spec');
if (lowSpecMode) {
  app.disableHardwareAcceleration();
}

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  let mainWindow: BrowserWindow | null = null;

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    // Configure session for Google OAuth
    const ses = session.defaultSession;

    // Set user agent to allow Google login
    ses.setUserAgent(
      ses.getUserAgent().replace(/Electron\/[\d.]+\s/, '')
    );

    // Setup IPC handlers
    setupIPC();

    // Create the main window
    mainWindow = createMainWindow();

    // Handle new window requests from webviews - prevent popups
    app.on('web-contents-created', (event, contents) => {
      // Handle webview new-window events
      contents.setWindowOpenHandler(({ url }) => {
        // Navigate in the webview instead of opening popup
        contents.loadURL(url);
        return { action: 'deny' };
      });

      // Also handle target="_blank" links
      contents.on('will-navigate', (event, url) => {
        // Allow navigation in same webview
      });
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  // Memory optimization: clear cache periodically
  setInterval(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      session.defaultSession.clearCache();
    }
  }, 30 * 60 * 1000); // Every 30 minutes
}
