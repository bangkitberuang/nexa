#!/usr/bin/env node
/**
 * Deterministic, idempotent rebranding & staging driver for brave-core@v1.100.62.
 *
 * Applies NEXA Kitt Browser branding, Windows GUIDs/CLSIDs, executable names,
 * user-facing GRD strings, icon assets, policies, and KittDesk extension staging
 * onto a cloned `brave-core` checkout without altering upstream Chromium forks.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_DIR, '..');
const DEFAULT_MANIFEST_PATH = path.join(ENGINE_DIR, 'nexa-brand.json');

export function loadBrandManifest(manifestPath = DEFAULT_MANIFEST_PATH) {
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

/**
 * Replace an exact string or regex with idempotency and strict validation.
 * Throws if neither the upstream token nor the already-rebranded token exists.
 */
function replaceIdempotent(content, rules, fileLabel) {
  let out = content;
  for (const rule of rules) {
    const { name, from, to } = rule;
    if (typeof from === 'string') {
      if (out.includes(from)) {
        out = out.split(from).join(to);
      } else if (!out.includes(to)) {
        throw new Error(`[${fileLabel}] Missing expected anchor for "${name}": ${from}`);
      }
      continue;
    }

    if (from instanceof RegExp) {
      const testFrom = new RegExp(from.source, from.flags.replace('g', ''));
      if (testFrom.test(out)) {
        out = out.replace(from, to);
      } else {
        const expectedCheck = rule.verifyPresent;
        const alreadyDone = expectedCheck instanceof RegExp
          ? expectedCheck.test(out)
          : typeof expectedCheck === 'string'
            ? out.includes(expectedCheck)
            : out.includes(to);
        if (!alreadyDone) {
          throw new Error(`[${fileLabel}] Missing expected pattern for "${name}"`);
        }
      }
    }
  }
  return out;
}

/**
 * Build the 5 BRANDING files under app/theme/brave/ from nexa-brand.json.
 */
export function buildBrandingFiles(brand) {
  const { company, product, paths: brandPaths } = brand;
  const channels = [
    { file: 'BRANDING', suffix: '', bundleSuffix: '' },
    { file: 'BRANDING.development', suffix: ' Development', bundleSuffix: '.development' },
    { file: 'BRANDING.beta', suffix: ' Beta', bundleSuffix: '.beta' },
    { file: 'BRANDING.dev', suffix: ' Dev', bundleSuffix: '.dev' },
    { file: 'BRANDING.nightly', suffix: ' Nightly', bundleSuffix: '.nightly' },
  ];

  const files = {};
  for (const ch of channels) {
    const lines = [
      `COMPANY_FULLNAME=${company.fullName}`,
      `COMPANY_SHORTNAME=${company.shortName}`,
      `PRODUCT_FULLNAME=${product.fullName}${ch.suffix}`,
      `PRODUCT_SHORTNAME=${product.shortName}${ch.suffix}`,
      `PRODUCT_INSTALLER_FULLNAME=${product.installerFullName}`,
      `PRODUCT_INSTALLER_SHORTNAME=${product.installerShortName}`,
      `COPYRIGHT=${company.copyright}`,
      `MAC_BUNDLE_ID=${brandPaths.macBundleId}${ch.bundleSuffix}`,
      `MAC_CREATOR_CODE=NX26`,
      `MAC_TEAM_ID=`,
      '',
    ];
    files[ch.file] = lines.join('\n');
  }
  return files;
}

/**
 * Rewrite only the bodies of specific <message name="..."> elements in a .grd XML file.
 */
function replaceGrdMessages(content, messageTransforms, fileLabel) {
  let out = content;
  for (const { messageName, transform, verifyFn, optional } of messageTransforms) {
    const tagRe = new RegExp(
      `(<message\\b[^>]*\\bname="${messageName}"[^>]*>)([\\s\\S]*?)(<\\/message>)`,
      'g',
    );
    let found = false;
    out = out.replace(tagRe, (full, openTag, body, closeTag) => {
      found = true;
      return `${openTag}${transform(body)}${closeTag}`;
    });
    if (!found) {
      if (optional) continue;
      throw new Error(`[${fileLabel}] Missing expected <message name="${messageName}"> element`);
    }
    if (verifyFn && !verifyFn(out)) {
      throw new Error(`[${fileLabel}] Failed verification after transforming <message name="${messageName}">`);
    }
  }
  return out;
}

/**
 * Patch patches/chrome-installer-mini_installer-chrome.release.patch cleanly,
 * keeping unified diff hunk header line counts accurate for `git apply`.
 */
function transformChromeReleasePatch(content, brand) {
  const exe = brand.binary.windowsExe;
  let out = replaceIdempotent(
    content,
    [
      {
        name: 'chrome.release exe entry',
        from: '+brave.exe: %(ChromeDir)s\\',
        to: `+${exe}: %(ChromeDir)s\\`,
      },
      {
        name: 'chrome.release exe sig entry',
        from: '+brave.exe.sig: %(VersionDir)s\\',
        to: `+${exe}.sig: %(VersionDir)s\\`,
      },
    ],
    'patches/chrome-installer-mini_installer-chrome.release.patch',
  );

  if (brand.features.disableBraveVpn) {
    const vpnLines = [
      '+brave_vpn_helper.exe: %(VersionDir)s\\',
      '+brave_vpn_wireguard_service.exe: %(VersionDir)s\\BraveVpnWireguardService\\',
      '+tunnel.dll: %(VersionDir)s\\BraveVpnWireguardService\\',
      '+wireguard.dll: %(VersionDir)s\\BraveVpnWireguardService\\',
    ];
    const usesCrLf = out.includes('\r\n');
    const nl = usesCrLf ? '\r\n' : '\n';
    const rawLines = out.split(/\r?\n/);

    const filtered = [];
    let removedInCurrentHunk = 0;
    let currentHunkHeaderIndex = -1;

    const finalizeHunkHeader = () => {
      if (currentHunkHeaderIndex >= 0 && removedInCurrentHunk > 0) {
        filtered[currentHunkHeaderIndex] = filtered[currentHunkHeaderIndex].replace(
          /^(@@ -\d+,\d+ \+\d+,)(\d+)( @@.*)$/,
          (_, prefix, plusCount, suffix) => `${prefix}${Number(plusCount) - removedInCurrentHunk}${suffix}`,
        );
      }
      removedInCurrentHunk = 0;
      currentHunkHeaderIndex = -1;
    };

    for (const line of rawLines) {
      if (line.startsWith('@@ ')) {
        finalizeHunkHeader();
        currentHunkHeaderIndex = filtered.length;
        filtered.push(line);
        continue;
      }
      if (vpnLines.includes(line)) {
        removedInCurrentHunk += 1;
        continue;
      }
      filtered.push(line);
    }
    finalizeHunkHeader();
    out = filtered.join(nl);
  }

  return out;
}

