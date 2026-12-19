const { app, BrowserWindow, dialog, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const WebSocket = require('ws');
const { WebSocketServer } = require('ws');

// Keep the per-launch localhost hostname pinned to the loopback interface.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP *.localhost 127.0.0.1');

const REMOTE_HOST = 'resin-operator-academy-web-production.up.railway.app';
const REMOTE_ORIGIN = 'https://' + REMOTE_HOST;
const DIST_ROOT = path.resolve(__dirname, '..', 'dist');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm'
};

let mainWindow;
let localServer;
let localWss;
let localOrigin = '';
let localHost = '';

function rejectRequest(res, status, message) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(message);
}

function isTrustedLocalRequest(req) {
  if (req.headers.host !== localHost) return false;
  if (!req.headers.origin) return false;
  try {
    return new URL(req.headers.origin).origin === localOrigin;
  } catch {
    return false;
  }
}

function proxyApiRequest(req, res, requestUrl) {
  const isReadOnly = req.method === 'GET' || req.method === 'HEAD';
  if (req.headers.origin && !isTrustedLocalRequest(req)) {
    rejectRequest(res, 403, 'Forbidden');
    return;
  }
  if (!isReadOnly && !isTrustedLocalRequest(req)) {
    rejectRequest(res, 403, 'Forbidden');
    return;
  }

  const headers = {
    host: REMOTE_HOST,
    origin: REMOTE_ORIGIN,
    referer: REMOTE_ORIGIN + '/',
    accept: req.headers.accept || '*/*',
    'user-agent': req.headers['user-agent'] || 'Resin Operator Academy Desktop'
  };
  for (const name of ['cookie', 'content-type', 'content-length', 'accept-encoding']) {
    if (req.headers[name]) headers[name] = req.headers[name];
  }

  const upstream = https.request({
    hostname: REMOTE_HOST,
    port: 443,
    method: req.method,
    path: requestUrl.pathname + requestUrl.search,
    headers
  }, upstreamRes => {
    const responseHeaders = { ...upstreamRes.headers };
    if (Array.isArray(responseHeaders['set-cookie'])) {
      // The session cookie is scoped to this loopback-only desktop origin.
      // Railway remains HTTPS; Secure is removed only on the local cookie copy.
      responseHeaders['set-cookie'] = responseHeaders['set-cookie'].map(value => value.replace(/;\s*Secure/ig, ''));
    }
    res.writeHead(upstreamRes.statusCode || 502, responseHeaders);
    upstreamRes.pipe(res);
  });

  upstream.on('error', error => {
    console.error('Desktop API connection failed:', error.message);
    if (!res.headersSent) rejectRequest(res, 502, 'Не удалось связаться с сервером. Проверь интернет.');
    else res.destroy();
  });
  req.on('aborted', () => upstream.destroy());
  req.pipe(upstream);
}

function serveLocalFile(req, res, requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    rejectRequest(res, 400, 'Bad request');
    return;
  }

  const requestedPath = path.resolve(DIST_ROOT, pathname === '/' ? 'index.html' : '.' + pathname);
  if (!requestedPath.startsWith(DIST_ROOT + path.sep) && requestedPath !== path.join(DIST_ROOT, 'index.html')) {
    rejectRequest(res, 403, 'Forbidden');
    return;
  }

  let filePath = requestedPath;
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    if (path.extname(pathname)) {
      rejectRequest(res, 404, 'Not found');
      return;
    }
    filePath = path.join(DIST_ROOT, 'index.html');
  }

  res.writeHead(200, {
    'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) rejectRequest(res, 500, 'Unable to read local game file');
    else res.destroy();
  });
  stream.pipe(res);
}

function getLocalHostName() {
  const hostFile = path.join(app.getPath('userData'), 'desktop-hostname.txt');
  try {
    const saved = fs.readFileSync(hostFile, 'utf8').trim();
    if (/^roa-[a-f0-9]{32}\.localhost$/.test(saved)) return saved;
  } catch {
    // A new per-install hostname will be created below.
  }

  const hostname = 'roa-' + crypto.randomBytes(16).toString('hex') + '.localhost';
  fs.writeFileSync(hostFile, hostname, { mode: 0o600 });
  return hostname;
}

