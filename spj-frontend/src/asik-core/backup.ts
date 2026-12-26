// ASIK — Fase 4: backup version:4 (+ restore; read-only; vault-aware; non-destructive)
import { sanitizeState } from './sanitize'
import { migrateBackupV4 } from './migrate'
import { type AsikAppStateV1 } from './schema'
import { type VaultBackupFile } from './vault'

export const BACKUP_VERSION = 4 as const
export const BACKUP_APP = 'ASIK' as const

export interface BackupV4 {
  app: typeof BACKUP_APP | string
  version: typeof BACKUP_VERSION
  backupVersion?: number
  schemaVersion?: number
  exportedAt: string
  data: AsikAppStateV1
}

export function exportBackupV4(state: AsikAppStateV1, appName: string = BACKUP_APP): BackupV4 {
  const clean = sanitizeState(state)
  return { app: appName, version: BACKUP_VERSION, backupVersion: BACKUP_VERSION, schemaVersion: clean.version, exportedAt: new Date().toISOString(), data: clean }
}

export type ImportedBackup =
  | { kind: 'plain'; state: AsikAppStateV1 }
  | { kind: 'vault'; file: VaultBackupFile }   // perlu secret → importVaultBackup
  | { kind: 'unknown' }

export function parseBackup(json: string): ImportedBackup {
  try {
    const raw = JSON.parse(json)
    if (raw && raw.__spjVaultBackup === true && raw.salt && raw.iv && raw.ct) return { kind: 'vault', file: raw }
    // encrypted appState `__encrypted` → tidak bisa restore plaintext di sini
    const candidate = raw && raw.data ? raw.data : raw
    if (!candidate || typeof candidate !== 'object' || (!('school' in candidate) && !Array.isArray((candidate as any).transactions) && !Array.isArray((candidate as any).meetings) && !Array.isArray((candidate as any).drafts))) return { kind: 'unknown' }
    return { kind: 'plain', state: migrateBackupV4(raw) }
  } catch { return { kind: 'unknown' } }
}