function clsidPattern(firstHex, secondHex, thirdHex) {
  return new RegExp(
    `\\{\\s*${firstHex}\\s*,\\s*${secondHex}\\s*,\\s*${thirdHex}\\s*,\\s*\\{[\\s\\S]*?\\}\\s*\\}`,
    'g',
  );
}

/**
 * Transform one text file from brave-core using exact verified v1.100.62 rules.
 */
export function transformFileContent(relPath, content, brand) {
  const stem = brand.binary.executableStem;
  const exe = brand.binary.windowsExe;
  const distName = brand.binary.distName;
  const pkgName = brand.binary.linuxPackageName;
  const installerExe = brand.binary.windowsInstallerExe;
  const guids = brand.windowsGuids;
  const clsids = brand.windowsClsids;
  const p = brand.paths;

  switch (relPath) {
    case 'app/brave_exe.ver':
      return `INTERNAL_NAME=${stem}_exe\nORIGINAL_FILENAME=${exe}\n`;

    case 'build/config.gni':
      return replaceIdempotent(
        content,
        [
          { name: 'brave_product_name', from: 'brave_product_name = "brave"', to: `brave_product_name = "${stem}"` },
          { name: 'brave_dist_name', from: 'brave_dist_name = "brave"', to: `brave_dist_name = "${distName}"` },
          { name: 'brave_linux_package_name', from: 'brave_linux_package_name = "brave-browser"', to: `brave_linux_package_name = "${pkgName}"` },
          { name: 'brave_installer_exe', from: 'brave_installer_exe = "brave_installer.exe"', to: `brave_installer_exe = "${installerExe}"` },
          { name: 'stable app guid', from: '"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}"', to: `"${guids.stable}"` },
          { name: 'beta app guid', from: '"{103BD053-949B-43A8-9120-2E424887DE11}"', to: `"${guids.beta}"` },
          { name: 'dev app guid', from: '"{CB2150F2-595F-4633-891A-E39720CE0531}"', to: `"${guids.dev}"` },
          { name: 'nightly app guid', from: '"{C6CB981E-DB30-4876-8639-109F8933582C}"', to: `"${guids.nightly}"` },
          { name: 'setup exe prefix 1', from: '"Brave$_product_brand', to: `"${brand.product.shortName}$_product_brand` },
          { name: 'setup exe prefix 2', from: '"Brave${_product_brand}', to: `"${brand.product.shortName}\${_product_brand}` },
          { name: 'mac product dir', from: '"BraveSoftware/Brave-$_product_brand', to: `"${p.companyPathName}/${brand.product.shortName}-$_product_brand` },
        ],
        relPath,
      );

    case 'build/win/BUILD.gn':
      return replaceIdempotent(
        content,
        [
          { name: 'copy_exe output', from: 'outputs = [ "$root_out_dir/brave.exe" ]', to: `outputs = [ "$root_out_dir/${exe}" ]` },
          { name: 'copy_pdb output', from: 'outputs = [ "$root_out_dir/brave.exe.pdb" ]', to: `outputs = [ "$root_out_dir/${exe}.pdb" ]` },
        ],
        relPath,
      );

    case 'BUILD.gn':
      return replaceIdempotent(
        content,
        [
          { name: 'signed exe source', from: 'sources = [ "$root_out_dir/brave.exe" ]', to: `sources = [ "$root_out_dir/${exe}" ]` },
          { name: 'signed exe output', from: 'outputs = [ "$root_out_dir/presigned_binaries/brave.exe" ]', to: `outputs = [ "$root_out_dir/presigned_binaries/${exe}" ]` },
        ],
        relPath,
      );

    case 'patches/chrome-installer-mini_installer-chrome.release.patch':
      return transformChromeReleasePatch(content, brand);

    case 'chromium_src/chrome/tools/build/win/create_installer_archive.py':
      return replaceIdempotent(
        content,
        [
          { name: 'presigned exe copy', from: "os.path.join(src_dir, 'brave.exe')", to: `os.path.join(src_dir, '${exe}')` },
        ],
        relPath,
      );

    case 'chromium_src/chrome/common/chrome_constants.cc':
      return replaceIdempotent(
        content,
        [
          { name: 'FPL brave.exe', from: 'FPL("brave.exe")', to: `FPL("${exe}")` },
          { name: 'FPL brave', from: 'FPL("brave")', to: `FPL("${stem}")` },
        ],
        relPath,
      );

    case 'chromium_src/chrome/installer/util/util_constants.h':
      return replaceIdempotent(
        content,
        [
          { name: 'kChromeExe', from: 'kChromeExe[] = L"brave.exe";', to: `kChromeExe[] = L"${exe}";` },
          { name: 'update env var', from: '"BraveSoftwareUpdateIsMachine"', to: `"${p.updateIsMachineEnvVar}"` },
        ],
        relPath,
      );

    case 'chromium_src/chrome/install_static/chromium_install_modes.h':
      return replaceIdempotent(
        content,
        [
          { name: 'kCompanyPathName', from: 'L"BraveSoftware";', to: `L"${p.companyPathName}";` },
          { name: 'kProductPathName', from: 'L"Brave-Browser";', to: `L"${p.productPathName}";` },
          { name: 'kProductPathName dev', from: 'L"Brave-Browser-Development";', to: `L"${p.devProductPathName}";` },
          { name: 'stable guid', from: 'L"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}"', to: `L"${guids.stable}"` },
          { name: 'beta guid', from: 'L"{103BD053-949B-43A8-9120-2E424887DE11}"', to: `L"${guids.beta}"` },
          { name: 'dev guid', from: 'L"{CB2150F2-595F-4633-891A-E39720CE0531}"', to: `L"${guids.dev}"` },
          { name: 'nightly guid', from: 'L"{C6CB981E-DB30-4876-8639-109F8933582C}"', to: `L"${guids.nightly}"` },
          { name: 'developer active_setup_guid', from: 'L"{D6527C63-5CDD-4EF3-9299-1504E17CBD18}"', to: `L${clsids.developer.activeSetupGuid}` },

          { name: 'stable base_app_name', from: '.base_app_name = L"Brave",', to: `.base_app_name = L"${p.baseAppName}",` },
          { name: 'beta base_app_name', from: '.base_app_name = L"Brave Beta",', to: `.base_app_name = L"${p.baseAppName} Beta",` },
          { name: 'dev base_app_name', from: '.base_app_name = L"Brave Dev",', to: `.base_app_name = L"${p.baseAppName} Dev",` },
          { name: 'nightly base_app_name', from: '.base_app_name = L"Brave Nightly",', to: `.base_app_name = L"${p.baseAppName} Nightly",` },
          { name: 'devbuild base_app_name', from: '.base_app_name = L"Brave Development",', to: `.base_app_name = L"${p.baseAppName} Development",` },

          { name: 'stable base_app_id', from: '.base_app_id = L"Brave",', to: `.base_app_id = L"${p.baseAppId}",` },
          { name: 'beta base_app_id', from: '.base_app_id = L"BraveBeta",', to: `.base_app_id = L"${p.baseAppId}Beta",` },
          { name: 'dev base_app_id', from: '.base_app_id = L"BraveDev",', to: `.base_app_id = L"${p.baseAppId}Dev",` },
          { name: 'nightly base_app_id', from: '.base_app_id = L"BraveNightly",', to: `.base_app_id = L"${p.baseAppId}Nightly",` },
          { name: 'devbuild base_app_id', from: '.base_app_id = L"BraveDevelopment",', to: `.base_app_id = L"${p.baseAppId}Development",` },

          { name: 'stable html progid', from: 'L"BraveHTML"', to: `L"${p.progIdPrefix}HTML"` },
          { name: 'stable html desc', from: 'L"Brave HTML Document"', to: `L"${brand.product.shortName} HTML Document"` },
          { name: 'stable scheme', from: '"brave-browser"', to: `"${p.urlScheme}"` },
          { name: 'stable pdf progid', from: 'L"BravePDF"', to: `L"${p.progIdPrefix}PDF"` },
          { name: 'stable pdf desc', from: 'L"Brave PDF Document"', to: `L"${brand.product.shortName} PDF Document"` },

          { name: 'beta html progid', from: 'L"BraveBHTML"', to: `L"${p.progIdPrefix}BHTML"` },
          { name: 'beta html desc', from: 'L"Brave Beta HTML Document"', to: `L"${brand.product.shortName} Beta HTML Document"` },
          { name: 'beta scheme', from: '"brave-browser-beta"', to: `"${p.urlScheme}-beta"` },
          { name: 'beta pdf progid', from: 'L"BraveBPDF"', to: `L"${p.progIdPrefix}BPDF"` },
          { name: 'beta pdf desc', from: 'L"Brave Beta PDF Document"', to: `L"${brand.product.shortName} Beta PDF Document"` },

          { name: 'dev html progid', from: 'L"BraveDHTML"', to: `L"${p.progIdPrefix}DHTML"` },
          { name: 'dev html desc', from: 'L"Brave Dev HTML Document"', to: `L"${brand.product.shortName} Dev HTML Document"` },
          { name: 'dev scheme', from: '"brave-browser-dev"', to: `"${p.urlScheme}-dev"` },
          { name: 'dev pdf progid', from: 'L"BraveDPDF"', to: `L"${p.progIdPrefix}DPDF"` },
          { name: 'dev pdf desc', from: 'L"Brave Dev PDF Document"', to: `L"${brand.product.shortName} Dev PDF Document"` },

          { name: 'nightly html progid', from: 'L"BraveSSHTM"', to: `L"${p.progIdPrefix}SSHTM"` },
          { name: 'nightly html desc', from: 'L"Brave Nightly HTML Document"', to: `L"${brand.product.shortName} Nightly HTML Document"` },
          { name: 'nightly scheme', from: '"brave-browser-nightly"', to: `"${p.urlScheme}-nightly"` },
          { name: 'nightly pdf progid', from: 'L"BraveSSPDF"', to: `L"${p.progIdPrefix}SSPDF"` },
          { name: 'nightly pdf desc', from: 'L"Brave Nightly PDF Document"', to: `L"${brand.product.shortName} Nightly PDF Document"` },

          { name: 'devbuild html progid', from: 'L"BraveDevHTM"', to: `L"${p.progIdPrefix}DevHTM"` },
          { name: 'devbuild html desc', from: 'L"Brave Development HTML Document"', to: `L"${brand.product.shortName} Development HTML Document"` },
          { name: 'devbuild scheme', from: '"brave-browser-development"', to: `"${p.urlScheme}-development"` },
          { name: 'devbuild pdf progid', from: 'L"BraveDevPDF"', to: `L"${p.progIdPrefix}DevPDF"` },
          { name: 'devbuild pdf desc', from: 'L"Brave Development PDF Document"', to: `L"${brand.product.shortName} Development PDF Document"` },

          { name: 'stable toast clsid', from: clsidPattern('0x6c9646d', '0x2807', '0x44c0'), to: clsids.stable.toastActivator },
          { name: 'stable elevator clsid', from: clsidPattern('0x576b31af', '0x6369', '0x4b6b'), to: clsids.stable.elevatorClsid },
          { name: 'stable elevator iid', from: clsidPattern('0xf396861e', '0x0c8e', '0x4c71'), to: clsids.stable.elevatorIid },

          { name: 'beta toast clsid', from: clsidPattern('0x9560028d', '0xcca', '0x49f0'), to: clsids.beta.toastActivator },
          { name: 'beta elevator clsid', from: clsidPattern('0x2313f1cd', '0x41f3', '0x4347'), to: clsids.beta.elevatorClsid },
          { name: 'beta elevator iid', from: clsidPattern('0x9ebad7ac', '0x6e1e', '0x4a1c'), to: clsids.beta.elevatorIid },

          { name: 'dev toast clsid', from: clsidPattern('0x20b22981', '0xf63a', '0x47a6'), to: clsids.dev.toastActivator },
          { name: 'dev elevator clsid', from: clsidPattern('0x9129ed6a', '0x11d3', '0x43b7'), to: clsids.dev.elevatorClsid },
          { name: 'dev elevator iid', from: clsidPattern('0x1e43c77b', '0x48e6', '0x4a4c'), to: clsids.dev.elevatorIid },

          { name: 'nightly toast clsid', from: clsidPattern('0xf2edbc59', '0x7217', '0x4da5'), to: clsids.nightly.toastActivator },
          { name: 'nightly elevator clsid', from: clsidPattern('0x1ce2f84f', '0x70cb', '0x4389'), to: clsids.nightly.elevatorClsid },
          { name: 'nightly elevator iid', from: clsidPattern('0x1db2116f', '0x71b7', '0x49f0'), to: clsids.nightly.elevatorIid },

          { name: 'developer toast clsid', from: clsidPattern('0xeb41c6e8', '0xba35', '0x4c06'), to: clsids.developer.toastActivator },
          { name: 'developer elevator clsid', from: clsidPattern('0x5693e62d', '0xd6', '0x4421'), to: clsids.developer.elevatorClsid },
          { name: 'developer elevator iid', from: clsidPattern('0x17239bf1', '0xa1dc', '0x4642'), to: clsids.developer.elevatorIid },
        ],
        relPath,
      );

    case 'chromium_src/chrome/install_static/install_modes.cc':
      return replaceIdempotent(
        content,
        [
          { name: 'registry update path', from: 'L"Software\\\\BraveSoftware\\\\Update\\\\', to: `L"Software\\\\${p.companyPathName}\\\\Update\\\\` },
        ],
        relPath,
      );

    case 'chromium_src/chrome/installer/mini_installer/mini_installer_constants.cc':
      return replaceIdempotent(
        content,
        [
          { name: 'registry update path', from: 'L"Software\\\\BraveSoftware\\\\Update\\\\', to: `L"Software\\\\${p.companyPathName}\\\\Update\\\\` },
          { name: 'uninstall key', from: 'L"Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Uninstall\\\\Brave"', to: `L"Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Uninstall\\\\${brand.product.fullName}"` },
          { name: 'dev reg key', from: 'L"Software\\\\Brave-Browser-Development"', to: `L"Software\\\\${p.devProductPathName}"` },
        ],
        relPath,
      );

    case 'chromium_src/chrome/installer/mini_installer/chrome_appid.cc':
      return replaceIdempotent(
        content,
        [
          { name: 'kAppGuid', from: 'L"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}"', to: `L"${guids.stable}"` },
          { name: 'kBetaAppGuid', from: 'L"{103BD053-949B-43A8-9120-2E424887DE11}"', to: `L"${guids.beta}"` },
          { name: 'kDevAppGuid', from: 'L"{CB2150F2-595F-4633-891A-E39720CE0531}"', to: `L"${guids.dev}"` },
          { name: 'kSxSAppGuid', from: 'L"{C6CB981E-DB30-4876-8639-109F8933582C}"', to: `L"${guids.nightly}"` },
        ],
        relPath,
      );

    case 'chromium_src/chrome/installer/util/google_update_constants.cc':
      return replaceIdempotent(
        content,
        [
          { name: 'kChromeUpgradeCode', from: 'L"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}"', to: `L"${guids.stable}"` },
          { name: 'kGoogleUpdateUpgradeCode', from: 'L"{B131C935-9BE6-41DA-9599-1F776BEB8019}"', to: `L"${guids.updaterUpgradeCode}"` },
          { name: 'kGoogleUpdateSetupExe', from: 'L"BraveUpdateSetup.exe"', to: `L"${brand.product.shortName}UpdateSetup.exe"` },
          { name: 'reg base path', from: 'L"Software\\\\BraveSoftware\\\\Update', to: `L"Software\\\\${p.companyPathName}\\\\Update` },
        ],
        relPath,
      );

    case 'chromium_src/chrome/common/chrome_paths_linux.cc':
      return replaceIdempotent(
        content,
        [
          { name: 'linux user data dir', from: '"BraveSoftware/Brave-Browser"', to: `"${p.companyPathName}/${p.productPathName}"` },
        ],
        relPath,
      );

    case 'app/brave_strings.grd': {
      const full = brand.product.fullName;
      const short = brand.product.shortName;
      const companyFull = brand.company.fullName;
      return replaceGrdMessages(
        content,
        [
          {
            messageName: 'IDS_PRODUCT_NAME',
            transform: (b) => (b.includes('Brave for Testing') ? b.replaceAll('Brave for Testing', `${full} for Testing`) : b.replace(/\bBrave\b/g, full)),
            verifyFn: (txt) => txt.includes(full),
          },
          {
            messageName: 'IDS_SHORT_PRODUCT_NAME',
            transform: (b) => (b.includes('Brave for Testing') ? b.replaceAll('Brave for Testing', `${short} for Testing`) : b.replace(/\bBrave\b/g, short)),
            verifyFn: (txt) => txt.includes(short),
          },
          {
            messageName: 'IDS_SXS_SHORTCUT_NAME',
            transform: (b) => b.replace(/\bBrave Nightly\b/g, `${short} Nightly`),
            verifyFn: (txt) => txt.includes(`${short} Nightly`),
          },
          {
            messageName: 'IDS_SHORTCUT_NAME_BETA',
            transform: (b) => b.replace(/\bBrave Beta\b/g, `${short} Beta`),
            verifyFn: (txt) => txt.includes(`${short} Beta`),
          },
          {
            messageName: 'IDS_SHORTCUT_NAME_DEV',
            transform: (b) => b.replace(/\bBrave Dev\b/g, `${short} Dev`),
            verifyFn: (txt) => txt.includes(`${short} Dev`),
          },
          {
            messageName: 'IDS_PRODUCT_DESCRIPTION',
            transform: (b) => b.replace(/\bBrave\b/g, full),
            verifyFn: (txt) => txt.includes(`${full} is a web browser`),
          },
          {
            messageName: 'IDS_ABOUT_VERSION_COMPANY_NAME',
            transform: (b) => b.replace(/Brave (?:LLC|Software Inc)/g, companyFull),
            verifyFn: (txt) => txt.includes(companyFull),
          },
          {
            messageName: 'IDS_ABOUT_VERSION_COPYRIGHT',
            transform: (b) => b.replace(/The Brave Authors/g, `${companyFull} &amp; The Brave/Chromium Authors`),
            verifyFn: (txt) => txt.includes(`${companyFull} &amp; The Brave/Chromium Authors`),
          },
          {
            messageName: 'IDS_APP_MENU_PRODUCT_NAME',
            transform: (b) => b.replace(/\bBrave\b/g, short),
          },
          {
            messageName: 'IDS_HELPER_NAME',
            transform: (b) => b.replace(/\bBrave Helper\b/g, `${short} Helper`),
          },
          {
            messageName: 'IDS_SHORT_HELPER_NAME',
            transform: (b) => b.replace(/\bBrave Helper\b/g, `${short} Helper`),
          },
          {
            messageName: 'IDS_WELCOME_TO_CHROME',
            optional: true,
            transform: (b) => b.replace(/Welcome to Brave\b/g, `Welcome to ${full}`),
          },
          {
            messageName: 'IDS_FIRST_RUN_DIALOG_WINDOW_TITLE',
            optional: true,
            transform: (b) => b.replace(/Welcome to Brave\b/g, `Welcome to ${full}`),
          },
        ],
        relPath,
      );
    }

    case 'browser/resources/brave_welcome_page/components/step_header.tsx': {
      const nexaSvg = [
        '<svg width="32" height="32" viewBox="0 0 512 512" fill="none" role="img" aria-label="NEXA Kitt Browser">',
        '        <rect x="64" y="64" width="126" height="384" rx="14" fill="#1FA83D" />',
        '        <polygon points="64,196 190,64 190,224 64,344" fill="#77D11D" />',
        '        <polygon points="64,394 190,274 190,448 64,448" fill="#169236" />',
        '        <polygon points="190,64 322,224 322,448 190,284" fill="#18A33C" />',
        '        <rect x="322" y="64" width="126" height="384" rx="14" fill="#77D11D" />',
        '        <polygon points="322,212 448,320 322,448" fill="#125D24" />',
        '      </svg>',
      ].join('\n');
      let out = content;
      if (out.includes("import Icon from '@brave/leo/react/icon'\n\n")) {
        out = out.replace("import Icon from '@brave/leo/react/icon'\n\n", '');
      } else if (out.includes("import Icon from '@brave/leo/react/icon'\r\n\r\n")) {
        out = out.replace("import Icon from '@brave/leo/react/icon'\r\n\r\n", '');
      } else if (out.includes("import Icon from '@brave/leo/react/icon'\n")) {
        out = out.replace("import Icon from '@brave/leo/react/icon'\n", '');
      } else if (out.includes("import Icon from '@brave/leo/react/icon'")) {
        out = out.replace("import Icon from '@brave/leo/react/icon'", '');
      }
      return replaceIdempotent(
        out,
        [
          {
            name: 'welcome step header icon',
            from: "<Icon name='social-brave-release-favicon-fullheight-color' />",
            to: nexaSvg,
          },
        ],
        relPath,
      );
    }

    case 'components/resources/brave_welcome_strings.grdp': {
      const full = brand.product.fullName;
      const short = brand.product.shortName;
      return replaceGrdMessages(
        content,
        [
          {
            messageName: 'IDS_WELCOME_HEADER',
            transform: (b) => b.replace(/Welcome to Brave\b/g, `Welcome to ${full}`),
            verifyFn: (txt) => txt.includes(`Welcome to ${full}`),
          },
          {
            messageName: 'IDS_BRAVE_WELCOME_DESC',
            transform: (b) =>
              b.replace(/Get Brave protection/g, `Get ${short} protection`).replace(/set Brave as default/g, `set ${short} as default`),
            verifyFn: (txt) => txt.includes(`Get ${short} protection`),
          },
          {
            messageName: 'IDS_BRAVE_WELCOME_SET_DEFAULT_BUTTON_LABEL',
            transform: (b) => b.replace(/Set Brave as default browser/g, `Set ${full} as default browser`),
          },
          {
            messageName: 'IDS_BRAVE_WELCOME_HELP_IMPROVE_BRAVE_TITLE',
            transform: (b) => b.replace(/Help make Brave better\./g, `Help make ${short} better.`),
          },
          {
            messageName: 'IDS_BRAVE_WELCOME_SEND_INSIGHTS_LABEL',
            transform: (b) => b.replace(/Brave's users/g, `${short}'s users`),
          },
          {
            messageName: 'IDS_BRAVE_WELCOME_CHANGE_SETTINGS_NOTE',
            transform: (b) => b.replace(/in Brave at/g, `in ${short} at`),
          },
          {
            messageName: 'IDS_BRAVE_WELCOME_SELECT_THEME_NOTE',
            transform: (b) => b.replace(/in Brave settings\./g, `in ${short} settings.`),
          },
        ],
        relPath,
      );
    }

    case 'components/resources/brave_welcome_page_strings.grdp': {
      const full = brand.product.fullName;
      const short = brand.product.shortName;
      return replaceGrdMessages(
        content,
        [
          {
            messageName: 'IDS_WELCOME_PAGE_TITLE',
            transform: (b) => b.replace(/Welcome to Brave\b/g, `Welcome to ${full}`),
            verifyFn: (txt) => txt.includes(`Welcome to ${full}`),
          },
          {
            messageName: 'IDS_WELCOME_PAGE_WELCOME_STEP_TEXT',
            transform: (b) => b.replace(/Brave shields you/g, `${short} shields you`),
            verifyFn: (txt) => txt.includes(`${short} shields you`),
          },
          {
            messageName: 'IDS_WELCOME_PAGE_SET_AS_DEFAULT_BUTTON_LABEL',
            transform: (b) => b.replace(/Set Brave as default/g, `Set ${short} as default`),
          },
          {
            messageName: 'IDS_WELCOME_PAGE_IMPORT_STEP_TEXT2',
            transform: (b) => b.replace(/in Brave's settings\./g, `in ${short}'s settings.`),
          },
        ],
        relPath,
      );
    }

    case 'components/components_brave_strings.grd': {
      const short = brand.product.shortName;
      return replaceGrdMessages(
        content,
        [
          {
            messageName: 'IDS_ERRORPAGES_SUGGESTION_FIREWALL_CONFIG_HEADER',
            transform: (b) => b.replace(/Allow Brave to access/g, `Allow ${short} to access`),
          },
          {
            messageName: 'IDS_ERRORPAGES_SUMMARY_BLOCKED_BY_CLIENT',
            transform: (b) => b.replace(/blocked by Brave/g, `blocked by ${short}`),
            verifyFn: (txt) => txt.includes(`blocked by ${short}`),
          },
          {
            messageName: 'IDS_ERRORPAGES_SUGGESTION_PROXY_DISABLE_PLATFORM',
            transform: (b) => b.replace(/the Brave menu/g, `the ${short} menu`),
          },
          {
            messageName: 'IDS_PAYMENTS_AUTOFILL_MANDATORY_REAUTH_PROMPT',
            transform: (b) => b.replace(/Brave is trying to/g, `${short} is trying to`),
          },
          {
            messageName: 'IDS_PAYMENTS_AUTOFILL_EDIT_CARD_MANDATORY_REAUTH_PROMPT',
            transform: (b) => b.replace(/Brave is trying to/g, `${short} is trying to`),
          },
          {
            messageName: 'IDS_FLAGS_UI_RELAUNCH_NOTICE',
            transform: (b) => b.replace(/relaunch Brave/g, `relaunch ${short}`),
          },
          {
            messageName: 'IDS_CRASH_DISABLED_MESSAGE',
            transform: (b) => b.replace(/not available in Brave/g, `not available in ${short}`),
          },
          {
            messageName: 'IDS_SHORT_PRODUCT_LOGO_ALT_TEXT',
            transform: (b) => b.replace(/Brave logo/g, `${short} logo`),
            verifyFn: (txt) => txt.includes(`${short} logo`),
          },
        ],
        relPath,
      );
    }

    default:
      throw new Error(`No transform registered for ${relPath}`);
  }
}

const TARGET_TEXT_FILES = [
  'app/brave_exe.ver',
  'build/config.gni',
  'build/win/BUILD.gn',
  'BUILD.gn',
  'patches/chrome-installer-mini_installer-chrome.release.patch',
  'chromium_src/chrome/tools/build/win/create_installer_archive.py',
  'chromium_src/chrome/common/chrome_constants.cc',
  'chromium_src/chrome/installer/util/util_constants.h',
  'chromium_src/chrome/install_static/chromium_install_modes.h',
  'chromium_src/chrome/install_static/install_modes.cc',
  'chromium_src/chrome/installer/mini_installer/mini_installer_constants.cc',
  'chromium_src/chrome/installer/mini_installer/chrome_appid.cc',
  'chromium_src/chrome/installer/util/google_update_constants.cc',
  'chromium_src/chrome/common/chrome_paths_linux.cc',
  'app/brave_strings.grd',
  'components/components_brave_strings.grd',
  'browser/resources/brave_welcome_page/components/step_header.tsx',
  'components/resources/brave_welcome_strings.grdp',
  'components/resources/brave_welcome_page_strings.grdp',
];

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function writeIfChanged(destPath, data, dryRun) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
  if (fs.existsSync(destPath)) {
    const existing = fs.readFileSync(destPath);
    if (existing.equals(buf)) return false;
  }
  if (!dryRun) {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, buf);
  }
  return true;
}

