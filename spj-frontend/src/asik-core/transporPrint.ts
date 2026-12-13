// ASIK — GASS: port spjjf `js/print/transpor-docs.js` (Bukti, Kwitansi, SPT, SPPD, Visum + Rekap Pajak)
// → HTML render (PURE). `appState` disuntik (school/employees/pajak items/cfg/activeMonth).
// TIDAK di-port: `exportRekapPajakToExcel` (ExcelJS) + fungsi DOM preview/print — urusan app.
import { type TransporItem, type School, type Employee } from './schema'
import { esc, buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint } from './document'
import { fmtRp, fmtDateId, fmtTanggalDash, fmtBulanTahun, formatMonthKeyLabel } from './spjPrint'
import { terbilangRp } from './helpers'
import { calcTransporTotals, getTransporMonthKey } from './transpor'
import { getFilteredPajakItems, computePajakTotals, type PajakItem, type PajakConfig, defaultPajakConfig } from './pajak'

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

type Pt = { nama?: string; nip?: string; jabatan?: string; pangkat?: string; volume?: number; satuan?: string; tarif?: number }
const ptsOf = (tr: TransporItem): Pt[] => (Array.isArray(tr?.participants) ? (tr.participants as Pt[]) : [])

// ==================== 1. DAFTAR BUKTI PENERIMA TRANSPOR (landscape) ====================
// spjjf `buildTransporBuktiDoc` — port penuh (kop memakai logo kiri/kanan manual, bukan buildKopHtml).
export function buildTransporBuktiDoc(
  tr: TransporItem,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
): string {
  void kopHtml
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const tot = calcTransporTotals(tr)
  const pts = ptsOf(tr)
  const rows = pts.map((p, i) => {
    const no = i + 1
    const odd = no % 2 === 1
    const jml = Math.round((Number(p.volume) || 0) * (Number(p.tarif) || 0))
    return `<tr>
            <td class="text-center">${no}</td>
            <td class="bold">${esc(p.nama)}</td>
            <td class="text-center">${esc(p.jabatan)}</td>
            <td class="text-center">${esc(p.volume)}</td>
            <td class="text-center">${esc(p.satuan || 'Perjalanan')}</td>
            <td class="text-right">${fmtRp(Number(p.tarif) || 0, false)}</td>
            <td class="text-right bold">${fmtRp(jml, false)}</td>
            <td class="ttd-l" style="width:9%;"><div style="height:26px;">${odd ? no : ''}</div></td>
            <td class="ttd-r" style="width:9%;"><div style="height:26px;">${!odd ? no : ''}</div></td>
        </tr>`
  }).join('')
  const logoKiriHtml = sc.logoKiri ? `<img src="${esc(sc.logoKiri)}" alt="Logo Pemda" style="max-height:58px; max-width:58px; object-fit:contain;">` : ''
  const logoKananHtml = sc.logoKanan ? `<img src="${esc(sc.logoKanan)}" alt="Logo Sekolah" style="max-height:58px; max-width:58px; object-fit:contain;">` : ''

  return `
    <div class="doc-page is-landscape ${extraClass}" style="font-size:9.5pt;">
        <div class="text-center bold" style="font-size:11pt; margin-bottom:2px;">${esc((tr as any).judulDaftar || 'DAFTAR BUKTI PENERIMA TRANSPOR PERJALANAN DINAS BENDAHARA KE BANK')}</div>
        <div class="text-center bold" style="font-size:10.5pt; margin-bottom:10px;">${esc(fmtBulanTahun(String((tr as any).tanggal ?? '')) || '')}</div>

        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:10px; font-size:8.8pt;">
            <div style="width:62px; text-align:center; flex-shrink:0;">${logoKiriHtml}</div>
            <table class="plain" style="flex:1; min-width:0;">
                <tr><td style="width:95px; padding:1px 0;">Nomor</td><td style="width:10px; padding:1px 0;">:</td><td style="padding:1px 0;" class="bold">${esc((tr as any).nomorBnu || '-')}</td></tr>
                <tr><td style="padding:1px 0;">Nama Sekolah</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;" class="bold">${esc(sc.sekolah)}</td></tr>
                <tr><td style="padding:1px 0;">Kecamatan</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc(sc.kecamatan)}</td></tr>
                <tr><td style="padding:1px 0;">Kabupaten</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc(sc.kota)}</td></tr>
            </table>
            <table class="plain" style="flex:1.15; min-width:0;">
                <tr><td style="width:110px; padding:1px 0;">Program</td><td style="width:10px; padding:1px 0;">:</td><td style="padding:1px 0;">${esc((tr as any).program || '07 Pengembangan Standar Pembiayaan')}</td></tr>
                <tr><td style="padding:1px 0;">Kegiatan</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc((tr as any).kegiatan || 'Transpor Perjalanan Dinas')}</td></tr>
                <tr><td style="padding:1px 0;">Kode Rekening</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;" class="bold">${esc((tr as any).kodeRekening || '5.1.02.04.01.0003')}</td></tr>
                <tr><td style="padding:1px 0;">Kode Penggunaan</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc((tr as any).kodePenggunaan || 'Administrasi Kegiatan Sekolah')}</td></tr>
            </table>
            <div style="width:62px; text-align:center; flex-shrink:0;">${logoKananHtml}</div>
        </div>

        <table class="tbl" style="font-size:9pt;">
            <thead>
                <tr>
                    <th style="width:32px;">NO</th>
                    <th>NAMA PTK</th>
                    <th style="width:110px;">JABATAN</th>
                    <th style="width:55px;">VOLUME</th>
                    <th style="width:75px;">SATUAN</th>
                    <th style="width:92px;">UNIT COST (Rp)</th>
                    <th style="width:92px;">JUMLAH (Rp)</th>
                    <th colspan="2" style="width:18%;">TANDA TANGAN</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
                <tr style="background:#f8fafc;">
                    <td colspan="6" class="text-center bold">JUMLAH</td>
                    <td class="text-right bold">${fmtRp(tot.total, false)}</td>
                    <td colspan="2"></td>
                </tr>
            </tbody>
        </table>

        <div class="sig-grid-2" style="margin-top:16px; font-size:9.2pt;">
            <div>
                <div>Mengetahui/Menyetujui</div>
                <div>Kepala Sekolah,</div>
                <div class="sig-space"></div>
                <div class="bold underline">${esc(ks.nama)}</div>
                <div class="bold">${esc(ks.nip)}</div>
            </div>
            <div>
                <div>${esc(sc.kecamatan)}, ${esc(fmtDateId(String((tr as any).tanggal ?? '')))}</div>
                <div>Dibayar Lunas Tgl. ${esc(fmtTanggalDash(String((tr as any).tanggal ?? '')))}</div>
                <div>Bendahara BOS,</div>
                <div class="sig-space"></div>
                <div class="bold underline">${esc(bend.nama)}</div>
                <div class="bold">${esc(bend.nip)}</div>
            </div>
        </div>
    </div>`
}

