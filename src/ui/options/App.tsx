import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../shared/icons';
import { APP_VERSION } from '../../config/version';
import { t } from '../../shared/i18n';
import {
  loadSettings,
  updateSettings,
  resetSettings,
  DEFAULT_SETTINGS,
  type Settings,
} from '../../core/persistence/settings';

const GITHUB_URL = 'https://github.com/One-Million-Lines/unlimited-pdf';
const PRIVACY_URL = 'https://onemillionlines.com/privacy/unlimitedpdf';

export function OptionsApp() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [contextMenu, setContextMenu] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void loadSettings().then(setSettings);
    if (typeof chrome !== 'undefined' && chrome.permissions) {
      chrome.permissions.contains({ permissions: ['contextMenus'] }, (has) => setContextMenu(Boolean(has)));
    }
  }, []);

  const patch = async (p: Partial<Settings>) => setSettings(await updateSettings(p));

  const toggleContextMenu = async (on: boolean) => {
    if (!chrome?.permissions) return;
    if (on) {
      const granted = await chrome.permissions.request({ permissions: ['contextMenus'] }).catch(() => false);
      setContextMenu(Boolean(granted));
    } else {
      await chrome.permissions.remove({ permissions: ['contextMenus'] }).catch(() => false);
      setContextMenu(false);
    }
  };

  const clearAll = async () => {
    setSettings(await resetSettings());
    setStatus(t('optionsSettingsCleared'));
    setTimeout(() => setStatus(null), 2600);
  };

  return (
    <div class="opt">
      <div class="opt-head">
        <div class="opt-logo" aria-hidden="true"><Icon name="file" size={22} /></div>
        <div>
          <h1>{t('optionsTitle')}</h1>
          <div class="ver">{t('optionsVersionInfo', APP_VERSION)}</div>
        </div>
      </div>

      <section class="card" style="padding:4px 4px;">
        <h2 style="padding:12px 16px 0;">{t('optionsPreferences')}</h2>
        <Toggle
          label={t('optionsRememberRecentTools')}
          desc={t('optionsRememberRecentToolsDesc')}
          checked={settings.rememberRecentTools}
          onChange={(v) => void patch({ rememberRecentTools: v, recentTools: v ? settings.recentTools : [] })}
        />
        <div class="setting">
          <div class="txt">
            <div class="t">{t('optionsDefaultExportResolution')}</div>
            <div class="d">{t('optionsDefaultExportResolutionDesc')}</div>
          </div>
          <select
            value={settings.defaultDpi}
            onChange={(e) => void patch({ defaultDpi: Number((e.target as HTMLSelectElement).value) })}
          >
            {[72, 96, 150, 200, 300].map((d) => <option value={d} key={d}>{d} DPI</option>)}
          </select>
        </div>
        <Toggle
          label={t('optionsCrashRecovery')}
          desc={t('optionsCrashRecoveryDesc')}
          checked={settings.crashRecoveryEnabled}
          onChange={(v) => void patch({ crashRecoveryEnabled: v })}
        />
      </section>

      <section class="card" style="padding:4px 4px;">
        <h2 style="padding:12px 16px 0;">{t('optionsOptionalFeature')}</h2>
        <Toggle
          label={t('optionsContextMenuLabel')}
          desc={t('optionsContextMenuDesc')}
          checked={contextMenu}
          onChange={(v) => void toggleContextMenu(v)}
        />
      </section>

      <section class="card" style="padding:16px;">
        <h2>{t('optionsPrivacy')}</h2>
        <ul class="promise-list">
          {[
            t('optionsPromiseLocal'),
            t('optionsPromiseNoTracking'),
            t('optionsPromiseNoRecentDocs'),
            t('optionsPromiseFutureDownloads'),
          ].map((t) => (
            <li key={t}><Icon name="check" size={15} /> {t}</li>
          ))}
        </ul>
        <div class="row" style="margin-top:12px; gap:8px;">
          <button class="btn btn-danger" onClick={() => void clearAll()}><Icon name="trash" size={15} /> {t('optionsClearAllLocalData')}</button>
          {status && <span class="small" style="color:var(--ok);">{status}</span>}
        </div>
        <p class="small muted" style="margin-top:10px;">
          <a class="link" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">{t('optionsReadPrivacy')}</a>
        </p>
      </section>

      <section class="card" style="padding:16px;">
        <h2>{t('optionsAbout')}</h2>
        <p class="small muted">
          {t('optionsAboutText')}
        </p>
        <div class="row" style="gap:14px; margin-top:8px;">
          <a class="link" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">{t('optionsSourceCode')}</a>
          <a class="link" href={`${GITHUB_URL}/issues`} target="_blank" rel="noopener noreferrer">{t('optionsReportIssue')}</a>
          <a class="link" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">{t('optionsPrivacyPolicy')}</a>
        </div>
      </section>
    </div>
  );
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div class="setting">
      <div class="txt">
        <div class="t">{label}</div>
        <div class="d">{desc}</div>
      </div>
      <label class="switch">
        <input type="checkbox" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} aria-label={label} />
        <span class="track" />
      </label>
    </div>
  );
}