function buildUnifiedLauncherBatch(brand) {
  const exe = brand.binary.windowsExe;
  return [
    '@echo off',
    'setlocal',
    'set "ROOT=%~dp0"',
    `set "EXE=%ROOT%${exe}"`,
    'if not exist "%EXE%" (',
    `  echo [ERROR] ${exe} not found beside this launcher.`,
    '  exit /b 1',
    ')',
    'if exist "%ROOT%vpn\\sing-box.exe" if exist "%ROOT%vpn\\config.json" (',
    '  powershell -NoProfile -Command "try { $c = New-Object Net.Sockets.TcpClient(\'127.0.0.1\', 10808); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1',
    '  if errorlevel 1 (',
    '    start "NEXA sing-box VPN" /min "%ROOT%vpn\\sing-box.exe" run -c "%ROOT%vpn\\config.json"',
    '  )',
    ')',
    'set "EXTS="',
    'if exist "%ROOT%extensions\\kittdesk\\manifest.json" set "EXTS=%ROOT%extensions\\kittdesk"',
    'if exist "%ROOT%extensions\\nexa-vpn\\manifest.json" (',
    '  if defined EXTS (',
    '    set "EXTS=%EXTS%,%ROOT%extensions\\nexa-vpn"',
    '  ) else (',
    '    set "EXTS=%ROOT%extensions\\nexa-vpn"',
    '  )',
    ')',
    'if defined EXTS (',
    '  start "" "%EXE%" --load-extension="%EXTS%" %*',
    ') else (',
    '  start "" "%EXE%" %*',
    ')',
    '',
  ].join('\r\n');
}

