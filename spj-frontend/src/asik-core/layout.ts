// ASIK — layout cetak konsumsi & honor (port spjjf `js/core/constants.js` `getDefaultLayout`; PURE).
// Dipakai builder cetak (konsumsiPrint/honorPrint) sebagai fallback bila `appState.layout` kosong.

export interface KonsumsiHadirLayout {
  tableW: number; no: number; nama: number; jabatan: number; gol: number; vol: number; sat: number; ttd: number; rowH: number; font: number
}
export interface KonsumsiKegiatanLayout { tableW: number; nama: number; nip: number; jabatan: number; ttd: number; rowH: number; font: number }
export interface KonsumsiResumeLayout { font: number; boxH: number }
export interface HonorDaftarLayout { tableW: number; rowH: number; font: number }
export interface HonorKwitansiLayout { tableW: number; font: number }
export interface HonorRekapLayout { tableW: number; font: number }

export interface AsikLayout {
  konsumsi: {
    printMode: 'pisah' | 'gabung'
    hadir: KonsumsiHadirLayout
    kegiatan: KonsumsiKegiatanLayout
    resume: KonsumsiResumeLayout
  }
  honor: {
    daftar: HonorDaftarLayout
    kwitansi: HonorKwitansiLayout
    rekap: HonorRekapLayout
  }
}

/** `spjjf getDefaultLayout` — default lebar kolom/tinggi baris/huruf tiap lembar. */
export function getDefaultLayout(): AsikLayout {
  return {
    konsumsi: {
      printMode: 'pisah',
      hadir: { tableW: 100, no: 4, nama: 24, jabatan: 15, gol: 10, vol: 7, sat: 8, ttd: 32, rowH: 32, font: 9 },
      kegiatan: { tableW: 100, nama: 26, nip: 24, jabatan: 16, ttd: 28, rowH: 36, font: 9.5 },
      resume: { font: 10.5, boxH: 240 },
    },
    honor: {
      daftar: { tableW: 100, rowH: 36, font: 9 },
      kwitansi: { tableW: 100, font: 10.5 },
      rekap: { tableW: 100, font: 9.5 },
    },
  }
}

/**
 * Gabung layout pengguna dengan default (mirror `appState.layout?.x || getDefaultLayout().x`).
 * Non-mutating: hanya menimpa bagian yang tersedia.
 */
export function resolveLayout(override?: Partial<AsikLayout>): AsikLayout {
  const d = getDefaultLayout()
  if (!override) return d
  return {
    konsumsi: { ...d.konsumsi, ...(override.konsumsi || {}) },
    honor: { ...d.honor, ...(override.honor || {}) },
  }
}