// ==================== 2. KWITANSI TRANSPOR ====================
// spjjf `buildTransporKwitansiDoc` — port penuh.
export function buildTransporKwitansiDoc(
  tr: TransporItem,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
): string {
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const tot = calcTransporTotals(tr)
  const pts = ptsOf(tr)
  const penerima = pts.length <= 1 ? (pts[0]?.nama || bend.nama) : `${pts[0]?.nama || bend.nama}, dkk (${pts.length} Orang)`

  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:10pt;">
        ${kopHtml ?? buildKopHtml(sc)}
        <div class="flex-between" style="margin-bottom:10px; font-size:9pt;">
            <div>
                <div><strong>Nomor BNU</strong> : ${esc((tr as any).nomorBnu || '-')}</div>
                <div><strong>Program</strong> : ${esc((tr as any).program || '-')}</div>
            </div>
            <div class="text-right">
                <div><strong>Kode Rekening</strong> : ${esc((tr as any).kodeRekening || '5.1.02.04.01.0003')}</div>
                <div><strong>Tahun Anggaran</strong> : ${esc(String((tr as any).tanggal || sc.tahun || '').slice(0, 4))}</div>
            </div>
        </div>
        <div class="doc-title" style="letter-spacing:3px; margin-bottom:14px;">K W I T A N S I</div>
        <table class="plain" style="margin-bottom:14px;">
            <tr><td style="width:140px; padding:3px 0;" class="bold">Sudah Terima Dari</td><td style="width:12px;">:</td><td>Bendahara BOSP ${esc(sc.sekolah)}</td></tr>
            <tr><td style="padding:3px 0;" class="bold">Banyaknya Uang</td><td>:</td><td><div class="terbilang-box">${esc(terbilangRp(tot.total))}</div></td></tr>
            <tr><td style="padding:3px 0;" class="bold">Untuk Pembayaran</td><td>:</td><td style="text-align:justify;">Pembayaran ${esc((tr as any).kegiatan || 'Transpor Perjalanan Dinas')} (${esc((tr as any).maksud || '-')}) bulan ${esc(formatMonthKeyLabel(getTransporMonthKey(tr)))} sesuai SPT/SPPD Nomor ${esc((tr as any).nomorSpt || '-')} dan daftar penerima terlampir (${tot.count} orang penerima).</td></tr>
        </table>
        <div class="flex-between" style="border-top:2px solid #000; border-bottom:2px solid #000; padding:8px 10px; margin-bottom:18px; align-items:center;">
            <span class="bold">JUMLAH UANG</span>
            <span style="font-size:13pt; font-weight:bold;">${fmtRp(tot.total)}</span>
        </div>
        <div class="sig-grid-3" style="font-size:9pt;">
            <div><div>Mengetahui/Menyetujui,</div><div>Kepala Sekolah</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(ks.nip)}</div></div>
            <div><div>Lunas Dibayar,</div><div>Bendahara BOS</div><div class="sig-space"></div><div class="bold underline">${esc(bend.nama)}</div><div>${esc(bend.nip)}</div></div>
            <div><div>${esc(sc.kecamatan)}, ${esc(fmtDateId(String((tr as any).tanggal ?? '')))}</div><div>Yang Menerima,</div><div class="sig-space"></div><div class="bold underline">${esc(penerima)}</div><div>Daftar Terlampir</div></div>
        </div>
    </div>`
}

// ==================== 3. SURAT PERINTAH TUGAS (SPT) ====================
// spjjf `buildTransporSptDoc` — port penuh.
export function buildTransporSptDoc(
  tr: TransporItem,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
): string {
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const pts = ptsOf(tr).length
    ? ptsOf(tr)
    : [{ nama: ks.nama, nip: ks.nip, pangkat: '-', jabatan: 'KEPALA SEKOLAH' }]
  const tglSurat = (tr as any).tanggalSurat || (tr as any).tanggal
  const tglMulai = fmtDateId(String((tr as any).tanggal ?? ''))
  const tglKembali = fmtDateId(String((tr as any).tanggalKembali || (tr as any).tanggal || ''))
  const rentangTgl = ((tr as any).tanggalKembali && (tr as any).tanggalKembali !== (tr as any).tanggal) ? `${tglMulai} s.d. ${tglKembali}` : tglMulai

  const kepadaRows = pts.map((p, idx) => `
        <tr>
            <td style="width:24px; vertical-align:top; padding:3px 0;" class="bold">${idx + 1}.</td>
            <td style="width:70px; padding:3px 0;">Nama</td><td style="width:10px; padding:3px 0;">:</td><td style="padding:3px 0;" class="bold">${esc(p.nama)}</td>
        </tr>
        <tr><td></td><td style="padding:1px 0;">NIP</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc(String(p.nip || '-').replace(/^NIP\.?\s*/i, ''))}</td></tr>
        <tr><td></td><td style="padding:1px 0;">Pangkat</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc(p.pangkat || '-')}</td></tr>
        <tr><td></td><td style="padding:1px 0 8px 0;">Jabatan</td><td style="padding:1px 0 8px 0;">:</td><td style="padding:1px 0 8px 0;">${esc(p.jabatan || '-')}</td></tr>
    `).join('')

  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:10pt;">
        ${kopHtml ?? buildKopHtml(sc)}
        <div class="doc-title" style="letter-spacing:1.5px; text-decoration:underline; margin-bottom:2px;">SURAT PERINTAH TUGAS</div>
        <div class="doc-subtitle" style="margin-bottom:14px;">NOMOR : ${esc((tr as any).nomorSpt || '-')}</div>

        <div class="text-center bold" style="margin-bottom:12px; letter-spacing:1px;">MEMERINTAHKAN :</div>

        <table class="plain" style="margin-bottom:14px; font-size:9.8pt;">
            <tr>
                <td style="width:26px; vertical-align:top; padding:3px 0;" class="bold">I.</td>
                <td style="width:65px; vertical-align:top; padding:3px 0;" class="bold">Kepada</td>
                <td style="width:12px; vertical-align:top; padding:3px 0;">:</td>
                <td style="padding:0;">
                    <table class="plain" style="width:100%;">${kepadaRows}</table>
                </td>
            </tr>
            <tr>
                <td style="vertical-align:top; padding:4px 0;" class="bold">II.</td>
                <td style="vertical-align:top; padding:4px 0;" class="bold">Untuk</td>
                <td style="vertical-align:top; padding:4px 0;">:</td>
                <td style="padding:4px 0;" class="bold">${esc((tr as any).tempatTujuan || '-')} ${(tr as any).maksud ? `<span style="font-weight:normal;">(${esc((tr as any).maksud)})</span>` : ''}</td>
            </tr>
            <tr>
                <td style="vertical-align:top; padding:5px 0;" class="bold">III.</td>
                <td colspan="3" style="padding:5px 0;">Tugas tersebut dilaksanakan dari tanggal <strong>${esc(rentangTgl)}</strong>.</td>
            </tr>
            <tr>
                <td style="vertical-align:top; padding:5px 0;" class="bold">IV.</td>
                <td colspan="3" style="padding:5px 0; text-align:justify;">Kepada para pihak yang terkait dengan pelaksanaan tugas ini diharapkan bantuannya.</td>
            </tr>
            <tr>
                <td style="vertical-align:top; padding:5px 0;" class="bold">V.</td>
                <td colspan="3" style="padding:5px 0; text-align:justify;">Selesai melaksanakan tugas tersebut agar segera melaporkan hasil pelaksanaan tugasnya. Demikian untuk dilaksanakan sebagaimana mestinya.</td>
            </tr>
        </table>

        <div class="sig-right" style="margin-top:18px; font-size:9.8pt;">
            <div style="width:260px;">
                <table class="plain" style="margin-bottom:8px;">
                    <tr><td style="width:95px;">Dikeluarkan di</td><td style="width:10px;">:</td><td class="bold">${esc(sc.kecamatan)}</td></tr>
                    <tr><td>Pada tanggal</td><td>:</td><td class="bold">${esc(fmtDateId(String(tglSurat ?? '')))}</td></tr>
                </table>
                <div class="text-center" style="margin-top:6px;">
                    <div class="bold">KEPALA SEKOLAH</div>
                    <div class="bold">${esc(sc.sekolah)}</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(ks.nama)}</div>
                    <div>${esc(ks.nip)}</div>
                </div>
            </div>
        </div>
    </div>`
}