function buildLauncherBatch(brand) {
  const exe = brand.binary.windowsExe;
  return [
    '@echo off',
    'setlocal',
    'set "ROOT=%~dp0"',
    `set "EXE=%ROOT%${exe}"`,
    'if not exist "%EXE%" (',
    `  echo [ERROR] ${exe} not found beside this launcher.`,
    '  exit /b 1',
    ')',
    'set "EXT=%ROOT%extensions\\kittdesk"',
    'if exist "%EXT%\\manifest.json" (',
    '  start "" "%EXE%" --load-extension="%EXT%" %*',
    ') else (',
    '  start "" "%EXE%" %*',
    ')',
    '',
  ].join('\r\n');
}

function applyExtraPatches(braveCoreDir, patchesDir, dryRun) {
  if (!fs.existsSync(patchesDir)) return [];
  const patchFiles = fs
    .readdirSync(patchesDir)
    .filter((f) => f.endsWith('.patch'))
    .sort();
  const applied = [];
  for (const pf of patchFiles) {
    const full = path.join(patchesDir, pf);
    try {
      execFileSync('git', ['-C', braveCoreDir, 'apply', '--reverse', '--check', full], { stdio: 'ignore' });
      continue; // already applied
    } catch {
      // not yet applied
    }
    if (dryRun) {
      execFileSync('git', ['-C', braveCoreDir, 'apply', '--check', full], { stdio: 'pipe' });
    } else {
      execFileSync('git', ['-C', braveCoreDir, 'apply', full], { stdio: 'pipe' });
    }
    applied.push(pf);
  }
  return applied;
}

