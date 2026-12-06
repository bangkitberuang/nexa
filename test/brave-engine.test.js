const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const ENGINE_DIR = path.join(ROOT, 'brave-engine');
const THEME_ROOT = path.join(ENGINE_DIR, 'branding', 'theme', 'app', 'theme');

let applyRebrand;
let verifyRebrand;
let loadBrandManifest;

test.before(async () => {
  ({ applyRebrand, verifyRebrand, loadBrandManifest } = await import(
    '../brave-engine/scripts/apply-rebrand.mjs'
  ));
});

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.subarray(0, 8).equals(pngSig), `${filePath} must have valid PNG signature`);
  assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `${filePath} must start with IHDR chunk`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function readIcoSizes(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.equal(buf.readUInt16LE(0), 0, `${filePath} ICO reserved header must be 0`);
  assert.equal(buf.readUInt16LE(2), 1, `${filePath} ICO type must be 1`);
  const count = buf.readUInt16LE(4);
  const sizes = [];
  for (let i = 0; i < count; i += 1) {
    const off = 6 + i * 16;
    const w = buf[off] || 256;
    const h = buf[off + 1] || 256;
    sizes.push([w, h]);
  }
  return sizes;
}

function createMockBraveCoreFixture(targetDir) {
  const files = {
    'app/brave_exe.ver': 'INTERNAL_NAME=brave_exe\nORIGINAL_FILENAME=brave.exe\n',
    'build/config.gni': `declare_args() {
  brave_product_name = "brave"
  brave_exe = ""
}
_product_brand = "Browser"
brave_dist_name = "brave"
brave_linux_package_name = "brave-browser"
if (is_brave_origin_branded) {
  brave_app_guid = "{F1EF32DE-F987-4289-81D2-6C4780027F9B}"
} else {
  brave_app_guid = "{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}"
}
if (brave_channel == "nightly") {
  brave_app_guid = "{C6CB981E-DB30-4876-8639-109F8933582C}"
} else if (brave_channel == "beta") {
  brave_app_guid = "{103BD053-949B-43A8-9120-2E424887DE11}"
} else if (brave_channel == "dev") {
  brave_app_guid = "{CB2150F2-595F-4633-891A-E39720CE0531}"
}
brave_product_dir_name = "BraveSoftware/Brave-$_product_brand$brave_product_dir_name_suffix"
brave_installer_exe = "brave_installer.exe"
brave_stub_installer_exe = "Brave$_product_brand$_channelSetup.exe"
brave_untagged_stub_installer_exe = "Brave\${_product_brand}Untagged$_channelSetup.exe"
brave_standalone_installer_exe = "Brave\${_product_brand}Standalone$_channelSetup.exe"
`,
    'build/win/BUILD.gn': `copy("copy_exe") {
  sources = [ "$root_out_dir/chrome.exe" ]
  outputs = [ "$root_out_dir/brave.exe" ]
  deps = [ "//chrome:reorder_imports" ]
}
copy("copy_pdb") {
  sources = [ "$root_out_dir/chrome.exe.pdb" ]
  outputs = [ "$root_out_dir/brave.exe.pdb" ]
  deps = [ "//chrome:reorder_imports" ]
}
`,
    'BUILD.gn': `sign("signed_brave_exe") {
  sources = [ "$root_out_dir/brave.exe" ]
  outputs = [ "$root_out_dir/presigned_binaries/brave.exe" ]
  deps = [ "//brave/build/win:copy_exe" ]
}
`,
    'patches/chrome-installer-mini_installer-chrome.release.patch': `diff --git a/chrome/installer/mini_installer/chrome.release b/chrome/installer/mini_installer/chrome.release
--- a/chrome/installer/mini_installer/chrome.release
+++ b/chrome/installer/mini_installer/chrome.release
@@ -6,7 +6,7 @@
 #
 # Chrome Application dir entries, sorted alphabetically.
 #
-chrome.exe: %(ChromeDir)s\\
+brave.exe: %(ChromeDir)s\\
 chrome_proxy.exe: %(ChromeDir)s\\
 #
 # Chrome version dir assembly manifest.
@@ -18,9 +18,19 @@ chrome_proxy.exe: %(ChromeDir)s\\
 #
 # Chrome version dir entries, sorted alphabetically.
 #
+brave.exe.sig: %(VersionDir)s\\
+brave_vpn_helper.exe: %(VersionDir)s\\
+brave_vpn_wireguard_service.exe: %(VersionDir)s\\BraveVpnWireguardService\\
+tunnel.dll: %(VersionDir)s\\BraveVpnWireguardService\\
+wireguard.dll: %(VersionDir)s\\BraveVpnWireguardService\\
+elevation_service.exe: %(VersionDir)s\\
 chrome.dll: %(VersionDir)s\\
+chrome.dll.sig: %(VersionDir)s\\
+brave_resources.pak: %(VersionDir)s\\
+brave_100_percent.pak: %(VersionDir)s\\
 chrome_100_percent.pak: %(VersionDir)s\\
 chrome_child.dll: %(VersionDir)s\\
+chrome_child.dll.sig: %(VersionDir)s\\
 chrome_elf.dll: %(VersionDir)s\\
 chrome_pwa_launcher.exe: %(VersionDir)s\\
 chrome_renderer.dll: %(VersionDir)s\\
`,
    'chromium_src/chrome/tools/build/win/create_installer_archive.py': `def SignAndCopyPreSignedBinaries(skip_signing, output_dir, staging_dir, current_version):
    src_dir = os.path.join(output_dir, 'presigned_binaries')
    chrome_dir = os.path.join(staging_dir, CHROME_DIR)
    shutil.copy(os.path.join(src_dir, 'brave.exe'), chrome_dir)
`,
    'chromium_src/chrome/common/chrome_constants.cc': `#if BUILDFLAG(IS_WIN)
const base::FilePath::CharType kBrowserProcessExecutableName[] = FPL("brave.exe");
const base::FilePath::CharType kHelperProcessExecutableName[] = FPL("brave.exe");
#elif BUILDFLAG(IS_POSIX)
const base::FilePath::CharType kBrowserProcessExecutableName[] = FPL("brave");
const base::FilePath::CharType kBrowserProcessExecutablePath[] = FPL("brave");
#endif
`,
    'chromium_src/chrome/installer/util/util_constants.h': `#define kGoogleUpdateIsMachineEnvVar kGoogleUpdateIsMachineEnvVar[] = "BraveSoftwareUpdateIsMachine";
#define kChromeExe kChromeExe[] = L"brave.exe";
`,
    'chromium_src/chrome/install_static/chromium_install_modes.h': `inline constexpr wchar_t kCompanyPathName[] = L"BraveSoftware";
#if defined(OFFICIAL_BUILD)
#if BUILDFLAG(IS_BRAVE_ORIGIN_BRANDED)
inline constexpr wchar_t kProductPathName[] = L"Brave-Origin";
#else
inline constexpr wchar_t kProductPathName[] = L"Brave-Browser";
#endif
#else
inline constexpr wchar_t kProductPathName[] = L"Brave-Browser-Development";
#endif
#if defined(OFFICIAL_BUILD)
#if BUILDFLAG(IS_BRAVE_ORIGIN_BRANDED)
inline constexpr auto kInstallModes = std::to_array<InstallConstants>({
    {
        .app_guid = L"{F1EF32DE-F987-4289-81D2-6C4780027F9B}",
        .base_app_name = L"Brave Origin",
        .base_app_id = L"BraveOrigin",
        .browser_prog_id_prefix = L"BraveOHTML",
        .browser_prog_id_description = L"Brave Origin HTML Document",
        .direct_launch_url_scheme = "brave-origin",
    },
});
#else
inline constexpr auto kInstallModes = std::to_array<InstallConstants>({
    {
        .app_guid = L"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}",
        .base_app_name = L"Brave",
        .base_app_id = L"Brave",
        .browser_prog_id_prefix = L"BraveHTML",
        .browser_prog_id_description = L"Brave HTML Document",
        .direct_launch_url_scheme = "brave-browser",
        .pdf_prog_id_prefix = L"BravePDF",
        .pdf_prog_id_description = L"Brave PDF Document",
        .active_setup_guid = L"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}",
        .toast_activator_clsid = {0x6c9646d, 0x2807, 0x44c0, {0x97, 0xd2, 0x6d, 0xa0, 0xdb, 0x62, 0x3d, 0xb4}},
        .elevator_clsid = {0x576b31af, 0x6369, 0x4b6b, {0x85, 0x60, 0xe4, 0xb2, 0x3, 0xa9, 0x7a, 0x8b}},
        .elevator_iid = {0xf396861e, 0x0c8e, 0x4c71, {0x82, 0x56, 0x2f, 0xae, 0x6d, 0x75, 0x9c, 0xe9}},
    },
    {
        .app_guid = L"{103BD053-949B-43A8-9120-2E424887DE11}",
        .base_app_name = L"Brave Beta",
        .base_app_id = L"BraveBeta",
        .browser_prog_id_prefix = L"BraveBHTML",
        .browser_prog_id_description = L"Brave Beta HTML Document",
        .direct_launch_url_scheme = "brave-browser-beta",
        .pdf_prog_id_prefix = L"BraveBPDF",
        .pdf_prog_id_description = L"Brave Beta PDF Document",
        .active_setup_guid = L"{103BD053-949B-43A8-9120-2E424887DE11}",
        .toast_activator_clsid = {0x9560028d, 0xcca, 0x49f0, {0x8d, 0x47, 0xef, 0x22, 0xbb, 0xc4, 0xb, 0xa7}},
        .elevator_clsid = {0x2313f1cd, 0x41f3, 0x4347, {0xbe, 0xc0, 0xd7, 0x22, 0xca, 0x41, 0x2c, 0x75}},
        .elevator_iid = {0x9ebad7ac, 0x6e1e, 0x4a1c, {0xaa, 0x85, 0x1a, 0x70, 0xca, 0xda, 0x8d, 0x82}},
    },
    {
        .app_guid = L"{CB2150F2-595F-4633-891A-E39720CE0531}",
        .base_app_name = L"Brave Dev",
        .base_app_id = L"BraveDev",
        .browser_prog_id_prefix = L"BraveDHTML",
        .browser_prog_id_description = L"Brave Dev HTML Document",
        .direct_launch_url_scheme = "brave-browser-dev",
        .pdf_prog_id_prefix = L"BraveDPDF",
        .pdf_prog_id_description = L"Brave Dev PDF Document",
        .active_setup_guid = L"{CB2150F2-595F-4633-891A-E39720CE0531}",
        .toast_activator_clsid = {0x20b22981, 0xf63a, 0x47a6, {0xa5, 0x47, 0x69, 0x1c, 0xc9, 0x4c, 0xae, 0xe0}},
        .elevator_clsid = {0x9129ed6a, 0x11d3, 0x43b7, {0xb7, 0x18, 0x8f, 0x82, 0x61, 0x45, 0x97, 0xa3}},
        .elevator_iid = {0x1e43c77b, 0x48e6, 0x4a4c, {0x9d, 0xb2, 0xc2, 0x97, 0x17, 0x06, 0xc2, 0x55}},
    },
    {
        .app_guid = L"{C6CB981E-DB30-4876-8639-109F8933582C}",
        .base_app_name = L"Brave Nightly",
        .base_app_id = L"BraveNightly",
        .browser_prog_id_prefix = L"BraveSSHTM",
        .browser_prog_id_description = L"Brave Nightly HTML Document",
        .direct_launch_url_scheme = "brave-browser-nightly",
        .pdf_prog_id_prefix = L"BraveSSPDF",
        .pdf_prog_id_description = L"Brave Nightly PDF Document",
        .active_setup_guid = L"{C6CB981E-DB30-4876-8639-109F8933582C}",
        .toast_activator_clsid = {0xf2edbc59, 0x7217, 0x4da5, {0xa2, 0x59, 0x3, 0x2, 0xda, 0x6a, 0x0, 0xe1}},
        .elevator_clsid = {0x1ce2f84f, 0x70cb, 0x4389, {0x87, 0xdb, 0xd0, 0x99, 0x48, 0x30, 0xbb, 0x17}},
        .elevator_iid = {0x1db2116f, 0x71b7, 0x49f0, {0x89, 0x70, 0x33, 0xb1, 0xda, 0xcf, 0xb0, 0x72}},
    },
});
#endif
#else
inline constexpr auto kInstallModes = std::to_array<InstallConstants>({
    {
        .app_guid = L"",
        .base_app_name = L"Brave Development",
        .base_app_id = L"BraveDevelopment",
        .browser_prog_id_prefix = L"BraveDevHTM",
        .browser_prog_id_description = L"Brave Development HTML Document",
        .direct_launch_url_scheme = "brave-browser-development",
        .pdf_prog_id_prefix = L"BraveDevPDF",
        .pdf_prog_id_description = L"Brave Development PDF Document",
        .active_setup_guid = L"{D6527C63-5CDD-4EF3-9299-1504E17CBD18}",
        .toast_activator_clsid = {0xeb41c6e8, 0xba35, 0x4c06, {0x96, 0xe8, 0x6f, 0x30, 0xf1, 0x8c, 0xa5, 0x5c}},
        .elevator_clsid = {0x5693e62d, 0xd6, 0x4421, {0xaf, 0xe8, 0x58, 0xf3, 0xc9, 0x47, 0x43, 0x6a}},
        .elevator_iid = {0x17239bf1, 0xa1dc, 0x4642, {0x84, 0x6c, 0x1b, 0xac, 0x85, 0xf9, 0x6a, 0x10}},
    },
});
#endif
`,
    'chromium_src/chrome/install_static/install_modes.cc': `std::wstring GetClientsKeyPath(const wchar_t* app_guid) {
  return std::wstring(L"Software\\\\BraveSoftware\\\\Update\\\\Clients\\\\").append(app_guid);
}
std::wstring GetClientStateKeyPath(const wchar_t* app_guid) {
  return std::wstring(L"Software\\\\BraveSoftware\\\\Update\\\\ClientState\\\\").append(app_guid);
}
std::wstring GetClientStateMediumKeyPath(const wchar_t* app_guid) {
  return std::wstring(L"Software\\\\BraveSoftware\\\\Update\\\\ClientStateMedium\\\\").append(app_guid);
}
`,
    'chromium_src/chrome/installer/mini_installer/mini_installer_constants.cc': `#if defined(OFFICIAL_BUILD)
const wchar_t kClientsKeyBase[] = L"Software\\\\BraveSoftware\\\\Update\\\\Clients\\\\";
const wchar_t kClientStateKeyBase[] = L"Software\\\\BraveSoftware\\\\Update\\\\ClientState\\\\";
const wchar_t kCleanupRegistryKey[] = L"Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Uninstall\\\\Brave";
#else
const wchar_t kClientsKeyBase[] = L"Software\\\\Brave-Browser-Development";
const wchar_t kClientStateKeyBase[] = L"Software\\\\Brave-Browser-Development";
const wchar_t kCleanupRegistryKey[] = L"Software\\\\Brave-Browser-Development";
#endif
`,
    'chromium_src/chrome/installer/mini_installer/chrome_appid.cc': `#if BUILDFLAG(IS_BRAVE_ORIGIN_BRANDED)
const wchar_t kAppGuid[] = L"{F1EF32DE-F987-4289-81D2-6C4780027F9B}";
#else
const wchar_t kAppGuid[] = L"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}";
const wchar_t kBetaAppGuid[] = L"{103BD053-949B-43A8-9120-2E424887DE11}";
const wchar_t kDevAppGuid[] = L"{CB2150F2-595F-4633-891A-E39720CE0531}";
const wchar_t kSxSAppGuid[] = L"{C6CB981E-DB30-4876-8639-109F8933582C}";
#endif
`,
    'chromium_src/chrome/installer/util/google_update_constants.cc': `#if BUILDFLAG(IS_BRAVE_ORIGIN_BRANDED)
const wchar_t kChromeUpgradeCode[] = L"{F1EF32DE-F987-4289-81D2-6C4780027F9B}";
#else
const wchar_t kChromeUpgradeCode[] = L"{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}";
#endif
const wchar_t kGoogleUpdateUpgradeCode[] = L"{B131C935-9BE6-41DA-9599-1F776BEB8019}";
const wchar_t kGoogleUpdateSetupExe[] = L"BraveUpdateSetup.exe";
const wchar_t kRegPathClients[] = L"Software\\\\BraveSoftware\\\\Update\\\\Clients";
const wchar_t kRegPathClientState[] = L"Software\\\\BraveSoftware\\\\Update\\\\ClientState";
const wchar_t kRegPathClientStateMedium[] = L"Software\\\\BraveSoftware\\\\Update\\\\ClientStateMedium";
const wchar_t kRegPathGoogleUpdate[] = L"Software\\\\BraveSoftware\\\\Update";
`,
    'chromium_src/chrome/common/chrome_paths_linux.cc': `*result = config_dir.Append("BraveSoftware/Brave-Browser" + data_dir_suffix);
`,
    'app/brave_strings.grd': `<?xml version="1.0" encoding="UTF-8"?>
<grit base_dir="." latest_public_release="0" current_release="1" source_lang_id="en">
  <release seq="1">
    <messages fallback_to_english="true">
      <if expr="_is_chrome_for_testing_branded">
        <then>
          <message name="IDS_PRODUCT_NAME" desc="Name">Brave for Testing</message>
          <message name="IDS_SHORT_PRODUCT_NAME" desc="Short">Brave for Testing</message>
        </then>
        <else>
          <message name="IDS_PRODUCT_NAME" desc="Name">Brave</message>
          <message name="IDS_SHORT_PRODUCT_NAME" desc="Short">Brave</message>
        </else>
      </if>
      <message name="IDS_SXS_SHORTCUT_NAME">Brave Nightly</message>
      <message name="IDS_SHORTCUT_NAME_BETA">Brave Beta</message>
      <message name="IDS_SHORTCUT_NAME_DEV">Brave Dev</message>
      <message name="IDS_PRODUCT_DESCRIPTION" desc="Browser description">
        Brave is a web browser that runs webpages and applications with lightning speed. Browse safely with Brave.
      </message>
      <if expr="_is_chrome_for_testing_branded">
        <then>
          <message name="IDS_ABOUT_VERSION_COMPANY_NAME" desc="Company">Brave LLC</message>
          <message name="IDS_ABOUT_VERSION_COPYRIGHT" desc="Copyright">Copyright © <ph name="YEAR">{0,date,y}<ex>2016</ex></ph> The Brave Authors. All rights reserved.</message>
        </then>
        <else>
          <message name="IDS_ABOUT_VERSION_COMPANY_NAME" desc="Company">Brave Software Inc</message>
          <message name="IDS_ABOUT_VERSION_COPYRIGHT" desc="Copyright">Copyright © <ph name="YEAR">{0,date,y}<ex>2016</ex></ph> The Brave Authors. All rights reserved.</message>
        </else>
      </if>
      <message name="IDS_APP_MENU_PRODUCT_NAME" desc="Menu">Brave</message>
      <message name="IDS_HELPER_NAME" desc="Helper">Brave Helper</message>
      <message name="IDS_SHORT_HELPER_NAME" desc="Short helper">Brave Helper</message>
      <message name="IDS_WELCOME_TO_CHROME" desc="Welcome">Welcome to Brave; new browser window opened</message>
      <message name="IDS_FIRST_RUN_DIALOG_WINDOW_TITLE" desc="FirstRun">Welcome to Brave</message>
    </messages>
  </release>
</grit>
`,
    'browser/resources/brave_welcome_page/components/step_header.tsx': `import * as React from 'react'
import Icon from '@brave/leo/react/icon'

export function StepHeader() {
  return (
    <div className='step-header'>
      <Icon name='social-brave-release-favicon-fullheight-color' />
    </div>
  )
}
`,
    'components/resources/brave_welcome_strings.grdp': `<?xml version="1.0" encoding="UTF-8"?>
<grit-part>
  <message name="IDS_WELCOME_HEADER" desc="Header">Welcome to Brave</message>
  <message name="IDS_BRAVE_WELCOME_DESC" desc="Desc">Get Brave protection on every link you click. Just set Brave as default and browse. Privately.</message>
  <message name="IDS_BRAVE_WELCOME_SET_DEFAULT_BUTTON_LABEL" desc="Btn">Set Brave as default browser</message>
  <message name="IDS_BRAVE_WELCOME_HELP_IMPROVE_BRAVE_TITLE" desc="Help">Help make Brave better.</message>
  <message name="IDS_BRAVE_WELCOME_SEND_INSIGHTS_LABEL" desc="Insights">Share insights about Brave's users.</message>
  <message name="IDS_BRAVE_WELCOME_CHANGE_SETTINGS_NOTE" desc="Settings">Change these choices at any time in Brave at <ph name="LINK_BEFORE1">$1</ph>brave://settings/privacy<ph name="LINK_AFTER2">/$1</ph>.</message>
  <message name="IDS_BRAVE_WELCOME_SELECT_THEME_NOTE" desc="Theme">You can change this at any time in Brave settings.</message>
</grit-part>
`,
    'components/resources/brave_welcome_page_strings.grdp': `<?xml version="1.0" encoding="UTF-8"?>
<grit-part>
  <message name="IDS_WELCOME_PAGE_TITLE" formatter_data="webui=BraveWelcomePage">Welcome to Brave</message>
  <message name="IDS_WELCOME_PAGE_WELCOME_STEP_TEXT" formatter_data="webui=BraveWelcomePage">Experience the web without being watched. Brave shields you from trackers.</message>
  <message name="IDS_WELCOME_PAGE_SET_AS_DEFAULT_BUTTON_LABEL" formatter_data="webui=BraveWelcomePage">Set Brave as default</message>
  <message name="IDS_WELCOME_PAGE_IMPORT_STEP_TEXT2" formatter_data="webui=BraveWelcomePage">You can also do this later in Brave's settings.</message>
</grit-part>
`,
    'components/components_brave_strings.grd': `<?xml version="1.0" encoding="UTF-8"?>
<grit base_dir="." latest_public_release="0" current_release="1" source_lang_id="en">
  <release seq="1">
    <messages fallback_to_english="true">
      <message name="IDS_ERRORPAGES_SUGGESTION_FIREWALL_CONFIG_HEADER" desc="Firewall">
        Allow Brave to access the network in your firewall settings.
      </message>
      <message name="IDS_ERRORPAGES_SUMMARY_BLOCKED_BY_CLIENT" desc="Blocked">
        This page has been blocked by Brave
      </message>
      <if expr="is_linux">
        <message name="IDS_ERRORPAGES_SUGGESTION_PROXY_DISABLE_PLATFORM" desc="Linux">
          Go to the Brave menu &gt; Settings
        </message>
      </if>
      <if expr="is_win">
        <message name="IDS_ERRORPAGES_SUGGESTION_PROXY_DISABLE_PLATFORM" desc="Win">
          Go to the Brave menu &gt; Settings
        </message>
        <message name="IDS_PAYMENTS_AUTOFILL_MANDATORY_REAUTH_PROMPT" desc="Pay">
          Brave is trying to modify settings for filling payment methods.
        </message>
        <message name="IDS_PAYMENTS_AUTOFILL_EDIT_CARD_MANDATORY_REAUTH_PROMPT" desc="PayEdit">
          Brave is trying to edit payment methods.
        </message>
      </if>
      <message name="IDS_FLAGS_UI_RELAUNCH_NOTICE" desc="Relaunch">
        Your changes will take effect the next time you relaunch Brave.
      </message>
      <message name="IDS_CRASH_DISABLED_MESSAGE" desc="Crash">
        Crash reporting is not available in Brave.
      </message>
      <message name="IDS_SHORT_PRODUCT_LOGO_ALT_TEXT" desc="Alt">
        Brave logo
      </message>
    </messages>
  </release>
</grit>
`,
  };

  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body, 'utf8');
  }
}

