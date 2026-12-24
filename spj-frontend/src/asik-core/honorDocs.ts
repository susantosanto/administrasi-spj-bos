// ASIK — GASS: port spjjf `honor-docs.js` (Daftar, Rekap, Ekskul Jadwal, Ekskul Foto) → HTML render (PURE).
// Kwitansi sudah ada di `honorPrint.ts`. `appState` disuntik (school/employees/recipients/periods/activeMonth/layout).
// DEVIASI terdokumentasi: filter penerima memakai `aktif !== false` (standar ASIK di `sync.ts`), bukan
// truthy `r.aktif` spjjf — penerima tanpa field `aktif` dianggap aktif di ASIK.
// TIDAK di-port: `updateBukuPembantuConfig`/`computeBukuPembantuAndBaKasData`/`renderBukuPembantuView` (DOM + sheet terpisah).
import { type School, type Employee, type HonorPeriod, type HonorRecipient } from './schema'
import { esc, buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint } from './document'
import { terbilangRp, getMonthKeyFromLabel, getMonthKeyFromIso } from './helpers'
import { getActiveHonorTotals, calcHonorRecipient } from './sync'
import { fmtRp, fmtDateId, fmtHariId } from './spjPrint'
import { getDefaultLayout, type HonorDaftarLayout, type HonorRekapLayout } from './layout'

export type HonorMode = 'guru' | 'tukang' | 'ekskul' | 'kuota'

export interface PayModeConfig {
  mode: HonorMode
  periodKey: string
  recKey: string
  shortLabel: string
  docTitleDaftar: string
  docTitleRekap: string
  docTitleRekapPlain: string
  colNama: string
  colId: string
  colJabatan: string
  colVol: string
  colTarif: string
}

const PAY_MODE_CONFIGS: Record<HonorMode, PayModeConfig> = {
  tukang: {
    mode: 'tukang',
    periodKey: 'tukangPeriods',
    recKey: 'tukangRecipients',
    shortLabel: 'UPAH TUKANG',
    docTitleDaftar: 'DAFTAR PENERIMAAN UPAH TUKANG / TENAGA KERJA PEMELIHARAAN SEKOLAH',
    docTitleRekap: 'REKAPITULASI PEMBAYARAN UPAH TUKANG &amp; PEKERJA PEMELIHARAAN',
    docTitleRekapPlain: 'REKAPITULASI PEMBAYARAN UPAH TUKANG & PEKERJA PEMELIHARAAN',
    colNama: 'Nama Tukang / Pekerja',
    colId: 'NIK / Ket',
    colJabatan: 'Keahlian / Kerja',
    colVol: 'Hari',
    colTarif: 'Upah Satuan (Rp)',
  },
  ekskul: {
    mode: 'ekskul',
    periodKey: 'ekskulPeriods',
    recKey: 'ekskulRecipients',
    shortLabel: 'HONOR EKSKUL',
    docTitleDaftar: 'DAFTAR PENERIMAAN HONORARIUM PEMBINA EKSTRAKURIKULER',
    docTitleRekap: 'REKAPITULASI PEMBAYARAN HONORARIUM PEMBINA EKSTRAKURIKULER',
    docTitleRekapPlain: 'REKAPITULASI PEMBAYARAN HONORARIUM PEMBINA EKSTRAKURIKULER',
    colNama: 'Nama Pembina',
    colId: 'NIP/NUPTK/NIK',
    colJabatan: 'Bidang Ekskul',
    colVol: 'Hadir',
    colTarif: 'Tarif (Rp)',
  },
  kuota: {
    mode: 'kuota',
    periodKey: 'kuotaPeriods',
    recKey: 'kuotaRecipients',
    shortLabel: 'PULSA / KUOTA',
    docTitleDaftar: 'BUKTI PENERIMAAN / PENGISIAN PULSA & KUOTA INTERNET (OPERATOR & BENDAHARA)',
    docTitleRekap: 'REKAPITULASI BUKTI PENERIMAAN / PENGISIAN PULSA &amp; KUOTA INTERNET',
    docTitleRekapPlain: 'REKAPITULASI BUKTI PENERIMAAN / PENGISIAN PULSA & KUOTA INTERNET',
    colNama: 'Nama Penerima',
    colId: 'No. HP / Provider',
    colJabatan: 'Jabatan',
    colVol: 'Vol',
    colTarif: 'Nominal (Rp)',
  },
  guru: {
    mode: 'guru',
    periodKey: 'honorPeriods',
    recKey: 'honorRecipients',
    shortLabel: 'HONOR GURU/TENDIK',
    docTitleDaftar: 'DAFTAR PENERIMAAN HONORARIUM GURU DAN TENAGA KEPENDIDIKAN HONORER',
    docTitleRekap: 'REKAPITULASI PEMBAYARAN HONORARIUM GURU &amp; TENDIK HONORER',
    docTitleRekapPlain: 'REKAPITULASI PEMBAYARAN HONORARIUM GURU & TENDIK HONORER',
    colNama: 'Nama',
    colId: 'NUPTK/NIK',
    colJabatan: 'Jabatan',
    colVol: 'Vol',
    colTarif: 'Tarif (Rp)',
  },
}

