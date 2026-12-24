/**
 * ASIK — Fase 5: `/api/sec-meta` vault meta (SEC_META_KEY `spj_bos_terpadu_sec_v1`).
 * Kontrak selaras spjjf `/api/sec-meta`: GET→bytes atau `{"exists":false}`; POST atomic.
 * HANYA meta brankas (enabled/iterations/salt/wrappedDek/autoLock) — BUKAN kunci/password. AppState terenkripsi di klien.
 * CATATAN Vercel: FS ephemeral → untuk web pakai external store; Electron/self-hosted pakai `ASIK_DATA_DIR`.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

const DATA_DIR = process.env.ASIK_DATA_DIR || path.join(process.cwd(), 'data_lokal')
const META_FILE = 'vault_meta_spj_bos.json'

function metaPath() { return path.join(DATA_DIR, META_FILE) }

export default async function handler(req, res) {
  const file = metaPath()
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
      await fs.mkdir(DATA_DIR, { recursive: true }).catch(() => {})
      const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})
      const tmp = file + '.tmp'
      await fs.writeFile(tmp, body, 'utf8')
      await fs.rename(tmp, file)
      return res.status(200).json({ ok: true, bytes: Buffer.byteLength(body) })
    } catch (err) {
      return res.status(400).json({ ok: false, error: String((err && err.message) || err).replace(/["\\\r\n]/g, ' ') })
    }
  }
  res.setHeader('Allow', 'GET, HEAD, POST')
  return res.status(405).send('Method Not Allowed')
}
