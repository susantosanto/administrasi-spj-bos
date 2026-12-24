// ASIK — Bukti Fisik engine (Fase 0; read-only helper)
import { type Evidence, type EvidenceLink, type EvidenceTargetType, type EvidenceStatus } from './schema'

const nowIso = () => new Date().toISOString()

export function makeEvidence(partial: Partial<Evidence> & Pick<Evidence, 'kind' | 'title'>): Evidence {
  const t = nowIso()
  return {
    id: partial.id || `ev-${Math.random().toString(36).slice(2)}`,
    storage: 'digital', status: 'perlu_verifikasi', source: 'manual',
    createdAt: t, updatedAt: t, ...partial,
  }
}

export function linkEvidence(evidenceId: string, targetType: EvidenceTargetType, targetId: string, role?: string): EvidenceLink {
  return { id: `lnk-${Math.random().toString(36).slice(2)}`, evidenceId, targetType, targetId, role }
}

export function evidenceFor(evidence: Evidence[], links: EvidenceLink[], targetType: EvidenceTargetType, targetId: string): Evidence[] {
  const ids = new Set(links.filter(l => l.targetType === targetType && l.targetId === targetId).map(l => l.evidenceId))
  return evidence.filter(e => ids.has(e.id))
}

export interface KelengkapanResult { total: number; ada: number; kurang: string[]; status: EvidenceStatus | 'lengkap' }

export function kelengkapanStatus(requiredKinds: string[], evidence: Evidence[]): KelengkapanResult {
  const have = new Set(evidence.filter(e => e.status === 'ada' || e.status === 'arsip').map(e => e.kind))
  const kurang = requiredKinds.filter(k => !have.has(k as Evidence['kind']))
  return { total: requiredKinds.length, ada: requiredKinds.length - kurang.length, kurang, status: kurang.length === 0 ? 'lengkap' : 'perlu_verifikasi' }
}

// Laporan bukti hilang/kurang
export function missingEvidenceReport(evidence: Evidence[]): Evidence[] {
  return evidence.filter(e => e.status === 'tidak_ada' || e.status === 'rusak' || e.status === 'perlu_verifikasi')
}
