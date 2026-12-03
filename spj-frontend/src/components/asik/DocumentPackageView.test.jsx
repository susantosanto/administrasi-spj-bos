import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import DocumentPackageView from './DocumentPackageView'
import { buildDocumentPackage, makeEvidence } from '../../asik-core/index'

describe('Fase 13b DocumentPackageView (React render)', () => {
  const school = { sekolah: 'SD CONTOH', instansi: 'DINAS PENDIDIKAN', alamat: 'Jl. X', kepsekNama: 'K', bendaharaNama: 'B', bendaharaNip: '1' }
  it('render kop + judul + items + terbilang + signers + bukti fisik', () => {
    const pkg = buildDocumentPackage({
      docType: 'kwitansi', title: 'KUITANSI', school, paperSize: 'F4', jumlah: 1000000,
      items: [{ nama: 'ATK', vol: 1, satuan: 'paket', harga: 1000000 }],
      evidence: [makeEvidence({ id: 'e1', kind: 'kwitansi', title: 'Kwitansi asli', status: 'ada', noBukti: 'BNU1' })],
      requiredKinds: ['kwitansi'], nomorSurat: '400/1',
    })
    const html = renderToString(<DocumentPackageView pkg={pkg} />)
    expect(html).toContain('SD CONTOH'); expect(html).toContain('KUITANSI'); expect(html).toContain('Nomor:'); expect(html).toContain('400/1')
    expect(html).toContain('ATK'); expect(html).toContain('Satu Juta Rupiah'); expect(html).toContain('Rp 1.000.000')
    expect(html).toContain('Bendahara'); expect(html).toContain('Kepala Sekolah'); expect(html).toContain('Bukti Fisik'); expect(html).toContain('Kwitansi asli'); expect(html).toContain('data-paper="F4"')
    expect(html).toContain('kop-school'); expect(html).toContain('Kelengkapan')
  })
  it('null-safe', () => { expect(renderToString(<DocumentPackageView pkg={null} />)).toBe('') })
})
