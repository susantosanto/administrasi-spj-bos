// ASIK — GASS: port spjjf `honor-docs.js` SHEET 3 (Buku Pembantu Bank/Kas Tunai/Pajak + Berita Acara Kas)
// → data terstruktur + HTML render (PURE). `appState` disuntik (bkuLedger/pajakItems/school/cfg).
// TIDAK di-port: `updateBukuPembantuConfig` + `renderBukuPembantuView` (mutasi state & DOM view).
import { type School, type Employee, type BkuLedgerRow } from './schema'
import { type PajakItem } from './pajak'
import { esc, buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint } from './document'
import { fmtRp, fmtDateId, fmtTanggalDash, fmtNip } from './spjPrint'

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const ROMAWI_BULAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

export type JenisBuku = 'bank' | 'tunai' | 'pajak' | 'bakas'

export interface BukuPembantuConfig {
  jenisBuku: JenisBuku
  bulan: string          // 'all' | 'YYYY-MM'  (`buku_bulan`)
  namaBank: string       // `buku_namaBank`
  nomorBa: string        // `buku_nomorBa`
}

export function defaultBukuConfig(): BukuPembantuConfig {
  return { jenisBuku: 'bank', bulan: 'all', namaBank: 'BANK BJB', nomorBa: '' }
}

// spjjf `decomposeCashDenominations` (port penuh).
export function decomposeCashDenominations(amount: number): {
  kertas: Array<{ nom: number; qty: number; sub: number }>
  logam: Array<{ nom: number; qty: number; sub: number }>
} {
  let rem = Math.max(0, Math.round(Number(amount) || 0))
  const kertas = [100000, 50000, 20000, 10000, 5000, 2000, 1000].map(nom => {
    const lbr = Math.floor(rem / nom)
    rem -= lbr * nom
    return { nom, qty: lbr, sub: lbr * nom }
  })
  const logam = [1000, 500, 200, 100].map(nom => {
    const kpg = Math.floor(rem / nom)
    rem -= kpg * nom
    return { nom, qty: kpg, sub: kpg * nom }
  })
  return { kertas, logam }
}

export interface BukuEntry {
  tanggal?: string; kodeKegiatan?: string; kodeRekening?: string; noBukti?: string
  uraian: string; ntpn?: string; jenisCol?: string
  penerimaan: number; pengeluaran: number; saldo: number
}

export interface BukuMonth {
  mk: string; monthIdx: number; monthName: string
  bankOpen: number; bankEntries: BukuEntry[]; bankClose: number
  tunaiOpen: number; tunaiEntries: BukuEntry[]; tunaiClose: number
  pajakOpen: number; pajakEntries: BukuEntry[]; pajakClose: number
  bkuClose: number; lastDate: string
}

export interface BukuComputeInput {
  bkuLedger?: BkuLedgerRow[]
  pajakItems?: PajakItem[]
  cfg?: Partial<BukuPembantuConfig>
  year?: string
}

export interface BukuComputeResult {
  yr: string; jenisBuku: JenisBuku; selBulan: string
  workedMonths: string[]; byMonth: Record<string, BukuMonth>; cfg: BukuPembantuConfig
}

/**
 * spjjf `computeBukuPembantuAndBaKasData` — port penuh dengan appState disuntik.
 * DEVIASI: `getBkuAnnualYear()` (parser BKU) diganti param `year` (fallback `school.tahun` via pemanggil).
 * `ensurePajakState()`/`saveState()` tidak ada — cfg disuntik murni.
 */
