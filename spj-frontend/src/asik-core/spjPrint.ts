// ASIK — GASS: port `spjjf spj-docs.js` `buildKwitansiDoc` (KUITANSI BOSP) → HTML render (PURE); kop + terbilang + penandatangan + vendor + penyesuaian. Design ASIK menyusun CSS.
import { type Transaction, type School, type Employee, type Vendor } from './schema'
import { esc, buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint } from './document'
import { terbilangRp } from './helpers'
import { calcTxTotals } from './sync'
import { buildAutoSpjNarrative } from './spj'

const NAMA_BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']
const NAMA_HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu']

export function fmtRp(n: number): string { return 'Rp ' + (Math.round(Number(n) || 0).toLocaleString('id-ID')) }
export function fmtNip(nip?: string): string { return (nip && nip.trim() && nip.trim() !== '-') ? nip.trim() : '-' }
function parseLocal(iso?: string): Date | null { const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null }
export function fmtDateId(iso?: string): string { const d = parseLocal(iso); return d ? `${String(d.getDate()).padStart(2,'0')} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}` : '-' }
export function fmtHariId(iso?: string): string { const d = parseLocal(iso); return d ? NAMA_HARI[d.getDay()] : '-' }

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