test('brave-engine manifest syncs with package.json and uses unique NEXA Windows GUIDs', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const brand = loadBrandManifest();

  assert.equal(brand.nexaVersion, pkg.version);
  assert.equal(brand.upstream.tag, 'v1.100.62');
  assert.equal(brand.binary.windowsExe, 'nexa.exe');
  assert.equal(brand.product.fullName, 'NEXA Kitt Browser');

  const guidRegex = /^\{[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}\}$/;
  const guids = Object.values(brand.windowsGuids);
  assert.equal(guids.length, 5);
  assert.equal(new Set(guids).size, 5, 'All 5 NEXA Windows GUIDs must be distinct');
  for (const guid of guids) {
    assert.match(guid, guidRegex);
  }

  const upstreamBraveGuids = new Set([
    '{AFE6A462-C574-4B8A-AF43-4CC60DF4563B}',
    '{103BD053-949B-43A8-9120-2E424887DE11}',
    '{CB2150F2-595F-4633-891A-E39720CE0531}',
    '{C6CB981E-DB30-4876-8639-109F8933582C}',
    '{B131C935-9BE6-41DA-9599-1F776BEB8019}',
    '{F1EF32DE-F987-4289-81D2-6C4780027F9B}',
    '{56DA94FD-D872-416B-BFC4-1D7011DA7473}',
    '{716D6A4A-D071-47A8-AC64-DBDE3EE3797B}',
    '{50474E96-9CD2-4BC8-B0A7-0D4B6EF2E709}',
  ]);
  for (const guid of guids) {
    assert.equal(upstreamBraveGuids.has(guid), false, `NEXA GUID ${guid} must not collide with Brave upstream`);
  }
});

