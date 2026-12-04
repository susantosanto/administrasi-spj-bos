// ASIK — Fase 1a: konsumsi `inferSmartKonsumsiFromNominal` + `getContextualGuestRole` (port spjjf; pure)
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