// ==================== 4. SURAT PERINTAH PERJALANAN DINAS (SPPD) ====================
// spjjf `buildTransporSppdDoc` — port penuh.
export function buildTransporSppdDoc(
  tr: TransporItem,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
): string {
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const pts = ptsOf(tr).length
    ? ptsOf(tr)
    : [{ nama: ks.nama, nip: ks.nip, pangkat: '-', jabatan: 'KEPALA SEKOLAH' }]
  const utama = pts[0]
  const pengikut = pts.slice(1)
  const pengikutHtml = pengikut.length
    ? pengikut.map((p, i) => `<div>${i + 1}. ${esc(p.nama)} <span style="font-style:italic;">(${esc(p.jabatan || '-')})</span></div>`).join('')
    : '<div class="italic">- (Tidak ada pengikut) -</div>'
  const tglSurat = (tr as any).tanggalSurat || (tr as any).tanggal

  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:9.3pt;">
        ${kopHtml ?? buildKopHtml(sc)}
        <div class="doc-title" style="letter-spacing:1px; text-decoration:underline; margin-bottom:2px;">SURAT PERINTAH PERJALANAN DINAS</div>
        <div class="doc-subtitle" style="margin-bottom:10px;">Nomor : ${esc((tr as any).nomorSppd || (tr as any).nomorSpt || '-')}</div>

        <table class="tbl" style="font-size:9pt; margin-bottom:12px;">
            <tbody>
                <tr>
                    <td style="width:28px;" class="text-center bold">1.</td>
                    <td style="width:42%;">Pejabat Berwenang Yang Memberi Perintah</td>
                    <td colspan="2" class="bold">KEPALA SEKOLAH</td>
                </tr>
                <tr>
                    <td class="text-center bold">2.</td>
                    <td>Nama / NIP Pegawai yang diperintah</td>
                    <td colspan="2"><div class="bold">${esc(utama.nama)}</div><div>NIP. ${esc(String(utama.nip || '-').replace(/^NIP\.?\s*/i, ''))}</div></td>
                </tr>
                <tr>
                    <td class="text-center bold">3.</td>
                    <td>Pangkat dan Golongan<br>Jabatan / Instansi<br>Tingkat Biaya Perjalanan Dinas</td>
                    <td colspan="2">${esc(utama.pangkat || '-')}<br>${esc(utama.jabatan || '-')} / ${esc(sc.sekolah)}<br>-</td>
                </tr>
                <tr>
                    <td class="text-center bold">4.</td>
                    <td>Maksud mengadakan perjalanan Dinas</td>
                    <td colspan="2">${esc((tr as any).maksud || '-')}</td>
                </tr>
                <tr>
                    <td class="text-center bold">5.</td>
                    <td>Alat angkut yang dipergunakan</td>
                    <td colspan="2">${esc((tr as any).alatAngkut || 'Kendaraan Umum')}</td>
                </tr>
                <tr>
                    <td class="text-center bold">6.</td>
                    <td>a. Tempat Berangkat<br>b. Tempat Tujuan</td>
                    <td colspan="2">${esc((tr as any).tempatBerangkat || sc.sekolah)}<br><strong>${esc((tr as any).tempatTujuan || '-')}</strong></td>
                </tr>
                <tr>
                    <td class="text-center bold">7.</td>
                    <td>a. Lamanya perjalanan dinas<br>b. Tanggal berangkat<br>c. Tanggal harus Kembali</td>
                    <td colspan="2">${esc((tr as any).lamaPerjalanan || '1 Hari')}<br>${esc(fmtDateId(String((tr as any).tanggal ?? '')))}<br>${esc(fmtDateId(String((tr as any).tanggalKembali || (tr as any).tanggal || '')))}</td>
                </tr>
                <tr>
                    <td class="text-center bold">8.</td>
                    <td>Pengikut : Nama / Keterangan</td>
                    <td colspan="2">${pengikutHtml}</td>
                </tr>
                <tr>
                    <td class="text-center bold">9.</td>
                    <td>Pembebanan Anggaran<br>a. Instansi<br>b. Mata Anggaran</td>
                    <td colspan="2"><br>${esc((tr as any).instansiAnggaran || 'Satuan Kerja Perangkat Daerah')}<br>${esc((tr as any).mataAnggaran || 'BOS APBN')}</td>
                </tr>
            </tbody>
        </table>

        <div class="sig-right" style="margin-top:12px; font-size:9.3pt;">
            <div style="width:260px;">
                <table class="plain" style="margin-bottom:6px;">
                    <tr><td style="width:95px;">Dikeluarkan di</td><td style="width:10px;">:</td><td class="bold">${esc(sc.kecamatan)}</td></tr>
                    <tr><td>Pada tanggal</td><td>:</td><td class="bold">${esc(fmtDateId(String(tglSurat ?? '')))}</td></tr>
                </table>
                <div class="text-center" style="margin-top:6px;">
                    <div class="bold">KEPALA SEKOLAH</div>
                    <div class="bold">${esc(sc.sekolah)}</div>
                    <div class="sig-space"></div>
                    <div class="bold underline">${esc(ks.nama)}</div>
                    <div>${esc(ks.nip)}</div>
                </div>
            </div>
        </div>
    </div>`
}

// ==================== 5. VISUM PERJALANAN DINAS ====================
// spjjf `buildTransporVisumDoc` — port penuh (cap/stempel dari data-URL dipertahankan).
export function buildTransporVisumDoc(
  tr: TransporItem,
  school: School,
  employees: Employee[] = [],
  kopHtml?: string,
  extraClass = '',
): string {
  void kopHtml
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const berangkat = (tr as any).tempatBerangkat || sc.sekolah
  const tujuan = (tr as any).tempatTujuan || '-'
  const tglPergi = fmtDateId(String((tr as any).tanggal ?? ''))
  const tglPulang = fmtDateId(String((tr as any).tanggalKembali || (tr as any).tanggal || ''))

  const stampRaw = (tr as any).visumStamp
  const stampUrl = typeof stampRaw === 'string' && stampRaw.startsWith('data:image/') ? stampRaw : ''
  const stampSize = Number.isFinite(Number((tr as any).visumStampSize)) ? Math.max(50, Math.min(240, Number((tr as any).visumStampSize))) : 120
  const stampOffX = Number.isFinite(Number((tr as any).visumStampOffsetX)) ? Math.max(-80, Math.min(80, Number((tr as any).visumStampOffsetX))) : 0
  const stampOffY = Number.isFinite(Number((tr as any).visumStampOffsetY)) ? Math.max(-50, Math.min(60, Number((tr as any).visumStampOffsetY))) : 0
  const stampBlend = (tr as any).visumStampBlend !== false ? 'mix-blend-mode:multiply;' : ''
  const buildStampBlock = (show: boolean) => {
    if (!stampUrl || !show) return ''
    return `<div style="margin-top:6px; text-align:center; pointer-events:none; position:relative; z-index:1; transform:translate(${stampOffX}px, ${stampOffY}px);"><img src="${esc(stampUrl)}" alt="TTD dan Cap Visum" style="display:inline-block; width:${stampSize}px; max-width:96%; height:auto; max-height:190px; object-fit:contain; ${stampBlend}"></div>`
  }

  const tdNo = 'border:none; padding:1.5px 2px; vertical-align:top;'
  const renderKvTable = (rom: string, labelW: number, kvRows: string[][]) => {
    const body = kvRows.map((r, idx) => `
            <tr>
                <td style="${tdNo} width:28px;">${idx === 0 ? esc(rom) : ''}</td>
                <td style="${tdNo} width:${labelW}px;">${esc(r[0])}</td>
                ${r.length > 1 ? `<td style="${tdNo} width:12px; text-align:center;">:</td><td style="${tdNo}">${esc(r[1])}</td>` : ''}
            </tr>`).join('')
    return `<table style="width:100%; border-collapse:collapse; font-size:9pt;">${body}</table>`
  }

  const renderEmptySectionRow = (rom: string) => `
        <tr>
            <td style="width:50%; height:115px; vertical-align:top; padding:8px 12px;">
                ${renderKvTable(rom, 92, [['Tiba di'], ['Pada Tanggal']])}
            </td>
            <td style="width:50%; height:115px; vertical-align:top; padding:8px 12px;">
                ${renderKvTable(rom, 92, [['Berangkat dari'], ['Ke'], ['Pada Tanggal']])}
            </td>
        </tr>`

  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:9pt;">
        <table class="tbl fixed-tbl" style="font-size:9pt; margin-bottom:0;">
            <colgroup><col style="width:50%;"><col style="width:50%;"></colgroup>
            <tbody>
                <tr>
                    <td colspan="2" style="vertical-align:top; padding:10px 12px 14px 12px;">
                        ${renderKvTable('I.', 98, [
    ['Berangkat dari', berangkat],
    ['Ke', tujuan],
    ['Pada Tanggal', tglPergi],
  ])}
                        <div style="margin-top:16px; margin-left:42%; width:280px; text-align:center; line-height:1.35;">
                            <div class="bold">KEPALA SEKOLAH</div>
                            <div class="bold">${esc(sc.sekolah)}</div>
                            <div style="height:60px;"></div>
                            <div class="bold">${esc(ks.nama)}</div>
                            <div class="bold">${esc(ks.nip)}</div>
                        </div>
                    </td>
                </tr>
                <tr>
                    <td style="width:50%; height:155px; vertical-align:top; padding:8px 12px;">
                        <div style="position:relative; min-height:139px;">
                            <div style="position:relative; z-index:2;">
                                ${renderKvTable('II.', 92, [
    ['Tiba di', tujuan],
    ['Pada Tanggal', tglPergi],
  ])}
                            </div>
                            ${buildStampBlock((tr as any).visumStampLeft !== false)}
                        </div>
                    </td>
                    <td style="width:50%; height:155px; vertical-align:top; padding:8px 12px;">
                        <div style="position:relative; min-height:139px;">
                            <div style="position:relative; z-index:2;">
                                ${renderKvTable('II.', 92, [
    ['Berangkat dari', tujuan],
    ['Ke', berangkat],
    ['Pada Tanggal', tglPulang],
  ])}
                            </div>
                            ${buildStampBlock((tr as any).visumStampRight !== false)}
                        </div>
                    </td>
                </tr>
                ${renderEmptySectionRow('III.')}
                ${renderEmptySectionRow('IV.')}
                <tr>
                    <td colspan="2" style="vertical-align:top; padding:10px 12px 18px 12px;">
                        ${renderKvTable('V.', 98, [
    ['Tiba di', berangkat],
    ['Pada Tanggal', tglPulang],
  ])}
                        <div style="margin-top:10px; padding-left:32px; line-height:1.45; text-align:left;">
                            Telah diperiksa dengan keterangan bahwa perjalanan tersebut atas perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu yang sesingkat-singkatnya
                        </div>
                        <div style="margin-top:22px; margin-left:42%; width:280px; text-align:center; line-height:1.35;">
                            <div class="bold">JABATAN</div>
                            <div class="bold">KEPALA SEKOLAH</div>
                            <div style="height:64px;"></div>
                            <div class="bold">${esc(ks.nama)}</div>
                            <div class="bold">${esc(ks.nip)}</div>
                        </div>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>`
}

