/**
 * ASIK — Fase 5: `/api/db` disk sync (Vercel serverless / Node self-hosted).
 * Kontrak selaras spjjf `server_spj_bos.ps1` `/api/db` + asik-core `DiskSyncAdapter`:
 *   GET/HEAD → bytes JSON atau `{"exists":false}`
 *   POST     → atomic write + `.bak`, `{"ok":true,"bytes":N,"savedAt":ISO}`
 *
 * CATATAN PENTING (Vercel): filesystem serverless EPHEMERAL & read-only di runtime.
 * Persistensi disk NYATA untuk Vercel perlu external store (Vercel KV/Blob/Postgres).
 * Pada Electron/self-hosted Node, `ASIK_DATA_DIR` menunjuk folder disk nyata → atomic `.bak`.
 * AppState boleh `__encrypted` (AES-256-GCM sisi klien); server tidak melihat plaintext.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

const DATA_DIR = process.env.ASIK_DATA_DIR || path.join(process.cwd(), 'data_lokal')
const DB_FILE = 'asik_appstate_v1.json'
const DB_BAK = 'asik_appstate_v1.bak.json'

async function ensureDir(dir) { try { await fs.mkdir(dir, { recursive: true }) } catch {} }
function targetPath() { return path.join(DATA_DIR, DB_FILE) }
function bakPath() { return path.join(DATA_DIR, DB_BAK) }

export default async function handler(req, res) {
  const file = targetPath()
  if (req.method === 'GET' || req.method === 'HEAD') {
    try {
      const buf = await fs.readFile(file)
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      return res.status(200).send(req.method === 'HEAD' ? undefined : buf)
    } catch {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      return res.status(200).send('{"exists":false}')
    }
  }
  if (req.method === 'POST') {
    try {
      await ensureDir(DATA_DIR)
      const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})
      const bytes = Buffer.byteLength(body)
      // atomic: tulis tmp → backup existing → rename
      const tmp = file + '.tmp'
      // backup existing
      try { const existing = await fs.readFile(file); await fs.writeFile(bakPath(), existing) } catch {}
      await fs.writeFile(tmp, body, 'utf8')
      await fs.rename(tmp, file)
      return res.status(200).json({ ok: true, bytes, savedAt: new Date().toISOString() })
    } catch (err) {
      return res.status(500).json({ ok: false, error: String((err && err.message) || err).replace(/["\\\r\n]/g, ' ') })
    }
  }
  res.setHeader('Allow', 'GET, HEAD, POST')
  return res.status(405).send('Method Not Allowed')
}
