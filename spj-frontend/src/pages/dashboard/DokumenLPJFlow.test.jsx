// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import DetailDokumenLpj from '../../components/dokumen/DetailDokumenLpj'

vi.mock('../../components/dokumen/DetailDokumenLpjBody', () => ({
  default: ({ viewMode, setViewMode }) => (
    <div>
      {viewMode === 'form' ? (
        <>
          <div>Form dokumen</div>
          <button onClick={() => setViewMode('preview')}>Lanjut ke pratinjau</button>
        </>
      ) : <div>Panel pratinjau dan cetak</div>}
    </div>
  ),
}))

describe('alur slide Dokumen LPJ', () => {
  afterEach(() => cleanup())

  it('berpindah dari pengisian ke pratinjau dan kembali tanpa menutup detail', () => {
    const setViewMode = vi.fn()
    const props = {
      card: { id: 'honor', nama: 'Honorarium', deskripsi: 'Dokumen honor', icon: 'payments' },
      selectedSub: { id: 'guru', label: 'Guru', templateId: 'honor_guru' },
      viewMode: 'form',
      setViewMode,
      layout: 'side',
      centralizedPrint: true,
      tampilkanFooter: true,
    }
    const { rerender } = render(<DetailDokumenLpj {...props} />)

    expect(screen.getByText('Form dokumen')).toBeTruthy()
    expect(screen.queryByText('Panel pratinjau dan cetak')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut ke pratinjau' }))
    expect(setViewMode).toHaveBeenCalledWith('preview')

    rerender(<DetailDokumenLpj {...props} viewMode="preview" />)
    expect(screen.getByText('Panel pratinjau dan cetak')).toBeTruthy()
    expect(screen.queryByText('Form dokumen')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Kembali ke pengisian' }))
    expect(setViewMode).toHaveBeenLastCalledWith('form')
  })

  it('tidak menampilkan footer pengisian pada slide pratinjau', () => {
    render(
      <DetailDokumenLpj
        card={{ id: 'honor', nama: 'Honorarium', deskripsi: '', icon: 'payments' }}
        selectedSub={{ id: 'guru', label: 'Guru', templateId: 'honor_guru' }}
        viewMode="preview"
        setViewMode={vi.fn()}
        layout="side"
        centralizedPrint
        tampilkanFooter
      />,
    )

    expect(screen.queryByText('Kembali ke Daftar')).toBeNull()
    expect(screen.getByText('Kembali ke pengisian')).toBeTruthy()
  })
})
