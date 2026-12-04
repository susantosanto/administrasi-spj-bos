// ASIK — migration adapters (Fase 0; read-only, tidak menulis storage, tidak menghancurkan data lama)
import { sanitizeState, getDefaultState } from './sanitize'
import { type AsikAppStateV1 } from './schema'

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

// spjjf: satu blob `spj_bos_terpadu_v3` (appState) → AsikAppState v1
export function migrateSpjjf(appState: unknown): AsikAppStateV1 {
  const out = sanitizeState(appState)
  out.migratedFrom = [...(out.migratedFrom ?? []), 'spj_bos_terpadu_v3']
  return out
}

// spjjf backup `version:4` `{app,version,exportedAt,data}` → AsikAppState v1
export function migrateBackupV4(payload: unknown): AsikAppStateV1 {
  const p = isObj(payload) ? payload : {}
  const candidate = isObj(p.data) ? p.data : p
  const out = sanitizeState(candidate)
  out.migratedFrom = [...(out.migratedFrom ?? []), `backup:v${String(p.version ?? 4)}`]
  return out
}

// administrasi-spj-bos: multi-key `spj_*` → AsikAppState v1
// `get` = (key:string)=>unknown (mis. localStorage.getItem + JSON.parse)
export type KeyGetter = (key: string) => unknown

const SPJ_MAP: Record<string, keyof AsikAppStateV1 | string> = {
  spj_data_sekolah: 'school', spj_profil_sekolah: 'school', spj_data_sekolah_extra: 'school',
  spj_data_guru: 'guru', spj_data_tendik: 'tendik',
  spj_pejabat_sekolah: 'pejabat', spj_pejabat_riwayat: 'pejabat',
  spj_bku_data: 'drafts', spj_lpj_bku: 'drafts',
  spj_pajak_manual: 'pajakItems',
  spj_nomor_surat: 'nomorSurat', spj_counter_surat: 'nomorSurat', spj_format_surat: 'templateSurat', spj_draft_surat: 'templateSurat',
  spj_dokumen_lpj: 'lpj', spj_dok_ai_owner: 'lpj', spj_realisasi_meta: 'lpj', spj_realisasi_koreksi: 'lpj', spj_instrumen_: 'lpj',
  spj_kertas: 'paperSize', spj_notes: 'notes', spj_activity_log: 'audit',
  spj_logo_sekolah: 'school', spj_logo_kiri: 'school', spj_logo_kanan: 'school',
  // PBJ/arsip → Bukti Fisik (read-only seed; tidak auto-merge keuangan)
  spj_pbj_arsip: 'evidence', spj_pbj_invoices: 'evidence', spj_pbj_bku: 'evidence',
}


// Normalisasi identitas sekolah my-app (administrasi-spj-bos) → asik-core `school` (sekolah/npsn/kota/tahun/kepsek*/bendahara*/logo*).
// my-app memakai `namaSekolah`,`kabupaten`,`tahunAnggaran`, `pejabat.{ks,bendahara}`, `spj_logo_*`; spjjf memakai `sekolah`,`kota`,`tahun`,`kepsek*`,`bendahara*`,`logoKiri/Kanan`.
export function normalizeSpjSchool(school: Record<string, unknown>): Record<string, unknown> {
  const s: Record<string, unknown> = { ...school }
  const pick = (...keys: string[]) => { for (const k of keys) { const v = s[k]; if (typeof v === 'string' && v.trim()) return v.trim() } return undefined }
  // nama sekolah
  const nama = pick('sekolah', 'namaSekolah', 'nama_sekolah', 'name', 'nama')
  if (nama && !pick('sekolah')) s.sekolah = nama
  if (!pick('sekolah') && pick('namaSekolah')) s.sekolah = pick('namaSekolah')
  // kota/kabupaten
  if (!pick('kota') && pick('kabupaten')) s.kota = pick('kabupaten')
  // tahun anggaran
  if (!pick('tahun') && pick('tahunAnggaran', 'tahun_anggaran')) s.tahun = String(pick('tahunAnggaran', 'tahun_anggaran') || '').match(/20\d{2}/)?.[0] || pick('tahunAnggaran', 'tahun_anggaran')
  // instansi default dari kabupaten/provinsi bila kosong? tidak dipaksa.
  // pejabat my-app `pejabat.{ks,bendahara}` → kepsek/bendahara
  const pj = (s.pejabat && typeof s.pejabat === 'object') ? s.pejabat as Record<string, { nama?: string; nip?: string }> : {}
  const ks = pj.ks || pj.kepsek || {} as { nama?: string; nip?: string }
  const bend = pj.bendahara || {} as { nama?: string; nip?: string }
  if (!pick('kepsekNama') && ks.nama) s.kepsekNama = ks.nama
  if (!pick('kepsekNip') && ks.nip) s.kepsekNip = ks.nip
  if (!pick('bendaharaNama') && bend.nama) s.bendaharaNama = bend.nama
  if (!pick('bendaharaNip') && bend.nip) s.bendaharaNip = bend.nip
  // logo my-app `spj_logo_*` / `logo_*` → logoKiri/logoKanan
  if (!pick('logoKiri') && pick('logo_kiri', 'logoKiri', 'logo_sekolah', 'logoKiriSchool')) s.logoKiri = pick('logo_kiri', 'logoKiri', 'logo_sekolah')
  if (!pick('logoKanan') && pick('logo_kanan', 'logoKanan', 'logo_dinas')) s.logoKanan = pick('logo_kanan', 'logoKanan', 'logo_dinas')
  return s
}

