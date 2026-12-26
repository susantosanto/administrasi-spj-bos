// ASIK — GASS: port spjjf `rkas12.js` (Daya Serap 12 Komponen Juknis BOSP: RKAS & BKU)
// → state terstruktur + analytics + HTML render (PURE). `appState` disuntik (drafts/school).
// TIDAK di-port (mutasi state & DOM view): `updateRkas12ItemField`, `updateRkas12Meta`,
// `setRkas12ViewMode`, `resetRkas12ToVerified2026`, `renderRkas12View`, `renderRkas12PrintPreview`.
import { BOSP_12_KOMPONEN_MASTER, type BospKomponenMaster } from './bosp12'
import { type School, type Employee, type BkuDraft, type Rkas12Item } from './schema'
import { esc, getKepalaSekolahForPrint, getBendaharaForPrint } from './document'
import { fmtRp, fmtDateId } from './spjPrint'
import { parseIdNumber } from './helpers'

// Catatan: tipe `Rkas12Item` dipakai ulang dari schema.ts (jangan diekspor ulang — bentrok `export *`).
// `Rkas12Config` = slot config modul ini (sanitasi menyeluruh, semua field wajib terisi).

export interface Rkas12Config {
  tahun: string
  pagu: number
  viewMode: 'rkas' | 'bku'
  sourceLabel: string
  kotaTtd: string
  tglDok: string
  tglVerif: string
  pengawasNama: string
  pengawasNip: string
  items: Rkas12Item[]
}

/** spjjf `getDefaultRkas12State` (bosp-12-master.js) — port penuh. */
export function getDefaultRkas12State(): Rkas12Config {
  return {
    tahun: '2026',
    pagu: 162240000,
    viewMode: 'rkas',
    sourceLabel: 'RKAS TA 2026 Terverifikasi (24 Hal. PDF)',
    kotaTtd: 'Bandung Barat',
    tglDok: '2026-09-22',
    tglVerif: '',
    pengawasNama: '',
    pengawasNip: '',
    items: BOSP_12_KOMPONEN_MASTER.map((k) => ({
      kode: k.kode,
      uraian: k.uraian,
      operasi: k.defaultOp,
      modal: k.defaultMod,
      rincian: k.rincian,
    })),
  }
}

/**
 * spjjf `ensureRkas12State` — port penuh, TANPA mutasi global (raw disuntik, hasil baru).
 * DEVIASI: `appState.school?.tahun` → param `school`; `saveState()` tidak ada.
 */
export function sanitizeRkas12State(raw: unknown, school?: School): Rkas12Config {
  const def = getDefaultRkas12State()
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? { ...def, ...(raw as Record<string, unknown>) } : { ...def }
  const curItems = Array.isArray((raw as any)?.items) ? ((raw as any).items as Rkas12Item[]) : []
  const master: BospKomponenMaster[] = BOSP_12_KOMPONEN_MASTER
  const items = master.map((m) => {
    const found = curItems.find((it) => String(it?.kode || '').padStart(2, '0') === m.kode)
    const hasOp = !!found && Number.isFinite(Number(found.operasi))
    const hasMod = !!found && Number.isFinite(Number(found.modal))
    return {
      kode: m.kode,
      uraian: m.uraian,
      operasi: hasOp ? Math.max(0, Math.round(Number(found!.operasi))) : (curItems.length ? 0 : m.defaultOp),
      modal: hasMod ? Math.max(0, Math.round(Number(found!.modal))) : (curItems.length ? 0 : m.defaultMod),
      rincian: (found && typeof found.rincian === 'string' && found.rincian.trim()) ? found.rincian : m.rincian,
    }
  })
  const pagu = Number(r.pagu)
  const tahun = r.tahun ? String(r.tahun) : (school?.tahun || def.tahun)
  return {
    tahun,
    pagu: Number.isFinite(pagu) ? pagu : def.pagu,
    viewMode: r.viewMode === 'bku' ? 'bku' : 'rkas',
    sourceLabel: r.sourceLabel ? String(r.sourceLabel) : def.sourceLabel,
    kotaTtd: typeof r.kotaTtd === 'string' ? r.kotaTtd : def.kotaTtd,
    tglDok: typeof r.tglDok === 'string' ? r.tglDok : def.tglDok,
    tglVerif: typeof r.tglVerif === 'string' ? r.tglVerif : '',
    pengawasNama: typeof r.pengawasNama === 'string' ? r.pengawasNama : '',
    pengawasNip: typeof r.pengawasNip === 'string' ? r.pengawasNip : '',
    items,
  }
}