// spjjf `getPayModeConfig(modeOverride)` — `appState.activeHonorMode` disuntik lewat argumen.
export function getPayModeConfig(modeOverride?: string | null): PayModeConfig {
  const raw = modeOverride || 'guru'
  return PAY_MODE_CONFIGS[(raw as HonorMode) in PAY_MODE_CONFIGS ? (raw as HonorMode) : 'guru']
}

const HONOR_MODE_EMPTY_LABEL: Record<HonorMode, string> = {
  guru: 'honorarium',
  tukang: 'upah tukang',
  ekskul: 'honor pembina ekskul',
  kuota: 'pulsa / kuota internet',
}

// spjjf `getHonorPeriodMonthKey` (port penuh; `getMonthKeyFromLabel`/`getMonthKeyFromIso` di helpers).
export function getHonorPeriodMonthKey(p?: HonorPeriod | null): string {
  const anyP = (p || {}) as any
  return anyP.bulanKey || getMonthKeyFromLabel(anyP.bulanTahun) || getMonthKeyFromIso(anyP.tanggal || anyP.tanggalLunas)
}

// spjjf `getFilteredPeriodsByMode(mode)` — appState[periodKey] + activeMonth disuntik.
export function getFilteredPeriodsByMode(periods: HonorPeriod[], mode?: string | null, activeMonth?: string): HonorPeriod[] {
  const cfg = getPayModeConfig(mode)
  const mk = activeMonth || 'all'
  const list = Array.isArray(periods) ? periods : []
  if (mk === 'all') return list
  return list.filter(p => getHonorPeriodMonthKey(p) === mk)
}

export { HONOR_MODE_EMPTY_LABEL }

const periodeKosongHtml = (label: string) =>
  `<div class="p-6 text-center bg-white rounded-xl text-xs">Belum ada periode ${label} pada bulan ini.</div>`

// ==================== 1. DAFTAR PENERIMAAN HONOR (landscape) ====================
// spjjf `buildHonorDaftarDocHtml(per, extraClass, modeOverride)` — port penuh (layout/Recs disuntik).
export interface HonorDaftarOpts {
  mode?: string | null
  recipientsFallback?: HonorRecipient[]
  kopHtml?: string
  extraClass?: string
  layout?: Partial<HonorDaftarLayout>
}

