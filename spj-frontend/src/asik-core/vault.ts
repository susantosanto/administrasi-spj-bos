// ASIK — Fase 4: Brankas AES-256-GCM + PBKDF2-SHA256 (mirror spjjf security-vault; additive, Web Crypto)
// Kunci tidak disimpan; hanya meta (SEC_META_KEY). Ciphertext tidak bocor.
import { SEC_META_KEY, type AsikAppStateV1 } from './schema'
import { sanitizeState } from './sanitize'

export const VAULT_APP = 'ASIK' as const
export const VAULT_ALG = 'AES-256-GCM' as const
export const PBKDF2_HASH = 'SHA-256' as const
export const PBKDF2_ITERATIONS = 150000
export const SALT_BYTES = 16
export const IV_BYTES = 12
export const DEK_BYTES = 32

export const b64enc = (b: Uint8Array): string => (typeof btoa === 'function' ? btoa(String.fromCharCode(...b)) : Buffer.from(b).toString('base64'))
export const b64dec = (s: string): Uint8Array => (typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(s, 'base64')))
const rand = (n: number): Uint8Array => globalThis.crypto.getRandomValues(new Uint8Array(n))
const subtle = (): SubtleCrypto => {
  const s = globalThis.crypto?.subtle
  if (!s) throw new Error('Web Crypto tidak tersedia (butuh secure context / localhost; file:// diblokir)')
  return s
}

export function isSecureCryptoAvailable(): boolean {
  return !!(globalThis.crypto && globalThis.crypto.subtle && typeof TextEncoder === 'function' && typeof TextDecoder === 'function')
}

// KEK = PBKDF2-SHA256(secret, salt, iterations) → AES-GCM-256
export async function deriveKek(secretStr: string, saltBytes: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(secretStr)
  const baseKey = await subtle().importKey('raw', enc as BufferSource, 'PBKDF2', false, ['deriveKey'])
  return subtle().deriveKey({ name: 'PBKDF2', salt: saltBytes as BufferSource, iterations, hash: PBKDF2_HASH }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export function generateDek(): Uint8Array { return rand(DEK_BYTES) }

export interface WrappedDek { salt: string; iv: string; ct: string }

// Bungkus DEK dengan KEK (AES-GCM); output base64
export async function wrapRawDek(rawDekBytes: Uint8Array, secretStr: string, iterations = PBKDF2_ITERATIONS): Promise<WrappedDek> {
  const salt = rand(SALT_BYTES); const iv = rand(IV_BYTES)
  const kek = await deriveKek(secretStr, salt, iterations)
  const ctBuf = await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, kek, rawDekBytes as BufferSource)
  return { salt: b64enc(salt), iv: b64enc(iv), ct: b64enc(new Uint8Array(ctBuf)) }
}

export async function unwrapRawDek(wrapObj: WrappedDek, secretStr: string, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  if (!wrapObj?.salt || !wrapObj?.iv || !wrapObj?.ct) throw new Error('Objek wrap DEK tidak valid')
  const salt = b64dec(wrapObj.salt); const iv = b64dec(wrapObj.iv); const ct = b64dec(wrapObj.ct)
  const kek = await deriveKek(secretStr, salt, iterations)
  const plain = await subtle().decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, kek, ct as BufferSource)
  return subtle().importKey('raw', plain as BufferSource, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

// ---- Enkripsi string/state dengan kunci AES-GCM ----
export interface EncPart { iv: string; ct: string }
export async function encryptStringWithKey(plain: string, key: CryptoKey): Promise<EncPart> {
  const iv = rand(IV_BYTES); const plainBytes = new TextEncoder().encode(plain)
  const ctBuf = await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, plainBytes as BufferSource)
  return { iv: b64enc(iv), ct: b64enc(new Uint8Array(ctBuf)) }
}
export async function decryptStringWithKey(ivB64: string, ctB64: string, key: CryptoKey): Promise<string> {
  const iv = b64dec(ivB64); const ct = b64dec(ctB64)
  const plain = await subtle().decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ct as BufferSource)
  return new TextDecoder().decode(plain)
}

export interface EncryptedEnvelope { __encrypted: true; v: 1; alg: typeof VAULT_ALG; iv: string; ct: string }

export async function encryptState(state: unknown, key: CryptoKey): Promise<EncryptedEnvelope> {
  const enc = await encryptStringWithKey(JSON.stringify(state), key)
  return { __encrypted: true, v: 1, alg: VAULT_ALG, iv: enc.iv, ct: enc.ct }
}
export async function decryptState(env: EncryptedEnvelope, key: CryptoKey): Promise<AsikAppStateV1> {
  if (!env?.__encrypted) throw new Error('Bukan envelope terenkripsi')
  const json = await decryptStringWithKey(env.iv, env.ct, key)
  return sanitizeState(JSON.parse(json))
}

// ---- Meta brankas (SEC_META_KEY; tidak berisi kunci) ----
export interface VaultMeta {
  enabled: boolean
  iterations: number
  salt?: string           // salt KEK
  wrappedDek?: WrappedDek
  autoLockMinutes?: number
  createdAt?: string
  // TIDAK pernah menyimpan password/DEK mentah
}
export const SEC_META_KEY_NAME = SEC_META_KEY

// ---- Backup vault `__spjVaultBackup` ----
export interface VaultBackupFile {
  __spjVaultBackup: true
  app: string
  v: 1
  iter: number
  salt: string
  iv: string
  ct: string
  exportedAt: string
}
export async function exportVaultBackup(state: unknown, secret: string, appName: string = VAULT_APP, iterations = PBKDF2_ITERATIONS): Promise<VaultBackupFile> {
  const salt = rand(SALT_BYTES)
  const kek = await deriveKek(secret, salt, iterations)
  const inner = JSON.stringify({ app: appName, version: 1, exportedAt: new Date().toISOString(), data: state })
  const enc = await encryptStringWithKey(inner, kek)
  return { __spjVaultBackup: true, app: `${appName} VAULT`, v: 1, iter: iterations, salt: b64enc(salt), iv: enc.iv, ct: enc.ct, exportedAt: new Date().toISOString() }
}
export async function importVaultBackup(file: VaultBackupFile, secret: string): Promise<AsikAppStateV1> {
  if (!file?.__spjVaultBackup || !file.salt || !file.iv || !file.ct) throw new Error('Struktur file bukan vault backup')
  const kek = await deriveKek(secret, b64dec(file.salt), file.iter || PBKDF2_ITERATIONS)
  const innerJson = await decryptStringWithKey(file.iv, file.ct, kek)
  const inner = JSON.parse(innerJson)
  return sanitizeState(inner.data ?? inner)
}

// ---- Guard: tidak ada secret di payload sync/backup ----
const SENSITIVE_KEY = /pass(word)?|secret|token|api[-_]?key|credential|kredensial|pin$/i
export function scrubSensitive(value: unknown, depth = 0): unknown {
  if (depth > 6) return undefined
  if (Array.isArray(value)) return value.slice(0, 500).map(v => scrubSensitive(v, depth + 1))
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY.test(k)) continue
      const clean = scrubSensitive(v, depth + 1)
      if (clean !== undefined) out[k] = clean
    }
    return out
  }
  if (typeof value === 'function' || typeof value === 'symbol') return undefined
  return value
}
