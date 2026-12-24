// ASIK — Fase 13a: klasifikasi ARKAS + aturan kustom (port spjjf; additive; no appState global)
import { type BkuKategori, type CustomArkasRule } from './schema'
import { ARKAS_REKENING_DICT } from './arkas-dict'

export const DEFAULT_ARKAS_RULE_ID = 'rule-default-0029'
export function getDefaultCustomArkasRules(): CustomArkasRule[] {
  return [{ id: DEFAULT_ARKAS_RULE_ID, rekening: '5.1.02.02.01.0029', program: '', keyword: 'pemutakhiran data wilayah', kategori: 'ekskul', customLabel: 'Pembayaran Honorarium Pembina Ekstrakurikuler', note: 'Kode Tenaga Ahli ARKAS untuk Honor Pembina Ekstrakurikuler' }]
}

export type JenisBelanja = 'Belanja Barang' | 'Belanja Jasa' | 'Belanja Modal' | 'Belanja Pemeliharaan' | 'Perjalanan Dinas' | 'Honor Pembina Ekskul'

export function getJenisForKategori(cat: string, rekening = ''): JenisBelanja {
  const rek = String(rekening || '').replace(/\s+/g, '')
  if (cat === 'ekskul') return 'Honor Pembina Ekskul'
  if (cat === 'honor' || cat === 'kuota') return 'Belanja Jasa'
  if (cat === 'tukang') return rek.startsWith('5.1.02.03.') ? 'Belanja Pemeliharaan' : 'Belanja Jasa'
  if (cat === 'transpor') return 'Perjalanan Dinas'
  if (cat === 'konsumsi') return 'Belanja Barang'
  if (rek.startsWith('5.2.')) return 'Belanja Modal'
  if (rek.startsWith('5.1.02.03.')) return 'Belanja Pemeliharaan'
  if (rek.startsWith('5.1.02.02.')) return 'Belanja Jasa'
  return 'Belanja Barang'
}

export function matchCustomArkasRule(rekening: string, uraian: string, program = '', rules: CustomArkasRule[] = getDefaultCustomArkasRules()): CustomArkasRule | null {
  const rek = String(rekening || '').replace(/\s+/g, '').trim()
  const ur = String(uraian || '').toLowerCase().trim()
  const prog = String(program || '').replace(/\s+/g, '').trim()
  for (const r of rules) {
    if (!r || !r.kategori) continue
    const rRek = String(r.rekening || '').replace(/\s+/g, '').trim()
    const rProg = String(r.program || '').replace(/\s+/g, '').trim()
    const rKw = String(r.keyword || '').toLowerCase().trim()
    if (!rRek && !rProg && !rKw) continue
    const rekOk = !rRek || (rRek.endsWith('*') ? rek.startsWith(rRek.slice(0, -1)) : rek === rRek)
    const progOk = !rProg || prog.startsWith(rProg.replace(/\.$/, ''))
    const kwOk = !rKw || ur.includes(rKw)
    if (rekOk && progOk && kwOk) return r
  }
  return null
}

export type ArkasConfidence = 'high' | 'medium' | 'review'
export type ArkasSource = 'custom_rule' | 'exact' | 'program_signal' | 'dict_fallback' | 'unknown_code'
export interface ArkasClassification { kategori: BkuKategori | string; jenis: JenisBelanja; customLabel?: string; confidence: ArkasConfidence; source: ArkasSource }

export interface SmartClassifyOpts {
  rules?: CustomArkasRule[]
  isKnownCode?: (rek: string) => boolean   // ARKAS_REKENING_DICT lookup; default false→'review'
}