export function buildHonorDaftarDocHtml(
  per: HonorPeriod,
  school: School,
  employees: Employee[] = [],
  opts: HonorDaftarOpts = {},
): string {
  const { mode, recipientsFallback = [], kopHtml, extraClass = '', layout } = opts
  const modeCfg = getPayModeConfig(mode)
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const perRecs = (Array.isArray(per?.recipients) && per.recipients.length > 0) ? per.recipients : recipientsFallback
  const activeRecs = perRecs.filter(r => r.aktif !== false)
  const totals = getActiveHonorTotals(perRecs, recipientsFallback)
  const cfg: HonorDaftarLayout = { ...getDefaultLayout().honor.daftar, ...(layout || {}) }
  const tglDok = per?.tanggal || per?.tanggalLunas || ''
  const tglLunas = per?.tanggalLunas || per?.tanggal || ''

  const rows = activeRecs.map((r, i) => {
    const no = i + 1, odd = no % 2 === 1, c = calcHonorRecipient(r)
    return `<tr>
            <td class="text-center">${no}</td>
            <td class="bold" style="padding:4px 4px;">${esc(r.nama)}</td>
            <td class="text-center" style="padding:4px 3.5px; overflow-wrap:anywhere;">${esc(r.nuptk || '-')}</td>
            <td class="text-center" style="padding:4px 3.5px; overflow-wrap:anywhere;">${esc(r.jabatan)}</td>
            <td class="text-center">${esc(r.volume)}</td>
            <td class="text-center" style="padding:4px 3.5px;">${esc(r.satuan)}</td>
            <td class="text-right">${fmtRp(Number(r.tarif) || 0, false)}</td>
            <td class="text-right">${fmtRp(c.bruto, false)}</td>
            <td class="text-right">${fmtRp(c.pajak, false)}</td>
            <td class="text-right bold">${fmtRp(c.netto, false)}</td>
            <td class="ttd-l"><div style="height:${cfg.rowH || 36}px;">${odd ? no + '.' : ''}</div></td>
            <td class="ttd-r"><div style="height:${cfg.rowH || 36}px;">${!odd ? no + '.' : ''}</div></td>
        </tr>`
  }).join('')

  return `
    <div class="doc-page is-landscape ${extraClass}" style="font-size:${cfg.font || 9}pt;">
        ${kopHtml ?? buildKopHtml(sc, cfg.tableW || 100)}
        <div style="width:${cfg.tableW || 100}%; margin:0 auto;">
            <div class="doc-title">${esc(modeCfg.docTitleDaftar)}</div>
            <div class="doc-subtitle">BULAN ${esc(String(per?.bulanTahun || '').toUpperCase())}</div>
            <div class="flex-between" style="margin-bottom:8px; font-size:${cfg.font || 9}pt;">
                <table class="plain" style="width:auto;">
                    <tr><td style="width:95px;">Nomor BNU</td><td>: <strong>${esc(per?.nomorBnu)}</strong></td></tr>
                    <tr><td>Nama Sekolah</td><td>: ${esc(sc.sekolah)}</td></tr>
                    <tr><td>Kecamatan</td><td>: ${esc(sc.kecamatan)}</td></tr>
                </table>
                <table class="plain" style="width:auto;">
                    <tr><td style="width:95px;">Program</td><td>: ${esc((per as any).program ?? '')}</td></tr>
                    <tr><td>Kode Rekening</td><td>: ${esc(per?.kodeRekening)}</td></tr>
                    <tr><td>Sumber Dana</td><td>: ${esc(sc.sumberDana)}</td></tr>
                </table>
            </div>
            <table class="tbl fixed-tbl" style="font-size:${cfg.font || 9}pt;">
                <colgroup>
                    <col style="width:3%;">
                    <col style="width:14%;">
                    <col style="width:14%;">
                    <col style="width:14.5%;">
                    <col style="width:4.5%;">
                    <col style="width:6.5%;">
                    <col style="width:7.5%;">
                    <col style="width:7.5%;">
                    <col style="width:6%;">
                    <col style="width:8.5%;">
                    <col style="width:7%;">
                    <col style="width:7%;">
                </colgroup>
                <thead><tr><th>No</th><th>${esc(modeCfg.colNama)}</th><th>${esc(modeCfg.colId)}</th><th>${esc(modeCfg.colJabatan)}</th><th>${esc(modeCfg.colVol)}</th><th>Sat</th><th>${esc(modeCfg.colTarif)}</th><th>Bruto (Rp)</th><th>PPh 21</th><th>Diterima (Rp)</th><th colspan="2">Tanda Tangan</th></tr></thead>
                <tbody>${rows || `<tr><td colspan="12" class="text-center italic">Belum ada penerima ${HONOR_MODE_EMPTY_LABEL[modeCfg.mode]} aktif.</td></tr>`}<tr style="background:#f8fafc;"><td colspan="7" class="text-center bold">JUMLAH</td><td class="text-right bold">${fmtRp(totals.bruto, false)}</td><td class="text-right bold">${fmtRp(totals.pajak, false)}</td><td class="text-right bold">${fmtRp(totals.netto, false)}</td><td colspan="2"></td></tr></tbody>
            </table>
            <div class="terbilang-box">Terbilang: ${esc(terbilangRp(totals.netto))}</div>
            <div class="sig-grid-2" style="font-size:${cfg.font || 9}pt;">
                <div>
                    <div>&nbsp;</div>
                    <div>Mengetahui/Menyetujui</div>
                    <div>Kepala Sekolah,</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(ks.nama)}</div>
                    <div class="bold">${esc(ks.nip)}</div>
                </div>
                <div>
                    <div>${esc(sc.kecamatan)}, ${esc(fmtDateId(tglDok))}</div>
                    <div>Dibayar Lunas Tgl. ${esc(fmtDateId(tglLunas))}</div>
                    <div>Bendahara BOS,</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(bend.nama)}</div>
                    <div class="bold">${esc(bend.nip)}</div>
                </div>
            </div>
        </div>
    </div>`
}