/** spjjf `fmtPctId` — "12,34%". */
export function fmtPctId(num: number): string {
  return ((Number(num) || 0)).toFixed(2).replace('.', ',') + '%'
}

/** spjjf `getKomponenCodeFromProgram` — kode komponen dari pola "01.02.…". */
export function getKomponenCodeFromProgram(programStr?: string): string {
  const m = String(programStr || '').trim().match(/^\d{1,2}\.(\d{1,2})(?:\.|$)/)
  if (!m) return ''
  const code = m[1].padStart(2, '0')
  return BOSP_12_KOMPONEN_MASTER.some((k) => k.kode === code) ? code : ''
}

/** spjjf `mapDraftToKomponen12` — port penuh (heuristik program/rekening/kategori/uraian). */
export function mapDraftToKomponen12(d: Partial<BkuDraft> | null | undefined): string {
  const byProg = getKomponenCodeFromProgram(d?.program)
  if (byProg) return byProg
  const rek = String(d?.rekening || '').replace(/\s+/g, '')
  const kat = String(d?.kategori || '').toLowerCase()
  const ur = String(d?.uraian || '').toLowerCase()
  if (/^5\.1\.02\.02\.01\.0013$/.test(rek) || kat === 'honor') return '12'
  if (/^5\.1\.02\.02\.01\.006[13]$/.test(rek) || kat === 'kuota' || /\b(listrik|internet|wifi|bandwidth|paket data)\b/.test(ur)) return '07'
  if (rek.startsWith('5.2.05.') || /\b(buku\s+siswa|buku\s+guru|perpustakaan)\b/.test(ur)) return '02'
  if (rek.startsWith('5.1.02.03.') || /^5\.1\.02\.02\.01\.0016$/.test(rek) || kat === 'tukang' || /\b(pemeliharaan|renovasi|tukang|pengecatan|pompa air)\b/.test(ur)) return '08'
  if (kat === 'ekskul' || /\b(ekskul|ekstra\s*kurikuler|pramuka|pembelajaran|literasi|numerasi|phbn)\b/.test(ur)) return '03'
  if (/\b(asesmen|anbk|ujian|sumatif|pts|pas|supervisi|evaluasi)\b/.test(ur)) return '04'
  if (/\b(workshop|kombel|komunitas\s+belajar|kompetensi\s+guru|pelatihan)\b/.test(ur)) return '06'
  if (/\b(ppdb|spmb|mpls|peserta\s+didik\s+baru)\b/.test(ur)) return '01'
  return '05'
}

export interface BkuKomponenTotal { byKode: Record<string, { jumlah: number; count: number }>; totalJumlah: number; totalRows: number }

/**
 * spjjf `computeBkuRealizationBy12Komponen` — port penuh; `appState.drafts` disuntik.
 * DEVIASI: drafts ASIK = baris pengeluaran BKU terklasifikasi (lihat liveState.txToDraft),
 * sehingga baris penerimaan tidak ikut terhitung sebagai realisasi.
 */
export function computeBkuRealizationBy12Komponen(drafts: BkuDraft[] = []): BkuKomponenTotal {
  const byKode: Record<string, { jumlah: number; count: number }> = {}
  BOSP_12_KOMPONEN_MASTER.forEach((k) => { byKode[k.kode] = { jumlah: 0, count: 0 } })
  let totalJumlah = 0
  let totalRows = 0
  drafts.forEach((d) => {
    const nominal = Number.isFinite(Number(d?.jumlah)) ? Math.round(Number(d.jumlah)) : parseIdNumber(d?.jumlah)
    if (!nominal) return
    const kode = mapDraftToKomponen12(d)
    if (byKode[kode]) {
      byKode[kode].jumlah += nominal
      byKode[kode].count += 1
    }
    totalJumlah += nominal
    totalRows += 1
  })
  return { byKode, totalJumlah, totalRows }
}

export interface Rkas12Row {
  kode: string; uraian: string; rincian: string
  operasi: number; modal: number; jumlahRkas: number
  bkuJumlah: number; bkuCount: number
  pctRkas: number; pctBku: number; pctSerapVsRkas: number; sisa: number
}

