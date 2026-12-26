// ASIK — GASS: port spjjf `honor-docs.js` `buildHonorKwitansiDocHtml` (KWITANSI honor; PURE). kop+terbilang+signers. Design ASIK.
import { type School, type Employee, type HonorPeriod, type HonorRecipient } from './schema'
import { esc, buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint } from './document'
import { terbilangRp } from './helpers'
import { getActiveHonorTotals } from './sync'
import { fmtRp, fmtDateId, fmtNip } from './spjPrint'

export function buildHonorKwitansiDocHtml(per: HonorPeriod, school: School, employees: Employee[] = [], recipientsFallback: HonorRecipient[] = [], kopHtml?: string, extraClass = '', font = 10.5, tableW = 100): string {
  const sc = school; const ks = getKepalaSekolahForPrint(sc, employees); const bend = getBendaharaForPrint(sc, employees)
  const perRecs = (Array.isArray(per?.recipients) && per.recipients.length > 0) ? per.recipients : recipientsFallback
  const activeRecs = perRecs.filter(r => r.aktif !== false); const totals = getActiveHonorTotals(perRecs, recipientsFallback)
  const penerima = activeRecs.length === 1 ? (activeRecs[0].nama || '-') : `${activeRecs[0]?.nama || '-'}, dkk (${totals.count} Orang)`
  const tglDok = per?.tanggal || per?.tanggalLunas || ''; const tglLunas = per?.tanggalLunas || per?.tanggal || ''
  const kop = kopHtml ?? buildKopHtml(sc, tableW)
  return `
    <div class="doc-page is-portrait ${extraClass}" style="font-size:${font}pt;">
        ${kop}
        <div style="width:${tableW}%; margin:0 auto;">
            <div class="flex-between" style="margin-bottom:10px; font-size:9pt;"><div><div><strong>Nomor BNU</strong> : ${esc(per?.nomorBnu ?? '')}</div><div><strong>Program</strong> : ${esc(per?.program ?? '')}</div></div><div class="text-right"><div><strong>Kode Rekening</strong> : ${esc(per?.kodeRekening ?? '')}</div><div><strong>Tahun Anggaran</strong> : ${esc(String(tglDok || tglLunas || sc.tahun || '').slice(0, 4))}</div></div></div>
            <div class="doc-title" style="letter-spacing:3px; margin-bottom:14px;">K W I T A N S I</div>
            <table class="plain" style="margin-bottom:14px; font-size:${font}pt;"><tr><td style="width:140px;">Sudah Terima Dari</td><td style="width:12px;">:</td><td class="bold">Bendahara BOSP ${esc(sc.sekolah ?? '')}</td></tr><tr><td>Banyaknya Uang</td><td>:</td><td><div class="terbilang-box">${esc(terbilangRp(totals.netto))}</div></td></tr><tr><td>Untuk Pembayaran</td><td>:</td><td>${esc(per?.uraian ?? '')} sesuai daftar penerimaan terlampir (${totals.count} orang penerima).</td></tr></table>
            <div class="flex-between" style="border-top:2px solid #000; border-bottom:2px solid #000; padding:8px 10px; margin-bottom:18px; align-items:center;"><div><span class="bold" style="margin-right:8px;">JUMLAH DITERIMA (NETTO)</span><span style="font-size:13pt; font-weight:bold;">${fmtRp(totals.netto)}</span></div><span style="font-size:9pt;">Lunas dibayar tanggal ${esc(fmtDateId(tglLunas))}</span></div>
            <div class="sig-grid-3" style="font-size:${Math.max(8.5, font - 1)}pt;"><div><div>&nbsp;</div><div>Mengetahui/Menyetujui,</div><div>Kepala Sekolah</div><div class="sig-space"></div><div class="bold underline">${esc(ks.nama)}</div><div>${esc(ks.nip)}</div></div><div><div>Lunas Dibayar,</div><div>Tgl. ${esc(fmtDateId(tglLunas))}</div><div>Bendahara BOS</div><div class="sig-space"></div><div class="bold underline">${esc(bend.nama)}</div><div>${esc(bend.nip)}</div></div><div><div>${esc(sc.kecamatan ?? '')}, ${esc(fmtDateId(tglDok))}</div><div>Yang Menerima,</div><div>&nbsp;</div><div class="sig-space"></div><div class="bold underline">${esc(penerima)}</div><div>Daftar Terlampir</div></div></div>
        </div></div>`
}

export { fmtNip }
