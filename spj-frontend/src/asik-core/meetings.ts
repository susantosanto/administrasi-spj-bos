// ASIK — Fase 1a: konsumsi `inferSmartKonsumsiFromNominal` + `getContextualGuestRole` (port spjjf; pure)
import { type Meeting, type Employee } from './schema'

export interface GuestRole { jabatan: string; keterangan: string; mode: 'tamu_only' | 'tukang' | 'guru_plus_tamu' | string }

export function getContextualGuestRole(agenda: string, program = '', rekening = ''): GuestRole {
  const u = String(agenda || '').toLowerCase(); const p = String(program || '').trim(); const r = String(rekening || '').trim()
  if (r.includes('0053') || u.includes('jamuan tamu')) return { jabatan: 'Pengawas / Tim Monitoring TKA', keterangan: 'Tamu Dinas / Monitoring', mode: 'tamu_only' }
  if (u.includes('pemeliharaan') || u.includes('tukang') || p.startsWith('05.08')) return { jabatan: 'Pekerja / Tukang Pemeliharaan', keterangan: 'Tim Pemeliharaan Sarpras', mode: 'tukang' }
  if (u.includes('pramuka') || u.includes('perkemahan')) return { jabatan: 'Pembina Pendamping / Tamu Kwarran', keterangan: 'Tamu (Pembina / Pendamping)', mode: 'guru_plus_tamu' }
  if (u.includes('mpls') || u.includes('orientasi')) return { jabatan: 'Komite Sekolah / Narasumber MPLS', keterangan: 'Tamu (Komite / Narasumber)', mode: 'guru_plus_tamu' }
  if (u.includes('phbn') || u.includes('hari besar')) return { jabatan: 'Komite Sekolah / Tamu Undangan', keterangan: 'Tamu (Unsur Komite / Tokoh)', mode: 'guru_plus_tamu' }
  if (u.includes('tka') || p.startsWith('08.04')) return { jabatan: 'Pengawas Ruang / Tim Monitoring', keterangan: 'Tamu (Pengawas / Pemantau)', mode: 'guru_plus_tamu' }
  if (u.includes('komunitas belajar') || u.includes('kombel') || p.startsWith('04.06') || u.includes('kompetensi') || u.includes('kurikulum') || u.includes('literasi') || u.includes('numerasi') || u.includes('refleksi') || u.includes('perundungan')) return { jabatan: 'Narasumber / Pengawas Pembina', keterangan: 'Tamu (Narasumber / Pengawas)', mode: 'guru_plus_tamu' }
  return { jabatan: 'Narasumber / Komite Sekolah', keterangan: 'Tamu Undangan / Narasumber', mode: 'guru_plus_tamu' }
}

export interface SmartKonsumsi {
  isSnack: boolean; jenisLabel: 'Snack' | 'Makan'; hargaSatuan: number; totalPorsi: number; jumlahPeserta: number; volumePerOrang: number
  guruCount: number; tamuCount: number; tukangCount: number; participantMode: string; ketTamu: string; statusTamuLabel: string
}

export function inferSmartKonsumsiFromNominal(nominal: number, agenda = '', kodeRekening = '', empCount = 10, program = ''): SmartKonsumsi {
  const nom = Math.max(0, Math.round(Number(nominal) || 0)); const u = String(agenda || '').toLowerCase(); const rek = String(kodeRekening || '').trim()
  const isSnack = /\b(snack|kudapan|kue|ringan)\b/i.test(u); const isJamuanTamu = rek.includes('0053') || u.includes('jamuan tamu')
  const roleInfo = getContextualGuestRole(agenda, program, rek); const gCount = Math.max(1, Number(empCount) || 10)
  let hargaSatuan = isJamuanTamu ? (isSnack ? 20000 : 50000) : (isSnack ? 20000 : 30000)
  if (nom > 0 && (nom % hargaSatuan !== 0)) { const candidates = isSnack ? [20000, 15000, 25000, 10000] : [30000, 50000, 25000, 35000, 40000]; const found = candidates.find(c => nom % c === 0); if (found) hargaSatuan = found }
  const totalPorsi = nom > 0 ? Math.max(1, Math.round(nom / hargaSatuan)) : gCount
  let jumlahPeserta = gCount; let volumePerOrang = 1
  if (roleInfo.mode === 'tukang' || roleInfo.mode === 'tamu_only') { jumlahPeserta = totalPorsi; volumePerOrang = 1 }
  else if (totalPorsi === gCount + 1) { jumlahPeserta = gCount + 1; volumePerOrang = 1 }
  else if (totalPorsi === gCount) { jumlahPeserta = gCount; volumePerOrang = 1 }
  else if (totalPorsi > gCount + 1) {
    if (totalPorsi % (gCount + 1) === 0) { jumlahPeserta = gCount + 1; volumePerOrang = Math.round(totalPorsi / (gCount + 1)) }
    else if (totalPorsi % gCount === 0) { jumlahPeserta = gCount; volumePerOrang = Math.round(totalPorsi / gCount) }
    else {
      const dayPref = (u.includes('perkemahan') || u.includes('pramuka') || u.includes('kemah')) ? [3, 2, 4, 5, 6] : [2, 3, 4, 5, 6]
      const matchDay = dayPref.find(d => totalPorsi % d === 0 && (totalPorsi / d) >= 2 && (totalPorsi / d) <= gCount + 1)
      if (matchDay) { jumlahPeserta = Math.round(totalPorsi / matchDay); volumePerOrang = matchDay } else { jumlahPeserta = totalPorsi; volumePerOrang = 1 }
    }
  } else { jumlahPeserta = totalPorsi; volumePerOrang = 1 }
  let guruCount = 0, tamuCount = 0, tukangCount = 0
  if (roleInfo.mode === 'tukang') tukangCount = jumlahPeserta
  else if (roleInfo.mode === 'tamu_only') tamuCount = jumlahPeserta
  else { guruCount = Math.min(jumlahPeserta, gCount); tamuCount = Math.max(0, jumlahPeserta - gCount) }
  return { isSnack, jenisLabel: isSnack ? 'Snack' : 'Makan', hargaSatuan, totalPorsi, jumlahPeserta, volumePerOrang, guruCount, tamuCount, tukangCount, participantMode: roleInfo.mode, ketTamu: roleInfo.jabatan, statusTamuLabel: roleInfo.keterangan }
}

