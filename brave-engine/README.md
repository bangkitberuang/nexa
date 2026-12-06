# NEXA Kitt Browser — Brave-Core Engine & Rebranding Kit

Kit resmi untuk membangun **NEXA Kitt Browser** di atas engine asli **Brave Browser (`brave/brave-core` tag `v1.100.62` / Chromium `158.0.8127.108`)** — sehingga login Google, klik kanan, `PrintScreen`, Instagram Reels, ekstensi Chrome MV3, dan Brave Shields (`adblock-rust`) bekerja penuh secara native tanpa limitasi Electron `<webview>`.

---

## Kenapa Tidak Di-compile Langsung di Server Linux Ini?

Compile Chromium + `brave-core` untuk target `.exe` Windows memerlukan:
- **OS Build**: Windows 10/11 x64 + Visual Studio Community 2022/2026 (*Desktop development with C++*, *MFC/ATL support*, dan Windows 11 SDK)
- **Ruang Disk Kosong**: **>= 100 GB** (disarankan 150 GB+ pada drive NTFS)
- **RAM**: **> 16 GB RAM** (atau 8 GB RAM + pagefile/swap besar)

Server Linux workspace saat ini hanya memiliki **2 vCPU**, **7,8 GiB RAM**, **0 swap**, dan **65 GiB** disk kosong — sehingga proses C++ compile dijalankan di PC Windows berspesifikasi cukup atau runner GitHub Actions self-hosted Windows menggunakan skrip otomatis di folder ini.

---

## Struktur `brave-engine/`

- [nexa-brand.json](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/nexa-brand.json) — Sumber kebenaran tunggal identitas NEXA (`v1.0.3`), pin tag `brave-core@v1.100.62`, nama executable `nexa.exe`, serta 5 Windows GUID & COM CLSID/IID unik agar tidak bentrok dengan instalasi Brave resmi.
- [config/nexa.gn.json](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/config/nexa.gn.json) & [config/args.nexa.gn](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/config/args.nexa.gn) — Override build GN untuk menyalakan `brave_product_name = "nexa"` sambil mematikan Brave Rewards, Wallet, News, Talk, VPN, AI Chat, dan updater bawaan Brave (Brave Shields tetap aktif).
- `branding/theme/app/theme/` & `branding/welcome/` — 48 aset ikon desktop/tiles/`.ico` + hero Welcome Page WebP (`brave_logo_3d@2x.webp`, `200x239` RGBA) dan 4 ikon ekstensi VPN yang digenerate dari [assets/nexa_logo.png](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/assets/nexa_logo.png) lewat [scripts/generate-brand-assets.py](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/scripts/generate-brand-assets.py).
- [scripts/apply-rebrand.mjs](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/scripts/apply-rebrand.mjs) — Patcher Node.js yang deterministik dan idempoten untuk memodifikasi `BRANDING*`, `app/brave_exe.ver`, `build/config.gni`, `build/win/BUILD.gn`, `BUILD.gn`, `patches/chrome-installer-mini_installer-chrome.release.patch`, `chromium_install_modes.h`, `brave_strings.grd`, Welcome Page (`step_header.tsx` + `brave_welcome*.grdp` + WebP), serta menaruh `nexa_dist_extras/` (`kittdesk`, `nexa-vpn`, `vpn/`).
- [vpn/vpn-engine.json](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/vpn/vpn-engine.json), [vpn/wireguard-to-singbox.mjs](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/vpn/wireguard-to-singbox.mjs), & [scripts/fetch-vpn-engine.ps1](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/scripts/fetch-vpn-engine.ps1) — Pengganti Brave VPN berbasis open-source `SagerNet/sing-box v1.14.8` (terverifikasi SHA-256) + konverter `.conf` WireGuard ke JSON.
- [nexa-vpn-extension/](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/nexa-vpn-extension/manifest.json) — Ekstensi MV3 **NEXA Shield VPN** untuk menyambungkan browser ke `sing-box.exe` (`127.0.0.1:10808`), proteksi kebocoran WebRTC, bypass LAN untuk KittDesk, serta konverter WireGuard offline.
- [scripts/build-windows.ps1](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/scripts/build-windows.ps1) — Skrip build 1-perintah di Windows (`preflight` -> `clone` -> `pnpm run init` -> `apply-rebrand.mjs` -> `apply_patches` -> `build` -> `fetch-vpn-engine.ps1` -> `create_dist`).
- [policies/initial_preferences](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/policies/initial_preferences) & [policies/nexa-windows-policies.reg](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/policies/nexa-windows-policies.reg) — Default preferensi & template policy Windows Registry.
- [.github/workflows/build-nexa-brave-win.yml](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/.github/workflows/build-nexa-brave-win.yml) — Workflow GitHub Actions manual untuk runner Windows self-hosted / berkapasitas besar.