export function migrateSpjMultiKey(get: KeyGetter, keys: string[]): AsikAppStateV1 {
  const base = getDefaultState()
  const school: Record<string, unknown> = { ...base.school }
  const guru: unknown[] = []
  const tendik: unknown[] = []
  const notes: unknown[] = []
  const evidenceSeed: unknown[] = []
  const auditSeed: unknown[] = []
  let lpj: unknown
  let nomorSurat: unknown
  let templateSurat: unknown
  const migratedKeys: string[] = []

  for (const key of keys) {
    if (!key.startsWith('spj_')) continue
    // kunci sensitif/secret TIDAK dibawa
    if (/pass(word)?|secret|token|api[-_]?key|credential|kredensial|pin$/i.test(key)) continue
    if (key === 'spj_auth' || key === 'spj_cp_api' || key === 'spj_puter_akun') continue // auth/AI key di luar model
    const v = get(key)
    if (v === null || v === undefined || v === '') continue
    migratedKeys.push(key)
    const target = SPJ_MAP[key]
    if (key === 'spj_data_guru') { if (Array.isArray(v)) guru.push(...v); continue }
    if (key === 'spj_data_tendik') { if (Array.isArray(v)) tendik.push(...v); continue }
    if (key === 'spj_notes' || key === 'spj_activity_log') { if (Array.isArray(v)) (key === 'spj_notes' ? notes : auditSeed).push(...v); else (key === 'spj_notes' ? notes : auditSeed).push(v); continue }
    if (key === 'spj_pbj_arsip' || key === 'spj_pbj_invoices' || key === 'spj_pbj_bku') { if (Array.isArray(v)) evidenceSeed.push(...v); else evidenceSeed.push(v); continue }
    if (key === 'spj_dokumen_lpj' || key.startsWith('spj_dok_') || key.startsWith('spj_realisasi_') || key.startsWith('spj_instrumen_')) { lpj = { ...(isObj(lpj) ? lpj : {}), [key]: v }; continue }
    if (key === 'spj_nomor_surat' || key === 'spj_counter_surat') { nomorSurat = v; continue }
    if (key === 'spj_format_surat' || key === 'spj_draft_surat') { templateSurat = v; continue }
    if (key === 'spj_kertas') { /* paperSize ditangani sanitize */ }
    if (target === 'school' || key.startsWith('spj_logo')) { if (isObj(v)) Object.assign(school, v); else school[key.replace(/^spj_/, '')] = v; continue }
    // sisanya disimpan read-only di lpj/extra agar tidak hilang
    lpj = { ...(isObj(lpj) ? lpj : {}), [key]: v }
  }

  const merged = sanitizeState({
    ...base, school: normalizeSpjSchool(school),
    paperSize: get('spj_kertas') ?? base.paperSize,
    drafts: get('spj_bku_data') ?? get('spj_lpj_bku') ?? [],
    pajakItems: get('spj_pajak_manual') ?? [],
    notes, evidence: evidenceSeed, audit: auditSeed, lpj, nomorSurat, templateSurat,
    guru, tendik,
  })
  merged.migratedFrom = [...(merged.migratedFrom ?? []), ...migratedKeys.map(k => `spj:${k}`)]
  return merged
}

export function fromUnknown(payload: unknown): AsikAppStateV1 {
  if (isObj(payload) && payload.__spjVaultBackup === true) return getDefaultState() // vault terenkripsi → vault handler
  if (isObj(payload) && 'version' in payload && 'data' in payload) return migrateBackupV4(payload)
  return migrateSpjjf(payload)
}
