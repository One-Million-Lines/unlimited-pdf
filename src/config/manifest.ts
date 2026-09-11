import { APP_VERSION } from './version';

/**
 * Per-browser Manifest V3 generator.
 *
 * Permission philosophy (spec §7.7): request the minimum. UnlimitedPDF ships
 * with only `storage` and `activeTab`. Broad host access is requested at
 * runtime, one origin at a time, only when the user explicitly imports a PDF.
 *
 *   - Chrome / Edge: service_worker (module), minimum_chrome_version.
 *   - Firefox:       background.scripts array, browser_specific_settings.gecko,
 *                    no minimum_chrome_version.
 */

export type BuildTarget = 'chrome' | 'edge' | 'firefox';

export const MIN_CHROME_VERSION = '116';
export const MIN_FIREFOX_VERSION = '121.0';
export const GECKO_ID = 'unlimited-pdf@onemillionlines.com';

export function buildManifest(target: BuildTarget = 'chrome'): Record<string, unknown> {
  const icons = {
    '16': 'icons/icon-16.png',
    '32': 'icons/icon-32.png',
    '48': 'icons/icon-48.png',
    '128': 'icons/icon-128.png',
  };

  const base: Record<string, unknown> = {
    manifest_version: 3,
    name: '__MSG_extName__',
    short_name: '__MSG_extShortName__',
    version: APP_VERSION,
    default_locale: 'en',
    description: '__MSG_extDesc__',
    icons,
    action: {
      default_popup: 'popup/index.html',
      default_title: '__MSG_actionTitle__',
      default_icon: icons,
    },
    options_ui: {
      page: 'options/index.html',
      open_in_tab: true,
    },
    permissions: ['storage', 'activeTab'],
    optional_permissions: ['contextMenus'],
    optional_host_permissions: ['http://*/*', 'https://*/*'],
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
    },
  };

  if (target === 'firefox') {
    return {
      ...base,
      background: {
        scripts: ['service-worker.js'],
        type: 'module',
      },
      browser_specific_settings: {
        gecko: {
          id: GECKO_ID,
          strict_min_version: MIN_FIREFOX_VERSION,
        },
      },
    };
  }

  // Chrome and Edge — identical Chromium-based manifest.
  return {
    ...base,
    minimum_chrome_version: MIN_CHROME_VERSION,
    background: {
      service_worker: 'service-worker.js',
      type: 'module',
    },
  };
}

export default buildManifest;
