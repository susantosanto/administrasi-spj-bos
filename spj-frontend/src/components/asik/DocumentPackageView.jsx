// ASIK — Fase 13b: React renderer untuk DocumentPackage tunggal (additive; belum render app penuh).
// Merender kop (kopHtml), judul, nomor surat, penerima, items, terbilang, penandatangan, lampiran bukti fisik.
import React from 'react'

const esc = (s) => String(s ?? '')

function fmtRp(n) { return 'Rp ' + (Math.round(Number(n) || 0).toLocaleString('id-ID')) }

export function DocumentPackageView({ pkg, className = '' }) {
  if (!pkg) return null
  const s = pkg.signers || {}
  const items = Array.isArray(pkg.items) ? pkg.items : []
  const evidence = Array.isArray(pkg.evidence) ? pkg.evidence : []
  return (
    <section
      className={`asik-doc ${className}`}
      data-doc-type={pkg.docType}
      data-template-id={pkg.templateId || ''}
      data-paper={pkg.paperSize}
      data-orientation={pkg.orientation}
      data-print-mode={pkg.printMode || ''}
      style={{ fontFamily: 'inherit' }}
    >
      {/* Kop surat (HTML dari asik-core buildKopHtml) */}
      <div className="asik-kop" dangerouslySetInnerHTML={{ __html: pkg.kopHtml || '' }} />

      <h1 className="asik-title" style={{ textAlign: 'center', textTransform: 'uppercase', margin: '8px 0' }}>{esc(pkg.title)}</h1>
      {pkg.nomorSurat ? <p className="asik-nomor" style={{ textAlign: 'center' }}>Nomor: {esc(pkg.nomorSurat)}</p> : null}

      {Array.isArray(pkg.penerima) && pkg.penerima.length > 0 ? (
        <div className="asik-penerima">
          {pkg.penerima.map((p, i) => <div key={i}>{esc(typeof p === 'string' ? p : (p?.nama ?? JSON.stringify(p)))}</div>)}
        </div>
      ) : null}

      {items.length > 0 ? (
        <table className="asik-items" style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
          <thead><tr><th style={{ border: '1px solid #000' }}>Uraian</th><th style={{ border: '1px solid #000' }}>Vol</th><th style={{ border: '1px solid #000' }}>Satuan</th><th style={{ border: '1px solid #000' }}>Harga</th></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}>
                <td style={{ border: '1px solid #000' }}>{esc(it?.nama)}</td>
                <td style={{ border: '1px solid #000', textAlign: 'center' }}>{esc(it?.vol)}</td>
                <td style={{ border: '1px solid #000', textAlign: 'center' }}>{esc(it?.satuan)}</td>
                <td style={{ border: '1px solid #000', textAlign: 'right' }}>{fmtRp(it?.harga)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {pkg.terbilang ? <p className="asik-terbilang"><em>Terbilang: {esc(pkg.terbilang)}</em></p> : null}
      {pkg.jumlah !== undefined ? <p className="asik-jumlah">Jumlah: <strong>{fmtRp(pkg.jumlah)}</strong></p> : null}

      <div className="asik-signers" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
        <div className="asik-menyetujui" style={{ textAlign: 'center' }}>
          <div>{esc(s.menyetujui || 'Bendahara')}</div><div><strong>{esc(s.bendahara?.nama)}</strong></div><div>NIP. {esc(s.bendahara?.nip)}</div>
        </div>
        <div className="asik-mengetahui" style={{ textAlign: 'center' }}>
          <div>{esc(s.mengetahui || 'Kepala Sekolah')}</div><div><strong>{esc(s.kepsek?.nama)}</strong></div><div>NIP. {esc(s.kepsek?.nip)}</div>
        </div>
      </div>

      {/* Bukti fisik */}
      {evidence.length > 0 ? (
        <section className="asik-bukti-fisik">
          <h2>Bukti Fisik</h2>
          <ul>{evidence.map(ev => <li key={ev.id} data-status={ev.status}>{esc(ev.title)} {ev.noBukti ? `(${esc(ev.noBukti)})` : ''} — {esc(ev.status)}</li>)}</ul>
        </section>
      ) : null}
      {pkg.kelengkapan ? <p className="asik-kelengkapan" data-lengkap={pkg.kelengkapan.lengkap}>Kelengkapan: {pkg.kelengkapan.ada}/{pkg.kelengkapan.total}{pkg.kelengkapan.kurang?.length ? ` (kurang: ${pkg.kelengkapan.kurang.join(', ')})` : ''}</p> : null}
      {Array.isArray(pkg.lampiran) && pkg.lampiran.length > 0 ? <section className="asik-lampiran"><h2>Lampiran</h2><div>{pkg.lampiran.length} lampiran</div></section> : null}
    </section>
  )
}

export default DocumentPackageView
