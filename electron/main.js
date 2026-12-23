const { app, BrowserWindow, Notification } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');
const net = require('net');
const next = require('next');
const { createServer } = require('http');
const { parse } = require('url');

// Determine if we are in development mode
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
let mainWindow = null;
let nextProcess = null; // Next.js process handle for dev
let server = null;      // Next.js server handle for production
let alertPollInterval = null;

// Folder that holds data/data.json and uploads/.
// Override with the APPDATA_DIR environment variable. Otherwise: the project
// folder in development, and the per-user app data folder when installed
// (e.g. %APPDATA%\\Game Management).
function getDataDir() {
  if (process.env.APPDATA_DIR) return process.env.APPDATA_DIR;
  return isDev ? path.join(__dirname, '..') : app.getPath('userData');
}

// Optional Basic auth header for the app's own requests when APP_PASSWORD is set.
function authHeaders() {
  const password = process.env.APP_PASSWORD;
  return password ? { Authorization: 'Basic ' + Buffer.from('app:' + password).toString('base64') } : {};
}

// Helper function to find the first available port starting from a given port
function getAvailablePort(startPort) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(startPort, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', () => {
      // Port in use, try the next one
      resolve(getAvailablePort(startPort + 1));
    });
  });
}

// Spawns the Next.js dev server programmatically using node directly (clean process boundary)
function startDevServer(port) {
  return new Promise((resolve, reject) => {
    console.log(`[Electron] Spawning Next.js dev server on port ${port}...`);

    const env = {
      ...process.env,
      PORT: port.toString(),
      APPDATA_DIR: getDataDir()
    };

    // Spawn node directly pointing to Next.js CLI binary to ensure clean signals on Windows
    const nextBin = path.join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next');
    nextProcess = spawn('node', [nextBin, 'dev', '-H', '127.0.0.1', '-p', port.toString()], {
      cwd: path.join(__dirname, '..'),
      env
    });

    nextProcess.stdout.on('data', (data) => {
      console.log(`[Next.js Dev] ${data.toString().trim()}`);
    });

    nextProcess.stderr.on('data', (data) => {
      console.error(`[Next.js Dev Error] ${data.toString().trim()}`);
    });

    // Poll the Next.js home page until it is successfully up
    const pollInterval = setInterval(() => {
      const req = http.get(`http://127.0.0.1:${port}`, (res) => {
        if (res.statusCode === 200) {
          clearInterval(pollInterval);
          console.log('[Electron] Next.js dev server is ready!');
          resolve();
        }
      });
      req.on('error', () => {
        // Not ready yet
      });
    }, 1000);

    // Timeout if dev server fails to start in 45 seconds
    setTimeout(() => {
      clearInterval(pollInterval);
      reject(new Error('Timeout waiting for Next.js dev server'));
    }, 45000);
  });
}

// Starts Next.js programmatic server in production mode
function startProdServer(port) {
  return new Promise(async (resolve, reject) => {
    try {
      console.log(`[Electron] Starting Next.js production server on port ${port}...`);
      const appPath = path.join(__dirname, '..');

      // Inject configuration and path environment variables
      process.env.APPDATA_DIR = getDataDir();
      process.env.PORT = port.toString();
      process.env.NEXT_TELEMETRY_DISABLED = '1';

      // Load Next.js programmatically (loads compiled files from .next folder)
      const nextApp = next({ dev: false, dir: appPath });
      const handle = nextApp.getRequestHandler();

      await nextApp.prepare();

      server = createServer((req, res) => {
        const parsedUrl = parse(req.url, true);
        handle(req, res, parsedUrl);
      });

      server.listen(port, '127.0.0.1', (err) => {
        if (err) return reject(err);
        console.log(`[Electron] Programmatic Next.js production server ready on http://localhost:${port}`);
        resolve();
      });
    } catch (err) {
      reject(err);
    }
  });
}

// The server's background jobs (stock sync, link checks, saved searches) create
// alerts; this shows the new ones as desktop notifications.
function pollAlerts(port) {
  const request = http.request({
    hostname: '127.0.0.1',
    port,
    path: '/api/alerts?notify=1',
    method: 'GET',
    headers: authHeaders(),
  }, (response) => {
    let body = '';
    response.setEncoding('utf8');
    response.on('data', (chunk) => { body += chunk; });
    response.on('end', () => {
      if (response.statusCode !== 200) {
        console.warn(`[Alerts] Poll failed with HTTP ${response.statusCode}`);
        return;
      }
      try {
        const parsed = JSON.parse(body);
        const alerts = Array.isArray(parsed.alerts) ? parsed.alerts : [];
        if (alerts.length === 0 || !Notification.isSupported()) return;
        const show = (title, text) => {
          const n = new Notification({ title, body: text });
          n.on('click', () => {
            if (!mainWindow) return;
            mainWindow.loadURL(`http://localhost:${port}/alerts`);
            mainWindow.show();
            mainWindow.focus();
          });
          n.show();
        };
        if (alerts.length <= 3) {
          for (const a of alerts) show(a.title, a.message);
        } else {
          show(`${alerts.length} new alerts`, alerts.slice(0, 3).map((a) => a.title).join('\n'));
        }
      } catch (error) {
        console.error('[Alerts] Invalid response:', error);
      }
    });
  });
  request.on('error', (error) => console.error('[Alerts] Request failed:', error));
  request.end();
}

function startAlertPolling(port) {
  alertPollInterval = setInterval(() => pollAlerts(port), 60 * 1000);
}
// Creates the centered desktop browser window
function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    center: true,
    title: 'Game Management',
    icon: path.join(__dirname, '..', 'public', 'favicon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,  // Enforces secure sandboxed rendering
      nodeIntegration: false,   // Disables node APIs inside browser window context
    },
  });

  // Answer the app's own Basic-auth prompt automatically when APP_PASSWORD is set.
  mainWindow.webContents.on('login', (event, details, authInfo, callback) => {
    if (process.env.APP_PASSWORD && authInfo.host === 'localhost') {
      event.preventDefault();
      callback('app', process.env.APP_PASSWORD);
    }
  });

  mainWindow.loadURL(`http://localhost:${port}`);

  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    const port = await getAvailablePort(3000);

    if (isDev) {
      await startDevServer(port);
    } else {
      await startProdServer(port);
    }

    createWindow(port);
    startAlertPolling(port);
  } catch (err) {
    console.error('[Electron] Failed to start application:', err);
    app.quit();
  }
});

// Enforce cleanup on application shutdown
app.on('window-all-closed', () => {
  if (alertPollInterval) {
    clearInterval(alertPollInterval);
    alertPollInterval = null;
  }
  if (nextProcess) {
    console.log('[Electron] Terminating Next.js child process...');
    nextProcess.kill('SIGINT');
  }
  if (server) {
    console.log('[Electron] Shutting down Next.js production server...');
    server.close();
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    const activePort = process.env.PORT || '3000';
    createWindow(parseInt(activePort, 10));
  }
});
