# Incremental Feature Patches (`brave-engine/patches/`)

Direktori ini disiapkan untuk strategi **"tambah fitur sedikit sedikit"** di atas `brave-core` (`v1.100.62` / Chromium `158.0.8127.108`) tanpa memfork seluruh repositori Chromium secara langsung.

## Cara Kerja

Setiap file `.patch` bernomor urut (`0001-*.patch`, `0002-*.patch`, dst.) di folder ini akan otomatis diterapkan oleh `brave-engine/scripts/apply-rebrand.mjs` setelah rebranding dasar selesai dijalankan pada `src/brave`.

> Saat ini folder ini belum memuat `.patch` C++/Chromium tambahan agar Stage 1 (Rebrand + Bloat Removal + Windows Build) tetap ringan dan stabil terlebih dahulu.

## Roadmap 4 Tahap NEXA Engine

1. **Tahap 1 — Clean Rebrand + Bloat Removal + Welcome Page Logo *(Aktif Sekarang)***
   - Mengganti identitas biner ke `nexa.exe`, installer `nexa_installer.exe`, profil `BangkitBeruang/NEXA-Kitt-Browser`, GUID/CLSID Windows unik, Welcome Page logo/string (`brave_logo_3d@2x.webp`, `step_header.tsx`, `brave_welcome*.grdp`), serta ikon/wordmark NEXA.
   - Mematikan Brave Rewards, Wallet, News, Talk, VPN, AI Chat, dan updater Brave sambil menjaga **Brave Shields (`adblock-rust`)** tetap aktif.
2. **Tahap 2 — Built-in KittDesk & Open-Source `sing-box` VPN MV3 *(Sudah Staged)***
   - Menyertakan ekstensi MV3 `kittdesk-extension/` dan `nexa-vpn-extension/` bersama binary userspace `SagerNet/sing-box v1.14.8` (diunduh & diverifikasi SHA-256 lewat `fetch-vpn-engine.ps1`), `initial_preferences`, `nexa-windows-policies.reg`, dan `Launch-NEXA.bat`.
3. **Tahap 3 — Custom NEXA New Tab Page + Etalase Bangkit.io**
   - Patch terfokus pada `components/brave_new_tab_ui/` untuk menampilkan halaman Start Page NEXA + Etalase aplikasi Bangkit Beruang Ecosystem & footer `[BANGKIT] Beruang Ecosystem`.
4. **Tahap 4 — Prisma Downloader & Brave Search MCP Bridge**
   - Native Messaging Host + integrasi ekstensi agar download video/range dari browser bisa langsung diarahkan ke Prisma Engine & alat AI MCP.