test('generated NEXA branding PNGs, SVG, and multi-size ICOs match brave-core exact dimensions', () => {
  const expectedPngDimensions = {
    'brave/product_logo_22_mono.png': [22, 22],
    'brave/product_logo_24.png': [24, 24],
    'brave/product_logo_48.png': [48, 48],
    'brave/product_logo_64.png': [64, 64],
    'brave/product_logo_128.png': [128, 128],
    'brave/product_logo_256.png': [256, 256],
    'brave/product_logo_128_development.png': [128, 128],
    'brave/product_logo_128_beta.png': [128, 128],
    'brave/product_logo_128_dev.png': [128, 128],
    'brave/product_logo_128_nightly.png': [128, 128],
    'brave/win/tiles/Logo.png': [600, 600],
    'brave/win/tiles/SmallLogo.png': [176, 176],
    'default_100_percent/brave/product_logo_16.png': [16, 16],
    'default_100_percent/brave/product_logo_32.png': [32, 32],
    'default_100_percent/brave/product_logo_32_development.png': [32, 32],
    'default_100_percent/brave/product_logo_32_beta.png': [32, 32],
    'default_100_percent/brave/product_logo_32_dev.png': [32, 32],
    'default_100_percent/brave/product_logo_32_nightly.png': [32, 32],
    'default_100_percent/brave/product_logo_name_22.png': [70, 22],
    'default_100_percent/brave/product_logo_name_22_white.png': [70, 22],
    'default_100_percent/brave/product_logo_name_48.png': [154, 48],
    'default_100_percent/brave/product_logo_white.png': [184, 58],
    'default_200_percent/brave/product_logo_16.png': [32, 32],
    'default_200_percent/brave/product_logo_16_development.png': [32, 32],
    'default_200_percent/brave/product_logo_16_beta.png': [32, 32],
    'default_200_percent/brave/product_logo_16_dev.png': [32, 32],
    'default_200_percent/brave/product_logo_16_nightly.png': [32, 32],
    'default_200_percent/brave/product_logo_32.png': [64, 64],
    'default_200_percent/brave/product_logo_32_development.png': [64, 64],
    'default_200_percent/brave/product_logo_32_beta.png': [64, 64],
    'default_200_percent/brave/product_logo_32_dev.png': [64, 64],
    'default_200_percent/brave/product_logo_32_nightly.png': [64, 64],
    'default_200_percent/brave/product_logo_name_22.png': [142, 44],
    'default_200_percent/brave/product_logo_name_22_white.png': [142, 44],
    'default_200_percent/brave/product_logo_name_48.png': [309, 96],
    'default_200_percent/brave/product_logo_white.png': [368, 114],
  };

  for (const [rel, [expW, expH]] of Object.entries(expectedPngDimensions)) {
    const abs = path.join(THEME_ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing PNG asset: ${rel}`);
    const { width, height } = readPngDimensions(abs);
    assert.equal(width, expW, `${rel} width mismatch`);
    assert.equal(height, expH, `${rel} height mismatch`);
  }

  const icoFiles = [
    'brave.ico',
    'brave_file.ico',
    'app_list.ico',
    'app_list_sxs.ico',
    'brave_development.ico',
    'brave_beta.ico',
    'brave_file_beta.ico',
    'brave_dev.ico',
    'brave_file_dev.ico',
    'brave_canary.ico',
    'brave_file_nightly.ico',
  ];
  for (const ico of icoFiles) {
    const abs = path.join(THEME_ROOT, 'brave', 'win', ico);
    assert.ok(fs.existsSync(abs), `Missing ICO asset: ${ico}`);
    const sizes = readIcoSizes(abs);
    assert.ok(sizes.length >= 5, `${ico} must embed at least 5 resolutions`);
    assert.ok(sizes.some(([w, h]) => w === 256 && h === 256), `${ico} must include 256x256 frame`);
  }

  const svg = fs.readFileSync(path.join(THEME_ROOT, 'brave', 'product_logo.svg'), 'utf8');
  assert.match(svg, /^<svg\b/);

  const welcomeAssetsDir = path.join(ENGINE_DIR, 'branding', 'welcome', 'components', 'brave_welcome_ui', 'assets');
  for (const fname of ['brave_logo_3d@2x.webp', 'brave_origin_logo@2x.webp']) {
    const webpPath = path.join(welcomeAssetsDir, fname);
    assert.ok(fs.existsSync(webpPath), `Missing welcome WebP logo: ${fname}`);
    const head = fs.readFileSync(webpPath).subarray(0, 12);
    assert.equal(head.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(head.subarray(8, 12).toString('ascii'), 'WEBP');
  }
  const webpInfo = execFileSync('python3', [
    '-c',
    `from PIL import Image; im = Image.open(r"${path.join(welcomeAssetsDir, 'brave_logo_3d@2x.webp')}"); print(f"{im.width}x{im.height}:{im.mode}")`,
  ]).toString().trim();
  assert.equal(webpInfo, '200x239:RGBA');
});

test('applyRebrand rebrands mock brave-core@v1.100.62 cleanly, preserves XML, and is idempotent', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexa-brave-mock-'));
  try {
    createMockBraveCoreFixture(tmpDir);

    const preCheck = verifyRebrand({ braveCoreDir: tmpDir });
    assert.equal(preCheck.ok, false, 'Unpatched fixture must fail verification');

    const first = applyRebrand({ braveCoreDir: tmpDir, skipPatches: true });
    assert.ok(first.changedCount > 0, 'First applyRebrand pass must update files');

    const postCheck = verifyRebrand({ braveCoreDir: tmpDir });
    assert.equal(postCheck.ok, true, `Expected clean verification, got: ${postCheck.errors.join('; ')}`);

    const branding = fs.readFileSync(path.join(tmpDir, 'app/theme/brave/BRANDING'), 'utf8');
    assert.match(branding, /COMPANY_FULLNAME=Bangkit Beruang Ecosystem/);
    assert.match(branding, /PRODUCT_FULLNAME=NEXA Kitt Browser/);
    assert.match(branding, /MAC_TEAM_ID=$/m);

    const winBuildGn = fs.readFileSync(path.join(tmpDir, 'build/win/BUILD.gn'), 'utf8');
    assert.match(winBuildGn, /sources = \[ "\$root_out_dir\/chrome\.exe" \]/);
    assert.match(winBuildGn, /outputs = \[ "\$root_out_dir\/nexa\.exe" \]/);

    const releasePatch = fs.readFileSync(
      path.join(tmpDir, 'patches/chrome-installer-mini_installer-chrome.release.patch'),
      'utf8',
    );
    assert.match(releasePatch, /\+nexa\.exe: %\(ChromeDir\)s\\/);
    assert.match(releasePatch, /\+nexa\.exe\.sig: %\(VersionDir\)s\\/);
    assert.match(releasePatch, /^@@ -18,9 \+18,15 @@/m);
    assert.equal(releasePatch.includes('brave_vpn_helper.exe'), false);
    assert.equal(releasePatch.includes('wireguard.dll'), false);

    execFileSync('python3', [
      '-c',
      `import xml.etree.ElementTree as ET
for p in [
    r"${path.join(tmpDir, 'app/brave_strings.grd')}",
    r"${path.join(tmpDir, 'components/components_brave_strings.grd')}",
    r"${path.join(tmpDir, 'components/resources/brave_welcome_strings.grdp')}",
    r"${path.join(tmpDir, 'components/resources/brave_welcome_page_strings.grdp')}",
]:
    ET.parse(p)`,
    ]);

    const stepHeader = fs.readFileSync(
      path.join(tmpDir, 'browser/resources/brave_welcome_page/components/step_header.tsx'),
      'utf8',
    );
    assert.match(stepHeader, /aria-label="NEXA Kitt Browser"/);
    assert.equal(stepHeader.includes('@brave/leo/react/icon'), false);

    const welcomeStrings = fs.readFileSync(
      path.join(tmpDir, 'components/resources/brave_welcome_strings.grdp'),
      'utf8',
    );
    assert.match(welcomeStrings, /Welcome to NEXA Kitt Browser/);
    assert.match(welcomeStrings, /brave:\/\/settings\/privacy/);

    assert.ok(fs.existsSync(path.join(tmpDir, 'components/brave_welcome_ui/assets/brave_logo_3d@2x.webp')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'nexa_dist_extras/initial_preferences')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'nexa_dist_extras/nexa-windows-policies.reg')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'nexa_dist_extras/Launch-NEXA.bat')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'nexa_dist_extras/Launch-NEXA-with-KittDesk.bat')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'nexa_dist_extras/extensions/kittdesk/manifest.json')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'nexa_dist_extras/extensions/nexa-vpn/manifest.json')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'nexa_dist_extras/vpn/vpn-engine.json')));

    execFileSync('node', [
      path.join(ENGINE_DIR, 'scripts/apply-rebrand.mjs'),
      '--brave-core',
      tmpDir,
      '--verify-only',
    ]);

    const second = applyRebrand({ braveCoreDir: tmpDir, skipPatches: true });
    assert.equal(second.changedCount, 0, `Second applyRebrand pass must be idempotent, got: ${second.changedFiles.join(', ')}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GN config, policies, and GitHub Actions workflow are valid', () => {
  const gnConfig = JSON.parse(fs.readFileSync(path.join(ENGINE_DIR, 'config/nexa.gn.json'), 'utf8'));
  assert.equal(gnConfig.brave_product_name, 'nexa');
  assert.equal(gnConfig.enable_brave_rewards, false);
  assert.equal(gnConfig.enable_brave_wallet, false);
  assert.equal(gnConfig.enable_brave_news, false);
  assert.equal(gnConfig.enable_brave_talk, false);
  assert.equal(gnConfig.enable_brave_vpn_v1, false);
  assert.equal(gnConfig.enable_brave_vpn_v2, false);
  assert.equal(gnConfig.enable_ai_chat, false);
  assert.equal(gnConfig.skip_signing, true);
  assert.equal(gnConfig.enable_cdm_host_verification, false);

  const initPrefs = JSON.parse(fs.readFileSync(path.join(ENGINE_DIR, 'policies/initial_preferences'), 'utf8'));
  assert.equal(initPrefs.brave.rewards.enabled, false);
  assert.equal(initPrefs.brave.p3a.enabled, false);

  const workflowPath = path.join(ROOT, '.github/workflows/build-nexa-brave-win.yml');
  const workflowText = fs.readFileSync(workflowPath, 'utf8');
  assert.match(workflowText, /workflow_dispatch:/);
  assert.match(workflowText, /build-windows\.ps1/);
  assert.match(workflowText, /actions\/upload-artifact@v4/);
});
