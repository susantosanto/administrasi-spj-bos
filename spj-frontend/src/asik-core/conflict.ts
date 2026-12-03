// ASIK — conflict-resolution (Fase 0; read-only)
// Per-record rev/updatedAt + LWW + manual review; tidak ada auto-merge keuangan senyap.

export interface RevRecord { id: string; rev?: number; updatedAt?: string; origin?: string; deviceId?: string; [k: string]: unknown }
export type ConflictChoice = 'a' | 'b' | 'manual'
export interface ConflictResult<T> { value: T | null; choice: ConflictChoice; conflict: boolean; reason: string }

export function compareRev(a: RevRecord, b: RevRecord): number {
  const ra = Number(a.rev ?? 0); const rb = Number(b.rev ?? 0)
  if (ra !== rb) return ra - rb
  const ta = Date.parse(a.updatedAt ?? '') || 0; const tb = Date.parse(b.updatedAt ?? '') || 0
  return ta - tb
}

export function resolveConflict<T extends RevRecord>(a: T, b: T, opts: { manualReview?: boolean; financial?: boolean } = {}): ConflictResult<T> {
  // data keuangan: jangan auto-merge diam-diam
  if (opts.financial || opts.manualReview) {
    if (JSON.stringify(stripMeta(a)) === JSON.stringify(stripMeta(b))) return { value: a, choice: 'a', conflict: false, reason: 'identical' }
    return { value: null, choice: 'manual', conflict: true, reason: opts.financial ? 'financial-no-silent-merge' : 'manual-review' }
  }
  const cmp = compareRev(a, b)
  if (cmp === 0 && JSON.stringify(stripMeta(a)) === JSON.stringify(stripMeta(b))) return { value: a, choice: 'a', conflict: false, reason: 'identical' }
  if (cmp === 0) return { value: null, choice: 'manual', conflict: true, reason: 'tie-needs-review' }
  return cmp > 0 ? { value: a, choice: 'a', conflict: false, reason: 'lww-a' } : { value: b, choice: 'b', conflict: false, reason: 'lww-b' }
}

function stripMeta<T extends RevRecord>(x: T): Record<string, unknown> {
  const { rev, updatedAt, origin, deviceId, ...rest } = x
  void rev; void updatedAt; void origin; void deviceId
  return rest
}
