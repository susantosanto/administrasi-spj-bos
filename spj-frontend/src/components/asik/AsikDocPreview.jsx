// ASIK — pratinjau dokumen cetak (HTML builder asik-core) dalam bingkai kertas.
// CSS dokumen dibatasi ke komponen ini (PRINT_BODY_CSS sengaja TIDAK dipakai agar
// tidak mengubah seluruh halaman — body app tetap mengikuti tema ASIK).
import React from 'react'
import { PRINT_PURE_CSS, PRINT_PAGE_RULES } from '../../asik-core/docCss'

export function AsikDocPreview({ html, emptyText = 'Belum ada dokumen untuk dipratinjau.' }) {
  if (!html) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white/50 dark:bg-white/5 px-4 py-10 text-center text-xs text-slate-500">
        {emptyText}
      </div>
    )
  }
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-950/60 overflow-hidden">
      <style>{`${PRINT_PURE_CSS}\n${PRINT_PAGE_RULES}`}</style>
      <div
        className="overflow-x-auto p-4 sm:p-6"
        style={{
          background: '#eef2f7',
          fontFamily: "'Times New Roman', Times, serif",
          fontSize: '10pt',
          color: '#000',
          lineHeight: 1.35,
        }}
      >
        <div
          className="mx-auto shadow-[0_10px_30px_rgba(15,23,42,0.18)] bg-white"
          style={{ width: 'min(100%, 210mm)', minWidth: 'min(100%, 640px)' }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  )
}

export default AsikDocPreview