// ==================== 2. REKAPITULASI PEMBAYARAN (landscape) ====================
// spjjf `buildHonorRekapDocHtml(extraClass, modeOverride)` — port penuh (periods/activeMonth/Recs disuntik).
export interface HonorRekapOpts {
  mode?: string | null
  recipientsFallback?: HonorRecipient[]
  activeMonth?: string
  kopHtml?: string
  extraClass?: string
  layout?: Partial<HonorRekapLayout>
}

export function buildHonorRekapDocHtml(
  periods: HonorPeriod[],
  school: School,
  employees: Employee[] = [],
  opts: HonorRekapOpts = {},
): string {
  const { mode, recipientsFallback = [], activeMonth = 'all', kopHtml, extraClass = '', layout } = opts
  const modeCfg = getPayModeConfig(mode)
  const filteredPeriods = getFilteredPeriodsByMode(periods, modeCfg.mode, activeMonth)
  if (filteredPeriods.length === 0) return periodeKosongHtml(HONOR_MODE_EMPTY_LABEL[modeCfg.mode])
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const cfg: HonorRekapLayout = { ...getDefaultLayout().honor.rekap, ...(layout || {}) }
  let grandBruto = 0, grandPajak = 0, grandNetto = 0
  const rows = filteredPeriods.map((p, i) => {
    const pt = getActiveHonorTotals((p.recipients && p.recipients.length ? p.recipients : null), recipientsFallback)
    grandBruto += pt.bruto
    grandPajak += pt.pajak
    grandNetto += pt.netto
    return `<tr><td class="text-center">${i + 1}</td><td class="bold">${esc(p.bulanTahun)}</td><td class="text-center">${esc(p.nomorBnu)}</td><td class="text-center">${esc(fmtDateId(p.tanggalLunas || p.tanggal))}</td><td>${esc(p.uraian)}</td><td class="text-center">${pt.count} Org</td><td class="text-right">${fmtRp(pt.bruto, false)}</td><td class="text-right">${fmtRp(pt.pajak, false)}</td><td class="text-right bold">${fmtRp(pt.netto, false)}</td></tr>`
  }).join('')
  const n = filteredPeriods.length
  const lastPer = filteredPeriods[n - 1]
  const lastTglDok = lastPer?.tanggal || lastPer?.tanggalLunas || ''
  const lastTglLunas = lastPer?.tanggalLunas || lastPer?.tanggal || ''

  return `
    <div class="doc-page is-landscape ${extraClass}" style="font-size:${cfg.font || 9.5}pt;">
        ${kopHtml ?? buildKopHtml(sc, cfg.tableW || 100)}
        <div style="width:${cfg.tableW || 100}%; margin:0 auto;">
            <div class="doc-title">${modeCfg.docTitleRekap}</div>
            <div class="doc-subtitle">${esc(sc.sekolah)} (${n} PERIODE PEMBAYARAN - ${esc((activeMonthLabel(activeMonth)).toUpperCase())})</div>
            <table class="tbl" style="font-size:${cfg.font || 9.5}pt;">
                <thead><tr><th style="width:32px;">No</th><th style="width:110px;">Bulan</th><th style="width:75px;">No. BNU</th><th style="width:105px;">Tgl. Lunas Bayar</th><th>Uraian Pembayaran</th><th style="width:75px;">Penerima</th><th style="width:105px;">Bruto (Rp)</th><th style="width:85px;">PPh 21</th><th style="width:110px;">Netto (Rp)</th></tr></thead>
                <tbody>${rows}<tr style="background:#f8fafc;"><td colspan="6" class="text-center bold">TOTAL</td><td class="text-right bold">${fmtRp(grandBruto, false)}</td><td class="text-right bold">${fmtRp(grandPajak, false)}</td><td class="text-right bold">${fmtRp(grandNetto, false)}</td></tr></tbody>
            </table>
            <div class="terbilang-box">Total: ${esc(terbilangRp(grandNetto))}</div>
            <div class="sig-grid-2" style="font-size:${cfg.font || 9.5}pt;">
                <div>
                    <div>&nbsp;</div>
                    <div>Mengetahui/Menyetujui</div>
                    <div>Kepala Sekolah,</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(ks.nama)}</div>
                    <div class="bold">${esc(ks.nip)}</div>
                </div>
                <div>
                    <div>${esc(sc.kecamatan)}, ${esc(fmtDateId(lastTglDok))}</div>
                    <div>Dibayar Lunas Tgl. ${esc(fmtDateId(lastTglLunas))}</div>
                    <div>Bendahara BOS,</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(bend.nama)}</div>
                    <div class="bold">${esc(bend.nip)}</div>
                </div>
            </div>
        </div>
    </div>`
}

