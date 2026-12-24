// ASIK — util numerik & tanggal (mirror spjjf, tanpa dependensi)
export function num(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.-]/g, ''))
  return Number.isFinite(n) ? n : 0
}
export function int(v: unknown): number { return Math.round(num(v)) }
export function nonNeg(v: unknown): number { return Math.max(0, int(v)) }
export function clamp(v: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, v)) }

const BULAN_MAP: Record<string, string> = {
  januari: '01', februari: '02', maret: '03', april: '04', mei: '05', juni: '06',
  juli: '07', agustus: '08', september: '09', oktober: '10', november: '11', desember: '12',
}

export function getMonthKeyFromIso(iso?: string): string {
  const s = String(iso ?? '').trim()
  const m = s.match(/^(\d{4})-(\d{2})/)
  return m ? `${m[1]}-${m[2]}` : ''
}

// spjjf `getMonthKeyFromLabel` — "Agustus 2026" / "2026-08" → "2026-08"
export function getMonthKeyFromLabel(str?: unknown): string {
  const s = String(str ?? '').trim().toLowerCase()
  if (!s) return ''
  if (/^\d{4}-\d{2}$/.test(s)) return s
  const yrM = s.match(/(20\d{2})/)
  const idx = Object.keys(BULAN_MAP).findIndex(b => s.includes(b))
  if (yrM && idx >= 0) return `${yrM[1]}-${BULAN_MAP[Object.keys(BULAN_MAP)[idx]]}`
  return ''
}

export function normDateIso(val: unknown): string {
  const today = new Date().toISOString().slice(0, 10)
  if (typeof val === 'number' && val > 30000 && val < 90000) {
    return new Date(Math.round((val - 25569) * 86400 * 1000)).toISOString().slice(0, 10)
  }
  const s = String(val ?? '').trim()
  if (!s) return today
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const dmy = s.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/)
  if (dmy) {
    const yr = dmy[3].length === 2 ? '20' + dmy[3] : dmy[3]
    return `${yr}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  }
  const txt = s.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/)
  if (txt && BULAN_MAP[txt[2]]) return `${txt[3]}-${BULAN_MAP[txt[2]]}-${txt[1].padStart(2, '0')}`
  return today
}

// Angka format Indonesia/US (Rp, ribuan ./,, koma desimal)
export function parseIdNumber(val: unknown): number {
  if (typeof val === 'number') return Math.round(val)
  if (!val) return 0
  let s = String(val).trim().replace(/Rp\.?\s*/gi, '').replace(/\s+/g, '')
  if (!s || s === '-' || s === '0') return 0
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '')
  else if (/^\d+(,\d{1,2})?$/.test(s)) s = s.replace(',', '.')
  else s = s.replace(/[^\d.-]/g, '')
  const n = parseFloat(s)
  return Number.isNaN(n) ? 0 : Math.round(n)
}

// Terbilang (mirror spjjf terbilangNum/terbilangRp)
const ANGKA = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas']
export function terbilangNum(n: number): string {
  n = Math.floor(Math.abs(Number(n) || 0))
  if (n < 12) return ANGKA[n]
  if (n < 20) return terbilangNum(n - 10) + ' Belas'
  if (n < 100) return terbilangNum(Math.floor(n / 10)) + ' Puluh' + (n % 10 ? ' ' + terbilangNum(n % 10) : '')
  if (n < 200) return 'Seratus' + (n - 100 ? ' ' + terbilangNum(n - 100) : '')
  if (n < 1000) return terbilangNum(Math.floor(n / 100)) + ' Ratus' + (n % 100 ? ' ' + terbilangNum(n % 100) : '')
  if (n < 2000) return 'Seribu' + (n - 1000 ? ' ' + terbilangNum(n - 1000) : '')
  if (n < 1000000) return terbilangNum(Math.floor(n / 1000)) + ' Ribu' + (n % 1000 ? ' ' + terbilangNum(n % 1000) : '')
  if (n < 1000000000) return terbilangNum(Math.floor(n / 1000000)) + ' Juta' + (n % 1000000 ? ' ' + terbilangNum(n % 1000000) : '')
  return terbilangNum(Math.floor(n / 1000000000)) + ' Miliar' + (n % 1000000000 ? ' ' + terbilangNum(n % 1000000000) : '')
}
export function terbilangRp(n: number): string {
  const v = Math.round(Number(n) || 0)
  return v === 0 ? 'Nol Rupiah' : `${terbilangNum(v).replace(/\s+/g, ' ').trim()} Rupiah`
}
