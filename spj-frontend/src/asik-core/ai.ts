// ASIK — Fase 4: kunci AI server-side + fitur AI tetap (additive)
// Kunci AI TIDAK di frontend, TIDAK di appState, TIDAK di sync/backup. Proxy `/api/*`.
export const AI_PROVIDERS = ['gemini', 'groq', 'cerebras', 'puter', 'openai', 'anthropic'] as const
export type AiProvider = (typeof AI_PROVIDERS)[number]

export interface AiConfigPublic {
  mode: 'offline' | 'auto' | string
  provider?: AiProvider | string
  keyServerSide: true           // selalu; kunci di server
  endpoint: string              // `/api/<provider>` proxy
  featureEnabled: boolean       // fitur AI tetap
}

// Endpoint proxy per provider (mirror vite proxy + my-app + Vercel `api/[...path].js`; produksi server-side key)
export function aiProxyEndpoint(provider: string): string { return `/api/${provider}` }

export function publicAiConfig(provider: string = 'gemini', mode: 'offline' | 'auto' = 'offline', featureEnabled = true): AiConfigPublic {
  return { mode, provider, keyServerSide: true, endpoint: aiProxyEndpoint(provider), featureEnabled }
}

// Kunci AI key names yang TIDAK boleh muncul di payload klien/sync/backup
export const AI_SECRET_KEYS = /api[-_]?key|apikey|token|secret|password|credential|GEMINI_API_KEY|GROQ_API_KEY|CEREBRAS_API_KEY|PUTER.*KEY/i
export function stripAiKeys<T>(obj: T): T {
  const seen = new WeakSet<object>()
  const walk = (v: any): any => {
    if (!v || typeof v !== 'object') return v
    if (seen.has(v)) return undefined; seen.add(v)
    if (Array.isArray(v)) return v.map(walk)
    const out: Record<string, unknown> = {}
    for (const [k, val] of Object.entries(v)) { if (AI_SECRET_KEYS.test(k)) continue; out[k] = walk(val) }
    return out
  }
  return walk(obj)
}

// Pastikan request ke AI tidak membawa kunci di body; kunci disisipkan server
export function safeAiPayload(payload: Record<string, unknown>): Record<string, unknown> { return stripAiKeys(payload) }