// `spjjf formatMonthKeyLabel(appState.activeMonth || 'all')` (label bulan aktif untuk subjudul rekap).
function activeMonthLabel(monthKey: string): string {
  if (!monthKey || monthKey === 'all') return 'Semua Bulan'
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/)
  if (!m) return String(monthKey)
  const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
  return `${NAMA_BULAN[parseInt(m[2], 10) - 1] || m[2]} ${m[1]}`
}

// ==================== 3. JADWAL & KEHADIRAN PEMBINA EKSKUL (landscape) ====================
// spjjf `buildEkskulJadwalDocHtml(per, extraClass)` — port penuh.
export function buildEkskulJadwalDocHtml(
  per: HonorPeriod,
  school: School,
  employees: Employee[] = [],
  opts: { kopHtml?: string; extraClass?: string } = {},
): string {
  const { kopHtml, extraClass = '' } = opts
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const tglDok = per?.tanggal || per?.tanggalLunas || ''
  const tglLunas = per?.tanggalLunas || per?.tanggal || ''
  const schedules = Array.isArray((per as any).schedules) ? ((per as any).schedules as any[]) : []
  let totalSiswa = 0
  let totalHadir = 0
  const summaryMap = new Map<string, { nama: string; bidang: string; total: number; hadir: number }>()

  const rows = schedules.map((s, idx) => {
    const jmlSiswa = Number(s.jumlahSiswa) || 0
    const status = s.status || 'Hadir'
    const isHadir = status === 'Hadir'
    totalSiswa += jmlSiswa
    if (isHadir) totalHadir++
    const pKey = `${String(s.pembinaNama || '-').trim().toUpperCase()}||${String(s.bidang || '-').trim().toUpperCase()}`
    const prev = summaryMap.get(pKey) || { nama: s.pembinaNama || '-', bidang: s.bidang || '-', total: 0, hadir: 0 }
    prev.total++
    if (isHadir) prev.hadir++
    summaryMap.set(pKey, prev)

    return `<tr>
            <td class="text-center">${idx + 1}</td>
            <td>${esc(s.hari || fmtHariId(s.tanggal))}, ${esc(fmtDateId(s.tanggal))}</td>
            <td class="text-center">${esc(s.waktu || '-')}</td>
            <td class="text-center">${esc(s.bidang || '-')}</td>
            <td class="bold">${esc(s.pembinaNama || '-')}</td>
            <td>${esc(s.materi || '-')}</td>
            <td class="text-center">${jmlSiswa}</td>
            <td class="text-center bold">${esc(status)}</td>
            <td style="padding:2px 4px;"><div style="height:20px;">${idx + 1}.</div></td>
        </tr>`
  }).join('')

  const summaryItems = Array.from(summaryMap.values())
    .map(it => `${esc(it.nama)} (${esc(it.bidang)}: ${it.hadir}/${it.total} Hadir)`)
    .join(' &bull; ')

  return `
    <div class="doc-page is-landscape ${extraClass}" style="font-size:8.8pt;">
        ${kopHtml ?? buildKopHtml(sc, 100)}
        <div style="width:100%; margin:0 auto;">
            <div class="doc-title">JADWAL DAN DAFTAR KEHADIRAN PEMBINA EKSTRAKURIKULER</div>
            <div class="doc-subtitle">BULAN ${esc(String(per?.bulanTahun || '').toUpperCase())}</div>
            <div class="flex-between" style="margin-bottom:8px; font-size:8.6pt;">
                <table class="plain" style="width:auto;">
                    <tr><td style="width:95px;">Nomor BNU</td><td>: <strong>${esc(per?.nomorBnu || '-')}</strong></td></tr>
                    <tr><td>Nama Sekolah</td><td>: ${esc(sc.sekolah)}</td></tr>
                    <tr><td>Kecamatan</td><td>: ${esc(sc.kecamatan)}</td></tr>
                </table>
                <table class="plain" style="width:auto;">
                    <tr><td style="width:105px;">Program</td><td>: ${esc((per as any).program || '03.03.13.')}</td></tr>
                    <tr><td>Kode Rekening</td><td>: ${esc(per?.kodeRekening || '5.1.02.02.01.0029')}</td></tr>
                    <tr><td>Sumber Dana</td><td>: ${esc(sc.sumberDana)}</td></tr>
                </table>
            </div>
            <table class="tbl fixed-tbl" style="font-size:8.3pt;">
                <thead>
                    <tr>
                        <th style="width:4%;">No</th>
                        <th style="width:14%;">Hari / Tanggal</th>
                        <th style="width:10%;">Waktu</th>
                        <th style="width:14%;">Bidang Ekstrakurikuler</th>
                        <th style="width:17%;">Nama Pembina</th>
                        <th style="width:22%;">Materi / Uraian Kegiatan</th>
                        <th style="width:5%;">Siswa</th>
                        <th style="width:6%;">Status</th>
                        <th style="width:8%;">Paraf</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows || '<tr><td colspan="9" class="text-center italic">Belum ada jadwal kehadiran pembina pada periode ini.</td></tr>'}
                    <tr style="background:#f8fafc;">
                        <td colspan="6" class="text-center bold">REKAPITULASI KEHADIRAN BULAN ${esc(String(per?.bulanTahun || '').toUpperCase())}</td>
                        <td class="text-center bold">${totalSiswa}</td>
                        <td class="text-center bold">${totalHadir}/${schedules.length}</td>
                        <td class="text-center bold">Hadir</td>
                    </tr>
                </tbody>
            </table>
            ${summaryItems ? `<div class="terbilang-box" style="margin-top:6px; font-size:8.2pt; font-style:normal;"><strong>Rekap Kehadiran per Pembina:</strong> ${summaryItems}</div>` : ''}
            <div class="sig-grid-2" style="margin-top:14px; font-size:8.8pt;">
                <div>
                    <div>&nbsp;</div>
                    <div>Mengetahui/Menyetujui,</div>
                    <div>Kepala Sekolah,</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(ks.nama)}</div>
                    <div class="bold">${esc(ks.nip)}</div>
                </div>
                <div>
                    <div>${esc(sc.kecamatan)}, ${esc(fmtDateId(tglDok))}</div>
                    <div>Dibayar Lunas Tgl. ${esc(fmtDateId(tglLunas))}</div>
                    <div>Bendahara BOS / Koordinator,</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(bend.nama)}</div>
                    <div class="bold">${esc(bend.nip)}</div>
                </div>
            </div>
        </div>
    </div>`
}