/**
 * Apply the full NEXA rebrand onto a brave-core checkout.
 */
export function applyRebrand({
  braveCoreDir,
  manifestPath = DEFAULT_MANIFEST_PATH,
  engineDir = ENGINE_DIR,
  repoRoot = REPO_ROOT,
  dryRun = false,
  skipPatches = false,
  skipAssets = false,
}) {
  if (!braveCoreDir) throw new Error('braveCoreDir is required');
  if (!fs.existsSync(braveCoreDir)) throw new Error(`brave-core directory not found: ${braveCoreDir}`);

  const brand = loadBrandManifest(manifestPath);
  const changedFiles = [];

  // 1. Write BRANDING* files
  const brandingMap = buildBrandingFiles(brand);
  for (const [name, text] of Object.entries(brandingMap)) {
    const dest = path.join(braveCoreDir, 'app', 'theme', 'brave', name);
    if (writeIfChanged(dest, text, dryRun)) {
      changedFiles.push(`app/theme/brave/${name}`);
    }
  }

  // 2. Transform all targeted source/build/GRD/patch files
  for (const relPath of TARGET_TEXT_FILES) {
    const absPath = path.join(braveCoreDir, relPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Expected brave-core file missing: ${absPath}`);
    }
    const current = fs.readFileSync(absPath, 'utf8');
    const updated = transformFileContent(relPath, current, brand);
    if (writeIfChanged(absPath, updated, dryRun)) {
      changedFiles.push(relPath);
    }
  }

  // 3. Copy generated theme icons & wordmarks
  if (!skipAssets) {
    const themeSrcDir = path.join(engineDir, 'branding', 'theme', 'app', 'theme');
    const themeDestDir = path.join(braveCoreDir, 'app', 'theme');
    for (const srcFile of walkFiles(themeSrcDir)) {
      const rel = path.relative(themeSrcDir, srcFile);
      const destFile = path.join(themeDestDir, rel);
      const raw = fs.readFileSync(srcFile);
      if (writeIfChanged(destFile, raw, dryRun)) {
        changedFiles.push(`app/theme/${rel.replace(/\\/g, '/')}`);
      }
    }

    if (brand.features.rebrandWelcomePage !== false) {
      const welcomeSrcDir = path.join(engineDir, 'branding', 'welcome');
      for (const srcFile of walkFiles(welcomeSrcDir)) {
        const rel = path.relative(welcomeSrcDir, srcFile);
        const destFile = path.join(braveCoreDir, rel);
        const raw = fs.readFileSync(srcFile);
        if (writeIfChanged(destFile, raw, dryRun)) {
          changedFiles.push(rel.replace(/\\/g, '/'));
        }
      }
    }
  }

  // 4. Optional numbered feature patches
  const appliedPatches = skipPatches
    ? []
    : applyExtraPatches(braveCoreDir, path.join(engineDir, 'patches'), dryRun);

  // 5. Stage NEXA runtime policies, VPN engine config, & extensions
  const extrasRoot = path.join(braveCoreDir, 'nexa_dist_extras');
  const policyFiles = [
    [path.join(engineDir, 'policies', 'initial_preferences'), path.join(extrasRoot, 'initial_preferences')],
    [path.join(engineDir, 'policies', 'nexa-windows-policies.reg'), path.join(extrasRoot, 'nexa-windows-policies.reg')],
    [path.join(engineDir, 'vpn', 'vpn-engine.json'), path.join(extrasRoot, 'vpn', 'vpn-engine.json')],
    [path.join(engineDir, 'vpn', 'wireguard-to-singbox.mjs'), path.join(extrasRoot, 'vpn', 'wireguard-to-singbox.mjs')],
    [path.join(engineDir, 'vpn', 'THIRD_PARTY_NOTICES.md'), path.join(extrasRoot, 'vpn', 'THIRD_PARTY_NOTICES.md')],
  ];
  for (const [src, dest] of policyFiles) {
    if (fs.existsSync(src)) {
      if (writeIfChanged(dest, fs.readFileSync(src), dryRun)) {
        changedFiles.push(path.relative(braveCoreDir, dest).replace(/\\/g, '/'));
      }
    }
  }

  const launcherPath = path.join(extrasRoot, 'Launch-NEXA-with-KittDesk.bat');
  if (writeIfChanged(launcherPath, buildLauncherBatch(brand), dryRun)) {
    changedFiles.push('nexa_dist_extras/Launch-NEXA-with-KittDesk.bat');
  }

  const unifiedLauncherPath = path.join(extrasRoot, 'Launch-NEXA.bat');
  if (writeIfChanged(unifiedLauncherPath, buildUnifiedLauncherBatch(brand), dryRun)) {
    changedFiles.push('nexa_dist_extras/Launch-NEXA.bat');
  }

  if (brand.features.bundleKittDeskExtension) {
    const kittSrc = path.join(repoRoot, 'kittdesk-extension');
    const kittDest = path.join(extrasRoot, 'extensions', 'kittdesk');
    for (const srcFile of walkFiles(kittSrc)) {
      const rel = path.relative(kittSrc, srcFile);
      const destFile = path.join(kittDest, rel);
      if (writeIfChanged(destFile, fs.readFileSync(srcFile), dryRun)) {
        changedFiles.push(path.relative(braveCoreDir, destFile).replace(/\\/g, '/'));
      }
    }
  }

  if (brand.features.bundleNexaVpnExtension) {
    const vpnSrc = path.join(repoRoot, 'nexa-vpn-extension');
    const vpnDest = path.join(extrasRoot, 'extensions', 'nexa-vpn');
    for (const srcFile of walkFiles(vpnSrc)) {
      const rel = path.relative(vpnSrc, srcFile);
      const destFile = path.join(vpnDest, rel);
      if (writeIfChanged(destFile, fs.readFileSync(srcFile), dryRun)) {
        changedFiles.push(path.relative(braveCoreDir, destFile).replace(/\\/g, '/'));
      }
    }
  }

  return {
    brandVersion: brand.nexaVersion,
    changedCount: changedFiles.length,
    changedFiles,
    appliedPatches,
    dryRun,
  };
}

/**
 * Verify that an already-rebranded brave-core checkout matches NEXA expectations.
 */
export function verifyRebrand({
  braveCoreDir,
  manifestPath = DEFAULT_MANIFEST_PATH,
  engineDir = ENGINE_DIR,
  skipAssets = false,
}) {
  const brand = loadBrandManifest(manifestPath);
  const errors = [];

  const brandingMap = buildBrandingFiles(brand);
  for (const [name, expectedText] of Object.entries(brandingMap)) {
    const dest = path.join(braveCoreDir, 'app', 'theme', 'brave', name);
    if (!fs.existsSync(dest)) {
      errors.push(`Missing BRANDING file: app/theme/brave/${name}`);
    } else if (fs.readFileSync(dest, 'utf8') !== expectedText) {
      errors.push(`BRANDING file mismatch: app/theme/brave/${name}`);
    }
  }

  for (const relPath of TARGET_TEXT_FILES) {
    const absPath = path.join(braveCoreDir, relPath);
    if (!fs.existsSync(absPath)) {
      errors.push(`Missing target file: ${relPath}`);
      continue;
    }
    const current = fs.readFileSync(absPath, 'utf8');
    try {
      const transformed = transformFileContent(relPath, current, brand);
      if (transformed !== current) {
        errors.push(`File not fully rebranded: ${relPath}`);
      }
    } catch (err) {
      errors.push(err.message);
    }
  }

  // Ensure legacy upstream tokens do not linger in core identity files
  const identityFilesMustNotContain = [
    ['app/brave_exe.ver', ['brave_exe', 'brave.exe']],
    ['build/win/BUILD.gn', ['"$root_out_dir/brave.exe"']],
    ['BUILD.gn', ['"$root_out_dir/brave.exe"', 'presigned_binaries/brave.exe']],
    ['chromium_src/chrome/install_static/chromium_install_modes.h', ['L"BraveSoftware"', 'L"Brave-Browser"', '{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}']],
    ['chromium_src/chrome/installer/mini_installer/chrome_appid.cc', ['{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}']],
    ['browser/resources/brave_welcome_page/components/step_header.tsx', ['social-brave-release-favicon-fullheight-color', "@brave/leo/react/icon"]],
  ];
  for (const [relPath, forbidden] of identityFilesMustNotContain) {
    const absPath = path.join(braveCoreDir, relPath);
    if (!fs.existsSync(absPath)) continue;
    const text = fs.readFileSync(absPath, 'utf8');
    for (const token of forbidden) {
      if (text.includes(token)) {
        errors.push(`Residual upstream token "${token}" found in ${relPath}`);
      }
    }
  }

  if (!skipAssets) {
    const themeSrcDir = path.join(engineDir, 'branding', 'theme', 'app', 'theme');
    const themeDestDir = path.join(braveCoreDir, 'app', 'theme');
    for (const srcFile of walkFiles(themeSrcDir)) {
      const rel = path.relative(themeSrcDir, srcFile);
      const destFile = path.join(themeDestDir, rel);
      if (!fs.existsSync(destFile)) {
        errors.push(`Missing theme asset in target: app/theme/${rel}`);
      }
    }

    if (brand.features.rebrandWelcomePage !== false) {
      const welcomeSrcDir = path.join(engineDir, 'branding', 'welcome');
      for (const srcFile of walkFiles(welcomeSrcDir)) {
        const rel = path.relative(welcomeSrcDir, srcFile);
        const destFile = path.join(braveCoreDir, rel);
        if (!fs.existsSync(destFile)) {
          errors.push(`Missing welcome asset in target: ${rel}`);
        }
      }
    }
  }

  const extrasRoot = path.join(braveCoreDir, 'nexa_dist_extras');
  if (!fs.existsSync(path.join(extrasRoot, 'Launch-NEXA.bat'))) {
    errors.push('Missing staged nexa_dist_extras/Launch-NEXA.bat');
  }
  if (brand.features.bundleNexaVpnExtension && !fs.existsSync(path.join(extrasRoot, 'extensions', 'nexa-vpn', 'manifest.json'))) {
    errors.push('Missing staged nexa_dist_extras/extensions/nexa-vpn/manifest.json');
  }

  return { ok: errors.length === 0, errors };
}

function parseCliArgs(argv) {
  const opts = {
    braveCoreDir: '',
    dryRun: false,
    verifyOnly: false,
    skipPatches: false,
    skipAssets: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--brave-core' && argv[i + 1]) {
      opts.braveCoreDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--brave-core=')) {
      opts.braveCoreDir = path.resolve(arg.slice('--brave-core='.length));
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--verify-only') {
      opts.verifyOnly = true;
    } else if (arg === '--skip-patches') {
      opts.skipPatches = true;
    } else if (arg === '--skip-assets') {
      opts.skipAssets = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node apply-rebrand.mjs --brave-core <src/brave> [--dry-run] [--verify-only] [--skip-patches] [--skip-assets]');
      process.exit(0);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (!opts.braveCoreDir) {
      throw new Error('Missing required --brave-core <path> argument');
    }
    if (opts.verifyOnly) {
      const check = verifyRebrand(opts);
      if (!check.ok) {
        console.error('NEXA rebrand verification failed:');
        for (const e of check.errors) console.error(` - ${e}`);
        process.exit(1);
      }
      console.log(`NEXA rebrand verified cleanly at ${opts.braveCoreDir}`);
    } else {
      const result = applyRebrand(opts);
      console.log(
        `${opts.dryRun ? '[DRY RUN] ' : ''}Applied NEXA v${result.brandVersion} rebrand: `
          + `${result.changedCount} file(s) updated, ${result.appliedPatches.length} patch(es) applied.`,
      );
      if (!opts.dryRun) {
        const check = verifyRebrand(opts);
        if (!check.ok) {
          console.error('Post-apply verification failed:');
          for (const e of check.errors) console.error(` - ${e}`);
          process.exit(1);
        }
      }
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
