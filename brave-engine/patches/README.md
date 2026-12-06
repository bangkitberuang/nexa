# Incremental Feature Patches (`brave-engine/patches/`)

Direktori ini disiapkan untuk strategi **"tambah fitur sedikit sedikit"** di atas `brave-core` (`v1.100.62` / Chromium `158.0.8127.108`) tanpa memfork seluruh repositori Chromium secara langsung.

## Cara Kerja

Setiap file `.patch` bernomor urut (`0001-*.patch`, `0002-*.patch`, dst.) di folder ini akan otomatis diterapkan oleh `brave-engine/scripts/apply-rebrand.mjs` setelah rebranding dasar selesai dijalankan pada `src/brave`.

> Saat ini folder ini belum memuat `.patch` C++/Chromium tambahan agar Stage 1 (Rebrand + Bloat Removal + Windows Build) tetap ringan dan stabil terlebih dahulu.

## Roadmap 4 Tahap NEXA Engine

1. **Tahap 1 — Clean Rebrand + Bloat Removal *(Aktif Sekarang)***
   - Mengganti identitas biner ke `nexa.exe`, installer `nexa_installer.exe`, profil `BangkitBeruang/NEXA-Kitt-Browser`, GUID/CLSID Windows unik, serta ikon/wordmark NEXA.
   - Mematikan Brave Rewards, Wallet, News, Talk, VPN, AI Chat, dan updater Brave sambil menjaga **Brave Shields (`adblock-rust`)** tetap aktif.
2. **Tahap 2 — Built-in KittDesk Sidepanel Extension + Default Policies *(Sudah Staged)***
   - Menyertakan ekstensi MV3 `kittdesk-extension/` ke `nexa_dist_extras/extensions/kittdesk/` bersama `initial_preferences`, `nexa-windows-policies.reg`, dan `Launch-NEXA-with-KittDesk.bat`.
3. **Tahap 3 — Custom NEXA New Tab Page + Etalase Bangkit.io**
   - Patch terfokus pada `components/brave_new_tab_ui/` untuk menampilkan halaman Start Page NEXA + Etalase aplikasi Bangkit Beruang Ecosystem & footer `[BANGKIT] Beruang Ecosystem`.
4. **Tahap 4 — Prisma Downloader & Brave Search MCP Bridge**
   - Native Messaging Host + integrasi ekstensi agar download video/range dari browser bisa langsung diarahkan ke Prisma Engine & alat AI MCP.