export interface Rkas12Analytics {
  r: Rkas12Config
  bku: BkuKomponenTotal
  rows: Rkas12Row[]
  pagu: number
  totalOp: number
  totalMod: number
  totalRkas: number
  totalBku: number
  totalSisa: number
  diff: number
  pctTotal: number
  bkuPct: number
}

/** spjjf `getRkas12Analytics` — port penuh; state & drafts disuntik (sudah disanitasi pemanggil). */
export function getRkas12Analytics(cfg: Rkas12Config, drafts: BkuDraft[] = []): Rkas12Analytics {
  const r = cfg
  const bku = computeBkuRealizationBy12Komponen(drafts)
  const pagu = Math.max(0, Math.round(Number(r.pagu) || 0))
  let totalOp = 0
  let totalMod = 0
  const rawRows = r.items.map((it) => {
    const op = Math.max(0, Math.round(Number(it.operasi) || 0))
    const mod = Math.max(0, Math.round(Number(it.modal) || 0))
    const jmlRkas = op + mod
    totalOp += op
    totalMod += mod
    const b = bku.byKode[it.kode] || { jumlah: 0, count: 0 }
    return {
      kode: it.kode,
      uraian: it.uraian,
      rincian: it.rincian || '',
      operasi: op,
      modal: mod,
      jumlahRkas: jmlRkas,
      bkuJumlah: b.jumlah,
      bkuCount: b.count,
    }
  })
  const totalRkas = totalOp + totalMod
  const rkasDenom = pagu > 0 ? pagu : totalRkas
  const rows: Rkas12Row[] = rawRows.map((row) => ({
    ...row,
    pctRkas: rkasDenom > 0 ? (row.jumlahRkas / rkasDenom) * 100 : 0,
    pctBku: rkasDenom > 0 ? (row.bkuJumlah / rkasDenom) * 100 : 0,
    pctSerapVsRkas: row.jumlahRkas > 0 ? (row.bkuJumlah / row.jumlahRkas) * 100 : 0,
    sisa: row.jumlahRkas - row.bkuJumlah,
  }))
  const diff = totalRkas - pagu
  const pctTotal = rkasDenom > 0 ? (totalRkas / rkasDenom) * 100 : 0
  const bkuPct = rkasDenom > 0 ? (bku.totalJumlah / rkasDenom) * 100 : 0
  return {
    r, bku, rows, pagu,
    totalOp, totalMod, totalRkas,
    totalBku: bku.totalJumlah,
    totalSisa: totalRkas - bku.totalJumlah,
    diff, pctTotal, bkuPct,
  }
}

export interface JuknisCheck { key: string; ok: boolean; icon: string; title: string; value: string; desc: string }

/**
 * spjjf `buildRkas12JuknisCheckHtml` — LOGIKA port penuh (4 kartu validasi juknis).
 * DEVIASI: spjjf mengembalikan HTML + ikon Font Awesome; di sini dikembalikan terstruktur
 * (DEVIASI-2026: render React glass premium di DayaSerapPage, bukan innerHTML).
 */
