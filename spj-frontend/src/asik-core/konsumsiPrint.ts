// ASIK — GASS: port spjjf `js/print/konsumsi-docs.js` (4 lembar konsumsi/rapat) + helper murni
// `spjjf js/modules/konsumsi.js` (`getSmartMeetingMeta`, `getMeetingParticipants` → meetings.ts).
// PURE: `appState` disuntik (school/employees/layout/tukangRecipients). Bagian editor/DOM spjjf
// (`renderKonsumsiPhotoGridEditor`, handler upload, `saveState`, toast) TIDAK di-port.
import { type Meeting, type School, type Employee } from './schema'
import { esc, buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint, getNotulisForPrint } from './document'
import { fmtDateId, fmtHariId, fmtBulanTahun } from './spjPrint'
import { resolveLayout, type AsikLayout } from './layout'
import { getSmartMeetingMeta, getMeetingParticipants, type MeetingMeta, type TukangSource } from './meetings'

// ==================== HELPER MURNI (spjjf konsumsi-docs.js) ====================
// spjjf `HARI_KE_WORDS`
const HARI_KE_WORDS = [
  '', 'HARI PERTAMA', 'HARI KEDUA', 'HARI KETIGA', 'HARI KEEMPAT',
  'HARI KELIMA', 'HARI KEENAM', 'HARI KETUJUH', 'HARI KEDELAPAN',
  'HARI KESEMBILAN', 'HARI KESEPULUH',
]

export function getHariKeLabel(dayNum: number): string {
  return HARI_KE_WORDS[dayNum] || `HARI KE-${dayNum}`
}

export function cleanCombinedKonsumsiAgenda(agendaText?: string): string {
  const raw = String(agendaText || '').trim()
  if (!raw) return 'Kegiatan Rapat Sekolah'
  const cleaned = raw
    .replace(/^konsumsi\s*\(\s*(makan|makanan|snack|kudapan)\s*\)\s*/i, '')
    .replace(/^beban\s+makanan\s+dan\s+minuman\s+jamuan\s+tamu\s*-\s*jamuan\s+(makan|snack)\s+box\s*/i, 'Jamuan Tamu Kegiatan Sekolah')
    .trim()
  return cleaned ? (cleaned[0].toUpperCase() + cleaned.slice(1)) : raw
}

export function formatKonsumsiCompSummary(meta: MeetingMeta | null): string {
  if (!meta) return ''
  if (meta.participantMode === 'tukang') return `${meta.tukangCount} Pekerja / Tukang Pemeliharaan`
  if (meta.participantMode === 'tamu_only') return `${meta.tamuCount} Tamu Dinas (${meta.ketTamu})`
  return `${meta.guruCount} Guru/PTK${meta.tamuCount > 0 ? ` + ${meta.tamuCount} Tamu (${meta.ketTamu})` : ' Internal'}`
}

// ==================== GRID FOTO DOKUMENTASI ====================
export const KONSUMSI_GRID_LABELS = [
  'Grid 1 (Kiri Atas)',
  'Grid 2 (Kanan Atas)',
  'Grid 3 (Kiri Bawah)',
  'Grid 4 (Kanan Bawah)',
]

export function getDefaultKonsumsiGridCaptions(m: Meeting | null | undefined, employees: Employee[] = []): string[] {
  const cleanAcara = cleanCombinedKonsumsiAgenda(String((m as any)?.agenda ?? ''))
  const pesertaCount = getMeetingParticipants(m ?? null, employees).length
  return [
    `Pembukaan & Arahan Kepala Sekolah (${cleanAcara})`,
    `Pemaparan Materi & Diskusi Peserta Kegiatan`,
    `Pelaksanaan Kegiatan & Pembagian Konsumsi (${(m as any)?.nomorBnu || '-'})`,
    `Dokumentasi Bersama Peserta Kegiatan (${pesertaCount} Orang)`,
  ]
}

export interface KonsumsiPhotoSlot { dataUrl: string; caption: string }
export interface KonsumsiPhotoGrid {
  slots: KonsumsiPhotoSlot[]
  fit: 'contain' | 'cover-crop'
  boxH: number
}