---

## Panduan Build 1-Perintah di PC Windows

1. Aktifkan **Windows Developer Mode** dan tambahkan folder kerja (mis. `C:\nexa-brave`) ke pengecualian Windows Defender.
2. Pastikan terpasang:
   - Visual Studio Community 2022/2026 (*Desktop development with C++* + *MFC/ATL* + Windows 11 SDK)
   - Git `2.41+`, Node.js `22+`, `pnpm`, Python `3.11+`
3. Dari root repositori `nexa`, jalankan:

```powershell
# Uji cepat clone + rebrand + apply_patches + GN tanpa compile C++ berjam-jam:
.\brave-engine\scripts\build-windows.ps1 -WorkDir C:\nexa-brave -PrepareOnly

# Build penuh Release + hasilkan nexa.exe, nexa_installer.exe & ZIP portabel:
.\brave-engine\scripts\build-windows.ps1 -WorkDir C:\nexa-brave -BuildType Release
```

Output akhir akan berada di `C:\nexa-brave\src\out\Release\`:
- `nexa.exe` (dan `Launch-NEXA.bat` untuk otomatis menyalakan `vpn\sing-box.exe` + memuat `kittdesk` & `nexa-vpn`)
- `nexa_installer.exe`
- `dist\nexa-kitt-browser-v*-win32-x64.zip`

### Pakai Ekstensi NEXA Shield VPN Hari Ini di Brave / Chrome Windows

Tanpa perlu menunggu compile C++ selesai, folder `nexa-vpn-extension/` sudah bisa langsung dimuat hari ini:
1. Buka `brave://extensions` atau `chrome://extensions`, aktifkan **Developer mode**.
2. Klik **Load unpacked** lalu pilih folder `nexa-vpn-extension/`.
3. Untuk WireGuard via `sing-box` di Windows: jalankan `.\brave-engine\scripts\fetch-vpn-engine.ps1` untuk mengunduh `sing-box.exe` resmi (`v1.14.8`, terverifikasi SHA-256), lalu buat `config.json` lewat tab **WireGuard** di popup ekstensi atau `npm run brave:vpn-config -- --input wg0.conf --output config.json`.

---

## Cara Pakai GitHub Actions (Self-Hosted Windows Runner)

Runner standar `windows-latest` hanya punya ~14 GB disk kosong sehingga tidak cukup untuk checkout Chromium. Daftarkan PC Windows (atau VM cloud Windows >=150 GB disk & >=16 GB RAM) sebagai self-hosted runner di GitHub repo, lalu jalankan tab **Actions -> Build NEXA Kitt Browser (Brave-Core Windows) -> Run workflow**.

---

## Tambah Fitur Sedikit Demi Sedikit

Lihat [patches/README.md](file:///data/t3/scratch/2026-11-19-https-github-com-bangkitberuang-nexa-67c974f1/brave-engine/patches/README.md) untuk roadmap bertahap (Tahap 1 Rebrand & Bloat Removal -> Tahap 2 KittDesk MV3 -> Tahap 3 NEXA New Tab + Etalase Bangkit.io -> Tahap 4 Prisma Downloader & Brave Search MCP).
