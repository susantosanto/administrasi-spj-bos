import { describe, it, expect } from 'vitest'
import {
  deriveKek, generateDek, wrapRawDek, unwrapRawDek, encryptStringWithKey, decryptStringWithKey,
  encryptState, decryptState, exportVaultBackup, importVaultBackup, scrubSensitive, isSecureCryptoAvailable,
  PBKDF2_ITERATIONS, SALT_BYTES, IV_BYTES, DEK_BYTES, VAULT_ALG,
  exportBackupV4, parseBackup, BACKUP_VERSION, atomicPaths, stampDiskSaved, createHttpDiskSync, DB_ENDPOINT, SEC_META_ENDPOINT,
  publicAiConfig, stripAiKeys, safeAiPayload, aiProxyEndpoint, getDefaultState,
} from './index'

const subtleOK = isSecureCryptoAvailable()

describe('Fase 4 keamanan', () => {
  it('konstanta kripto', () => { expect(PBKDF2_ITERATIONS).toBe(150000); expect(SALT_BYTES).toBe(16); expect(IV_BYTES).toBe(12); expect(DEK_BYTES).toBe(32); expect(VAULT_ALG).toBe('AES-256-GCM') })

  it.skipIf(!subtleOK)('PBKDF2+AES-GCM: wrap/unwrap DEK + encrypt/decrypt roundtrip', async () => {
    const secret = 'password-uji-123'
    const dek = generateDek(); expect(dek.length).toBe(32)
    const wrapped = await wrapRawDek(dek, secret)
    expect(wrapped.salt && wrapped.iv && wrapped.ct).toBeTruthy()
    const key = await unwrapRawDek(wrapped, secret)
    const enc = await encryptStringWithKey('halo ASIK', key); const dec = await decryptStringWithKey(enc.iv, enc.ct, key)
    expect(dec).toBe('halo ASIK')
    // password salah → gagal
    await expect(unwrapRawDek(wrapped, 'salah')).rejects.toThrow()
  })

  it.skipIf(!subtleOK)('encryptState/decryptState + __encrypted envelope', async () => {
    const key = await unwrapRawDek(await wrapRawDek(generateDek(), 'x'), 'x')
    const st = getDefaultState(); st.school = { sekolah: 'SD RAHASIA' }
    const env = await encryptState(st, key)
    expect(env.__encrypted).toBe(true); expect(env.alg).toBe('AES-256-GCM'); expect(JSON.stringify(env)).not.toContain('SD RAHASIA')
    const back = await decryptState(env, key); expect(back.school.sekolah).toBe('SD RAHASIA')
  })

  it.skipIf(!subtleOK)('vault backup __spjVaultBackup export/import', async () => {
    const st = getDefaultState(); st.school = { sekolah: 'SD VAULT' }
    const file = await exportVaultBackup(st, 'brankas')
    expect(file.__spjVaultBackup).toBe(true); expect(file.app).toContain('VAULT'); expect(file.v).toBe(1); expect(file.iter).toBe(150000)
    expect(JSON.stringify(file)).not.toContain('SD VAULT')
    const back = await importVaultBackup(file, 'brankas'); expect(back.school.sekolah).toBe('SD VAULT')
    await expect(importVaultBackup(file, 'salah')).rejects.toThrow()
  })

  it('scrubSensitive', () => {
    const out: any = scrubSensitive({ password: 'x', apiKey: 'k', token: 't', secret: 's', nested: { kredensial: 'c', ok: 1 }, arr: [{ pin: '1', a: 2 }], fn: () => {} })
    expect(out.password).toBeUndefined(); expect(out.apiKey).toBeUndefined(); expect(out.token).toBeUndefined(); expect(out.secret).toBeUndefined()
    expect(out.nested.kredensial).toBeUndefined(); expect(out.nested.ok).toBe(1); expect(out.arr[0].pin).toBeUndefined(); expect(out.arr[0].a).toBe(2); expect(out.fn).toBeUndefined()
  })
})

describe('Fase 4 backup version:4', () => {
  it('export + parse read-only', () => {
    const st = getDefaultState(); st.school = { sekolah: 'SD B' }
    const b = exportBackupV4(st); expect(b.version).toBe(BACKUP_VERSION); expect(b.version).toBe(4); expect(b.app).toBe('ASIK'); expect(b.data.school.sekolah).toBe('SD B'); expect(b.schemaVersion).toBe(1)
    const p = parseBackup(JSON.stringify(b)); expect(p.kind).toBe('plain'); if (p.kind === 'plain') expect(p.state.school.sekolah).toBe('SD B')
  })
  it('vault file detect', () => { const p = parseBackup(JSON.stringify({ __spjVaultBackup: true, salt: 's', iv: 'i', ct: 'c' })); expect(p.kind).toBe('vault') })
  it('unknown', () => { expect(parseBackup('nope').kind).toBe('unknown'); expect(parseBackup('{}').kind).toBe('unknown') })
})

describe('Fase 4 disk sync + offline', () => {
  it('endpoints + atomic + _diskSavedAt', () => {
    expect(DB_ENDPOINT).toBe('/api/db'); expect(SEC_META_ENDPOINT).toBe('/api/sec-meta')
    const a = atomicPaths('x.json'); expect(a.tmpPath).toBe('x.json.tmp'); expect(a.backupPath).toBe('x.bak.json')
    expect(stampDiskSaved({ a: 1 }, 123)._diskSavedAt).toBe(123)
  })
  it('http disk sync with mock fetch', async () => {
    const calls: any[] = []
    const fetchMock = (async (url: string, init?: any) => { calls.push({ url, init }); return { ok: true, text: async () => (init?.method === 'POST' ? '' : '{"x":1}'), json: async () => ({ ok: true, bytes: 5 }), } }) as unknown as typeof fetch
    const d = createHttpDiskSync('', fetchMock)
    await d.save('{}'); expect(calls.some(c => c.url === DB_ENDPOINT && c.init?.method === 'POST')).toBe(true)
    await d.loadSecMeta(); expect(calls.some(c => c.url === SEC_META_ENDPOINT)).toBe(true)
  })
})

describe('Fase 4 kunci AI server-side + fitur AI tetap', () => {
  it('publicAiConfig keyServerSide + proxy + feature', () => { const c = publicAiConfig('gemini'); expect(c.keyServerSide).toBe(true); expect(c.endpoint).toBe('/api/gemini'); expect(c.featureEnabled).toBe(true); expect(aiProxyEndpoint('groq')).toBe('/api/groq') })
  it('stripAiKeys + safeAiPayload', () => {
    const p = safeAiPayload({ prompt: 'x', apiKey: 'K', api_key: 'K', token: 'T', nested: { GEMINI_API_KEY: 'G', ok: 1 } } as any)
    expect(JSON.stringify(p)).not.toContain('K'); expect(JSON.stringify(p)).not.toContain('T'); expect(JSON.stringify(p)).not.toContain('G'); expect((p as any).nested.ok).toBe(1); expect((p as any).prompt).toBe('x')
  })
})