function startLocalServer() {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(path.join(DIST_ROOT, 'index.html'))) {
      reject(new Error('Файлы игры не найдены. Переустанови приложение или обнови его.'));
      return;
    }

    localWss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
    localServer = http.createServer((req, res) => {
      let requestUrl;
      try {
        requestUrl = new URL(req.url, localOrigin || 'http://127.0.0.1');
      } catch {
        rejectRequest(res, 400, 'Bad request');
        return;
      }

      if (req.headers.host !== localHost) {
        rejectRequest(res, 403, 'Forbidden');
        return;
      }
      if (requestUrl.origin !== localOrigin) {
        rejectRequest(res, 400, 'Bad request');
        return;
      }

      if (requestUrl.pathname.startsWith('/api/')) {
        proxyApiRequest(req, res, requestUrl);
        return;
      }
      serveLocalFile(req, res, requestUrl);
    });

    localServer.on('upgrade', (req, socket, head) => {
      let requestUrl;
      try {
        requestUrl = new URL(req.url, localOrigin);
      } catch {
        socket.destroy();
        return;
      }

      if (
        req.headers.host !== localHost ||
        requestUrl.origin !== localOrigin ||
        requestUrl.pathname !== '/multiplayer' ||
        req.headers.origin !== localOrigin ||
        !req.headers.cookie
      ) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      localWss.handleUpgrade(req, socket, head, client => {
        const upstream = new WebSocket('wss://' + REMOTE_HOST + '/multiplayer', {
          headers: {
            Cookie: req.headers.cookie,
            Origin: REMOTE_ORIGIN
          },
          maxPayload: 8192
        });
        const queuedMessages = [];

        client.on('message', (data, isBinary) => {
          if (upstream.readyState === WebSocket.OPEN) upstream.send(data, { binary: isBinary });
          else if (upstream.readyState === WebSocket.CONNECTING) queuedMessages.push([data, isBinary]);
        });

        upstream.on('open', () => {
          for (const [data, isBinary] of queuedMessages.splice(0)) {
            if (client.readyState === WebSocket.OPEN) upstream.send(data, { binary: isBinary });
          }
        });
        upstream.on('message', (data, isBinary) => {
          if (client.readyState === WebSocket.OPEN) client.send(data, { binary: isBinary });
        });
        upstream.on('close', () => {
          if (client.readyState === WebSocket.OPEN) client.close(1011, 'Server connection closed');
        });
        upstream.on('error', error => {
          console.error('Desktop multiplayer connection failed:', error.message);
          if (client.readyState === WebSocket.OPEN) client.close(1011, 'Server connection failed');
        });
        client.on('close', () => {
          if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) upstream.close();
        });
        client.on('error', () => upstream.terminate());
      });
    });

    localServer.once('error', reject);
    localServer.listen(0, '127.0.0.1', () => {
      const address = localServer.address();
      const localHostName = getLocalHostName();
      localOrigin = 'http://' + localHostName + ':' + address.port;
      localHost = localHostName + ':' + address.port;
      resolve();
    });
  });
}

function configureMediaPermissions() {
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    let requestingOrigin = '';
    try {
      requestingOrigin = new URL(details.requestingUrl).origin;
    } catch {
      // Invalid or missing requesting URL is never trusted.
    }
    const fromThisApp = requestingOrigin === localOrigin && webContents.getURL().startsWith(localOrigin + '/');
    const audioOnly = permission === 'media' &&
      Array.isArray(details.mediaTypes) &&
      details.mediaTypes.includes('audio') &&
      !details.mediaTypes.includes('video');
    callback(fromThisApp && audioOnly);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#111a20',
    title: 'Resin Operator Academy',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadURL(localOrigin + '/?desktop=1');

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupAutoUpdates() {
  // Updates are checked only in the installed application, never in development.
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('update-available', () => {
    console.log('Resin Operator Academy update found. Downloading...');
  });

  autoUpdater.on('update-downloaded', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      autoUpdater.quitAndInstall();
      return;
    }

    const choice = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Обновление готово',
      message: 'Новая версия Resin Operator Academy скачана.',
      detail: 'Перезапустить приложение сейчас, чтобы установить обновление? Если выбрать «Позже», обновление установится при следующем закрытии приложения.',
      buttons: ['Перезапустить сейчас', 'Позже'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });

    if (choice.response === 0) {
      autoUpdater.quitAndInstall();
    }
  });

  autoUpdater.on('error', error => {
    // A failed check must not prevent the application from starting.
    console.error('Auto-update error:', error);
  });

  autoUpdater.checkForUpdates().catch(error => {
    console.error('Could not check for updates:', error);
  });
}

app.whenReady().then(async () => {
  try {
    await startLocalServer();
    configureMediaPermissions();
    createWindow();
    setupAutoUpdates();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  } catch (error) {
    dialog.showErrorBox('Resin Operator Academy', error.message || 'Не удалось запустить игру.');
    app.quit();
  }
});

app.on('before-quit', () => {
  if (localWss) {
    for (const client of localWss.clients) client.close(1001, 'Application closing');
    localWss.close();
  }
  if (localServer) localServer.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