/**
 * `spjjf ensureKonsumsiPhotoGrid` — normalisasi 4 grid foto.
 * DEVIASI TERDOKUMENTASI: versi spjjf MENULIS hasil normalisasi ke `m` (mutasi state);
 * versi ASIK non-mutating (asik-core pure) → mengembalikan salinan ternormalisasi.
 */
export function ensureKonsumsiPhotoGrid(m: Meeting | null | undefined): KonsumsiPhotoGrid {
  const defCaps = getDefaultKonsumsiGridCaptions(m)
  const rawGrid = (m as any)?.photoGrid
  const old: any[] = Array.isArray(rawGrid) ? rawGrid : []
  const slots: KonsumsiPhotoSlot[] = [0, 1, 2, 3].map(idx => ({
    dataUrl: typeof old[idx]?.dataUrl === 'string' ? old[idx].dataUrl : '',
    caption: (typeof old[idx]?.caption === 'string' && old[idx].caption.trim()) ? old[idx].caption : defCaps[idx],
  }))
  const rawFit = (m as any)?.photoFit
  const fit: 'contain' | 'cover-crop' = rawFit === 'cover-crop' ? 'cover-crop' : 'contain'
  const rawBoxH = parseInt(String((m as any)?.photoBoxH ?? ''), 10)
  const boxH = [135, 150, 170].includes(rawBoxH) ? rawBoxH : 150
  return { slots, fit, boxH }
}

