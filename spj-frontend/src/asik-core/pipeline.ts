// ASIK — Langkah 2: satu store AsikAppState v1 → DocumentPackage → renderPrintHtml + React DocumentPackageView.
// Satu kontrak; migrasi read-only; render gabungan (18 LPJ ∪ paket SPJ) tanpa UI-change my-app. Pure.
import { sanitizeState } from './sanitize'
import { migrateSpjjf, migrateSpjMultiKey, type KeyGetter } from './migrate'
import { buildDocumentPackage, type DocumentPackage, type BuildPackageInput } from './document'
import { renderPrintHtml, type PrintMode } from './print'
import { type AsikAppStateV1, type School, type Employee } from './schema'

export interface AsikRenderOpts {
  docType: string
  templateId?: string
  title: string
  nomorSurat?: string
  paperSize?: DocumentPackage['paperSize']
  orientation?: DocumentPackage['orientation']
  printMode?: 'pisah' | 'gabung'
  items?: unknown[]
  penerima?: unknown[]
  jumlah?: number
  lampiran?: unknown[]
  requiredKinds?: string[]
  targetType?: BuildPackageInput['targetType']
  targetId?: string
}

// satu store → paket dokumen tunggal (mengambil school/employees/evidence/links dari state)
export function stateToDocumentPackage(state: AsikAppStateV1, opts: AsikRenderOpts): DocumentPackage {
  return buildDocumentPackage({
    docType: opts.docType, templateId: opts.templateId, title: opts.title, nomorSurat: opts.nomorSurat,
    school: state.school as School, employees: state.employees as Employee[],
    paperSize: opts.paperSize, orientation: opts.orientation, printMode: opts.printMode,
    items: opts.items, penerima: opts.penerima, jumlah: opts.jumlah, lampiran: opts.lampiran,
    evidence: state.evidence, evidenceLinks: state.evidenceLinks, targetType: opts.targetType, targetId: opts.targetId, requiredKinds: opts.requiredKinds,
  })
}

// satu store → printable HTML (renderPrintHtml)
export function stateToPrintHtml(state: AsikAppStateV1, opts: AsikRenderOpts, mode: PrintMode = 'mixed'): string {
  return renderPrintHtml(stateToDocumentPackage(state, opts), mode)
}

// Migrasi read-only → satu store (spjjf blob / my-app spj_*)
export function toAsikStateFromSpjjf(appState: unknown): AsikAppStateV1 { return migrateSpjjf(appState) }
export function toAsikStateFromSpj(get: KeyGetter, keys: string[]): AsikAppStateV1 { return migrateSpjMultiKey(get, keys) }
export function ensureAsikState(x: unknown): AsikAppStateV1 { return sanitizeState(x) }