export function computeJuknisChecks(data: Rkas12Analytics): JuknisCheck[] {
  const { rows, pagu, totalRkas, diff } = data
  const denom = pagu > 0 ? pagu : totalRkas
  const getRow = (k: string): Rkas12Row | { jumlahRkas: number; pctRkas: number } =>
    rows.find((x) => x.kode === k) || { jumlahRkas: 0, pctRkas: 0 }
  const pos02 = getRow('02')
  const pos08 = getRow('08')
  const pos12 = getRow('12')

  const isKlop = pagu > 0 && diff === 0
  const isPos02Ok = denom > 0 && pos02.pctRkas >= 9.995
  const isPos12Ok = denom > 0 && pos12.pctRkas <= 20.005
  const isPos08Ok = denom > 0 && pos08.pctRkas <= 20.005

  return [
    {
      key: 'pagu',
      ok: isKlop,
      icon: isKlop ? 'check_circle' : 'warning',
      title: 'Validasi Pagu RKAS',
      value: isKlop ? '100,00% KLOP' : `Selisih ${fmtRp(Math.abs(diff))}`,
      desc: isKlop
        ? 'Total 12 Komponen sama persis dengan Pagu BOSP Reguler.'
        : (diff > 0 ? 'Melebihi Pagu RKAS (cek duplikasi/kelebihan).' : 'Kurang dari Pagu RKAS (ada pos belum masuk).'),
    },
    {
      key: 'pos02',
      ok: isPos02Ok,
      icon: 'menu_book',
      title: 'Pos 02 Buku & Perpustakaan',
      value: `${fmtPctId(pos02.pctRkas)} (${fmtRp(pos02.jumlahRkas)})`,
      desc: isPos02Ok ? 'Memenuhi syarat minimal 10% pengadaan buku BOSP.' : 'Di bawah 10% pagu (anjuran Juknis BOSP min. 10%).',
    },
    {
      key: 'pos12',
      ok: isPos12Ok,
      icon: 'badge',
      title: 'Pos 12 Pembayaran Honor',
      value: `${fmtPctId(pos12.pctRkas)} (${fmtRp(pos12.jumlahRkas)})`,
      desc: isPos12Ok ? 'Aman dalam batas maksimal 20% sekolah negeri.' : 'Melebihi batas maksimal 20% honorarium sekolah negeri.',
    },
    {
      key: 'pos08',
      ok: isPos08Ok,
      icon: 'handyman',
      title: 'Pos 08 Pemeliharaan Sarpras',
      value: `${fmtPctId(pos08.pctRkas)} (${fmtRp(pos08.jumlahRkas)})`,
      desc: isPos08Ok ? 'Aman dalam batas maksimal 20% pemeliharaan.' : 'Melebihi batas maksimal 20% pemeliharaan sarpras.',
    },
  ]
}

export interface Rkas12DocOpts { extraClass?: string }