// ---- `spjjf konsumsi.js getSmartMeetingMeta` (port penuh; dependency disuntik: employees) ----
export interface MeetingMeta {
  isSnack: boolean; jenisLabel: 'Snack' | 'Makan'; hargaSatuan: number; totalPorsi: number
  jumlahPeserta: number; volumePerOrang: number; guruCount: number; tamuCount: number; tukangCount: number
  participantMode: string; ketTamu: string; namaTamu: string; nominal: number; isKlop: boolean
}

const META_FALLBACK = (empCount: number): MeetingMeta => ({
  isSnack: false, jenisLabel: 'Makan', hargaSatuan: 30000, totalPorsi: empCount,
  jumlahPeserta: empCount, volumePerOrang: 1, guruCount: empCount, tamuCount: 0, tukangCount: 0,
  participantMode: 'guru_plus_tamu', ketTamu: 'Narasumber / Pengawas Pembina', namaTamu: '',
  nominal: 0, isKlop: true,
})

export function getSmartMeetingMeta(mtg: Meeting | null | undefined, employees: Employee[] = []): MeetingMeta {
  const hadirList = employees.filter(e => e.hadir)
  const empCount = hadirList.length || 10
  if (!mtg) return META_FALLBACK(empCount)
  const smart = inferSmartKonsumsiFromNominal(
    Number((mtg as any).nominal) || 0,
    String((mtg as any).agenda ?? ''),
    String((mtg as any).kodeKegiatan ?? ''),
    empCount,
    String((mtg as any).program ?? ''),
  )

  const hargaSatuan = Number((mtg as any).hargaSatuan) > 0 ? Number((mtg as any).hargaSatuan) : smart.hargaSatuan
  const nominal = Math.max(0, Math.round(Number((mtg as any).nominal) || 0))
  const rawQty = parseInt(String((mtg as any).jumlahPeserta ?? ''), 10)
  const jumlahPeserta = (!isNaN(rawQty) && rawQty > 0) ? rawQty : smart.jumlahPeserta
  const totalPorsi = nominal > 0 ? Math.max(1, Math.round(nominal / hargaSatuan)) : (jumlahPeserta * (Number((mtg as any).volumePerOrang) || 1))

  let volumePerOrang = Number((mtg as any).volumePerOrang) > 0 ? Number((mtg as any).volumePerOrang) : smart.volumePerOrang
  if (nominal > 0 && jumlahPeserta > 0 && totalPorsi % jumlahPeserta === 0) {
    volumePerOrang = Math.max(1, Math.round(totalPorsi / jumlahPeserta))
  }

  let guruCount = 0, tamuCount = 0, tukangCount = 0
  if (smart.participantMode === 'tukang') tukangCount = jumlahPeserta
  else if (smart.participantMode === 'tamu_only') tamuCount = jumlahPeserta
  else {
    guruCount = Math.min(jumlahPeserta, empCount)
    tamuCount = Math.max(0, jumlahPeserta - empCount)
  }

  const ketTamuRaw = (mtg as any).ketTamu
  const ketTamu = (typeof ketTamuRaw === 'string' && ketTamuRaw.trim()) ? ketTamuRaw.trim() : smart.ketTamu
  const namaTamuRaw = (mtg as any).namaTamu
  const namaTamu = typeof namaTamuRaw === 'string' ? namaTamuRaw.trim() : ''
  const isKlop = nominal > 0 ? (jumlahPeserta * volumePerOrang * hargaSatuan === nominal) : true

  return {
    isSnack: smart.isSnack, jenisLabel: smart.jenisLabel, hargaSatuan, totalPorsi, jumlahPeserta,
    volumePerOrang, guruCount, tamuCount, tukangCount, participantMode: smart.participantMode,
    ketTamu, namaTamu, nominal, isKlop,
  }
}

