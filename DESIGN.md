# Design Direction: Arwani Store

## Identity & Purpose
Arwani Store (Arwani D'Gabriel Store) provides direct purchases for cellular data packages, card active periods (masa aktif), PLN electricity tokens, and digital vouchers in Indonesia. The interface connects directly to live supplier stock and ordering APIs.

## Audience
Indonesian consumers, resellers, and digital package buyers who value transparency, real-time stock availability, fast order fulfillment, and straightforward status tracking.

## Personality
Reliable, transparent, swift, and respectful. No artificial hype, no fake social proof, no invented claims.

## Dials
- **ENERGY**: 2 (Balanced. Direct and focused digital storefront)
- **RHYTHM**: 2 (Structured operator catalogs with clear live stock indicators)
- **MOTION**: 1 (Calm. Purposeful micro-interactions, modals, and tab switches without decorative animations)

## Color Palette
Desain referensi 27 Des 2026, diterapkan ke production 28 Des 2026 atas perintah Arwani: ruang lega kertas krem, hero serif, kartu bersih border tipis, animasi stagger blur-to-sharp tenang (prefers-reduced-motion dihormati).
- Background: `#FAF7F0` (kertas krem)
- Surfaces / Cards: `#ffffff` with border `#DDD5C4`
- Ink: `#17352B`, aksen sienna `#B85C33` (teks kecil `#9C4A24` untuk kontras)
- Primary Action: `#17352B`, hover `#9C4A24`
- Hero: judul serif Georgia "Kuota, masa aktif, token. Tanpa ribet." 
- Success / Ready: `#10b981` (Emerald)
- Notice / Low Stock: `#f59e0b` (Amber)
- Error / Sold Out: `#ef4444` (Rose)
- Typography: Geist Sans for interface and Geist Mono for code/order IDs.

## Anti-Slop Constraints
1. No em dash characters (`\u2014`) in any written interface text.
2. No fake statistics, fabricated user counts, or fake reviews.
3. Every button, tab, and form input must have real, working logic.
4. Comprehensive UI states for every live endpoint: Loading, Empty, and Error.
5. High-contrast typography conforming to WCAG AA (minimum 4.5:1 ratio).
6. Accessible keyboard navigation with visible focus indicators.

