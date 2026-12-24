# Design System: ASIK (LPJ BOS/BOSP)

> Sumber kebenaran: kode nyata (`tailwind.config.js`, `src/index.css`, `index.html`).
> File ini menggantikan hasil ekspor CORETAX/brandmd (Plus Jakarta Sans + Montserrat) yang tidak dipakai aplikasi.

## 1. Visual Theme & Atmosphere

**Visual character:** Premium Blue — cerah, ringkas, profesional.

**Density:** Moderate. Kartu dashboard padat tapi terbaca.

**Shape language:** Membulat ramah, radius dominan 12px (`rounded-xl`) & 16px (`rounded-2xl`).

**Depth:** Bayangan 3 level + glow biru lembut untuk aksen (`primary-sm/md/lg`).

## 2. Color Palette & Roles

- **Primary** `#004ac6` (hover `#003ea8`): CTA, link, state aktif — satu biru saja.
- **Navy** `#102A56`: panel gelap / judul penting.
- **Canvas** `#f8f9fb`: latar halaman (light).
- **Surface** `#ffffff` (light) / `#0d1424` (dark): kartu.
- **Success** `#059669`: state positif.
- **Text (dark, peran):** heading `#f8fafc` → body `#e2e8f0` → caption `#cbd5e1` → faint `#94a3b8` (semua AAA di atas `#0d1424`).
- **Dark background** `#070c18` (halaman) / `#0d1424` (surface) — navy solid, tanpa slate abu.

Token teks tersedia di CSS sebagai `--color-text-heading/body/caption/faint` (dan alias lama `--color-text-high/muted/low`).

## 3. Typography Rules

**Body:** Inter — 400/500/600/700.
**Display:** Hanken Grotesk — 500/600/700/800.

**All detected fonts:** Inter, Hanken Grotesk, Material Symbols Outlined (ikon).

**Type scale (aktual):** label 12–14px, body 14–16px, headline 20–32px.

**Weights in use:** 400, 500, 600, 700, 800.

## 4. Component Stylings

### Buttons
- Radius 12px, min height 44px (target sentuh).
- Aksen: `bg-primary text-white`; sekunder: border + teks primer.

### Cards
- Radius 16px, `glass-surface`, hairline `rgba(255,255,255,0.08)` di dark.

### Inputs
- Radius 12px, kontras AA (muted light `#64748b` hanya untuk teks sekunder).

### Icons
- Satu sistem: Material Symbols Outlined — 18px inline, 20px nav, 24px feature.

## 5. Layout Principles

**Spacing scale:** 8px grid (`gap-2` 8px, `gap-4` 16px, `p-6` 24px, `p-8` 32px).

**Border radii:** 8px, 12px, 16px, 24px, 50%.

**Breakpoint:** desktop 900px (sidebar rail 76px ↔ 232px, Topbar 76px).

## 6. Guidelines

### Do
- Use 8px grid for all spacing
- Use `#004ac6` for primary actions and CTAs
- Use Inter as the primary typeface, Hanken Grotesk for display

### Don't
- Don't introduce colors outside the palette above
- Don't mix fonts beyond Inter and Hanken Grotesk
- Don't add a second icon library (Material Symbols saja)
- Don't use border-radius values outside: 8px, 12px, 16px, 24px, 50%