// ---- `spjjf konsumsi.js getMeetingParticipants` (port penuh; appState disuntik) ----
export interface MeetingParticipant {
  nama: string; nip: string; jabatan: string; golongan: string
  isGuest: boolean; isTukang: boolean; statusLabel: string; keterangan: string
  volume: number; satuan: string; hargaSatuan: number; jumlahRp: number
}

export interface TukangSource { nama?: string; nuptk?: string; jabatan?: string }

// spjjf memakai `appState.tukangRecipients`; bila kosong memakai dua nama bawaan berikut.
const TUKANG_DEFAULT: TukangSource[] = [
  { nama: 'UJANG SURYANA', nuptk: '-', jabatan: 'TUKANG BATU / CAT' },
  { nama: 'DEDI KUSNADI', nuptk: '-', jabatan: 'PEKERJA / LADEN' },
]

/**
 * CATATAN PORT: versi spjjf menyebarkan seluruh field employee (`...e`) pada cabang tanpa mtg.
 * ASIK hanya mempertahankan field yang dipakai renderer (nama/nip/jabatan/golongan + penanda).
 */
export function getMeetingParticipants(
  mtg: Meeting | null | undefined,
  employees: Employee[] = [],
  tukangRecipients: TukangSource[] = [],
): MeetingParticipant[] {
  const hadirList = employees.filter(e => e.hadir)
  if (!mtg) {
    return hadirList.map(e => ({
      nama: String(e.nama ?? ''), nip: String(e.nip ?? '-'), jabatan: String(e.jabatan ?? ''),
      golongan: String(e.golongan ?? '-'), isGuest: false, isTukang: false,
      statusLabel: 'Guru / PTK', keterangan: 'Guru / PTK Internal',
      volume: 1, satuan: 'Porsi', hargaSatuan: 30000, jumlahRp: 30000,
    }))
  }
  const meta = getSmartMeetingMeta(mtg, employees)
  const guestNames = meta.namaTamu ? meta.namaTamu.split(',').map(s => s.trim()).filter(Boolean) : []
  const vol = meta.volumePerOrang || 1
  const hrg = meta.hargaSatuan || 30000

  if (meta.participantMode === 'tukang') {
    const tukangSrc = (Array.isArray(tukangRecipients) && tukangRecipients.length > 0) ? tukangRecipients : TUKANG_DEFAULT
    const out: MeetingParticipant[] = []
    for (let i = 0; i < meta.jumlahPeserta; i++) {
      const tk = tukangSrc[i] || { nama: guestNames[i] || `Pekerja Pemeliharaan ${i + 1}`, nuptk: '-', jabatan: 'PEKERJA / TUKANG' }
      out.push({
        nama: tk.nama || '', nip: tk.nuptk || '-', jabatan: tk.jabatan || 'TUKANG / PEKERJA', golongan: '-',
        isGuest: false, isTukang: true, statusLabel: 'Tukang / Pekerja', keterangan: 'Tim Pemeliharaan Sarpras',
        volume: vol, satuan: 'Porsi', hargaSatuan: hrg, jumlahRp: vol * hrg,
      })
    }
    return out
  }

  if (meta.participantMode === 'tamu_only') {
    const out: MeetingParticipant[] = []
    for (let i = 0; i < meta.jumlahPeserta; i++) {
      out.push({
        nama: guestNames[i] || '', nip: '-', jabatan: meta.ketTamu, golongan: '-',
        isGuest: true, isTukang: false, statusLabel: 'Tamu Dinas',
        keterangan: `Tamu #${i + 1} (${meta.ketTamu})`,
        volume: vol, satuan: 'Porsi', hargaSatuan: hrg, jumlahRp: vol * hrg,
      })
    }
    return out
  }

  const result: MeetingParticipant[] = []
  const internalTake = Math.min(meta.jumlahPeserta, hadirList.length)
  for (let i = 0; i < internalTake; i++) {
    const e = hadirList[i]
    result.push({
      nama: String(e.nama ?? ''), nip: String(e.nip ?? '-'), jabatan: String(e.jabatan ?? 'GURU'),
      golongan: String(e.golongan ?? '-'), isGuest: false, isTukang: false,
      statusLabel: 'Guru / PTK', keterangan: 'Guru / PTK Internal',
      volume: vol, satuan: 'Porsi', hargaSatuan: hrg, jumlahRp: vol * hrg,
    })
  }
  for (let i = internalTake; i < meta.jumlahPeserta; i++) {
    const gIdx = i - internalTake
    const suffix = meta.tamuCount > 1 ? ` #${gIdx + 1}` : ''
    result.push({
      nama: guestNames[gIdx] || '', nip: '-', jabatan: meta.ketTamu, golongan: '-',
      isGuest: true, isTukang: false, statusLabel: `Tamu${suffix}`,
      keterangan: `Tamu${suffix} — ${meta.ketTamu}`,
      volume: vol, satuan: 'Porsi', hargaSatuan: hrg, jumlahRp: vol * hrg,
    })
  }
  return result
}
