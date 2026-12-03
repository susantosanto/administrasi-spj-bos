// ASIK — Fase 2: Paket dokumen tunggal + kop + penandatangan + kertas (additive; tidak merewire engine app)
import { type School, type Employee, type PaperSize, type Evidence } from './schema'
import { terbilangRp } from './helpers'
import { evidenceFor, kelengkapanStatus, type KelengkapanResult } from './evidence'
import { type EvidenceLink, type EvidenceTargetType } from './schema'

// ---- Kertas (mirror spjjf PAPER_DIMENSIONS) ----
export const PAPER_DIMENSIONS: Record<PaperSize, { portrait: string; landscape: string; label: string }> = {
  F4: { portrait: '215mm 330mm', landscape: '330mm 215mm', label: 'F4 / Folio' },
  A4: { portrait: '210mm 297mm', landscape: '297mm 210mm', label: 'A4' },
  Legal: { portrait: 'legal portrait', landscape: 'legal landscape', label: 'Legal' },
  Letter: { portrait: 'letter portrait', landscape: 'letter landscape', label: 'Letter' },
}

// ---- Katalog dokumen stabil ----
// my-app 18 template LPJ (templateConfig.js SSOT)
export const LPJ_TEMPLATE_IDS = [
  'honor_guru', 'honor_tendik', 'honor_perpus', 'honor_penjaga',
  'transpor_rapat', 'transpor_koordinasi', 'transpor_bank', 'transpor_pendamping',
  'sppd', 'lampiran_daftar_tugas', 'notulen', 'undangan_mamin', 'pesanan_mamin', 'buku_tamu', 'daftar_hadir', 'upah', 'pulsa', 'bku',
] as const

// spjjf paket SPJ + lainnya
export const SPJ_DOC_TYPES = [
  'kwitansi', 'modela2', 'nota', 'bast', 'shp', 'gambar', 'invoice', 'paket_lengkap',
  'konsumsi_penerima', 'konsumsi_hadir', 'konsumsi_resume', 'konsumsi_dokumentasi',
  'honor_daftar', 'honor_kwitansi', 'honor_rekap', 'ekskul_jadwal', 'ekskul_foto', 'buku_pembantu', 'ba_kas',
  'transpor_bukti', 'transpor_kwitansi', 'spt', 'sppd', 'visum', 'rekap_pajak',
  'rkas12', 'lpj', 'bukti_fisik', 'kelengkapan',
] as const

export const DOC_CATALOG = {
  lpj: LPJ_TEMPLATE_IDS,
  spj: SPJ_DOC_TYPES,
  app: 'ASIK' as const,
  paperSizes: Object.keys(PAPER_DIMENSIONS) as PaperSize[],
}

// ---- esc (mirror spjjf esc) ----
export function esc(s: unknown): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// ---- Kop surat (mirror spjjf buildKopHtml) ----
export function buildKopHtml(school: School, widthPct = 100): string {
  const sc = school || {}
  const lines = String(sc.instansi ?? '').split('\n').filter(Boolean)
  const l1 = lines[0] || ''
  const l2 = lines.slice(1).join(' ') || ''
  const offset = typeof sc.logoOffset === 'number' ? sc.logoOffset : 4
  const lk = sc.logoKiri ? `<img src="${esc(sc.logoKiri)}" alt="Logo Pemda">` : ''
  const kr = sc.logoKanan ? `<img src="${esc(sc.logoKanan)}" alt="Logo Sekolah">` : ''
  return `
    <div class="kop-wrap" style="width:${widthPct}%; margin-left:auto; margin-right:auto; padding-left:${offset}%; padding-right:${offset}%;">
        <div class="kop-logo">${lk}</div>
        <div class="kop-text">
            ${l1 ? `<div class="kop-l1">${esc(l1)}</div>` : ''}
            ${l2 ? `<div class="kop-l2">${esc(l2)}</div>` : ''}
            <div class="kop-school">${esc(sc.sekolah ?? '')}</div>
            <div class="kop-addr">Alamat: ${esc(sc.alamat ?? '')}</div>
        </div>
        <div class="kop-logo">${kr}</div>
    </div>`
}

// ---- Penandatangan (mirror spjjf helpers; my-app signatureRoles diseragamkan) ----
function fmtNip(nip?: string): string { return (nip && nip.trim() && nip.trim() !== '-') ? nip.trim() : '-' }