// 4 lapis (mirror spjjf smartClassifyArkas2027); full dict ARKAS_REKENING_DICT (280) di-inject via isKnownCode; my-app kodeReferensi kompatibel.
export function smartClassifyArkas2027(rekening: string, uraian: string, program = '', opts: SmartClassifyOpts = {}): ArkasClassification {
  const rek = String(rekening || '').replace(/\s+/g, '').trim()
  const u = String(uraian || '').toLowerCase().trim()
  const prog = String(program || '').replace(/\s+/g, '').trim()
  const rules = opts.rules ?? getDefaultCustomArkasRules()

  // Lapis 1: memori sekolah
  const learned = matchCustomArkasRule(rek, u, prog, rules)
  if (learned) return { kategori: learned.kategori, jenis: getJenisForKategori(learned.kategori, rek), customLabel: learned.customLabel || '', confidence: 'high', source: 'custom_rule' }

  const isGoodsOrAssetRek = /^(5\.1\.02\.01\.|5\.2\.)/.test(rek)
  const hasEkskulKw = /\b(ekskul|ekstra\s*kurikuler|extra\s*kurikuler|ekstra\s*kulikuler|extra\s*kulikuler|ekstrakurikuler|extrakulikurer|ekstrakulikuler)\b/i.test(u)
  const hasPembinaKw = /\b(pembina|pelatih|instruktur)\s+(ekstra|ekskul|pramuka|olahraga|seni|tari|silat|karate|futsal|drumband|paskibra|hadroh|marawis|btq|tahfidz)\b/i.test(u)
  const hasHonorCue = /\b(honor|honorarium|jasa|insentif|imbalan|pembina|pelatih|instruktur)\b/i.test(u)

  // Lapis 2: kode eksak + kata kunci
  if (/^5\.1\.02\.01\.01\.005\d$/.test(rek) || /\b(konsumsi|makan|makanan|snack|kudapan|mamin|nasi\s*box|nasi\s*kotak|jamuan|catering|katering)\b/i.test(u)) return { kategori: 'konsumsi', jenis: 'Belanja Barang', confidence: 'high', source: 'exact' }
  if (/^5\.1\.02\.02\.01\.0016$/.test(rek) || /\b(tukang|upah|honor\s+tukang|ongkos\s+tukang|jasa\s+tukang|pekerja\s+bangunan|pekerja\s+pemeliharaan|kuli|kenek|laden|hok)\b/i.test(u)) return { kategori: 'tukang', jenis: getJenisForKategori('tukang', rek), confidence: 'high', source: 'exact' }
  if (/^5\.1\.02\.02\.01\.0029$/.test(rek) || /\b(pemutakhiran\s+data\s+wilayah|beban\s+jasa\s+tenaga\s+ahli)\b/i.test(u) || ((hasPembinaKw || (hasEkskulKw && (!isGoodsOrAssetRek || hasHonorCue))) && !/\bpendaftaran\b/i.test(u))) return { kategori: 'ekskul', jenis: 'Honor Pembina Ekskul', customLabel: 'Pembayaran Honorarium Pembina Ekstrakurikuler', confidence: 'high', source: 'exact' }
  if (/\b(pulsa|kuota|paket\s*data|isi\s*ulang\s*(internet|kuota|pulsa)|kuota\s*internet|pulsa\s*internet)\b/i.test(u)) return { kategori: 'kuota', jenis: 'Belanja Jasa', confidence: 'high', source: 'exact' }
  if (/^5\.1\.02\.02\.01\.0013$/.test(rek) || /\bhonor(arium)?\b/i.test(u)) return { kategori: 'honor', jenis: 'Belanja Jasa', confidence: 'high', source: 'exact' }
  if (/^5\.1\.02\.04\./.test(rek) || /\b(transpor|transport|transportasi|perjalanan\s+dinas|sppd)\b/i.test(u)) return { kategori: 'transpor', jenis: 'Perjalanan Dinas', confidence: 'high', source: 'exact' }

  // Lapis 3: kode program × induk rekening (ARKAS 2027+)
  const progMatch = prog.match(/^\d{1,2}\.(\d{1,2})(?:\.(\d{1,2}))?/)
  const kompCode = progMatch ? progMatch[1].padStart(2, '0') : ''
  const isJasaTenagaPrefix = /^5\.1\.02\.02\.01\./.test(rek) && !/\b(listrik|internet|wifi|bandwidth|air|telepon|sampah|langganan|sewa|pendaftaran|lomba)\b/i.test(u)
  if (kompCode === '12' && isJasaTenagaPrefix) return { kategori: 'honor', jenis: 'Belanja Jasa', confidence: 'high', source: 'program_signal' }
  if (kompCode === '08' && isJasaTenagaPrefix) return { kategori: 'tukang', jenis: 'Belanja Jasa', confidence: 'high', source: 'program_signal' }
  if ((/^0?3\.0?3\.(13|19)/.test(prog) || (kompCode === '03' && /\b(tenaga|jasa|ahli|kesenian|olahraga|pelatih|pembina|instruktur)\b/i.test(u))) && isJasaTenagaPrefix) return { kategori: 'ekskul', jenis: 'Honor Pembina Ekskul', customLabel: 'Pembayaran Honorarium Pembina Ekstrakurikuler', confidence: 'high', source: 'program_signal' }
  if (kompCode === '07' && /^5\.1\.02\.02\.01\./.test(rek) && /\b(data|seluler|operator|bendahara|gb)\b/i.test(u) && !/\b(wifi|50\s*mbps|bandwidth)\b/i.test(u)) return { kategori: 'kuota', jenis: 'Belanja Jasa', confidence: 'medium', source: 'program_signal' }

  // Lapis 4: fallback
  const known = opts.isKnownCode ? !!opts.isKnownCode(rek) : Boolean(ARKAS_REKENING_DICT[rek])
  return { kategori: 'spj', jenis: getJenisForKategori('spj', rek), confidence: known ? 'high' : 'review', source: known ? 'dict_fallback' : 'unknown_code' }
}