export function computeBukuPembantuAndBaKasData(input: BukuComputeInput = {}): BukuComputeResult {
  const cfg: BukuPembantuConfig = { ...defaultBukuConfig(), ...(input.cfg || {}) }
  const yr = String(input.year || '').match(/20\d{2}/)?.[0] || '2026'
  const jenisBuku: JenisBuku = (['bank', 'tunai', 'pajak', 'bakas'] as string[]).includes(cfg.jenisBuku) ? cfg.jenisBuku : 'bank'
  const ledgerAll = (Array.isArray(input.bkuLedger) ? input.bkuLedger : [])
    .filter(r => String(r.bulanKey || '').startsWith(yr + '-'))

  const workedMonths: string[] = []
  for (let m = 1; m <= 12; m++) {
    const mk = `${yr}-${String(m).padStart(2, '0')}`
    if (ledgerAll.some(r => r.bulanKey === mk)) workedMonths.push(mk)
  }
  const defaultMonth = workedMonths.length > 0 ? workedMonths[workedMonths.length - 1] : `${yr}-01`
  let selBulan = cfg.bulan || defaultMonth
  if (jenisBuku === 'bakas' && selBulan === 'all') selBulan = defaultMonth

  // Peta NTPN per bulan + nominal pajak untuk penautan otomatis di Buku Pembantu Pajak
  const pajakPool = (Array.isArray(input.pajakItems) ? input.pajakItems : []).slice()
  const usedPajakIds = new Set<string>()

  let bankBal = 0
  let tunaiBal = 0
  let pajakBal = 0
  const byMonth: Record<string, BukuMonth> = {}

  for (let m = 1; m <= 12; m++) {
    const mk = `${yr}-${String(m).padStart(2, '0')}`
    const mRows = ledgerAll.filter(r => r.bulanKey === mk)
    const bankOpen = bankBal
    const tunaiOpen = tunaiBal
    const pajakOpen = pajakBal
    const bankEntries: BukuEntry[] = []
    const tunaiEntries: BukuEntry[] = []
    const pajakEntries: BukuEntry[] = []

    mRows.forEach(r => {
      const u = String(r.uraian || '').trim()
      const bnu = String(r.noBukti || '').trim().toUpperCase()
      const pen = Math.round(Number(r.penerimaan) || 0)
      const peng = Math.round(Number(r.pengeluaran) || 0)
      const rt = r.rowType || ''

      // Lewati baris saldo pindahan antar bulan kecuali saldo awal murni di Januari sebelum BBU
      if (rt === 'saldo_awal' || /^saldo\s+(bank|tunai|kas|awal|bulan)/i.test(u)) {
        if (m === 1 && pen > 0 && bankBal === 0 && tunaiBal === 0) {
          if (/tunai/i.test(u)) tunaiBal += pen
          else bankBal += pen
        }
        return
      }

      if (rt === 'pajak') {
        let jenisCol = 'pph23'
        if (/ppn/i.test(u)) jenisCol = 'ppn'
        else if (/pph\s*(pasal\s*)?21/i.test(u)) jenisCol = 'pph21'
        else if (/pph\s*(pasal\s*)?22/i.test(u)) jenisCol = 'pph22'

        let ntpnStr = ''
        if (peng > 0) {
          const matchedPjk = pajakPool.filter(p => !usedPajakIds.has(p.id) && p.bulanKey === mk && (p.jenisPajak || 'pph23') === jenisCol)
          const exact = matchedPjk.find(p => Math.round(Number(p.nominalPajak) || 0) === peng)
          if (exact) {
            usedPajakIds.add(exact.id)
            ntpnStr = exact.ntpn || ''
          } else if (matchedPjk.length > 0) {
            let sumAcc = 0
            const picked: PajakItem[] = []
            for (const cand of matchedPjk) {
              if (sumAcc + Math.round(Number(cand.nominalPajak) || 0) <= peng) {
                sumAcc += Math.round(Number(cand.nominalPajak) || 0)
                picked.push(cand)
                if (sumAcc === peng) break
              }
            }
            picked.forEach(x => usedPajakIds.add(x.id))
            ntpnStr = Array.from(new Set(picked.map(x => x.ntpn).filter(Boolean))).join(', ')
          }
        }

        pajakBal += (pen - peng)
        pajakEntries.push({
          tanggal: r.tanggal,
          kodeKegiatan: r.program || '',
          kodeRekening: r.rekening || '',
          noBukti: r.noBukti || '-',
          uraian: u + (ntpnStr ? ` (NTPN: ${ntpnStr})` : ''),
          ntpn: ntpnStr,
          jenisCol,
          penerimaan: pen,
          pengeluaran: peng,
          saldo: pajakBal,
        })
        return
      }

      if (rt === 'mutasi_kas') {
        if (/tarik\s+tunai/i.test(u) || (peng > 0 && pen === 0 && !/setor\s+tunai/i.test(u))) {
          bankBal -= peng
          bankEntries.push({
            tanggal: r.tanggal, kodeKegiatan: r.program || '', kodeRekening: r.rekening || '',
            noBukti: r.noBukti || '-', uraian: u, penerimaan: 0, pengeluaran: peng, saldo: bankBal,
          })
        } else if (/pergeseran\s+uang/i.test(u) || (pen > 0 && peng === 0 && !/setor\s+tunai/i.test(u))) {
          tunaiBal += pen
          tunaiEntries.push({
            tanggal: r.tanggal, kodeKegiatan: r.program || '', kodeRekening: r.rekening || '',
            noBukti: r.noBukti || '-', uraian: u, penerimaan: pen, pengeluaran: 0, saldo: tunaiBal,
          })
        } else if (/setor\s+tunai/i.test(u)) {
          if (peng > 0) {
            tunaiBal -= peng
            tunaiEntries.push({ tanggal: r.tanggal, kodeKegiatan: '', kodeRekening: '', noBukti: r.noBukti || '-', uraian: u, penerimaan: 0, pengeluaran: peng, saldo: tunaiBal })
          }
          if (pen > 0) {
            bankBal += pen
            bankEntries.push({ tanggal: r.tanggal, kodeKegiatan: '', kodeRekening: '', noBukti: r.noBukti || '-', uraian: u, penerimaan: pen, pengeluaran: 0, saldo: bankBal })
          }
        }
        return
      }

      if (rt === 'penerimaan_dana' || rt === 'bunga_bank') {
        bankBal += (pen - peng)
        bankEntries.push({
          tanggal: r.tanggal, kodeKegiatan: r.program || '', kodeRekening: r.rekening || '',
          noBukti: r.noBukti || '-', uraian: u, penerimaan: pen, pengeluaran: peng, saldo: bankBal,
        })
        return
      }

      // Belanja: BPU masuk Kas Tunai, BNU masuk Bank (CMS Non-Tunai)
      if (/^BPU/i.test(bnu)) {
        tunaiBal += (pen - peng)
        tunaiEntries.push({
          tanggal: r.tanggal, kodeKegiatan: r.program || '', kodeRekening: r.rekening || '',
          noBukti: r.noBukti || '-', uraian: u, penerimaan: pen, pengeluaran: peng, saldo: tunaiBal,
        })
      } else if (pen > 0 || peng > 0) {
        bankBal += (pen - peng)
        bankEntries.push({
          tanggal: r.tanggal, kodeKegiatan: r.program || '', kodeRekening: r.rekening || '',
          noBukti: r.noBukti || '-', uraian: u, penerimaan: pen, pengeluaran: peng, saldo: bankBal,
        })
      }
    })

    const lastBkuRow = mRows.length > 0 ? mRows[mRows.length - 1] : null
    const bkuClosing = lastBkuRow ? Math.round(Number(lastBkuRow.saldo) || 0) : (bankBal + tunaiBal)
    const lastDayFallback = new Date(parseInt(yr, 10) || 2026, m, 0).getDate()
    byMonth[mk] = {
      mk,
      monthIdx: m - 1,
      monthName: NAMA_BULAN[m - 1],
      bankOpen, bankEntries, bankClose: bankBal,
      tunaiOpen, tunaiEntries, tunaiClose: tunaiBal,
      pajakOpen, pajakEntries, pajakClose: pajakBal,
      bkuClose: bkuClosing,
      lastDate: (lastBkuRow as any)?.tanggal || `${mk}-${String(lastDayFallback).padStart(2, '0')}`,
    }
  }

  return { yr, jenisBuku, selBulan, workedMonths, byMonth, cfg }
}

