# NEXA Kitt Browser

Privacy-focused Electron/Chromium desktop browser with Ghostery AdBlock, Encrypted DNS (DoH) & custom proxy support, multi-connection Prisma Downloader, isolated browser profiles, and an integrated KittDesk mobile companion sidepanel.

## Features

- **Kitt Shields (`adblocker.js`)**: Disk-cached `@ghostery/adblocker-electron` engine (EasyList + EasyPrivacy), tracking-parameter stripping (`utm_*`, `fbclid`, `gclid`, etc.), cosmetic ad hiding, and YouTube ad auto-skipper across standard, profile, and incognito sessions.
- **Network Privacy (`vpn-manager.js`)**: Real DNS-over-HTTPS (Cloudflare, Quad9, AdGuard, Google) via Chromium `app.configureHostResolver` plus manual/PAC custom proxy routing (`socks5://`, `http://`, `https://`) with proxy resolution verification.
- **Prisma Downloader (`prisma-manager.js`)**: Multi-connection HTTP Range downloader for direct links, automatic browser download capture (`will-download`), and optional cross-platform `yt-dlp` + `ffmpeg` media extraction.
- **Profile Isolation & Chrome Import (`profile-manager.js`)**: Discovers Google Chrome/Chromium profiles and bookmarks on Windows, macOS, and Linux, isolates cookies/storage per profile partition, and supports ephemeral Incognito tabs.
- **KittDesk Sidepanel (`kittdesk-extension/`)**: Works both as an Electron sidepanel drawer and as a Chrome MV3 extension with automatic `localStorage` fallback.
- **Browser Essentials**: Context-isolated renderer (`preload.js`), Start Page (`newtab.html`), Find in Page (`Ctrl+F`), Zoom (`Ctrl+=/-/0`), DevTools (`F12`), friendly offline/error page, and searchable history/bookmarks.

## Getting Started

```bash
npm install
npm start
```

Run tests:

```bash
npm test
```

> Optional: For Prisma video/audio extraction, install `yt-dlp` and `ffmpeg` on your `PATH` (or place `yt-dlp` / `yt-dlp.exe` inside `bin/`).

## Brave-Core Engine Rebrand Kit (`brave-engine/`)

NEXA v1.0.2 includes a deterministic `brave-core` (`v1.100.62` / Chromium `158.0.8127.108`) rebranding & Windows build pipeline alongside the Electron prototype so the browser can be compiled natively on Windows (`>=100 GB` free disk, `>=16 GB` RAM, Visual Studio C++ + Windows SDK) into `nexa.exe` and `nexa_installer.exe`.

- See [brave-engine/README.md](brave-engine/README.md) for architecture, asset generation (`npm run brave:assets`), deterministic patching (`npm run brave:rebrand`), Windows build instructions (`brave-engine/scripts/build-windows.ps1`), and the incremental feature roadmap.