export function getKepalaSekolahForPrint(school: School, employees: Employee[] = []): { nama: string; nip: string } {
  const found = employees.find(e => String(e.jabatan ?? '').trim().toUpperCase().includes('KEPALA SEKOLAH'))
  const nama = (school.kepsekNama && String(school.kepsekNama).trim()) ? String(school.kepsekNama).trim() : (found?.nama || '-')
  const nip = (school.kepsekNip && String(school.kepsekNip).trim() && String(school.kepsekNip).trim() !== '-') ? String(school.kepsekNip).trim() : (found?.nip || '-')
  return { nama, nip: fmtNip(nip) }
}

export function getBendaharaForPrint(school: School, employees: Employee[] = []): { nama: string; nip: string } {
  const found = employees.find(e => e.id === school.bendaharaId) || employees.find(e => String(e.jabatan ?? '').toUpperCase().includes('BENDAHARA'))
  const nama = (school.bendaharaNama && String(school.bendaharaNama).trim()) ? String(school.bendaharaNama).trim() : (found?.nama || '-')
  const nip = (school.bendaharaNip && String(school.bendaharaNip).trim() && String(school.bendaharaNip).trim() !== '-') ? String(school.bendaharaNip).trim() : (found?.nip || '-')
  return { nama, nip: fmtNip(nip) }
}

export function getNotulisForPrint(mtg: { notulisId?: string } | null, employees: Employee[], bendaharaFallback: { nama: string; nip: string }): { nama: string; nip: string } {
  const found = employees.find(e => e.id === (mtg && mtg.notulisId)) || employees[0]
  if (found) return { nama: found.nama || '-', nip: fmtNip(found.nip) }
  return bendaharaFallback
}

// ---- DocumentPackage tunggal ----
export type Orientation = 'portrait' | 'landscape'
export interface Signer { nama: string; nip: string }

export interface DocumentPackage {
  app: 'ASIK'
  version: 1
  docType: string
  templateId?: string
  title: string
  nomorSurat?: string
  kopHtml: string
  school: School
  paperSize: PaperSize
  orientation: Orientation
  printMode?: 'pisah' | 'gabung'
  kop?: { instansi?: string; sekolah?: string; alamat?: string }
  penerima?: unknown[]
  items: unknown[]
  taxes?: unknown[]
  terbilang?: string
  jumlah?: number
  signers: { kepsek: Signer; bendahara: Signer; notulis?: Signer; mengetahui?: string; menyetujui?: string }
  lampiran: unknown[]
  evidence: Evidence[]            // bukti fisik
  kelengkapan?: KelengkapanResult
  nomorSuratMeta?: unknown
}

export interface BuildPackageInput {
  docType: string
  templateId?: string
  title: string
  nomorSurat?: string
  school: School
  employees?: Employee[]
  paperSize?: PaperSize
  orientation?: Orientation
  printMode?: 'pisah' | 'gabung'
  penerima?: unknown[]
  items?: unknown[]
  taxes?: unknown[]
  jumlah?: number
  lampiran?: unknown[]
  // bukti fisik
  evidence?: Evidence[]
  evidenceLinks?: EvidenceLink[]
  targetType?: EvidenceTargetType
  targetId?: string
  requiredKinds?: string[]
  notulis?: { notulisId?: string }
}

export function buildDocumentPackage(input: BuildPackageInput): DocumentPackage {
  const school = input.school || {}
  const employees = input.employees ?? []
  const paperSize = input.paperSize ?? 'F4'
  const bendahara = getBendaharaForPrint(school, employees)
  const evidence = input.evidence ?? []
  const evForTarget = (input.targetType && input.targetId)
    ? evidenceFor(evidence, input.evidenceLinks ?? [], input.targetType, input.targetId)
    : evidence
  return {
    app: 'ASIK', version: 1,
    docType: input.docType, templateId: input.templateId, title: input.title, nomorSurat: input.nomorSurat,
    kopHtml: buildKopHtml(school),
    school, paperSize, orientation: input.orientation ?? 'portrait', printMode: input.printMode,
    kop: { instansi: school.instansi, sekolah: school.sekolah, alamat: school.alamat },
    penerima: input.penerima, items: input.items ?? [], taxes: input.taxes,
    jumlah: input.jumlah, terbilang: input.jumlah !== undefined ? terbilangRp(input.jumlah) : undefined,
    signers: {
      kepsek: getKepalaSekolahForPrint(school, employees), bendahara,
      notulis: input.notulis ? getNotulisForPrint(input.notulis, employees, bendahara) : undefined,
      mengetahui: 'Kepala Sekolah', menyetujui: 'Bendahara',
    },
    lampiran: input.lampiran ?? [],
    evidence: evForTarget,
    kelengkapan: input.requiredKinds ? kelengkapanStatus(input.requiredKinds, evForTarget) : undefined,
  }
}
