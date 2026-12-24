// ASIK — Langkah 4: my-app konsumsi asik-core READ-ONLY (tidak ubah backend asik-core; tidak rewire app penuh).
// storageHelper(spj_*) → spjBridge → AsikAppState v1 → DocumentPackage → renderPrintHtml / DocumentPackageView.
import { spjAdapter, loadAsikState, stateToDocumentPackage, stateToPrintHtml } from '../asik-core/index'

// keys = daftar key storage mentah `spj_*`. read-only; tidak menulis/hapus.
export function readAsikState(helper, keys) {
  return loadAsikState(spjAdapter(helper, keys))
}

// render → DocumentPackage (payload untuk DocumentPackageView)
export function buildAsikDocument(helper, keys, opts) {
  return stateToDocumentPackage(readAsikState(helper, keys), opts)
}

// render → printable HTML (renderPrintHtml)
export function renderAsikDocumentHtml(helper, keys, opts, mode = 'mixed') {
  return stateToPrintHtml(readAsikState(helper, keys), opts, mode)
}

// state langsung (tanpa storage) → HTML
export function renderAsikStateHtml(state, opts, mode = 'mixed') {
  return stateToPrintHtml(state, opts, mode)
}