/** spjjf `buildRkas12DocHtml(extraClass)` — port penuh; analytics, school & employees disuntik. */
export function buildRkas12DocHtml(
  data: Rkas12Analytics,
  school: School = {},
  employees: Employee[] = [],
  opts: Rkas12DocOpts = {},
): string {
  const { extraClass = '' } = opts
  const { r, rows, pagu, totalRkas, totalBku } = data
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const isBkuMode = r.viewMode === 'bku'
  const denom = pagu > 0 ? pagu : (isBkuMode ? totalBku : totalRkas)
  const grandTotal = isBkuMode ? totalBku : totalRkas
  const grandPct = denom > 0 ? (grandTotal / denom) * 100 : 0

  const rawKec = String(sc.kecamatan || '').trim()
  const kecDisp = !rawKec ? '-' : (/^kec\.?\s/i.test(rawKec) ? rawKec : `Kec. ${rawKec}`)
  const kabDisp = String(sc.kota || '').replace(/^kabupaten\s+/i, '').trim().toUpperCase() || '-'
  const kotaTtd = String(r.kotaTtd || sc.kota || 'Bandung Barat').replace(/^kabupaten\s+/i, '').trim()
  const tglTtdStr = fmtDateId(r.tglDok) || fmtDateId(new Date().toISOString().slice(0, 10))
  const tglVerifStr = r.tglVerif ? fmtDateId(r.tglVerif) : '................................'

  const tableRowsHtml = rows.map((row) => {
    const nominal = isBkuMode ? row.bkuJumlah : row.jumlahRkas
    const pct = denom > 0 ? (nominal / denom) * 100 : 0
    const descStyle = (row.kode === '10' || row.kode === '11') ? 'font-size:7.6pt; line-height:1.25;' : 'font-size:9pt; line-height:1.28;'
    return `
        <tr>
            <td style="border:1px solid #000; padding:3.5px 6px; text-align:center; vertical-align:middle;">${esc(row.kode)}</td>
            <td style="border:1px solid #000; padding:3.5px 7px; text-align:left; vertical-align:middle; ${descStyle}">${esc(row.uraian)}</td>
            <td style="border:1px solid #000; padding:3.5px 7px; text-align:right; vertical-align:middle; white-space:nowrap;">${nominal > 0 ? fmtRp(nominal, false) : '-'}</td>
            <td style="border:1px solid #000; padding:3.5px 7px; text-align:right; vertical-align:middle; white-space:nowrap;">${fmtPctId(pct)}</td>
        </tr>`
  }).join('')

  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-family:Arial, Helvetica, sans-serif; color:#000; font-size:9.2pt; padding:14mm 15mm;">
        <div style="text-align:center; font-weight:bold; font-size:10.5pt; line-height:1.45; margin-bottom:10px;">
            <div>DAYA SERAP ANGGARAN BIAYA BOSP BERDASARKAN KOMPONEN PENGGUNAAN</div>
            <div>TAHUN ANGGARAN ${esc(r.tahun || sc.tahun || '2026')}</div>
            ${isBkuMode ? '<div style="font-size:8.5pt; font-weight:bold; margin-top:2px;">(BERDASARKAN REALISASI BKU TERIMPOR)</div>' : ''}
        </div>

        <table style="width:100%; border-collapse:collapse; border:1px solid #000; margin-bottom:12px; font-size:9pt;">
            <tbody>
                <tr>
                    <td style="width:14%; padding:2.5px 6px;">NPSN</td>
                    <td style="padding:2.5px 6px;">${esc(sc.npsn || '-')}</td>
                </tr>
                <tr>
                    <td style="padding:2.5px 6px;">Sekolah</td>
                    <td style="padding:2.5px 6px;">${esc(sc.sekolah || '-')}</td>
                </tr>
                <tr>
                    <td style="padding:2.5px 6px;">Kecamatan</td>
                    <td style="padding:2.5px 6px;">${esc(kecDisp)}</td>
                </tr>
                <tr>
                    <td style="padding:2.5px 6px;">Kabupaten</td>
                    <td style="padding:2.5px 6px;">${esc(kabDisp)}</td>
                </tr>
            </tbody>
        </table>

        <table style="width:100%; border-collapse:collapse; font-size:9pt; margin-bottom:18px;">
            <thead>
                <tr style="background:#ffff00;">
                    <th style="width:14%; border:1px solid #000; padding:5px 4px; text-align:center; vertical-align:middle; font-weight:bold;">Kode<br>Komponen</th>
                    <th style="width:52%; border:1px solid #000; padding:5px 6px; text-align:center; vertical-align:middle; font-weight:bold;">Uraian</th>
                    <th style="width:19%; border:1px solid #000; padding:5px 6px; text-align:center; vertical-align:middle; font-weight:bold;">Jumlah</th>
                    <th style="width:15%; border:1px solid #000; padding:5px 6px; text-align:center; vertical-align:middle; font-weight:bold;">Persentase</th>
                </tr>
            </thead>
            <tbody>
                ${tableRowsHtml}
                <tr style="background:#00b050; font-weight:bold;">
                    <td style="border:1px solid #000; padding:5px 6px;">&nbsp;</td>
                    <td style="border:1px solid #000; padding:5px 7px; text-align:right; vertical-align:middle;">Jumlah</td>
                    <td style="border:1px solid #000; padding:5px 7px; text-align:right; vertical-align:middle; white-space:nowrap;">${grandTotal > 0 ? fmtRp(grandTotal, false) : '-'}</td>
                    <td style="border:1px solid #000; padding:5px 7px; text-align:center; vertical-align:middle; white-space:nowrap;">${fmtPctId(grandPct)}</td>
                </tr>
            </tbody>
        </table>

        <table style="width:100%; border-collapse:collapse; font-size:9.2pt; margin-top:6px;">
            <tbody>
                <tr>
                    <td style="width:56%; vertical-align:top; padding:0;">
                        <div>&nbsp;</div>
                        <div>Kepala Sekolah,</div>
                        <div style="height:56px;"></div>
                        <div style="font-weight:bold;">${esc(ks.nama)}</div>
                        <div style="font-weight:bold;">${esc(ks.nip)}</div>
                    </td>
                    <td style="width:44%; vertical-align:top; padding:0; padding-left:20px;">
                        <div>${esc(kotaTtd)}, ${esc(tglTtdStr)}</div>
                        <div>Bendahara,</div>
                        <div style="height:56px;"></div>
                        <div style="font-weight:bold;">${esc(bend.nama)}</div>
                        <div style="font-weight:bold;">${esc(bend.nip)}</div>
                    </td>
                </tr>
            </tbody>
        </table>

        <div style="margin-top:20px; font-size:9.2pt; line-height:1.4;">
            <div>Telah diverifikasi</div>
            <div>Tanggal : ${esc(tglVerifStr)}</div>
            <div>Pengawas Bina,</div>
            ${r.pengawasNama ? `<div style="height:46px;"></div><div style="font-weight:bold;">${esc(r.pengawasNama)}</div>${r.pengawasNip ? `<div style="font-weight:bold;">${esc(r.pengawasNip)}</div>` : ''}` : ''}
        </div>
    </div>`
}
