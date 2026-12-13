// ASIK — GASS: port `spjjf spj-docs.js` `buildKwitansiDoc` (KUITANSI BOSP) → HTML render (PURE); kop + terbilang + penandatangan + vendor + penyesuaian. Design ASIK menyusun CSS.
import { type Transaction, type School, type Employee, type Vendor } from './schema'
import { esc, buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint } from './document'
import { terbilangRp } from './helpers'
import { calcTxTotals } from './sync'
import { buildAutoSpjNarrative } from './spj'

const NAMA_BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']
const NAMA_HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu']

export function fmtRp(n: number, prefix = true): string {
  const v = Math.round(Number(n) || 0).toLocaleString('id-ID')
  return prefix ? `Rp ${v}` : v
}
export function fmtNip(nip?: string): string { return (nip && nip.trim() && nip.trim() !== '-') ? nip.trim() : '-' }
function parseLocal(iso?: string): Date | null { const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null }
// spjjf `fmtDateId(iso, withDay)` — `withDay=true` → "Senin, 24 Agustus 2026"
export function fmtDateId(iso?: string, withDay = false): string {
  const d = parseLocal(iso)
  if (!d) return '-'
  const str = `${String(d.getDate()).padStart(2, '0')} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`
  return withDay ? `${NAMA_HARI[d.getDay()]}, ${str}` : str
}
export function fmtHariId(iso?: string): string { const d = parseLocal(iso); return d ? NAMA_HARI[d.getDay()] : '-' }
// spjjf `fmtBulanTahun` — "BULAN AGUSTUS 2026"
export function fmtBulanTahun(iso?: string): string { const d = parseLocal(iso); return d ? `BULAN ${NAMA_BULAN[d.getMonth()].toUpperCase()} ${d.getFullYear()}` : '' }
// spjjf `fmtTanggalDash` — "24-08-2026"
export function fmtTanggalDash(iso?: string): string { const d = parseLocal(iso); if (!d) return iso || '-'; return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}` }
// spjjf `formatMonthKeyLabel` — "Agustus 2026" / "Semua Bulan"
export function formatMonthKeyLabel(monthKey?: string): string {
  if (!monthKey || monthKey === 'all') return 'Semua Bulan'
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/)
  if (!m) return String(monthKey)
  const idx = parseInt(m[2], 10) - 1
  const bln = NAMA_BULAN[idx] || m[2]
  return `${bln} ${m[1]}`
}

export interface SpjSignersDates { tot: { bruto: number; pajak: number; netto: number }; ship: number; grandTotal: number; v: Partial<Vendor>; sc: School; ks: { nama: string; nip: string }; bend: { nama: string; nip: string }; tglSp: string; tglBast: string; tglKw: string; kecSurat: string; vKecSurat: string; hariBast: string; tglBastNum: string; blnBastNama: string; thnBast: string }

export function getSpjSignersAndDates(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = []): SpjSignersAndDates {
  const tot = calcTxTotals(tx); const ship = Number(tx.biayaKirim) || 0; const grandTotal = tot.bruto + ship
  const sc = school; const ks = getKepalaSekolahForPrint(sc, employees); const bend = getBendaharaForPrint(sc, employees)
  const tglBast = tx.tglBast || tx.tanggal || ''; const dtBast = parseLocal(tglBast)
  return {
    tot, ship, grandTotal, v: vendor, sc, ks, bend,
    tglSp: tx.tglPesanan || tx.tanggal || '', tglBast, tglKw: tx.tglKwitansi || tx.tanggal || '',
    kecSurat: String(sc.alamatSurat || sc.kecamatan || '').trim(), vKecSurat: String(vendor.alamatSurat || sc.alamatSurat || sc.kecamatan || '').trim(),
    hariBast: fmtHariId(tglBast), tglBastNum: dtBast ? String(dtBast.getDate()).padStart(2, '0') : '-', blnBastNama: dtBast ? (NAMA_BULAN[dtBast.getMonth()] || '-') : '-', thnBast: dtBast ? String(dtBast.getFullYear()) : (sc.tahun || '2026'),
  }
}

// `spjjf buildKwitansiDoc` — KUITANSI BOSP (port penuh struktur; CSS disesuaikan ASIK)
export function buildKwitansiDocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  const { grandTotal, sc, ks, bend, tglKw, kecSurat, v } = getSpjSignersAndDates(tx, school, vendor, employees)
  const nar = (tx.uraianKwitansi || '').trim() || buildAutoSpjNarrative(tx, sc)
  const kop = kopHtml ?? buildKopHtml(sc)
  return `
    <div class="doc-page is-portrait ${extraClass}">
        ${kop}
        <div class="flex-between" style="border-bottom:2px solid #000; padding-bottom:6px; margin-bottom:10px; align-items:flex-end;">
            <div>
                <div style="font-size:14.5pt; font-weight:bold; letter-spacing:2px; text-decoration:underline;">KUITANSI BOSP</div>
                <div style="font-size:9pt; margin-top:2px;">Nomor : <strong>${esc(tx.noKwitansi || tx.noBukti || '')}</strong></div>
            </div>
            <table class="plain" style="width:auto; font-size:8.5pt;">
                <tr><td style="padding:1px 6px 1px 0;">No. Buku / Bukti</td><td style="padding:1px 4px;">:</td><td style="padding:1px 0;"><strong>${esc(tx.noBukti || '-')}</strong></td></tr>
                <tr><td style="padding:1px 6px 1px 0;">Kode Rekening</td><td style="padding:1px 4px;">:</td><td style="padding:1px 0;"><strong>${esc(tx.rekening || '-')}</strong></td></tr>
                <tr><td style="padding:1px 6px 1px 0;">Kode Kegiatan</td><td style="padding:1px 4px;">:</td><td style="padding:1px 0;"><strong>${esc(tx.program || '08.04.13.')}</strong></td></tr>
            </table>
        </div>
        <table class="plain" style="margin-bottom:14px; font-size:9.5pt;">
            <tr><td style="width:140px; padding:4px 0;" class="bold">Sudah Terima dari</td><td style="width:12px; padding:4px 0;">:</td><td style="padding:4px 0;">Bendahara ${esc(sc.sekolah ?? '')}</td></tr>
            <tr><td style="padding:4px 0;" class="bold">Banyaknya Uang</td><td style="padding:4px 0;">:</td><td style="padding:4px 0;"><div class="terbilang-box">${esc(terbilangRp(grandTotal))}</div></td></tr>
            <tr><td style="padding:4px 0;" class="bold">Untuk Pembayaran</td><td style="padding:4px 0;">:</td><td style="padding:4px 0; text-align:justify;">${esc(nar)}</td></tr>
        </table>
        <div class="flex-between" style="border-top:2px solid #000; border-bottom:2px solid #000; padding:7px 10px; margin-bottom:16px; align-items:center;">
            <div><span style="font-size:9pt; font-weight:bold; margin-right:6px;">Terbilang</span><span style="font-size:13pt; font-weight:bold;">${fmtRp(grandTotal)}</span></div>
            <span style="font-size:9pt;">Lunas dibayar tanggal ${esc(fmtDateId(tglKw))}</span>
        </div>
        <div class="sig-grid-2" style="margin-top:10px;">
            <div><div>Lunas Dibayar,</div><div>Bendahara ${esc(sc.sekolah ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(bend.nama)}</div><div>${esc(fmtNip(bend.nip))}</div></div>
            <div><div>${esc(kecSurat)}, ${esc(fmtDateId(tglKw))}</div><div>Yang Menerima,</div><div>${esc(v.nama ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(v.pimpinan || v.nama || '')}</div><div>${esc(v.jabatan || 'Direktur')}</div></div>
        </div>
        <div class="sig-grid-2" style="margin-top:16px;"><div><div>Mengetahui,</div><div>Kepala ${esc(sc.sekolah ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div><div></div></div>
    </div>`
}

// `spjjf buildModelA2Doc` — MODEL A2 (Tanda Bukti Pengluaran + Keterangan; port penuh struktur)
export function buildModelA2DocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  void kopHtml
  const { tot, ship, grandTotal, v, sc, ks, bend, tglKw } = getSpjSignersAndDates(tx, school, vendor, employees)
  const taxes = (tx.taxes ?? []) as any[]
  const taxRows = taxes.length
    ? taxes.map(t => `<tr><td><div>${esc(t.jenis ?? '')}</div>${t.ntpn ? `<div style="font-size:7.6pt; font-family:monospace; font-weight:bold;">NTPN: ${esc(t.ntpn)}${t.tanggalBayar ? ' (' + esc(fmtDateId(t.tanggalBayar)) + ')' : ''}</div>` : ''}${t.kodeBilling ? `<div style="font-size:7.4pt; color:#334155;">ID Billing: ${esc(t.kodeBilling)}</div>` : ''}</td><td class="text-right" style="vertical-align:top;">${fmtRp(t.nominal)}</td></tr>`).join('')
    : '<tr><td class="italic">Tidak ada potongan pajak</td><td class="text-right">Rp 0</td></tr>'
  const shipRow = ship > 0 ? `<tr><td>Biaya Pengiriman</td><td class="text-right">${fmtRp(ship)}</td></tr>` : ''
  return `
    <div class="doc-page is-portrait ${extraClass}">
        <div class="box-a2">
            <div class="flex-between" style="border-bottom:2px solid #000; padding-bottom:6px; margin-bottom:10px;">
                <div style="flex:1; text-align:center;">
                    <div class="bold" style="font-size:9.5pt;">${esc(String(sc.instansi ?? '').replace(/\n/g, ' - '))}</div>
                    <div class="bold" style="font-size:11.5pt;">${esc(sc.sekolah ?? '')}</div>
                    <div class="italic" style="font-size:8pt;">${esc(sc.alamat ?? '')}</div>
                </div>
                <div style="border:1px solid #000; padding:3px 8px; font-weight:bold; font-size:9pt;">MODEL A2</div>
            </div>
            <div class="a2-cols" style="font-size:9pt;">
                <div class="a2-left">
                    <div class="text-center bold underline" style="margin-bottom:8px;">TANDA BUKTI PENGELUARAN</div>
                    <div style="margin-bottom:6px;">Sudah terima dari :<br><strong>Bendahara BOS ${esc(sc.sekolah ?? '')}</strong></div>
                    <div style="margin-bottom:6px;">Uang sejumlah :<br><strong style="font-size:10.5pt;">${fmtRp(grandTotal)}</strong><div class="italic" style="font-size:8.5pt;">(${esc(terbilangRp(grandTotal))})</div></div>
                    <div style="margin-bottom:6px;">Untuk pembayaran :<br>${esc((tx.uraianKwitansi || '').trim() || tx.uraian || '')}</div>
                    <div>Tahun Anggaran : <strong>${esc(String(tx.tanggal || sc.tahun || '').slice(0, 4))}</strong></div>
                    <div>Kode Rekening : <strong>${esc(tx.rekening ?? '')}</strong></div>
                    <div>Nomor Bukti : <strong>${esc(tx.noBukti ?? '')}</strong></div>
                    <div class="text-center" style="margin-top:20px;"><div>Yang berhak menerima pembayaran,</div><div class="sig-space"></div><div class="bold underline">${esc(v.pimpinan || v.nama || '')}</div><div style="font-size:8.5pt;">${esc(v.nama ?? '')}</div></div>
                </div>
                <div class="a2-right">
                    <div class="text-center bold underline" style="margin-bottom:8px;">KETERANGAN</div>
                    <div style="font-size:8.5pt; margin-bottom:8px;">Barang/jasa tersebut telah diterima dalam keadaan baik dan cukup.</div>
                    <table class="tbl"><tr><th>Uraian</th><th>Nominal</th></tr>
                        <tr><td class="bold">Total Bruto Barang/Jasa</td><td class="text-right bold">${fmtRp(tot.bruto)}</td></tr>
                        ${shipRow}${taxRows}
                        <tr><td class="bold">Total Pajak</td><td class="text-right bold">${fmtRp(tot.pajak)}</td></tr>
                        <tr style="background:#f1f5f9;"><td class="bold">Diterima Penyedia</td><td class="text-right bold">${fmtRp(grandTotal - tot.pajak)}</td></tr></table>
                    <div class="text-center" style="margin-top:14px;"><div>Lunas dibayar, ${esc(fmtDateId(tglKw))}</div><div>Bendahara BOS,</div><div class="sig-space"></div><div class="bold underline">${esc(bend.nama)}</div><div>${esc(fmtNip(bend.nip))}</div></div>
                </div>
            </div>
            <div class="text-center" style="border-top:1px solid #000; margin-top:10px; padding-top:8px; font-size:9pt;"><div>Mengetahui / Menyetujui, Kepala Sekolah</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div>
        </div>
    </div>`
}

// `spjjf buildNotaPesananDoc` — SURAT PESANAN (SP) (port penuh struktur)
export function buildNotaPesananDocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  void kopHtml
  const { tot, ship, grandTotal, v, sc, ks, tglSp, tglBast, kecSurat } = getSpjSignersAndDates(tx, school, vendor, employees)
  const rows = (tx.items ?? []).map((it, i) => `<tr><td class="text-center">${i + 1}</td><td>${esc(it?.nama ?? '')}</td><td class="text-center">${esc((it as any)?.vol ?? '')} ${esc((it as any)?.satuan ?? '')}</td><td class="text-right">${fmtRp((it as any)?.harga)}</td><td class="text-right">${fmtRp(Math.round((Number((it as any)?.vol) || 0) * (Number((it as any)?.harga) || 0)))}</td></tr>`).join('')
  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:8.8pt;">
        <div class="flex-between" style="border-bottom:2px solid #000; padding-bottom:6px; margin-bottom:8px;">
            <div style="width:47%;"><div style="font-size:13pt; font-weight:bold; letter-spacing:1px;">SURAT PESANAN (SP)</div><div style="font-size:8.8pt; margin-top:4px;">Paket Pesanan : <strong>Pengadaan Barang/Jasa</strong></div><div style="font-size:8.5pt;">Kegiatan : ${esc(tx.uraian || '-')}</div></div>
            <table class="plain" style="width:51%; font-size:8.3pt;">
                <tr><td style="width:125px; padding:1px 4px 1px 0;">Nama Satuan Pendidikan</td><td style="width:8px; padding:1px 2px;">:</td><td style="padding:1px 0;" class="bold">${esc(sc.sekolah ?? '')}</td></tr>
                <tr><td style="padding:1px 4px 1px 0;">Nomor SP</td><td style="padding:1px 2px;">:</td><td style="padding:1px 0;" class="bold">${esc(tx.noPesanan || '-')}</td></tr>
                <tr><td style="padding:1px 4px 1px 0;">Tanggal SP</td><td style="padding:1px 2px;">:</td><td style="padding:1px 0;">${esc(fmtDateId(tglSp))}</td></tr>
                <tr><td style="padding:1px 4px 1px 0;">Sumber Dana</td><td style="padding:1px 2px;">:</td><td style="padding:1px 0;">${esc(tx.sumberDana || sc.sumberDana || 'BOS')}</td></tr></table></div>
        <table class="tbl" style="margin-bottom:6px; font-size:8.3pt;"><tr><td style="width:36%;" class="bold">WAKTU PENGERJAAN PESANAN</td><td>${esc(tx.lamaPengerjaan || '1 Hari')} (Terhitung sejak ${esc(fmtDateId(tglSp))})</td></tr><tr><td class="bold">WAKTU PENGIRIMAN PESANAN</td><td>Diterima pada ${esc(fmtDateId(tglBast))} di ${esc(sc.sekolah ?? '')}</td></tr></table>
        <table class="tbl" style="margin-bottom:8px; font-size:8.2pt;"><thead><tr><th style="width:50%;">PENYEDIA</th><th style="width:50%;">PEMBELI / SATUAN PENDIDIKAN</th></tr></thead><tbody><tr>
            <td style="vertical-align:top; padding:5px 7px;"><div><strong>Nama Penyedia :</strong> ${esc(v.nama ?? '')}</div><div><strong>Pimpinan :</strong> ${esc(v.pimpinan || v.nama || '')} (${esc(v.jabatan || 'Direktur')})</div><div><strong>Alamat :</strong> ${esc(v.alamat ?? '')}</div><div><strong>Kontak / Telp :</strong> ${esc(v.telp || '-')}</div><div><strong>NPWP :</strong> ${esc(v.npwp || '-')}</div></td>
            <td style="vertical-align:top; padding:5px 7px;"><div><strong>Nama Pembeli :</strong> ${esc(ks.nama)}</div><div><strong>Satuan Pendidikan :</strong> ${esc(sc.sekolah ?? '')}</div><div><strong>NPSN Satdik :</strong> ${esc(sc.npsn || '-')}</div><div><strong>Alamat :</strong> ${esc(sc.alamat ?? '')}</div><div><strong>Kontak :</strong> ${esc(sc.telp || '-')} &nbsp;|&nbsp; <strong>NPWP :</strong> ${esc(sc.npwp || '-')}</div></td></tr></tbody></table>
        <div class="bold" style="font-size:9pt; margin-bottom:4px;">RINCIAN PEKERJAAN</div>
        <table class="tbl" style="font-size:8.4pt; margin-bottom:6px;"><thead><tr><th style="width:30px;">No</th><th>Uraian Barang / Jasa</th><th style="width:85px;">Banyaknya</th><th style="width:92px;">Harga Satuan</th><th style="width:100px;">Total Harga</th></tr></thead><tbody>${rows}
            <tr><td colspan="4" class="text-right bold">Total Harga</td><td class="text-right bold">${fmtRp(tot.bruto)}</td></tr><tr><td colspan="4" class="text-right">Biaya Pengiriman</td><td class="text-right">${fmtRp(ship)}</td></tr><tr style="background:#f1f5f9;"><td colspan="4" class="text-right bold">Total Pembayaran</td><td class="text-right bold">${fmtRp(grandTotal)}</td></tr></tbody></table>
        <div class="terbilang-box" style="margin-bottom:8px; font-size:8.4pt;">Terbilang : ${esc(terbilangRp(grandTotal))}</div>
        <div style="border:1px solid #000; padding:6px 8px; margin-bottom:10px; font-size:7.8pt; line-height:1.35;"><div class="bold" style="margin-bottom:3px;">Hak dan Kewajiban Penyedia dan Satuan Pendidikan :</div><ol style="margin:0; padding-left:16px;"><li>Penyedia wajib mengirimkan barang/jasa sesuai spesifikasi teknis, volume, dan batas waktu yang tercantum pada Surat Pesanan ini.</li><li>Penyedia menjamin barang yang diserahkan dalam keadaan baru, baik, asli, dan sesuai kebutuhan Satuan Pendidikan.</li><li>Penyedia wajib menyerahkan bukti pembayaran/nota resmi sesuai ketentuan peraturan perundang-undangan yang berlaku.</li><li>Satuan Pendidikan berhak memeriksa kesesuaian kualitas, spesifikasi, dan jumlah barang/jasa sebelum menandatangani BAST dan SHP.</li><li>Satuan Pendidikan berhak menolak atau meminta penggantian atas barang/jasa yang rusak atau tidak sesuai dengan pesanan.</li><li>Satuan Pendidikan wajib melaksanakan pembayaran sebesar Total Pembayaran setelah barang/jasa diterima lengkap dan baik.</li></ol></div>
        <div class="sig-grid-2" style="margin-top:8px; font-size:8.8pt;"><div><div>&nbsp;</div><div>Penyedia,</div><div>${esc(v.nama ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(v.pimpinan || v.nama || '')}</div><div>${esc(v.jabatan || 'Direktur')}</div></div><div><div>${esc(kecSurat)}, ${esc(fmtDateId(tglSp))}</div><div>Pelaksana / Kepala Sekolah,</div><div>${esc(sc.sekolah ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div></div>
    </div>`
}

// `spjjf buildBastDoc` — BERITA ACARA SERAH TERIMA (BAST; port penuh struktur)
export function buildBastDocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  const { v, sc, ks, tglSp, tglBast, vKecSurat, hariBast, tglBastNum, blnBastNama, thnBast } = getSpjSignersAndDates(tx, school, vendor, employees)
  const kop = kopHtml ?? buildKopHtml(sc)
  const rows = (tx.items ?? []).map((it, i) => `<tr><td class="text-center">${i + 1}</td><td>${esc((it as any)?.nama ?? '')}</td><td class="text-center">${esc((it as any)?.vol ?? '')} ${esc((it as any)?.satuan ?? '')}</td><td class="text-center">${esc((it as any)?.vol ?? '')} ${esc((it as any)?.satuan ?? '')}</td><td class="text-center">-</td></tr>`).join('')
  return `
    <div class="doc-page is-portrait ${extraClass}">
        ${kop}
        <div class="doc-title">BERITA ACARA SERAH TERIMA</div>
        <div class="doc-subtitle">Nomor : ${esc(tx.noBast || '-')}</div>
        <p style="margin-bottom:6px; font-size:9.2pt;">Pada hari ini <strong>${esc(hariBast)}</strong> Tanggal <strong>${esc(tglBastNum)}</strong> Bulan <strong>${esc(blnBastNama)}</strong> Tahun <strong>${esc(thnBast)}</strong>. Sesuai dengan:</p>
        <table class="plain" style="margin-bottom:8px; font-size:9pt; margin-left:14px;">
            <tr><td style="width:165px; padding:1px 0;">Nomor Pesanan</td><td style="width:10px; padding:1px 0;">:</td><td style="padding:1px 0;" class="bold">${esc(tx.noPesanan || '-')}</td></tr>
            <tr><td style="padding:1px 0;">Nama Pekerjaan</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">Pengadaan Barang dan Jasa di Sekolah (${esc(tx.uraian || '-')})</td></tr>
            <tr><td style="padding:1px 0;">Tanggal Pesanan</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc(fmtDateId(tglSp))}</td></tr>
            <tr><td style="padding:1px 0;">Tanggal Barang Diterima</td><td style="padding:1px 0;">:</td><td style="padding:1px 0;">${esc(fmtDateId(tglBast))}</td></tr></table>
        <div style="font-size:9pt; margin-bottom:4px;">Yang bertanda tangan di bawah ini:</div>
        <table class="plain" style="margin-bottom:8px; font-size:9pt;">
            <tr><td style="width:20px;">1.</td><td style="width:110px;">Nama</td><td style="width:10px;">:</td><td class="bold">${esc(v.pimpinan || v.nama || '')}</td></tr>
            <tr><td></td><td>Jabatan</td><td>:</td><td>${esc(v.jabatan || 'Direktur')} ${esc(v.nama ?? '')}</td></tr>
            <tr><td></td><td>Alamat</td><td>:</td><td>${esc(v.alamat ?? '')}</td></tr>
            <tr><td></td><td colspan="3" class="italic">Selanjutnya disebut sebagai <strong>PIHAK PERTAMA</strong>.</td></tr>
            <tr><td style="padding-top:4px;">2.</td><td style="padding-top:4px;">Nama</td><td style="padding-top:4px;">:</td><td style="padding-top:4px;" class="bold">${esc(ks.nama)}</td></tr>
            <tr><td></td><td>NIP</td><td>:</td><td>${esc(fmtNip(ks.nip).replace(/^NIP\.\s*/i, ''))}</td></tr>
            <tr><td></td><td>Jabatan</td><td>:</td><td>Kepala ${esc(sc.sekolah ?? '')}</td></tr>
            <tr><td></td><td colspan="3" class="italic">Selanjutnya disebut sebagai <strong>PIHAK KEDUA</strong>.</td></tr></table>
        <p style="font-size:9pt; margin-bottom:6px; text-align:justify;">PIHAK PERTAMA telah menyerahkan barang kepada PIHAK KEDUA dan PIHAK KEDUA menyatakan telah menerima barang dalam kondisi sesuai daftar berikut:</p>
        <table class="tbl" style="font-size:8.6pt;"><thead><tr><th style="width:32px;">No</th><th>Nama Barang</th><th style="width:95px;">Jumlah Pesanan</th><th style="width:110px;">Jumlah Diterima Kondisi Baik</th><th style="width:105px;">Jumlah Diterima Kondisi Rusak</th></tr></thead><tbody>${rows}</tbody></table>
        <p style="font-size:9pt; margin-bottom:10px; text-align:justify;">Demikian Berita Acara Serah Terima ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>
        <div class="sig-grid-2" style="font-size:9pt;"><div><div>&nbsp;</div><div class="bold">PIHAK KEDUA</div><div>Kepala ${esc(sc.sekolah ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div><div><div>${esc(vKecSurat)}, ${esc(fmtDateId(tglBast))}</div><div class="bold">PIHAK PERTAMA</div><div>${esc(v.nama ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(v.pimpinan || v.nama || '')}</div><div>${esc(v.jabatan || 'Direktur')}</div></div></div>
        <div class="text-center" style="margin-top:12px; font-size:9pt;"><div class="bold">PEMERIKSA BARANG</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div>
    </div>`
}

// `spjjf buildShpDoc` — SURAT HASIL PEMERIKSAAN (SHP; port penuh struktur)
export function buildShpDocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  const { v, sc, ks, tglSp, tglBast, kecSurat, hariBast, tglBastNum, blnBastNama, thnBast } = getSpjSignersAndDates(tx, school, vendor, employees)
  const kop = kopHtml ?? buildKopHtml(sc)
  const noShp = tx.noShp || (tx.noBast ? String(tx.noBast).replace(/BAST/i, 'SHP') : '-')
  const rows = (tx.items ?? []).map((it, i) => `<tr><td class="text-center">${i + 1}</td><td>${esc((it as any)?.nama ?? '')}</td><td class="text-center">${esc((it as any)?.vol ?? '')} ${esc((it as any)?.satuan ?? '')}</td><td class="text-center">Sesuai</td><td class="text-center">Baik</td></tr>`).join('')
  return `
    <div class="doc-page is-portrait ${extraClass}">
        ${kop}
        <div class="doc-title">SURAT HASIL PEMERIKSAAN</div>
        <div class="doc-subtitle">No. ${esc(noShp)}</div>
        <p style="text-align:justify; margin-bottom:8px; font-size:9.5pt;">Pada hari ini <strong>${esc(hariBast)}</strong> tanggal <strong>${esc(tglBastNum)}</strong> bulan <strong>${esc(blnBastNama)}</strong> tahun <strong>${esc(thnBast)}</strong>, Yang bertanda tangan di bawah ini:</p>
        <table class="plain" style="margin-bottom:8px; margin-left:16px; font-size:9.3pt;"><tr><td style="width:110px; padding:1px 0;">Nama</td><td style="width:10px;">:</td><td class="bold">${esc(ks.nama)}</td></tr><tr><td style="padding:1px 0;">NIP</td><td>:</td><td>${esc(fmtNip(ks.nip).replace(/^NIP\.\s*/i, ''))}</td></tr><tr><td style="padding:1px 0;">Jabatan</td><td>:</td><td>Kepala ${esc(sc.sekolah ?? '')}</td></tr><tr><td style="padding:1px 0;">Alamat</td><td>:</td><td>${esc(sc.alamat ?? '')}</td></tr></table>
        <p style="text-align:justify; margin-bottom:8px; font-size:9.3pt;">Telah melakukan pemeriksaan hasil pengadaan barang/pekerjaan dari penyedia <strong>${esc(v.nama ?? '')}</strong> berdasarkan Surat Pesanan Nomor <strong>${esc(tx.noPesanan || '-')}</strong> tanggal ${esc(fmtDateId(tglSp))} dengan rincian pemeriksaan sebagai berikut:</p>
        <table class="tbl" style="font-size:9pt;"><thead><tr><th style="width:34px;">No</th><th>Nama Barang</th><th style="width:105px;">Jumlah Pesanan</th><th style="width:95px;">Spesifikasi</th><th style="width:85px;">Kondisi</th></tr></thead><tbody>${rows}</tbody></table>
        <p style="text-align:justify; margin-bottom:14px; font-size:9.3pt;">Berdasarkan hasil pemeriksaan tersebut di atas, seluruh barang/pekerjaan dinyatakan telah sesuai dengan pesanan baik dari segi spesifikasi maupun kuantitas, serta berada dalam kondisi baik. Demikian Surat Hasil Pemeriksaan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>
        <div class="sig-grid-2" style="font-size:9.3pt;"><div><div>&nbsp;</div><div class="bold">PIHAK PERTAMA</div><div>${esc(v.nama ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(v.pimpinan || v.nama || '')}</div><div>${esc(v.jabatan || 'Direktur')}</div></div><div><div>${esc(kecSurat)}, ${esc(fmtDateId(tglBast))}</div><div class="bold">PIHAK KEDUA</div><div>Kepala ${esc(sc.sekolah ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div></div>
    </div>`
}

// `spjjf buildInvoiceDoc` — NOTA REKANAN / INVOICE (port penuh struktur)
export function buildInvoiceDocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  void kopHtml
  const { tot, ship, grandTotal, v, sc, ks, tglKw, vKecSurat } = getSpjSignersAndDates(tx, school, vendor, employees)
  void tot
  const rows = (tx.items ?? []).map((it, i) => `<tr><td class="text-center">${i + 1}</td><td>${esc((it as any)?.nama ?? '')}</td><td class="text-center">${esc((it as any)?.vol ?? '')} ${esc((it as any)?.satuan ?? '')}</td><td class="text-right">${fmtRp((it as any)?.harga)}</td><td class="text-right">${fmtRp(Math.round((Number((it as any)?.vol) || 0) * (Number((it as any)?.harga) || 0)))}</td></tr>`).join('')
  const shipRow = ship > 0 ? `<tr><td colspan="4" class="text-right">Biaya Pengiriman</td><td class="text-right">${fmtRp(ship)}</td></tr>` : ''
  return `
    <div class="doc-page is-portrait ${extraClass}">
        <div class="flex-between" style="border-bottom:2px solid #000; padding-bottom:8px; margin-bottom:12px;">
            <div style="width:55%;"><div style="font-size:13.5pt; font-weight:bold; text-transform:uppercase;">${esc(v.nama ?? '')}</div><div style="font-size:9pt;">${esc(v.alamat ?? '')}</div><div style="font-size:8.8pt;">No. Tlp. ${esc(v.telp || '-')} &nbsp;|&nbsp; NPWP. ${esc(v.npwp || '-')}</div></div>
            <div style="width:42%; font-size:9pt;"><div>${esc(vKecSurat)}, ${esc(fmtDateId(tglKw))}</div><div style="margin-top:4px;">Kepada :</div><div>Yth. Kepala <strong>${esc(sc.sekolah ?? '')}</strong></div><div>di - Tempat</div></div></div>
        <div style="text-align:center; font-size:14pt; font-weight:bold; letter-spacing:4px; text-decoration:underline; margin-bottom:4px;">NOTA</div>
        <div style="text-align:center; font-size:8.8pt; margin-bottom:10px;">No. Bukti : ${esc(tx.noBukti || '-')}</div>
        <table class="tbl"><thead><tr><th style="width:34px;">No.</th><th>Nama Barang</th><th style="width:85px;">Banyaknya</th><th style="width:95px;">Harga Satuan</th><th style="width:105px;">Jumlah</th></tr></thead><tbody>${rows}${shipRow}<tr style="background:#f8fafc;"><td colspan="4" class="text-center bold">Jumlah</td><td class="text-right bold">${fmtRp(grandTotal)}</td></tr></tbody></table>
        <div class="terbilang-box" style="margin-bottom:18px;">Terbilang : ${esc(terbilangRp(grandTotal))}</div>
        <div class="sig-grid-2"><div><div>Mengetahui,</div><div>Kepala ${esc(sc.sekolah ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div><div><div>&nbsp;</div><div>${esc(v.nama ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(v.pimpinan || v.nama || '')}</div><div>${esc(v.jabatan || 'Direktur')}</div></div></div>
    </div>`
}

