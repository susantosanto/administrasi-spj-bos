// ASIK — Fase 1a: fiscalWorkspaces (createEmpty/saveCurrent/switchFiscal; port spjjf; PURE non-destructive)
import { type AsikAppStateV1, type FiscalWorkspace } from './schema'
import { getDefaultRkas12 } from './sanitize'
import { BOSP_12_KOMPONEN_MASTER } from './bosp12'

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null))

export function createEmptyFiscalWorkspace(yearStr: string, customTitle = '', customStatus = 'Draf', customSubtitle = ''): FiscalWorkspace {
  const yr = String(yearStr || '2027').trim(); const n = Number(yr) >= 2027
  return {
    year: yr,
    title: customTitle || (n ? `Kertas Kerja BOSP Reguler ${yr}` : `RKAS BOSP Reguler ${yr}`),
    statusBadge: customStatus || (n ? 'Draf' : 'Sudah Disahkan'),
    subtitle: customSubtitle || (n ? `Ajukan pengesahan sebelum 31 Des ${yr}` : `Ver. Pergeseran - ${yr}`),
    activeMonth: 'all', drafts: [], bkuLedger: [], transactions: [], meetings: [], honorPeriods: [], tukangPeriods: [], ekskulPeriods: [], kuotaPeriods: [], transporItems: [],
    rkas12: { ...getDefaultRkas12(), tahun: yr, sourceLabel: `Kertas Kerja RKAS TA ${yr}`, tglDok: `${yr}-01-15`, items: BOSP_12_KOMPONEN_MASTER.map(k => ({ kode: k.kode, uraian: k.uraian, operasi: k.defaultOp, modal: k.defaultMod, rincian: k.rincian })) },
  }
}

export function buildWorkspaceSnapshotFromCurrent(state: AsikAppStateV1, yearStr: string, existingMeta: Partial<FiscalWorkspace> | null = null): FiscalWorkspace {
  const yr = String(yearStr || (state.school?.tahun as string) || '2026').trim(); const is2026 = yr === '2026'; const n = Number(yr) >= 2027
  return {
    year: yr,
    title: (existingMeta?.title as string) || (n ? `Kertas Kerja BOSP Reguler ${yr}` : `RKAS BOSP Reguler ${yr}`),
    statusBadge: (existingMeta?.statusBadge as string) || (n ? 'Draf' : 'Sudah Disahkan'),
    subtitle: (existingMeta?.subtitle as string) || (is2026 ? 'Ver. Pergeseran - 22 Sep 2026' : (n ? `Ajukan pengesahan sebelum 31 Des ${yr}` : `Ver. Pergeseran - 14 Sep ${yr}`)),
    activeMonth: (state.activeMonth as string) || 'all',
    drafts: clone(state.drafts || []), bkuLedger: clone(state.bkuLedger || []), transactions: clone(state.transactions || []), meetings: clone(state.meetings || []),
    honorPeriods: clone(state.honorPeriods || []), tukangPeriods: clone(state.tukangPeriods || []), ekskulPeriods: clone(state.ekskulPeriods || []), kuotaPeriods: clone(state.kuotaPeriods || []), transporItems: clone(state.transporItems || []),
    pajakItems: clone(state.pajakItems || []), pajakConfig: clone(state.pajakConfig || {}), rkas12: clone(state.rkas12 || getDefaultRkas12()),
  }
}

// PURE: returns NEW state with `fiscalWorkspaces[curYear]` snapshot. (app saving side-effects di luar.)
export function saveCurrentToFiscalWorkspace(state: AsikAppStateV1): AsikAppStateV1 {
  const curYear = String((state.school?.tahun as string) || '2026').trim()
  const prevMeta = (state.fiscalWorkspaces?.[curYear] as FiscalWorkspace | undefined) || null
  return { ...state, fiscalWorkspaces: { ...(state.fiscalWorkspaces || {}), [curYear]: buildWorkspaceSnapshotFromCurrent(state, curYear, prevMeta) } }
}

// PURE: save current + load target year (or empty); school.tahun=yr; activeMonth + indices reset. Returns {state, ok}.
export function switchFiscalYearWorkspace(state: AsikAppStateV1, targetYear: string, silent = false): { state: AsikAppStateV1; ok: boolean } {
  const yr = String(targetYear || '').trim()
  if (!/^\d{4}$/.test(yr)) return { state, ok: false }
  void silent
  const saved = saveCurrentToFiscalWorkspace(state)
  const fiscalWorkspaces = { ...(saved.fiscalWorkspaces || {}) }
  if (!fiscalWorkspaces[yr]) fiscalWorkspaces[yr] = createEmptyFiscalWorkspace(yr)
  const ws = fiscalWorkspaces[yr] as FiscalWorkspace
  return {
    ok: true,
    state: {
      ...saved,
      school: { ...saved.school, tahun: yr },
      activeMonth: ws.activeMonth || 'all',
      drafts: clone(ws.drafts || []), bkuLedger: clone(ws.bkuLedger || []), transactions: clone(ws.transactions || []), meetings: clone(ws.meetings || []),
      honorPeriods: clone(ws.honorPeriods || []), tukangPeriods: clone(ws.tukangPeriods || []), ekskulPeriods: clone(ws.ekskulPeriods || []), kuotaPeriods: clone(ws.kuotaPeriods || []), transporItems: clone(ws.transporItems || []),
      pajakItems: clone((ws as any).pajakItems || []), pajakConfig: clone((ws as any).pajakConfig || saved.pajakConfig || {}),
      rkas12: { ...(clone((ws as any).rkas12 || createEmptyFiscalWorkspace(yr).rkas12) as object), tahun: yr },
      activeTxIndex: 0, activeMeetingIndex: 0, activeHonorPeriodIndex: 0, activeTukangPeriodIndex: 0, activeEkskulPeriodIndex: 0, activeKuotaPeriodIndex: 0, activeTransporIndex: 0,
      fiscalWorkspaces,
    },
  }
}