// ==================== REKAP RINCIAN PEMBAYARAN PAJAK ====================
export interface RekapPajakPeriodMeta { year: string; periodSubtitle: string; defaultSignDate: string; monthIndices: number[] }

// spjjf `getRekapPajakPeriodMeta` — `appState.school.tahun`/`activeMonth`/`pajakConfig` disuntik.
export function getRekapPajakPeriodMeta(cfg: PajakConfig, activeMonth?: string, year?: string): RekapPajakPeriodMeta {
  const yr = String(year || '').match(/20\d{2}/)?.[0] || '2026'
  const pf = cfg?.periodeFilter || 'all'
  if (pf === 'smt1') {
    return { year: yr, periodSubtitle: `JANUARI s/d JUNI ${yr}`, defaultSignDate: `Juni ${yr}`, monthIndices: [0, 1, 2, 3, 4, 5] }
  }
  if (pf === 'smt2') {
    return { year: yr, periodSubtitle: `JULI s/d DESEMBER ${yr}`, defaultSignDate: `Desember ${yr}`, monthIndices: [6, 7, 8, 9, 10, 11] }
  }
  if (pf === 'active_month' && activeMonth && activeMonth !== 'all') {
    const mIdx = Math.max(0, Math.min(11, parseInt(activeMonth.slice(5, 7), 10) - 1))
    const blnName = (NAMA_BULAN[mIdx] || 'JANUARI').toUpperCase()
    return { year: yr, periodSubtitle: `BULAN ${blnName} ${yr}`, defaultSignDate: `${NAMA_BULAN[mIdx] || 'Desember'} ${yr}`, monthIndices: [mIdx] }
  }
  return { year: yr, periodSubtitle: `JANUARI s/d DESEMBER ${yr}`, defaultSignDate: `Desember ${yr}`, monthIndices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
}

export interface RekapPajakRow {
  no: string; bulan: string; uraian: string; nilaiBelanja: number
  pph21: number; pph22: number; pph23: number; ppn: number
  tanggalBayar: string; ntpn: string; kodeBilling: string; keterangan: string; isEmptyMonth: boolean
}

// spjjf `buildRekapPajakStructuredRows` — sumber data disuntik (items/cfg/activeMonth/year).
export function buildRekapPajakStructuredRows(
  items: PajakItem[] = [],
  cfg: PajakConfig = defaultPajakConfig(),
  activeMonth?: string,
  year?: string,
): { rows: RekapPajakRow[]; tot: ReturnType<typeof computePajakTotals>; meta: RekapPajakPeriodMeta; cfg: PajakConfig } {
  const list = getFilteredPajakItems(items, cfg, activeMonth)
  const meta = getRekapPajakPeriodMeta(cfg, activeMonth, year)
  const rows: RekapPajakRow[] = []
  let groupNo = 0

  meta.monthIndices.forEach(mIdx => {
    const mm = String(mIdx + 1).padStart(2, '0')
    const mk = `${meta.year}-${mm}`
    const monthName = (NAMA_BULAN[mIdx] || '').toUpperCase()
    const mItems = list.filter(it => it.bulanKey === mk)

    if (mItems.length > 0) {
      groupNo++
      mItems.forEach((it, idx) => {
        const nom = Math.round(Number(it.nominalPajak) || 0)
        rows.push({
          no: idx === 0 ? String(groupNo) : '',
          bulan: idx === 0 ? monthName : '',
          uraian: it.uraianPajak || '',
          nilaiBelanja: Math.round(Number(it.nilaiBelanja) || 0),
          pph21: it.jenisPajak === 'pph21' ? nom : 0,
          pph22: it.jenisPajak === 'pph22' ? nom : 0,
          pph23: (!it.jenisPajak || it.jenisPajak === 'pph23') ? nom : 0,
          ppn: it.jenisPajak === 'ppn' ? nom : 0,
          tanggalBayar: it.tanggalBayar || '',
          ntpn: it.ntpn || '',
          kodeBilling: it.kodeBilling || '',
          keterangan: it.keterangan || '',
          isEmptyMonth: false,
        })
      })
    } else if (cfg.tampilBulanKosong !== false) {
      rows.push({
        no: '', bulan: monthName, uraian: '', nilaiBelanja: 0,
        pph21: 0, pph22: 0, pph23: 0, ppn: 0,
        tanggalBayar: '', ntpn: '', kodeBilling: '', keterangan: '', isEmptyMonth: true,
      })
    }
  })
  return { rows, tot: computePajakTotals(list), meta, cfg }
}

export interface RekapPajakDocOpts { cfg?: PajakConfig; activeMonth?: string; year?: string; extraClass?: string }

// spjjf `buildRekapPajakDocHtml` — port penuh (landscape, Arial).
export function buildRekapPajakDocHtml(
  items: PajakItem[] = [],
  school: School = {},
  employees: Employee[] = [],
  opts: RekapPajakDocOpts = {},
): string {
  const { cfg = defaultPajakConfig(), activeMonth, year, extraClass = '' } = opts
  const { rows, tot, meta } = buildRekapPajakStructuredRows(items, cfg, activeMonth, year)
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const kotaTtd = (cfg.kotaTtd || sc.kota || 'BANDUNG BARAT').toUpperCase()
  const tglTtd = (cfg.tanggalTtd || '').trim() || meta.defaultSignDate

  const bdr = 'border:1px solid #000; padding:3.5px 5px; vertical-align:middle;'
  const bodyRowsHtml = rows.map(r => `
        <tr>
            <td style="${bdr} text-align:center;">${esc(r.no)}</td>
            <td style="${bdr} text-align:left; font-weight:${r.bulan ? 'bold' : 'normal'};">${esc(r.bulan)}</td>
            <td style="${bdr} text-align:left;">${esc(r.uraian)}</td>
            <td style="${bdr} text-align:right; white-space:nowrap;">${r.nilaiBelanja > 0 ? fmtRp(r.nilaiBelanja, false) : ''}</td>
            <td style="${bdr} text-align:right; white-space:nowrap;">${r.pph21 > 0 ? fmtRp(r.pph21, false) : ''}</td>
            <td style="${bdr} text-align:right; white-space:nowrap;">${r.pph22 > 0 ? fmtRp(r.pph22, false) : ''}</td>
            <td style="${bdr} text-align:right; white-space:nowrap;">${r.pph23 > 0 ? fmtRp(r.pph23, false) : ''}</td>
            <td style="${bdr} text-align:right; white-space:nowrap;">${r.ppn > 0 ? fmtRp(r.ppn, false) : ''}</td>
            <td style="${bdr} text-align:center; white-space:nowrap;">${esc(r.tanggalBayar)}</td>
            <td style="${bdr} text-align:center; font-family:monospace; font-weight:bold;">${esc(r.ntpn)}</td>
            <td style="${bdr} text-align:center; font-family:monospace;">${esc(r.kodeBilling)}</td>
            <td style="${bdr} text-align:left;">${esc(r.keterangan)}</td>
        </tr>`).join('')

  const colNumHtml = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    .map(n => `<th style="${bdr} text-align:center; font-size:7.8pt; background:#f8fafc; font-style:italic;">${n}</th>`)
    .join('')

  return `
    <div class="doc-page is-landscape ${extraClass}" style="font-family:Arial, Helvetica, sans-serif; color:#000; font-size:8.6pt; padding:11mm 12mm;">
        <div style="text-align:center; font-weight:bold; font-size:10.5pt; line-height:1.38; margin-bottom:10px;">
            <div>REKAP RINCIAN PEMBAYARAN PAJAK</div>
            <div>${esc(String(sc.sekolah || '').toUpperCase())}</div>
            <div>TAHUN ${esc(meta.year)}</div>
            <div>${esc(meta.periodSubtitle)}</div>
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:8.3pt;">
            <thead>
                <tr style="background:#f1f5f9; font-weight:bold;">
                    <th rowspan="2" style="${bdr} width:3%; text-align:center;">NO</th>
                    <th rowspan="2" style="${bdr} width:8.5%; text-align:center;">BULAN PAJAK</th>
                    <th rowspan="2" style="${bdr} width:27.5%; text-align:center;">URAIAN PAJAK</th>
                    <th rowspan="2" style="${bdr} width:8.5%; text-align:center;">NILAI BELANJA</th>
                    <th colspan="4" style="${bdr} text-align:center;">JUMLAH/JENIS SETORAN PAJAK</th>
                    <th rowspan="2" style="${bdr} width:7.5%; text-align:center;">TANGGAL BAYAR</th>
                    <th rowspan="2" style="${bdr} width:11%; text-align:center;">NTPN</th>
                    <th rowspan="2" style="${bdr} width:10.5%; text-align:center;">NOMOR KODE BILLING</th>
                    <th rowspan="2" style="${bdr} width:5.5%; text-align:center;">KETERANGAN</th>
                </tr>
                <tr style="background:#f1f5f9; font-weight:bold;">
                    <th style="${bdr} width:4.5%; text-align:center;">PPh 21</th>
                    <th style="${bdr} width:4.5%; text-align:center;">PPh 22</th>
                    <th style="${bdr} width:4.5%; text-align:center;">PPh 23</th>
                    <th style="${bdr} width:4.5%; text-align:center;">PPN</th>
                </tr>
                <tr>${colNumHtml}</tr>
            </thead>
            <tbody>
                ${bodyRowsHtml}
                <tr style="font-weight:bold; background:#f8fafc;">
                    <td colspan="3" style="${bdr} text-align:center;">Jumlah</td>
                    <td style="${bdr} text-align:right; white-space:nowrap;">${tot.belanja > 0 ? fmtRp(tot.belanja, false) : '0'}</td>
                    <td style="${bdr} text-align:right; white-space:nowrap;">${fmtRp(tot.pph21, false)}</td>
                    <td style="${bdr} text-align:right; white-space:nowrap;">${fmtRp(tot.pph22, false)}</td>
                    <td style="${bdr} text-align:right; white-space:nowrap;">${fmtRp(tot.pph23, false)}</td>
                    <td style="${bdr} text-align:right; white-space:nowrap;">${fmtRp(tot.ppn, false)}</td>
                    <td colspan="4" style="${bdr}"></td>
                </tr>
            </tbody>
        </table>

        <div style="margin-top:6px; font-size:8.2pt; font-style:italic;">
            Ket : Rincian Pajak di isi yang dibayarkan oleh sekolah bukan pembayaran pajak SIPLAH
        </div>

        <table style="width:100%; border-collapse:collapse; margin-top:16px; font-size:9pt;">
            <tbody>
                <tr>
                    <td style="width:55%; padding-left:40px; vertical-align:top;">
                        <div>&nbsp;</div>
                        <div style="font-weight:bold;">MENGETAHUI,</div>
                        <div style="font-weight:bold;">KEPALA SEKOLAH</div>
                        <div style="height:54px;"></div>
                        <div style="font-weight:bold; text-decoration:underline;">${esc(ks.nama)}</div>
                        <div style="font-weight:bold;">${esc(ks.nip)}</div>
                    </td>
                    <td style="width:45%; padding-left:40px; vertical-align:top;">
                        <div>${esc(kotaTtd)}, &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${esc(tglTtd)}</div>
                        <div>&nbsp;</div>
                        <div style="font-weight:bold;">BENDAHARA BOS</div>
                        <div style="height:54px;"></div>
                        <div style="font-weight:bold; text-decoration:underline;">${esc(bend.nama)}</div>
                        <div style="font-weight:bold;">${esc(bend.nip)}</div>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>`
}

// Paket 5 lembar transpor (mirror `PAKET_TRANSPOR`) + rekap pajak opsional.
export function buildTransporPaketHtml(
  tr: TransporItem,
  school: School,
  employees: Employee[] = [],
  opts: { kopHtml?: string; extraClass?: string; pajak?: { items: PajakItem[]; cfg?: PajakConfig; activeMonth?: string; year?: string } } = {},
): string {
  const { kopHtml, extraClass = '', pajak } = opts
  const pages = [
    buildTransporBuktiDoc(tr, school, employees, kopHtml, extraClass),
    buildTransporKwitansiDoc(tr, school, employees, kopHtml, extraClass),
    buildTransporSptDoc(tr, school, employees, kopHtml, extraClass),
    buildTransporSppdDoc(tr, school, employees, kopHtml, extraClass),
    buildTransporVisumDoc(tr, school, employees, kopHtml, extraClass),
  ]
  if (pajak) pages.push(buildRekapPajakDocHtml(pajak.items, school, employees, { cfg: pajak.cfg, activeMonth: pajak.activeMonth, year: pajak.year, extraClass }))
  return pages.join('\n<div class="page-break"></div>\n')
}
