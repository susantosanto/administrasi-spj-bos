/**
 * DetailDokumenLpjBody — isi panel dokumen LPJ (form + preview / info / coming soon).
 *
 * layout='side' di halaman LPJ: form dan pratinjau berada di slide terpisah.
 * layout='stack' di sidebar BKU: form dan pratinjau tetap ditampilkan bersama.
 */
import DokumenFormPreview from '../templates/DokumenFormPreview'
import PanelPreviewDocument from '../templates/PanelPreviewDocument'

export default function DetailDokumenLpjBody({
  card,
  selectedSub,
  onSubChange,
  formData,
  setFormData,
  sppdData,
  setSppdData,
  viewMode,
  setViewMode,
  formTab,
  setFormTab,
  previewTab,
  setPreviewTab,
  onClose,
  onCek,
  onCetak,
  onAutoFill,
  previewDocs = [],
  pelanggaran = [],
  getTemplateConfig,
  layout = 'side',
  gate = null,
  varianForm = 'lama',
  bkuInfo = null,
  blokTambahan = null,
  blokDokumentasi = null,
  fotoDocs = [],
  onSorot = null,
  isSpecial = false,
  centralizedPrint = false,
  onCetakTerpilih = null,
  printSnapshot = null,
}) {
  const previewOnly = layout === 'side' && viewMode === 'preview'

  const TAB_LOMBA = [
    { id: 'undangan', label: 'Undangan', icon: 'mail_outline' },
    { id: 'surat_tugas', label: 'Surat Tugas', icon: 'badge' },
    { id: 'daftar_hadir', label: 'Daftar Hadir', icon: 'groups' },
    { id: 'proposal', label: 'Proposal', icon: 'lock', khusus: true, terkunci: true },
  ]
  const panelHeaderLomba = card?.id === 'lomba_workshop'
    ? ({ tabAktif, onPilih }) => (
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide" role="tablist" aria-label="Tab dokumen kegiatan">
          {TAB_LOMBA.map((t) => {
            const kunci = !!t.terkunci
            const aktif = tabAktif === t.id && !kunci
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={aktif}
                aria-disabled={kunci || undefined}
                title={kunci ? 'Proposal masih dalam pengembangan' : undefined}
                onClick={() => { if (!kunci) onPilih(t.id) }}
                disabled={kunci}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  kunci
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-white/5 dark:text-slate-500'
                    : aktif ? 'bg-primary text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{t.icon}</span>
                {t.label}
                {t.khusus && (
                  <span className={`ml-0.5 px-1 py-px rounded text-[8px] font-bold tracking-wide ${
                    kunci ? 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                    : aktif ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'
                  }`}>{kunci ? 'SEGERA' : 'KONSEP'}</span>
                )}
              </button>
            )
          })}
        </div>
      )
    : null

  const renderPreview = ({ showContinue = false } = {}) => (
    <>
      {gate && !gate.lengkap && (
        <div className="print:hidden mb-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 flex items-start gap-2">
          <span className="material-symbols-outlined text-slate-400 text-base">info</span>
          <span>
            <span className="font-semibold text-slate-700">{gate.kurang.length} field wajib belum terisi</span>
            {onSorot && pelanggaran.length > 0 ? (
              <span className="flex flex-wrap gap-1.5 mt-1.5">
                {pelanggaran.map((p, i) => (
                  <button
                    key={`${p.fieldId || 'f'}-${i}`}
                    onClick={() => onSorot(p)}
                    className="px-2 py-0.5 rounded-full bg-white border border-slate-300 text-slate-700 hover:border-blue-400 hover:text-blue-700 transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </span>
            ) : gate.kurang.length > 0 ? `: ${gate.kurang.map((k) => k.label).join(', ')}` : ''}
            {' — dokumen tetap bisa dilihat.'}
          </span>
        </div>
      )}
      {!previewOnly && layout === 'stack' && (
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Panel Preview Document</h2>
      )}
      <PanelPreviewDocument
        title={`${previewOnly ? 'Pratinjau' : 'Panel Preview Document'} — ${card?.nama || ''}${selectedSub?.label ? ` — ${selectedSub.label}` : ''}`}
        docs={[...previewDocs, ...fotoDocs]}
        centralizedPrint={centralizedPrint}
        status={{ perlu: pelanggaran.length, violations: pelanggaran }}
        onCek={onCek}
        onCetak={onCetakTerpilih || onCetak}
        printSnapshot={printSnapshot}
        panelHeader={panelHeaderLomba}
        showContinue={showContinue}
        continueLabel="Lanjut ke pratinjau"
        printLabel="Cetak dokumen terpilih"
        onContinue={() => setViewMode?.('preview')}
      />
    </>
  )

  if (previewOnly) {
    return (
      <div className="space-y-4">
        <aside id="seksi-cetak" aria-label="Pratinjau dan pilihan cetak" className="min-w-0">
          {renderPreview()}
        </aside>
      </div>
    )
  }

  const gridClass = layout === 'stack'
    ? 'grid gap-4 grid-cols-1 items-start'
    : 'grid gap-4 grid-cols-1 items-start'

  return (
    <div className="space-y-4">
      <div className={gridClass}>
        <section aria-label="Zona A — Form dokumen">
          <DokumenFormPreview
            card={card}
            selectedSub={selectedSub}
            onSubChange={onSubChange}
            formData={formData}
            setFormData={setFormData}
            sppdData={sppdData}
            setSppdData={setSppdData}
            viewMode={viewMode}
            setViewMode={setViewMode}
            formTab={formTab}
            setFormTab={setFormTab}
            previewTab={previewTab}
            setPreviewTab={setPreviewTab}
            onClose={onClose}
            varianForm={varianForm}
            bkuInfo={bkuInfo}
            centralizedPrint={centralizedPrint}
          />
        </section>

        {blokTambahan}
        {blokDokumentasi}

        {layout === 'stack' && (
          <aside id="seksi-cetak" aria-label="Zona C — Panel Preview Document" className="scroll-mt-24 print:hidden min-w-0 self-start">
            {renderPreview()}
          </aside>
        )}
      </div>

      {layout === 'side' && (
        <section aria-label="Lanjut ke pratinjau dokumen" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary/5 p-4">
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Data sudah siap diperiksa?</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Lanjutkan untuk melihat dokumen, memilih lembar cetak, dan mencetak.</p>
          </div>
          <button
            type="button"
            onClick={() => setViewMode?.('preview')}
            disabled={pelanggaran.length > 0}
            title={pelanggaran.length > 0 ? 'Lengkapi field wajib sebelum melanjutkan' : 'Lanjut ke pratinjau dokumen'}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">visibility</span>
            Lanjut ke pratinjau
          </button>
        </section>
      )}
    </div>
  )
}
