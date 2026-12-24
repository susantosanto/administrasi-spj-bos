/**
 * fotoStore — akses seragam data foto/dokumen tersimpan lewat storageHelper.
 *
 * Kenapa ada: sebagian komponen menulis LANGSUNG ke localStorage. Dampaknya:
 *  1) key tanpa prefix `spj_` tidak ikut backup/restore (storageHelper.getAll &
 *     clear menyaring prefix) — foto personel/ruangan/barang hilang saat restore;
 *  2) penulisan melewati peringatan kuota storageAdapter.
 *
 * Aturan: `key` di sini TANPA prefix (storageHelper yang menambah `spj_`).
 * Data lama yang tersimpan tanpa prefix dimigrasikan sekali saat dibaca.
 */
import storageHelper from './storageHelper'

export function loadJson(key, fallback = {}) {
  const tersimpan = storageHelper.get(key, null)
  if (tersimpan !== null && tersimpan !== undefined) return tersimpan
  // Migrasi satu-kali dari penulisan lama (tanpa prefix).
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw)
      storageHelper.set(key, parsed)
      localStorage.removeItem(key)
      return parsed
    }
  } catch {
    /* data lama rusak → pakai fallback */
  }
  return fallback
}

export function saveJson(key, data) {
  return storageHelper.set(key, data)
}

export default { loadJson, saveJson }
