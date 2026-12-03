import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  // Fase 8 kunci AI server-side (dev): baca kunci SERVER (tanpa VITE_) dari env/.env; JANGAN expose ke klien.
  const env = loadEnv(mode, process.cwd(), '')
  const serverKey = (name) => process.env[name] || env[name] || ''
  return {
  plugins: [react()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Pisahkan pustaka berat ke chunk tersendiri agar main bundle ramping
        // dan halaman yang tak memakai PDF/Excel tak memuatnya di awal.
        manualChunks: {
          'pdfjs': ['pdfjs-dist/build/pdf'],
          'xlsx-vendor': ['xlsx'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    // ── Proxy AI + KUNCI SERVER-SIDE (Fase 8; atasi CORS + jangan kunci di klien) ──
    proxy: {
      // Google Gemini API (kunci via ?key= server)
      '/api/gemini': {
        target: 'https://generativelanguage.googleapis.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/gemini/, '/v1beta'),
        configure: (proxy) => proxy.on('proxyReq', (proxyReq) => {
          const k = serverKey('GEMINI_API_KEY')
          if (k) proxyReq.path = proxyReq.path + (proxyReq.path.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(k)
        }),
      },
      // Groq API (OpenAI-compatible; Bearer server)
      '/api/groq': {
        target: 'https://api.groq.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/groq/, '/openai/v1'),
        configure: (proxy) => proxy.on('proxyReq', (proxyReq) => { const k = serverKey('GROQ_API_KEY'); if (k) proxyReq.setHeader('authorization', 'Bearer ' + k) }),
      },
      // Cerebras API (OpenAI-compatible; Bearer server)
      '/api/cerebras': {
        target: 'https://api.cerebras.ai',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/cerebras/, '/v1'),
        configure: (proxy) => proxy.on('proxyReq', (proxyReq) => { const k = serverKey('CEREBRAS_API_KEY'); if (k) proxyReq.setHeader('authorization', 'Bearer ' + k) }),
      },
    },
  },
  }
})