// ==================== 4. DOKUMENTASI FOTO EKSKUL (portrait) ====================
// spjjf `buildEkskulFotoDocHtml(per, extraClass)` — port penuh (foto = data-URL dari state).
export function buildEkskulFotoDocHtml(
  per: HonorPeriod,
  school: School,
  employees: Employee[] = [],
  opts: { recipientsFallback?: HonorRecipient[]; kopHtml?: string; extraClass?: string } = {},
): string {
  const { recipientsFallback = [], kopHtml, extraClass = '' } = opts
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const tglDok = per?.tanggal || per?.tanggalLunas || ''
  const tglLunas = per?.tanggalLunas || per?.tanggal || ''
  const perRecs = (Array.isArray(per?.recipients) && per.recipients.length > 0) ? per.recipients : recipientsFallback
  const activeRecs = perRecs.filter(r => r.aktif !== false)
  const pembinaListStr = activeRecs.length
    ? activeRecs.map(r => `${r.nama} (${r.jabatan || 'Pembina'})`).join(', ')
    : 'Pembina Ekstrakurikuler'
  const photos = Array.isArray((per as any).photos) ? ((per as any).photos as any[]) : []
  const layout = String((per as any).photoLayout || '2')
  let photosHtml = ''

  if (photos.length > 0) {
    const isGrid = layout === '4' || photos.length >= 3
    const slotH = isGrid ? 148 : (layout === '1' && photos.length === 1 ? 205 : 165)
    const maxImgH = slotH - 14
    const wrapCls = isGrid ? 'doc-photo-grid-2' : 'doc-photo-stack'
    const wrapStyle = isGrid
      ? 'display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:8px; width:100%; margin-bottom:10px;'
      : 'display:flex; flex-direction:column; gap:9px; width:76%; max-width:460px; margin:0 auto 10px auto;'
    photosHtml = `<div class="${wrapCls}" style="${wrapStyle}">` + photos.map((ph, idx) => `
            <div class="doc-photo-card" style="border:1px solid #000; background:#fff; min-width:0; page-break-inside:avoid; break-inside:avoid;">
                <div class="doc-photo-slot" style="height:${slotH}px; padding:6px 8px; display:flex; align-items:center; justify-content:center; background:#fff; overflow:hidden;">
                    <img src="${esc(ph.dataUrl || '')}" class="fit-contain" alt="Foto Kegiatan ${idx + 1}" style="max-width:96%; max-height:${maxImgH}px; width:auto; height:auto; object-fit:contain; display:block; margin:0 auto;">
                </div>
                <div style="border-top:1px solid #000; padding:4px 6px; background:#f8fafc; text-align:center; font-size:8.3pt;">
                    <div style="font-weight:bold;">Foto ${idx + 1}: ${esc(ph.caption || 'Dokumentasi Kegiatan Ekstrakurikuler')}</div>
                    <div style="font-size:7.8pt; color:#334155;">Bidang: ${esc(ph.bidang || '-')} &bull; Pembina: ${esc(ph.pembina || '-')} &bull; Tanggal: ${esc(fmtDateId(ph.tanggal || per?.tanggalLunas))}</div>
                </div>
            </div>`).join('') + `</div>`
  } else {
    const hint1 = activeRecs[0]?.jabatan || 'Kegiatan Ekstrakurikuler 1'
    const hint2 = activeRecs[1]?.jabatan || per?.uraian || 'Kegiatan Ekstrakurikuler 2'
    photosHtml = `
        <div class="doc-photo-stack" style="display:flex; flex-direction:column; gap:10px; width:76%; max-width:460px; margin:0 auto 12px auto;">
            <div style="border:1.5px dashed #475569; height:152px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#f8fafc; padding:10px;">
                <div class="bold" style="font-size:9.5pt; color:#475569;">FOTO KEGIATAN EKSTRAKURIKULER 1</div>
                <div style="font-size:8.2pt; color:#64748b; margin-top:4px;">(${esc(hint1)} &mdash; Upload foto di Bagian H)</div>
            </div>
            <div style="border:1.5px dashed #475569; height:152px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#f8fafc; padding:10px;">
                <div class="bold" style="font-size:9.5pt; color:#475569;">FOTO KEGIATAN EKSTRAKURIKULER 2</div>
                <div style="font-size:8.2pt; color:#64748b; margin-top:4px;">(${esc(hint2)})</div>
            </div>
        </div>`
  }

  return `
    <div class="doc-page is-portrait ${extraClass}">
        ${kopHtml ?? buildKopHtml(sc)}
        <div class="doc-title" style="font-size:11.5pt;">DOKUMENTASI FOTO KEGIATAN EKSTRAKURIKULER</div>
        <div class="doc-subtitle">Lampiran SPJ Honorarium Pembina Ekstrakurikuler &bull; BNU ${esc(per?.nomorBnu || '-')} (${esc(per?.bulanTahun || '-')})</div>
        <table class="tbl" style="font-size:8.6pt; margin-bottom:10px;">
            <tr><td style="width:170px;" class="bold">Uraian Kegiatan</td><td>${esc(per?.uraian || '-')}</td></tr>
            <tr><td class="bold">Nomor BNU / Kode Rekening</td><td><strong>${esc(per?.nomorBnu || '-')}</strong> &nbsp;/&nbsp; ${esc(per?.kodeRekening || '5.1.02.02.01.0013')}</td></tr>
            <tr><td class="bold">Pembina Ekstrakurikuler</td><td>${esc(pembinaListStr)}</td></tr>
        </table>
        ${photosHtml}
        <div class="sig-grid-2" style="font-size:9pt; margin-top:10px;">
            <div>
                <div>&nbsp;</div>
                <div>Mengetahui/Menyetujui,</div>
                <div>Kepala ${esc(sc.sekolah)}</div>
                <div class="sig-space"></div>
                <div class="bold underline">${esc(ks.nama)}</div>
                <div class="bold">${esc(ks.nip)}</div>
            </div>
            <div>
                <div>${esc(sc.kecamatan)}, ${esc(fmtDateId(tglDok))}</div>
                <div>Dibayar Lunas Tgl. ${esc(fmtDateId(tglLunas))}</div>
                <div>Bendahara BOS / Koordinator Ekskul,</div>
                <div class="sig-space"></div>
                <div class="bold underline">${esc(bend.nama)}</div>
                <div class="bold">${esc(bend.nip)}</div>
            </div>
        </div>
    </div>`
}