export interface BukuDocOpts { extraClass?: string }

// spjjf `buildBukuPembantuOrBaKasDocHtml(extraClass)` — port penuh; data & appState disuntik.
export function buildBukuPembantuOrBaKasDocHtml(
  data: BukuComputeResult,
  school: School = {},
  employees: Employee[] = [],
  opts: BukuDocOpts = {},
): string {
  const { extraClass = '' } = opts
  const { yr, jenisBuku, selBulan, byMonth, cfg } = data
  const sc = school
  const ks = getKepalaSekolahForPrint(sc, employees)
  const bend = getBendaharaForPrint(sc, employees)
  const rawKec = String(sc.kecamatan || 'Cikalongwetan').trim()
  const rawKab = String(sc.kota || 'Bandung Barat').trim()
  const namaBank = cfg.namaBank || 'BANK BJB'
  const bdr = 'border:1px solid #000; padding:3.5px 5px; vertical-align:top;'

  // 4. BERITA ACARA PEMERIKSAAN KAS BULANAN (PORTRAIT)
  if (jenisBuku === 'bakas') {
    const mObj = byMonth[selBulan] || byMonth[`${yr}-01`]
    if (!mObj) return ''
    const mIdx = mObj.monthIdx
    const lastDay = new Date(parseInt(yr, 10) || 2026, mIdx + 1, 0)
    const hariStr = NAMA_HARI[lastDay.getDay()] || 'Senin'
    const tglTutupIso = `${selBulan}-${String(lastDay.getDate()).padStart(2, '0')}`
    const noBa = (cfg.nomorBa || '').trim() || `421.2/BA-KAS/${ROMAWI_BULAN[mIdx]}/${yr}`
    const saldoKasTunai = mObj.tunaiClose
    const saldoBank = mObj.bankClose
    const totalKas = saldoKasTunai + saldoBank
    const saldoBku = mObj.bkuClose
    const selisih = Math.abs(saldoBku - totalKas)
    const denoms = decomposeCashDenominations(saldoKasTunai)

    const kertasRows = denoms.kertas.map(d =>
      `<tr><td style="padding:1.5px 4px;">Uang kertas pecahan Rp ${fmtRp(d.nom, false)}</td><td style="width:75px; text-align:right;">${d.qty} Lembar</td><td style="width:24px; text-align:center;">= Rp</td><td style="width:95px; text-align:right;">${fmtRp(d.sub, false)}</td></tr>`,
    ).join('')
    const logamRows = denoms.logam.map(d =>
      `<tr><td style="padding:1.5px 4px;">Uang logam pecahan Rp ${fmtRp(d.nom, false)}</td><td style="text-align:right;">${d.qty} Keping</td><td style="text-align:center;">= Rp</td><td style="text-align:right;">${fmtRp(d.sub, false)}</td></tr>`,
    ).join('')

    return `
        <div class="doc-page is-portrait ${extraClass}" style="font-family:Arial, Helvetica, sans-serif; font-size:9.2pt; color:#000; line-height:1.4;">
            ${buildKopHtml(sc)}
            <div style="text-align:center; margin:8px 0 10px;">
                <div style="font-weight:bold; font-size:11pt; text-decoration:underline;">BERITA ACARA PEMERIKSAAN KAS</div>
                <div style="font-size:9pt; font-weight:bold;">Nomor : ${esc(noBa)}</div>
            </div>
            <p style="text-align:justify; margin-bottom:8px;">Pada hari ini <strong>${esc(hariStr)}</strong> tanggal <strong>${esc(fmtDateId(tglTutupIso))}</strong>, yang bertanda tangan di bawah ini:</p>
            <table style="border-collapse:collapse; margin-left:14px; margin-bottom:8px; font-size:9pt;">
                <tr><td style="width:120px; padding:1px 4px;">Nama</td><td>: <strong>${esc(ks.nama)}</strong></td></tr>
                <tr><td style="padding:1px 4px;">NIP</td><td>: ${esc(ks.nip)}</td></tr>
                <tr><td style="padding:1px 4px;">Jabatan</td><td>: Kepala ${esc(sc.sekolah)}</td></tr>
            </table>
            <p style="text-align:justify; margin-bottom:8px;">Sesuai dengan ketentuan pengelolaan Dana BOSP, telah melakukan pemeriksaan kas setempat pada Bendahara BOSP <strong>${esc(bend.nama)}</strong> (${esc(fmtNip(bend.nip))}). Berdasarkan hasil pemeriksaan bukti-bukti penerimaan dan pengeluaran Bulan <strong>${esc(mObj.monthName)} ${esc(yr)}</strong>, kedapatan posisi kas sebagai berikut:</p>
            <div style="font-weight:bold; margin-bottom:3px;">I. Hasil Pemeriksaan Fisik Kas &amp; Rekening Bank:</div>
            <div style="margin-left:10px; margin-bottom:4px; font-weight:bold; font-size:8.8pt;">A. Uang Kertas dan Uang Logam (Kas Tunai):</div>
            <table style="width:94%; margin-left:18px; border-collapse:collapse; font-size:8.6pt; margin-bottom:6px;">
                ${kertasRows}${logamRows}
                <tr style="font-weight:bold; border-top:1px solid #000;"><td colspan="2" style="padding:3px 4px;">Sub Jumlah Uang Tunai di Brankas</td><td style="text-align:center;">= Rp</td><td style="text-align:right;">${fmtRp(saldoKasTunai, false)}</td></tr>
            </table>
            <table style="width:96%; margin-left:10px; border-collapse:collapse; font-size:9pt; margin-bottom:8px;">
                <tr><td style="padding:2px 4px; font-weight:bold;">B. Saldo Rekening Koran / Buku Bank (${esc(namaBank)}${sc.rekeningSekolah ? ' - Rek. ' + esc((sc as any).rekeningSekolah) : ''})</td><td style="width:24px; text-align:center; font-weight:bold;">= Rp</td><td style="width:95px; text-align:right; font-weight:bold;">${fmtRp(saldoBank, false)}</td></tr>
                <tr style="border-top:1.5px solid #000; background:#f8fafc;"><td style="padding:4px; font-weight:bold;">JUMLAH KAS HASIL PEMERIKSAAN (A + B)</td><td style="text-align:center; font-weight:bold;">= Rp</td><td style="text-align:right; font-weight:bold;">${fmtRp(totalKas, false)}</td></tr>
                <tr><td style="padding:4px; font-weight:bold;">II. Saldo Menurut Buku Kas Umum (BKU) Bulan ${esc(mObj.monthName)} ${esc(yr)}</td><td style="text-align:center; font-weight:bold;">= Rp</td><td style="text-align:right; font-weight:bold;">${fmtRp(saldoBku, false)}</td></tr>
                <tr style="border-top:1.5px solid #000; border-bottom:1.5px double #000;"><td style="padding:4px; font-weight:bold;">III. Perbedaan / Selisih Kas (Antara Fisik Kas &amp; Saldo BKU)</td><td style="text-align:center; font-weight:bold;">= Rp</td><td style="text-align:right; font-weight:bold;">${fmtRp(selisih, false)} (${selisih === 0 ? 'NIHIL' : 'SELISIH'})</td></tr>
            </table>
            <p style="font-size:8.7pt; margin-bottom:12px;">Penjelasan Selisih Kas : <strong>${selisih === 0 ? 'NIHIL (Saldo Buku Kas Umum sesuai 100% dengan jumlah Saldo Bank dan Kas Tunai).' : 'Periksa mutasi kas/bank.'}</strong></p>
            <table style="width:100%; border-collapse:collapse; margin-top:10px; font-size:9pt; text-align:center;">
                <tr>
                    <td style="width:50%; vertical-align:top;"><div>&nbsp;</div><div>Yang Diperiksa,</div><div style="font-weight:bold;">Bendahara BOSP</div><div style="height:52px;"></div><div style="font-weight:bold; text-decoration:underline;">${esc(bend.nama)}</div><div>${esc(fmtNip(bend.nip))}</div></td>
                    <td style="width:50%; vertical-align:top;"><div>${esc(rawKec)}, ${esc(fmtDateId(tglTutupIso))}</div><div>Yang Memeriksa,</div><div style="font-weight:bold;">Kepala ${esc(sc.sekolah)}</div><div style="height:52px;"></div><div style="font-weight:bold; text-decoration:underline;">${esc(ks.nama)}</div><div>${esc(fmtNip(ks.nip))}</div></td>
                </tr>
            </table>
        </div>`
  }

  // 1..3: BUKU PEMBANTU BANK / KAS TUNAI / PAJAK (LANDSCAPE)
  const monthsToInclude = selBulan === 'all'
    ? Object.keys(byMonth).filter(mk => data.workedMonths.includes(mk))
    : [selBulan]
  const firstM = byMonth[monthsToInclude[0]] || byMonth[`${yr}-01`]
  const lastM = byMonth[monthsToInclude[monthsToInclude.length - 1]] || firstM
  if (!firstM) return ''
  const periodeLabel = selBulan === 'all'
    ? `JANUARI s/d ${lastM.monthName.toUpperCase()} TAHUN ${yr}`
    : `BULAN : ${firstM.monthName.toUpperCase()} TAHUN ${yr}`

  const docTitle = jenisBuku === 'tunai'
    ? 'BUKU PEMBANTU KAS TUNAI'
    : (jenisBuku === 'pajak' ? 'BUKU PEMBANTU PAJAK' : 'BUKU PEMBANTU BANK')

  const openBal = jenisBuku === 'tunai' ? firstM.tunaiOpen : (jenisBuku === 'pajak' ? firstM.pajakOpen : firstM.bankOpen)
  const entries: BukuEntry[] = []
  monthsToInclude.forEach(mk => {
    const mo = byMonth[mk]
    if (!mo) return
    const arr = jenisBuku === 'tunai' ? mo.tunaiEntries : (jenisBuku === 'pajak' ? mo.pajakEntries : mo.bankEntries)
    arr.forEach(e => entries.push(e))
  })

  const totDebit = openBal + entries.reduce((s, e) => s + (e.penerimaan || 0), 0)
  const totKredit = entries.reduce((s, e) => s + (e.pengeluaran || 0), 0)
  const endBal = openBal + entries.reduce((s, e) => s + (e.penerimaan || 0) - (e.pengeluaran || 0), 0)

  const openRowHtml = `
        <tr style="background:#f8fafc; font-weight:bold;">
            <td style="${bdr} text-align:center;">01-${String(firstM.monthIdx + 1).padStart(2, '0')}-${esc(yr)}</td>
            <td style="${bdr} text-align:center;">-</td>
            <td style="${bdr} text-align:center;">-</td>
            <td style="${bdr} text-align:center;">-</td>
            <td style="${bdr}">Saldo Awal ${selBulan === 'all' ? 'Tahun ' + esc(yr) : 'Bulan ' + esc(firstM.monthName) + ' ' + esc(yr)}</td>
            <td style="${bdr} text-align:right;">${fmtRp(openBal, false)}</td>
            <td style="${bdr} text-align:right;">0</td>
            <td style="${bdr} text-align:right;">${fmtRp(openBal, false)}</td>
        </tr>`

  const rowsHtml = entries.length > 0
    ? entries.map(e => `
        <tr>
            <td style="${bdr} text-align:center; white-space:nowrap;">${esc(fmtTanggalDash(e.tanggal))}</td>
            <td style="${bdr} text-align:center; font-size:7.6pt;">${esc(e.kodeKegiatan || '-')}</td>
            <td style="${bdr} text-align:center; font-size:7.6pt;">${esc(e.kodeRekening || '-')}</td>
            <td style="${bdr} text-align:center; font-weight:bold;">${esc(e.noBukti || '-')}</td>
            <td style="${bdr}">${esc(e.uraian)}</td>
            <td style="${bdr} text-align:right; white-space:nowrap;">${fmtRp(e.penerimaan || 0, false)}</td>
            <td style="${bdr} text-align:right; white-space:nowrap;">${fmtRp(e.pengeluaran || 0, false)}</td>
            <td style="${bdr} text-align:right; font-weight:bold; white-space:nowrap;">${fmtRp(e.saldo || 0, false)}</td>
        </tr>`).join('')
    : `<tr><td colspan="8" style="${bdr} text-align:center; font-style:italic; color:#475569;">Tidak ada transaksi mutasi pada periode ini (NIHIL).</td></tr>`

  return `
    <div class="doc-page is-landscape ${extraClass}" style="font-family:Arial, Helvetica, sans-serif; font-size:8.3pt; color:#000; padding:10mm 12mm;">
        <div style="text-align:center; font-weight:bold; font-size:10.5pt; line-height:1.35; margin-bottom:8px;">
            <div>${esc(docTitle)}</div>
            <div>${esc(periodeLabel)}</div>
        </div>
        <table style="border-collapse:collapse; font-size:8.2pt; margin-bottom:8px; line-height:1.35;">
            <tr><td style="width:110px;">NPSN</td><td>: ${esc((sc as any).npsn || '20207517')}</td></tr>
            <tr><td>Nama Sekolah</td><td>: <strong>${esc(sc.sekolah || 'SD NEGERI CIPTAGUMATI')}</strong></td></tr>
            <tr><td>Kecamatan / Kab.</td><td>: Kec. ${esc(rawKec)} / Kab. ${esc(rawKab)}</td></tr>
            <tr><td>Sumber Dana</td><td>: ${esc(sc.sumberDana || 'BOSP Reguler')}${jenisBuku === 'bank' ? ' (' + esc(namaBank) + ')' : ''}</td></tr>
        </table>
        <table style="width:100%; border-collapse:collapse; font-size:8pt;">
            <thead>
                <tr style="background:#f1f5f9; font-weight:bold; text-align:center;">
                    <th style="${bdr} width:8.5%;">Tanggal</th>
                    <th style="${bdr} width:8.5%;">Kode Kegiatan</th>
                    <th style="${bdr} width:10.5%;">Kode Rekening</th>
                    <th style="${bdr} width:7.5%;">No. Bukti</th>
                    <th style="${bdr} width:38%;">Uraian</th>
                    <th style="${bdr} width:9%;">Penerimaan (Debit)</th>
                    <th style="${bdr} width:9%;">Pengeluaran (Kredit)</th>
                    <th style="${bdr} width:9%;">Saldo</th>
                </tr>
            </thead>
            <tbody>
                ${openRowHtml}
                ${rowsHtml}
                <tr style="background:#f8fafc; font-weight:bold;">
                    <td colspan="5" style="${bdr} text-align:right;">JUMLAH PENUTUPAN (${esc(periodeLabel)})</td>
                    <td style="${bdr} text-align:right;">${fmtRp(totDebit, false)}</td>
                    <td style="${bdr} text-align:right;">${fmtRp(totKredit, false)}</td>
                    <td style="${bdr} text-align:right;">${fmtRp(endBal, false)}</td>
                </tr>
            </tbody>
        </table>
        <table style="width:100%; border-collapse:collapse; margin-top:14px; font-size:8.6pt;">
            <tr>
                <td style="width:55%; padding-left:50px; vertical-align:top;">
                    <div>Mengetahui,</div>
                    <div style="font-weight:bold;">Kepala Sekolah</div>
                    <div style="height:48px;"></div>
                    <div style="font-weight:bold; text-decoration:underline;">${esc(ks.nama)}</div>
                    <div>${esc(fmtNip(ks.nip))}</div>
                </td>
                <td style="width:45%; padding-left:50px; vertical-align:top;">
                    <div>${esc(rawKec)}, ${esc(fmtDateId(lastM.lastDate))}</div>
                    <div style="font-weight:bold;">Bendahara BOSP</div>
                    <div style="height:48px;"></div>
                    <div style="font-weight:bold; text-decoration:underline;">${esc(bend.nama)}</div>
                    <div>${esc(fmtNip(bend.nip))}</div>
                </td>
            </tr>
        </table>
    </div>`
}
