// ASIK — Backup / Restore / Reset nyata untuk storage my-app (prefix `spj_`).
// Backup = seluruh key `spj_*` → 1 file JSON (tanpa secret: key AI/auth tidak ikut).
// Restore = tulis ulang key dari file (dengan konfirmasi jumlah key).
// Reset = hapus key data (auth/auth_user dipertahankan supaya tidak logout paksa).
import storageHelper from '../utils/storageHelper'

export const BACKUP_FILE_VERSION = 1
const SECRET_RE = /(pass(word)?|secret|token|api[-_]?key|credential|kredensial|ai_cfg|ai_config|vault|sec_v)/i
const KEEP_ON_RESET = ['auth', 'auth_user']
const RESETTABLE_ASIK_KEYS = ['asik_meetings', 'asik_honor', 'asik_transpor', 'asik_rkas12']

/** Kunci yang AMAN diekspor (tanpa secret). */
export function safeKeys(all = storageHelper.getAll()) {
  return Object.keys(all).filter((k) => !SECRET_RE.test(k))
}

/** Seluruh data aman → objek backup. */
export function buildBackupPayload(all = storageHelper.getAll()) {
  const keys = safeKeys(all)
  const data = {}
  keys.forEach((k) => { data[k] = all[k] })
  return {
    app: 'ASIK',
    kind: 'storage-backup',
    backupFileVersion: BACKUP_FILE_VERSION,
    exportedAt: new Date().toISOString(),
    keyCount: keys.length,
    data,
  }
}

/** Unduh payload sebagai file .json. */
export function downloadBackup(payload = buildBackupPayload()) {
  const stamp = String(payload.exportedAt || new Date().toISOString()).slice(0, 19).replace(/[:T]/g, '-')
  const name = `ASIK-backup-${stamp}.json`
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  const revokeObjectURL = URL.revokeObjectURL?.bind(URL)
  if (typeof revokeObjectURL === 'function') {
    setTimeout(() => revokeObjectURL(url), 1000)
  }
  return name
}

/**
 * Validasi file backup (tanpa menulis).
 * @returns {{ok:boolean, reason?:string, keys:string[], payload:object|null}}
 */
export function validateBackupText(text) {
  let raw
  try { raw = JSON.parse(text) } catch { return { ok: false, reason: 'File bukan JSON yang valid.', keys: [], payload: null } }
  const payload = raw && raw.kind === 'storage-backup' ? raw : (raw && raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data) ? raw : null)
  if (!payload) return { ok: false, reason: 'Bukan file backup ASIK (kind=storage-backup).', keys: [], payload: null }
  const data = payload.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, reason: 'Struktur data backup tidak dikenal.', keys: [], payload: null }
  const keys = Object.keys(data)
  if (keys.length === 0) return { ok: false, reason: 'Backup kosong.', keys: [], payload: null }
  const leaked = keys.filter((k) => SECRET_RE.test(k))
  if (leaked.length > 0) return { ok: false, reason: `File memuat kunci sensitif (${leaked.join(', ')}). Ditolak.`, keys: [], payload: null }
  return { ok: true, keys, payload }
}

/** Tulis ulang key dari payload (non-destructive: key lain tidak dihapus). */
export function applyBackup(payload, helper = storageHelper) {
  const data = payload?.data || {}
  const failedKeys = []
  let written = 0
  for (const [k, v] of Object.entries(data)) {
    if (SECRET_RE.test(k)) continue
    try {
      if (helper.set(k, v) === false) failedKeys.push(k)
      else written++
    } catch {
      failedKeys.push(k)
    }
  }
  return { written, failedKeys }
}

/**
 * Reset data (hapus key `spj_*` kecuali auth).
 * @returns {{removed:number, kept:string[]}}
 */
export function resetAllData(helper = storageHelper) {
  const all = helper.getAll()
  const keys = new Set([...Object.keys(all), ...RESETTABLE_ASIK_KEYS])
  const removed = []
  const failedKeys = []
  const kept = []
  for (const k of keys) {
    if (KEEP_ON_RESET.includes(k)) { kept.push(k); continue }
    try {
      helper.remove(k)
      if (Object.prototype.hasOwnProperty.call(helper.getAll(), k)) failedKeys.push(k)
      else removed.push(k)
    } catch {
      failedKeys.push(k)
    }
  }
  return { removed: removed.length, removedKeys: removed, failedKeys, kept }
}

export default { buildBackupPayload, downloadBackup, validateBackupText, applyBackup, resetAllData, safeKeys }