// ==================== 1. BUKTI PENERIMA KONSUMSI (landscape) ====================
// spjjf `buildPenerimaKonsumsiHtml` — port penuh. Cabang `isCombined`/`snackMeta` dipertahankan
// persis sumber: di spjjf pun selalu dipanggil dengan `mode='pisah'`, `isCombined=false`.
export function buildPenerimaKonsumsiHtml(
  m: Meeting,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
  layout?: Partial<AsikLayout>,
  tukangRecipients: TukangSource[] = [],
): string {
  void kopHtml
  const sc = school
  const peserta = getMeetingParticipants(m, employees, tukangRecipients)
  const meta = getSmartMeetingMeta(m, employees)
  const mode = 'pisah'
  const isCombined = false
  const snackMeta: MeetingMeta | null = null
  void mode

  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const cfg = resolveLayout(layout).konsumsi.hadir
  const halfTtd = (Number(cfg.ttd || 32) / 2).toFixed(1)
  const offset = typeof sc.logoOffset === 'number' ? sc.logoOffset : 4
  const lk = sc.logoKiri ? `<img src="${esc(sc.logoKiri)}" alt="Logo Pemda">` : ''
  const kr = sc.logoKanan ? `<img src="${esc(sc.logoKanan)}" alt="Logo Sekolah">` : ''

  const totalDays = Math.max(1, Number(meta.volumePerOrang) || 1)
  const baseTitle = isCombined
    ? `Konsumsi (Makan & Snack) ${cleanCombinedKonsumsiAgenda(String((m as any).agenda ?? ''))}`
    : (String((m as any).agenda ?? '') || 'Konsumsi Kegiatan Sekolah')

  const rowsHtml = peserta.map((p, i) => {
    const no = i + 1, odd = no % 2 === 1
    const namaHtml = p.nama
      ? `<span class="bold">${esc(p.nama)}</span>`
      : `<span style="color:#334155; font-style:italic;">.............................................. (${esc(p.statusLabel || 'Tamu')})</span>`
    const jabText = p.isGuest
      ? `${p.jabatan || 'Tamu / Narasumber'} (${p.statusLabel || 'Tamu'})`
      : (p.jabatan || (p.nama ? '-' : ''))

    if (isCombined && snackMeta) {
      return `<tr>
                <td class="text-center">${no}</td>
                <td>${namaHtml}</td>
                <td>${esc(jabText)}</td>
                <td class="text-center">${esc(p.golongan || '-')}</td>
                <td class="text-center">1 Porsi</td>
                <td class="text-center">1 Porsi</td>
                <td class="ttd-l" style="width:${halfTtd}%;"><div style="height:${cfg.rowH || 32}px;">${odd ? no : ''}</div></td>
                <td class="ttd-r" style="width:${halfTtd}%;"><div style="height:${cfg.rowH || 32}px;">${!odd ? no : ''}</div></td>
            </tr>`
    }
    return `<tr>
            <td class="text-center">${no}</td>
            <td>${namaHtml}</td>
            <td>${esc(jabText)}</td>
            <td class="text-center">${esc(p.golongan || '-')}</td>
            <td class="text-center">1</td>
            <td class="text-center">Porsi</td>
            <td class="ttd-l" style="width:${halfTtd}%;"><div style="height:${cfg.rowH || 32}px;">${odd ? no : ''}</div></td>
            <td class="ttd-r" style="width:${halfTtd}%;"><div style="height:${cfg.rowH || 32}px;">${!odd ? no : ''}</div></td>
        </tr>`
  }).join('')

  const pagesHtml: string[] = []
  for (let day = 1; day <= totalDays; day++) {
    const dayTitle = totalDays > 1 ? `${baseTitle} ${getHariKeLabel(day)}` : baseTitle
    const pageBreakCls = (day < totalDays && !extraClass.includes('print-page-break'))
      ? `${extraClass} print-page-break mb-6`
      : `${extraClass}${day < totalDays ? ' mb-6' : ''}`

    pagesHtml.push(`
        <div class="doc-page is-landscape ${pageBreakCls}" style="font-size:${cfg.font || 9}pt;">
            <div class="kop-wrap kons-kop" style="width:${cfg.tableW || 100}%; margin-left:auto; margin-right:auto; padding-left:${offset}%; padding-right:${offset}%;">
                <div class="kop-logo">${lk}</div>
                <div class="kop-text">
                    <div class="kop-l1">DAFTAR BUKTI PENERIMA KONSUMSI KEGIATAN</div>
                    <div class="kop-l2" style="max-width:94%; margin:2px auto;">${esc(dayTitle)}</div>
                    <div style="font-size:10pt; font-weight:bold;">${esc(fmtBulanTahun(String((m as any).tanggal ?? '')))}</div>
                </div>
                <div class="kop-logo">${kr}</div>
            </div>
            <div class="flex-between" style="width:${cfg.tableW || 100}%; margin:0 auto 6px auto; font-size:${cfg.font || 9}pt;">
                <table class="plain" style="width:auto;">
                    <tr><td style="width:95px;">Nomor</td><td>: <strong>${esc((m as any).nomorBnu)}</strong></td></tr>
                    <tr><td>Nama Sekolah</td><td>: ${esc(sc.sekolah)}</td></tr>
                    <tr><td>Kecamatan</td><td>: ${esc(sc.kecamatan)}</td></tr>
                    <tr><td>Kabupaten</td><td>: ${esc(sc.kota)}</td></tr>
                </table>
                <table class="plain" style="width:auto;">
                    <tr><td style="width:95px;">Program</td><td>: ${esc((m as any).program)}</td></tr>
                    <tr><td>Kode Rekening</td><td>: ${esc((m as any).kodeKegiatan)}</td></tr>
                </table>
            </div>
            <table class="tbl fixed-tbl" style="width:${cfg.tableW || 100}%; margin-left:auto; margin-right:auto; font-size:${cfg.font || 9}pt;">
                <thead>
                    <tr>
                        <th style="width:${cfg.no || 4}%;">No</th>
                        <th style="width:${cfg.nama || 24}%;">Nama</th>
                        <th style="width:${cfg.jabatan || 15}%;">Jabatan</th>
                        <th style="width:${cfg.gol || 10}%;">Gol. / Ruang</th>
                        ${isCombined && snackMeta
        ? `<th style="width:${cfg.vol || 7}%;">Makan</th><th style="width:${cfg.sat || 8}%;">Snack</th>`
        : `<th style="width:${cfg.vol || 7}%;">Volume</th><th style="width:${cfg.sat || 8}%;">Satuan</th>`}
                        <th colspan="2" style="width:${cfg.ttd || 32}%;">Tanda Tangan</th>
                    </tr>
                    <tr style="font-size:7.5pt; font-style:italic;">
                        <th>1</th><th>2</th><th>3</th><th></th><th>4</th><th>5</th><th colspan="2">8</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml || '<tr><td colspan="8" class="text-center italic">Belum ada peserta hadir.</td></tr>'}
                    ${isCombined && snackMeta
        ? `<tr style="background:#f8fafc;"><td colspan="4" class="bold">JUMLAH</td><td class="text-center bold">${peserta.length} Porsi</td><td class="text-center bold">${peserta.length} Porsi</td><td colspan="2"></td></tr>`
        : `<tr style="background:#f8fafc;"><td colspan="4" class="bold">JUMLAH</td><td class="text-center bold">${peserta.length}</td><td class="text-center bold">Porsi</td><td colspan="2"></td></tr>`}
                </tbody>
            </table>
            <div class="sig-grid-2" style="max-width:760px; margin:12px auto 0 auto; font-size:${cfg.font || 9}pt;">
                <div><div>Mengetahui/Menyetujui</div><div>Kepala Sekolah,</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div class="bold">${esc(ks.nip)}</div></div>
                <div style="text-align:left; padding-left:36px;">
                    <div>${esc(sc.kecamatan)}, ${esc(fmtDateId(String((m as any).tanggal ?? ''), true))}</div>
                    <div>Dibayar Lunas Tgl. ${esc(fmtDateId(String((m as any).tanggalLunas || (m as any).tanggal || ''), true))}</div>
                    <div>Bendahara BOS,</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(bend.nama)}</div>
                    <div class="bold">${esc(bend.nip)}</div>
                </div>
            </div>
        </div>`)
  }
  return pagesHtml.join('')
}