// learnCustomArkasRule (auto-learning; mirror spjjf)
export function learnCustomArkasRule(rules: CustomArkasRule[], rekening: string, uraian: string, program: string, kategori: string, customLabel = '', keyword = ''): { rules: CustomArkasRule[]; updatedRows: number } {
  const rek = String(rekening || '').replace(/\s+/g, '').trim(); const prog = String(program || '').replace(/\s+/g, '').trim()
  const kw = keyword.toLowerCase().trim()
  if (!rek && !kw) return { rules, updatedRows: 0 }
  const list = rules.length ? [...rules] : getDefaultCustomArkasRules()
  const idx = list.findIndex(r => String(r.rekening || '') === rek && String(r.keyword || '').toLowerCase() === kw)
  const obj: CustomArkasRule = { id: `rule-${Math.random().toString(36).slice(2)}`, rekening: rek, program: prog, keyword: kw, kategori, customLabel: kategori === 'ekskul' ? 'Pembayaran Honorarium Pembina Ekstrakurikuler' : customLabel, note: 'Dipelajari otomatis' }
  if (idx >= 0) list[idx] = { ...list[idx], ...obj, id: list[idx].id }; else list.push(obj)
  return { rules: list, updatedRows: 1 }
}

// Kamus + aktivitas (spjjf `getArkasRekeningName`; `getArkasActivityInfo` TIDAK didefinisikan di spjjf — disediakan aman di sini)
export function getArkasRekeningName(kode: string): string { const clean = String(kode || '').replace(/\s+/g, '').trim(); return ARKAS_REKENING_DICT[clean] || '' }
export interface ArkasActivityInfo { kegiatan: string; rekeningNama: string; program?: string; rekening?: string }
export function getArkasActivityInfo(program?: string, rekening?: string): ArkasActivityInfo {
  const rek = String(rekening || '').replace(/\s+/g, '').trim()
  return { kegiatan: String(program || '').trim(), rekeningNama: ARKAS_REKENING_DICT[rek] || '', program: String(program || '').trim(), rekening: rek }
}
