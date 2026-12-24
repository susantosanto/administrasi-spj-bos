// ASIK — bridge data modul Konsumsi / Honor / Transpor ↔ storageHelper.
// Satu sumber kebenaran lokal per modul (snake_case, konsisten dengan kunci app lain).
// Semua fungsi murni baca/tulis; tidak ada secret.
import storageHelper from '../utils/storageHelper'

export const MODUL_KEYS = {
  meetings: 'asik_meetings',
  honor: 'asik_honor',
  transpor: 'asik_transpor',
  rkas12: 'asik_rkas12',
}

const arr = (v) => (Array.isArray(v) ? v : [])

// ---------- Konsumsi (Meeting) ----------
export function loadMeetings() { return arr(storageHelper.get(MODUL_KEYS.meetings, [])) }
export function saveMeetings(list) { storageHelper.set(MODUL_KEYS.meetings, arr(list)) }

// ---------- Honor (periode + penerima per mode) ----------
const HONOR_EMPTY = () => ({ periods: { guru: [], tukang: [], ekskul: [], kuota: [] }, recipients: { guru: [], tukang: [], ekskul: [], kuota: [] } })

export function loadHonor() {
  const raw = storageHelper.get(MODUL_KEYS.honor, null)
  const base = HONOR_EMPTY()
  if (!raw || typeof raw !== 'object') return base
  return {
    periods: { ...base.periods, ...(raw.periods || {}) },
    recipients: { ...base.recipients, ...(raw.recipients || {}) },
  }
}
export function saveHonor(data) { storageHelper.set(MODUL_KEYS.honor, data) }

export const HONOR_MODE_KEYS = ['guru', 'tukang', 'ekskul', 'kuota']

// ---------- Transpor ----------
export function loadTranspor() { return arr(storageHelper.get(MODUL_KEYS.transpor, [])) }
export function saveTranspor(list) { storageHelper.set(MODUL_KEYS.transpor, arr(list)) }

// ---------- Daya Serap 12 Komponen (RKAS/BKU) ----------
export function loadRkas12() {
  const raw = storageHelper.get(MODUL_KEYS.rkas12, null)
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null
}
export function saveRkas12(cfg) { storageHelper.set(MODUL_KEYS.rkas12, cfg) }

// ---------- util ----------
export function newId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}