// `spjjf paket_lengkap` — Paket Lengkap SPJ (SP + BAST + SHP + Lampiran Gambar + Nota + Kuitansi)
export function buildPaketLengkapDocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  // `spjjf paket_lengkap` order: SP, BAST, SHP + Gambar, Nota, Kuitansi
  return [
    buildNotaPesananDocHtml(tx, school, vendor, employees, kopHtml, extraClass),
    buildBastDocHtml(tx, school, vendor, employees, kopHtml, extraClass),
    buildShpDocHtml(tx, school, vendor, employees, kopHtml, extraClass),
    buildLampiranGambarDocHtml(tx, school, vendor, employees, kopHtml, extraClass),
    buildInvoiceDocHtml(tx, school, vendor, employees, kopHtml, extraClass),
    buildKwitansiDocHtml(tx, school, vendor, employees, kopHtml, extraClass),
  ].join('\n<div class="page-break"></div>\n')
}

// `spjf buildLampiranGambarDoc` — LAMPIRAN DOKUMENTASI PEMERIKSAAN BARANG/JASA (setelah SHP; photos; layout 1/2/4; konkrit)
export function buildLampiranGambarDocHtml(tx: Transaction, school: School, vendor: Partial<Vendor> = {}, employees: Employee[] = [], kopHtml?: string, extraClass = ''): string {
  const { v, sc, ks, tglBast, kecSurat } = getSpjSignersAndDates(tx, school, vendor, employees)
  const kop = kopHtml ?? buildKopHtml(sc)
  const noShp = tx.noShp || (tx.noBast ? String(tx.noBast).replace(/BAST/i, 'SHP') : '-')
  const photos = Array.isArray((tx as any).photos) ? (tx as any).photos : []
  const layout = String((tx as any).photoLayout || '2')
  let photosHtml = ''
  if (photos.length > 0) {
    const isGrid = layout === '4' || photos.length >= 3; const slotH = isGrid ? 150 : (layout === '1' && photos.length === 1 ? 210 : 168); const maxImgH = slotH - 14
    const wrapCls = isGrid ? 'doc-photo-grid-2' : 'doc-photo-stack'; const wrapStyle = isGrid ? 'display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:8px; width:100%; margin-bottom:10px;' : 'display:flex; flex-direction:column; gap:9px; width:76%; max-width:460px; margin:0 auto 10px auto;'
    photosHtml = `<div class="${wrapCls}" style="${wrapStyle}">` + photos.map((ph: any, idx: number) => `<div class="doc-photo-card" style="border:1px solid #000; background:#fff; min-width:0; page-break-inside:avoid; break-inside:avoid;"><div class="doc-photo-slot" style="height:${slotH}px; padding:6px 8px; display:flex; align-items:center; justify-content:center; background:#fff; overflow:hidden;"><img src="${esc(ph.dataUrl ?? ph)}" class="fit-contain" alt="Foto ${idx + 1}" style="max-width:96%; max-height:${maxImgH}px; width:auto; height:auto; object-fit:contain; display:block; margin:0 auto;"></div><div style="border-top:1px solid #000; padding:4px 6px; background:#f8fafc; text-align:center; font-size:8.4pt; font-weight:bold;">Foto ${idx + 1}: ${esc(ph.caption || tx.uraian || 'Dokumentasi Barang')}</div></div>`).join('') + `</div>`
  } else {
    const items = tx.items ?? []; const cap1 = (items[0] as any)?.nama || tx.uraian || 'Dokumentasi Barang / Jasa 1'; const cap2 = (items[1] as any)?.nama || tx.uraian || 'Dokumentasi Barang / Jasa 2'
    photosHtml = `<div class="doc-photo-stack" style="display:flex; flex-direction:column; gap:10px; width:76%; max-width:460px; margin:0 auto 12px auto;"><div style="border:1.5px dashed #475569; height:155px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#f8fafc; padding:10px;"><div class="bold" style="font-size:9.5pt; color:#475569;">FOTO DOKUMENTASI BARANG 1</div><div style="font-size:8.2pt; color:#64748b; margin-top:4px;">(${esc(cap1)})</div></div><div style="border:1.5px dashed #475569; height:155px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#f8fafc; padding:10px;"><div class="bold" style="font-size:9.5pt; color:#475569;">FOTO DOKUMENTASI BARANG 2</div><div style="font-size:8.2pt; color:#64748b; margin-top:4px;">(${esc(cap2)})</div></div></div>`
  }
  return `
    <div class="doc-page is-portrait ${extraClass}">
        ${kop}
        <div class="doc-title" style="font-size:11.5pt;">LAMPIRAN DOKUMENTASI PEMERIKSAAN BARANG / JASA</div>
        <div class="doc-subtitle">Lampiran Surat Hasil Pemeriksaan (SHP) Nomor : ${esc(noShp)}</div>
        <table class="tbl" style="font-size:8.6pt; margin-bottom:10px;"><tr><td style="width:170px;" class="bold">Nama Pekerjaan / Kegiatan</td><td>${esc(tx.uraian || '-')}</td></tr><tr><td class="bold">Nomor Surat Pesanan / BNU</td><td>${esc(tx.noPesanan || '-')} &nbsp;/&nbsp; <strong>${esc(tx.noBukti || '-')}</strong></td></tr><tr><td class="bold">Penyedia &amp; Tanggal Terima</td><td>${esc(v.nama ?? '')} &mdash; ${esc(fmtDateId(tglBast))}</td></tr></table>
        ${photosHtml}
        <div class="sig-right" style="font-size:9pt; margin-top:10px;"><div style="width:46%; text-align:center;"><div>${esc(kecSurat)}, ${esc(fmtDateId(tglBast))}</div><div class="bold">PEMERIKSA BARANG</div><div>Kepala ${esc(sc.sekolah ?? '')}</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></div></div>
    </div>`
}
