import { describe, it, expect } from 'vitest'
import { buildKwitansiDocHtml, getSpjSignersAndDates, fmtRp, fmtNip, fmtDateId, fmtHariId, type Transaction, type School } from './index'

const school: School = { sekolah:'SD CONTOH', instansi:'DINAS', alamat:'Jl X', kepsekNama:'KS', bendaharaNama:'BEND', kecamatan:'KEC', alamatSurat:'KEC', tahun:'2026' }
const tx = { id:'t', noBukti:'BNU1', noKwitansi:'KW1', bulanKey:'2026-08', tanggal:'2026-08-24', tglKwitansi:'2026-08-24', rekening:'5.1.02.01.01.0001', program:'03.03.06.', uraian:'Beli bahan', sumberDana:'Bantuan Operasional Sekolah (BOS)', items:[{nama:'x',vol:1,satuan:'',harga:1000000}], taxes:[], biayaKirim:0, vendorId:'v1' } as Transaction

describe('GASS port spjjf spj-docs Kwitansi BOSP', () => {
  it('formatters', () => { expect(fmtRp(1000000)).toBe('Rp 1.000.000'); expect(fmtNip('-')).toBe('-'); expect(fmtNip('123')).toBe('123'); expect(fmtDateId('2026-08-24')).toBe('24 Agustus 2026'); expect(fmtHariId('2026-08-24')).toBe('Senin') })
  it('getSpjSignersAndDates', () => { const s = getSpjSignersAndDates(tx, school, { id:'v1', nama:'VENDOR' }, []); expect(s.grandTotal).toBe(1000000); expect(s.ks.nama).toBe('KS'); expect(s.bend.nama).toBe('BEND'); expect(s.kecSurat).toBe('KEC'); expect(s.tglKw).toBe('2026-08-24') })
  it('buildKwitansiDocHtml', () => {
    const html = buildKwitansiDocHtml(tx, school, { id:'v1', nama:'VENDOR', pimpinan:'P', jabatan:'Direktur' }, [])
    expect(html).toContain('KUITANSI BOSP'); expect(html).toContain('Sudah Terima dari'); expect(html).toContain('Bendahara SD CONTOH'); expect(html).toContain('Satu Juta Rupiah'); expect(html).toContain('Rp 1.000.000'); expect(html).toContain('Lunas Dibayar'); expect(html).toContain('Yang Menerima'); expect(html).toContain('Mengetahui'); expect(html).toContain('kop-school'); expect(html).toContain('VENDOR')
  })
})

it('buildModelA2DocHtml', async () => {
  const { buildModelA2DocHtml } = await import('./index')
  const html = buildModelA2DocHtml(tx, school, { id:'v1', nama:'VENDOR', pimpinan:'P' }, [])
  expect(html).toContain('MODEL A2'); expect(html).toContain('TANDA BUKTI PENGELUARAN'); expect(html).toContain('KETERANGAN'); expect(html).toContain('Total Bruto'); expect(html).toContain('Diterima Penyedia'); expect(html).toContain('Satu Juta Rupiah'); expect(html).toContain('Mengetahui')
})
