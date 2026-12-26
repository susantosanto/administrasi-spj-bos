// ASIK — Fase 9: SEED DATA NYATA/DEMO DIHAPUS.
// Tidak ada data sekolah/keuangan/bukti nyata di default. App memakai key `spj_*` + `asik-core` (bersih).
// `MOCK_*` tetap di-ekspor (kompat impor) tapi KOSONG; `seedMockData` NO-OP agar tidak menanam data.
export const MOCK_SCHOOLS = []
export const MOCK_PENDATAAN = []
export const MOCK_UPLOADS = []
export const MOCK_BUKTI_FISIK = { administrasi: [], keuangan: [], sarpras: [] }
export const MOCK_WORKSHOP = { perencanaan: [], pelaksanaan: [] }
export const MOCK_DOKUMEN_WAJIB = []
export const MOCK_REALISASI = []

import storageHelper from '../utils/storageHelper'

// Fase 9: tidak menanam data apa pun; tidak menulis key; `seeded` tidak di-set.
export function seedMockData() {
  // no-op (kunci storage untuk data nyata ditanam oleh pengguna/impor, bukan seed repo)
  void storageHelper
}