// ==================== 2. DAFTAR HADIR KEGIATAN (portrait) ====================
// spjjf `buildDaftarHadirKegiatanHtml` — port penuh.
export function buildDaftarHadirKegiatanHtml(
  m: Meeting,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
  layout?: Partial<AsikLayout>,
  tukangRecipients: TukangSource[] = [],
): string {
  const sc = school
  const peserta = getMeetingParticipants(m, employees, tukangRecipients)
  const meta = getSmartMeetingMeta(m, employees)
  const totalDays = Math.max(1, Number(meta.volumePerOrang) || 1)
  const ks = getKepalaSekolahForPrint(sc, employees)
  const cfg = resolveLayout(layout).konsumsi.kegiatan
  const halfTtd = (Number(cfg.ttd || 28) / 2).toFixed(1)

  const rows = peserta.map((p, i) => {
    const no = i + 1, odd = no % 2 === 1
    const namaCell = p.nama
      ? esc(p.nama)
      : `<span style="color:#334155; font-style:italic;">............................................ (${esc(p.statusLabel || 'Tamu')})</span>`
    const jabCell = p.isGuest
      ? `${esc(p.jabatan || 'Tamu / Narasumber')} (${esc(p.statusLabel || 'Tamu')})`
      : esc(p.jabatan || '-')
    return `<tr>
            <td class="text-center">${no}</td>
            <td>${namaCell}</td>
            <td class="text-center">${esc(p.nip || '-')}</td>
            <td class="text-center">${jabCell}</td>
            <td class="ttd-l" style="width:${halfTtd}%;"><div style="height:${cfg.rowH || 36}px;">${odd ? no : ''}</div></td>
            <td class="ttd-r" style="width:${halfTtd}%;"><div style="height:${cfg.rowH || 36}px;">${!odd ? no : ''}</div></td>
        </tr>`
  }).join('')

  const pagesHtml: string[] = []
  for (let day = 1; day <= totalDays; day++) {
    const dayAgenda = totalDays > 1 ? `${(m as any).agenda} ${getHariKeLabel(day)}` : (m as any).agenda
    const pageBreakCls = (day < totalDays && !extraClass.includes('print-page-break'))
      ? `${extraClass} print-page-break mb-6`
      : `${extraClass}${day < totalDays ? ' mb-6' : ''}`

    pagesHtml.push(`
        <div class="doc-page is-portrait ${pageBreakCls}" style="font-size:${cfg.font || 9.5}pt;">
            ${kopHtml ?? buildKopHtml(sc, cfg.tableW || 100)}
            <div class="doc-title" style="margin-bottom:10px; text-decoration:none;">DAFTAR HADIR KEGIATAN</div>
            <table class="tbl" style="width:${cfg.tableW || 100}%; margin:0 auto 10px auto; font-size:${cfg.font || 9.5}pt;">
                <tr><td style="width:28%;">Jenis Kegiatan</td><td class="bold">${esc(dayAgenda)}</td></tr>
                <tr><td>Hari</td><td>${esc(fmtHariId(String((m as any).tanggal ?? '')))}</td></tr>
                <tr><td>Tanggal</td><td>${esc(fmtDateId(String((m as any).tanggal ?? ''), false))}</td></tr>
                <tr><td>Waktu</td><td>${esc((m as any).waktu)}</td></tr>
                <tr><td>Acara</td><td>${esc(dayAgenda)}</td></tr>
            </table>
            <table class="tbl fixed-tbl" style="width:${cfg.tableW || 100}%; margin:0 auto; font-size:${cfg.font || 9.5}pt;">
                <thead>
                    <tr>
                        <th style="width:6%;">No</th>
                        <th style="width:${cfg.nama || 26}%;">Nama</th>
                        <th style="width:${cfg.nip || 24}%;">NIP/NUPTK</th>
                        <th style="width:${cfg.jabatan || 16}%;">Jabatan</th>
                        <th colspan="2" style="width:${cfg.ttd || 28}%;">Tanda Tangan</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
            <div class="sig-right" style="width:${cfg.tableW || 100}%; margin:14px auto 0 auto; font-size:${cfg.font || 9.5}pt;">
                <div><div>Kepala Sekolah,</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(ks.nip)}</div></div>
            </div>
        </div>`)
  }
  return pagesHtml.join('')
}

