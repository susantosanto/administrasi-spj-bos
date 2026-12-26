/**
 * ASIK — Fase 5: Electron shell (scaffolding; belum dijalankan di sini).
 * Menggantikan PowerShell `server_spj_bos.ps1` (spjjf) dengan main-process lokal.
 * - serve `dist` + `/api/db` + `/api/sec-meta` (kontrak sama dengan Vercel `api/*`)
 * - disk nyata di `app.getPath('userData')/data_lokal`, atomic `.bak`
 * - `safeStorage` untuk meta/key lokal; secure context; `app://` / localhost
 * - kunci AI tidak di frontend (proxy `/api/*` / env server); `ASIK_DATA_DIR`
 *
 * electron + electron-builder terpasang (exact-pin di package.json);
 * `"main": "electron/main.cjs"`. Uji lokal: `npm run electron:dev`;
 * installer Windows: `npm run pack:win` (publish: `npm run release:win`,
 * atau push tag v* → workflow Release Windows).
 */
const { app, BrowserWindow, protocol, safeStorage, ipcMain, net } = require('electron')
const http = require('node:http')
const { promises: fs } = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const DIST = path.join(__dirname, '..', 'dist')
let DATA_DIR = ''

function mime(p) {
  if (p.endsWith('.html')) return 'text/html'; if (p.endsWith('.js') || p.endsWith('.mjs')) return 'text/javascript'
  if (p.endsWith('.css')) return 'text/css'; if (p.endsWith('.json')) return 'application/json'
  if (p.endsWith('.svg')) return 'image/svg+xml'; if (p.endsWith('.png')) return 'image/png'; if (p.endsWith('.woff2')) return 'font/woff2'
  return 'application/octet-stream'
}

async function readBody(req) { const chunks = []; for await (const c of req) chunks.push(c); return Buffer.concat(chunks) }

async function atomicWrite(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true }).catch(() => {})
  const tmp = file + '.tmp'
  try { const ex = await fs.readFile(file); await fs.writeFile(file.replace(/\.json$/, '') + '.bak.json', ex) } catch {}
  await fs.writeFile(tmp, data); await fs.rename(tmp, file)
}

function startLocalServer() {
  const dbFile = () => path.join(DATA_DIR, 'asik_appstate_v1.json')
  const metaFile = () => path.join(DATA_DIR, 'vault_meta_spj_bos.json')
  const server = http.createServer(async (req, res) => {
    const url = (req.url || '/').split('?')[0]
    // ---- API: disk sync + vault meta (kontrak sama dengan Vercel api/*) ----
    if (url === '/api/db' || url === '/api/sec-meta') {
      const file = url === '/api/db' ? dbFile() : metaFile()
      if (req.method === 'GET' || req.method === 'HEAD') {
        try { const buf = await fs.readFile(file); res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(req.method === 'HEAD' ? undefined : buf) }
        catch { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(url === '/api/db' ? '{"exists":false}' : '{"exists":false}') }
      }
      if (req.method === 'POST') {
        try { const body = await readBody(req); await atomicWrite(file, body); res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true, bytes: body.length, savedAt: new Date().toISOString() })) }
        catch (e) { res.writeHead(500, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })) }
      }
      res.writeHead(405); return res.end('Method Not Allowed')
    }
    // ---- Static dist ----
    try {
      let p = path.join(DIST, decodeURIComponent(url === '/' ? '/index.html' : url))
      if (!p.startsWith(DIST)) { res.writeHead(403); return res.end() }
      let data
      try { data = await fs.readFile(p) } catch { data = await fs.readFile(path.join(DIST, 'index.html')); p = path.join(DIST, 'index.html') }
      res.writeHead(200, { 'Content-Type': mime(p) }); res.end(data)
    } catch { res.writeHead(404); res.end('Not Found') }
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })))
}

// IPC: safeStorage untuk secret lokal (bukan AI key frontend)
ipcMain.handle('sec:encrypt', (_e, s) => { try { return safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(String(s)).toString('base64') : null } catch { return null } })
ipcMain.handle('sec:decrypt', (_e, b64) => { try { return safeStorage.decryptString(Buffer.from(String(b64), 'base64')) } catch { return null } })

app.whenReady().then(async () => {
  DATA_DIR = process.env.ASIK_DATA_DIR || path.join(app.getPath('userData'), 'data_lokal')
  await fs.mkdir(DATA_DIR, { recursive: true }).catch(() => {})
  // app:// protocol fallback (selain localhost http) — API baru Electron
  // (registerFileProtocol dihapus); handle() + net.fetch(file URL).
  protocol.handle('app', (request) => {
    const url = new URL(request.url)
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html'
    const file = path.join(DIST, rel)
    if (!file.startsWith(DIST)) return new Response('Forbidden', { status: 403 })
    return net.fetch(pathToFileURL(file).toString())
  })
  const { port } = await startLocalServer()
  const win = new BrowserWindow({ width: 1280, height: 800, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } })
  win.loadURL(`http://127.0.0.1:${port}/`)
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) win.reload() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