// ==================== 3. NOTULEN / RESUME RAPAT ====================
// spjjf `buildResumeRapatHtml(m, extraClass, showSkipNotice)` — port penuh.
// DEVIASI TERDOKUMENTASI: tombol inline `onclick` pada notice (memanggil `updateMeetingField`
// + `renderKonsumsiTable` milik DOM spjjf) TIDAK di-port; teks notice tetap, aksi "Aktifkan
// Cetak Resume" diserahkan ke halaman React ASIK.
export function buildResumeRapatHtml(
  m: Meeting,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
  showSkipNotice = false,
  layout?: Partial<AsikLayout>,
): string {
  const sc = school
  const peserta = getMeetingParticipants(m, employees)
  const meta = getSmartMeetingMeta(m, employees)
  const compSummary = formatKonsumsiCompSummary(meta)
  const cleanAcara = cleanCombinedKonsumsiAgenda(String((m as any).agenda ?? ''))
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const notulis = getNotulisForPrint(m as any, employees, bend)
  const cfg = resolveLayout(layout).konsumsi.resume
  const skipNotice = (showSkipNotice && (m as any).cetakResume === false)
    ? `<div class="no-print" style="margin-bottom:12px; padding:10px 12px; border-radius:8px; background:#fffbeb; border:1px solid #fcd34d; color:#78350f; font-family:Inter,sans-serif; font-size:12px;">
            <strong>Status: Tidak Ikut Dicetak di Cetak Banyak</strong> (Notulen &amp; Daftar Hadir Kegiatan cukup 1 lembar per kegiatan/BNU).
           </div>`
    : ''

  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:${cfg.font || 10.5}pt;">
        ${skipNotice}
        ${kopHtml ?? buildKopHtml(sc)}
        <div class="doc-title" style="margin-bottom:12px;">NOTULEN / RESUME RAPAT</div>
        <table class="plain" style="margin-bottom:12px; font-size:${cfg.font || 10.5}pt;">
            <tr><td style="width:140px;">Hari / Tanggal</td><td style="width:12px;">:</td><td class="bold">${esc(fmtDateId(String((m as any).tanggal ?? ''), true))}</td></tr>
            <tr><td>Waktu</td><td>:</td><td>${esc((m as any).waktu)}</td></tr>
            <tr><td>Tempat</td><td>:</td><td>${esc((m as any).tempat)}</td></tr>
            <tr><td>Pimpinan Rapat</td><td>:</td><td>${esc(ks.nama)} (Kepala Sekolah)</td></tr>
            <tr><td>Notulis Rapat</td><td>:</td><td>${esc(notulis.nama)}</td></tr>
            <tr><td>Jumlah Peserta</td><td>:</td><td class="bold">${peserta.length} Orang (${esc(compSummary)})</td></tr>
            <tr><td>Acara / Kegiatan</td><td>:</td><td class="bold">${esc(cleanAcara)}</td></tr>
        </table>
        <div class="bold" style="border-top:1px solid #000; padding-top:8px; margin-bottom:6px;">Jalannya Rapat / Pembahasan &amp; Keputusan:</div>
        <div class="resume-box" style="min-height:${cfg.boxH || 240}px; font-size:${cfg.font || 10.5}pt;">${esc((m as any).resume || '(Belum ada uraian notulen. Klik "Buat Resume Otomatis" di atas.)')}</div>
        <div class="sig-grid-2" style="font-size:${cfg.font || 10.5}pt;">
            <div><div>Mengetahui,</div><div>Kepala Sekolah,</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(ks.nip)}</div></div>
            <div><div>${esc(sc.kecamatan)}, ${esc(fmtDateId(String((m as any).tanggal ?? ''), false))}</div><div>Notulis Rapat,</div><div class="sig-space"></div><div class="bold underline">${esc(notulis.nama)}</div><div>${esc(notulis.nip)}</div></div>
        </div>
    </div>`
}

// ==================== 4. LAMPIRAN DOKUMENTASI KEGIATAN (4 GRID) ====================
// spjjf `buildDokumentasiKonsumsiHtml` — port penuh (editor/upload foto tidak di-port).
export function buildDokumentasiKonsumsiHtml(
  m: Meeting,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
): string {
  const sc = school
  const peserta = getMeetingParticipants(m, employees)
  const meta = getSmartMeetingMeta(m, employees)
  const compSummary = formatKonsumsiCompSummary(meta)
  const cleanAcara = cleanCombinedKonsumsiAgenda(String((m as any).agenda ?? ''))
  const ks = getKepalaSekolahForPrint(sc, employees)
  const grid = ensureKonsumsiPhotoGrid(m)
  const isCover = grid.fit === 'cover-crop'
  const boxH = grid.boxH
  const innerMaxH = Math.max(96, boxH - 14)
  const defCaps = getDefaultKonsumsiGridCaptions(m, employees)

  const gridCellsHtml = grid.slots.map((slot, idx) => {
    const capText = (slot.caption && slot.caption.trim()) ? slot.caption.trim() : defCaps[idx]
    const imgStyle = isCover
      ? 'width:100%; height:100%; object-fit:cover; display:block; border-radius:2px;'
      : `max-width:96%; max-height:${innerMaxH}px; width:auto; height:auto; object-fit:contain; display:block; margin:0 auto;`
    const imgContent = slot.dataUrl
      ? `<img src="${esc(slot.dataUrl)}" class="${isCover ? 'fit-cover' : 'fit-contain'}" alt="Dokumentasi Grid ${idx + 1}" style="${imgStyle}">`
      : `<div style="text-align:center; padding:10px; color:#64748b;">
                <div style="font-weight:bold; font-size:9pt; color:#475569;">FOTO KEGIATAN — GRID ${idx + 1}</div>
                <div style="font-size:7.8pt; margin-top:3px;">(Unggah foto untuk Grid ${idx + 1} di panel atas)</div>
               </div>`
    return `
        <div class="doc-photo-card" style="border:1px solid #000; background:#fff; display:flex; flex-direction:column; min-width:0; page-break-inside:avoid; break-inside:avoid;">
            <div class="doc-photo-slot" style="height:${boxH}px; width:100%; padding:6px 8px; background:#fff; display:flex; align-items:center; justify-content:center; overflow:hidden;">
                ${imgContent}
            </div>
            <div id="kons-print-grid-cap-${idx}" style="border-top:1px solid #000; padding:4px 6px; background:#f8fafc; text-align:center; font-size:8.2pt; line-height:1.3; min-height:31px; display:flex; align-items:center; justify-content:center;">
                <span><strong>Foto ${idx + 1}:</strong> ${esc(capText)}</span>
            </div>
        </div>`
  }).join('')

  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:9.3pt;">
        ${kopHtml ?? buildKopHtml(sc)}
        <div class="doc-title" style="margin-bottom:2px;">LAMPIRAN DOKUMENTASI KEGIATAN</div>
        <div class="doc-subtitle" style="margin-bottom:8px; font-weight:bold;">${esc(cleanAcara.toUpperCase())}</div>
        <table class="tbl" style="width:100%; margin:0 auto 8px auto; font-size:8.8pt;">
            <tr><td style="width:24%;" class="bold">Nama Kegiatan</td><td class="bold">${esc(cleanAcara)}</td></tr>
            <tr><td class="bold">Hari / Tanggal</td><td>${esc(fmtDateId(String((m as any).tanggal ?? ''), true))} &nbsp;&bull;&nbsp; Waktu: ${esc((m as any).waktu || '-')}</td></tr>
            <tr><td class="bold">Tempat / Nomor Bukti</td><td>${esc((m as any).tempat || ('Ruang Guru ' + (sc.sekolah || 'Sekolah')))} &nbsp;&bull;&nbsp; No. BNU: <strong>${esc((m as any).nomorBnu || '-')}</strong></td></tr>
            <tr><td class="bold">Peserta Kegiatan</td><td>${peserta.length} Orang (${esc(compSummary)})</td></tr>
        </table>
        <div class="doc-photo-grid-2" style="display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:8px; width:100%; margin-bottom:10px;">
            ${gridCellsHtml}
        </div>
        <div class="sig-right" style="width:100%; margin:8px auto 0 auto; font-size:9.2pt;">
            <div>
                <div>${esc(sc.kecamatan)}, ${esc(fmtDateId(String((m as any).tanggal ?? ''), false))}</div>
                <div>Kepala Sekolah,</div>
                <div class="sig-space" style="height:44px;"></div>
                <div class="bold underline">${esc(ks.nama)}</div>
                <div>${esc(ks.nip)}</div>
            </div>
        </div>
    </div>`
}

// Paket 4 lembar konsumsi (mirror `PAKET_KONSUMSI_DOCS`) — sekali panggil untuk halaman/cetak banyak.
export function buildKonsumsiPaketHtml(
  m: Meeting,
  school: School,
  employees: Employee[] = [],
  opts: { kopHtml?: string; extraClass?: string; showSkipNotice?: boolean; layout?: Partial<AsikLayout>; tukangRecipients?: TukangSource[] } = {},
): string {
  const { kopHtml, extraClass = '', showSkipNotice = false, layout, tukangRecipients = [] } = opts
  return [
    buildPenerimaKonsumsiHtml(m, school, employees, kopHtml, extraClass, layout, tukangRecipients),
    buildDaftarHadirKegiatanHtml(m, school, employees, kopHtml, extraClass, layout, tukangRecipients),
    buildResumeRapatHtml(m, school, employees, kopHtml, extraClass, showSkipNotice, layout),
    buildDokumentasiKonsumsiHtml(m, school, employees, kopHtml, extraClass),
  ].join('\n<div class="page-break"></div>\n')
}
