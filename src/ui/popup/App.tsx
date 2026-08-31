import { useEffect, useMemo, useState } from 'preact/hooks';
import { Icon } from '../shared/icons';
import { buildWorkspaceUrl, looksLikePdfUrl } from '../shared/nav';
import { CATEGORIES, TOOLS, toolsByCategory, getTool, categoryLabel, type ToolDef } from '../../tools/catalog';
import { loadSettings } from '../../core/persistence/settings';
import { t } from '../../shared/i18n';
import { APP_VERSION } from '../../config/version';

const GITHUB_URL = 'https://github.com/One-Million-Lines/unlimited-pdf';
const FEEDBACK_API_URL = 'https://api.onemillionlines.com/api/extension-feedback';
const FEEDBACK_EXTENSION = 'unlimited-pdf';
type FeedbackType = 'bug' | 'suggestion' | 'praise' | 'other';

function openWorkspace(params: { tool?: string; importUrl?: string } = {}): void {
  const url = buildWorkspaceUrl(params);
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    chrome.tabs.create({ url });
    window.close();
  } else {
    window.open(url, '_blank');
  }
}

export function PopupApp() {
  const [tabUrl, setTabUrl] = useState<string | undefined>(undefined);
  const [recent, setRecent] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    (async () => {
      const settings = await loadSettings();
      if (settings.rememberRecentTools) setRecent(settings.recentTools);
    })();
    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        setTabUrl(tabs[0]?.url);
      });
    }
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return TOOLS.filter((t) => t.name.toLowerCase().includes(q) || t.short.toLowerCase().includes(q));
  }, [query]);

  const isPdfTab = looksLikePdfUrl(tabUrl);

  return (
    <div class="popup">
      <div class="popup-head">
        <div class="popup-logo" aria-hidden="true">
          <Icon name="file" size={18} />
        </div>
        <div>
          <div class="popup-title">
            Unlimited<span>PDF</span>
          </div>
          <div class="popup-sub">{t('productSubtitle')}</div>
        </div>
        <div class="spacer" />
        <button
          class="btn btn-ghost btn-icon"
          title={t('commonSettings')}
          aria-label={t('commonSettings')}
          onClick={() => chrome.runtime?.openOptionsPage?.()}
        >
          <Icon name="settings" size={18} />
        </button>
      </div>

      <div class="primary-actions">
        <button class="btn btn-primary" onClick={() => openWorkspace()}>
          <Icon name="plus" size={18} /> {t('popupOpenPdfOrFiles')}
        </button>
        {isPdfTab && (
          <button class="btn" onClick={() => openWorkspace({ importUrl: tabUrl })}>
            <Icon name="file" size={16} /> {t('popupUsePdfFromTab')}
          </button>
        )}
      </div>

      <div class="tool-search">
        <Icon name="search" size={16} />
        <input
          type="text"
          placeholder={t('popupSearchTools')}
          aria-label={t('popupSearchTools')}
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        />
      </div>

      {recent.length > 0 && !filtered && (
        <div class="cat">
          <h3>{t('popupRecent')}</h3>
          <div class="recent-row">
            {recent
              .map((id) => getTool(id))
              .filter((t): t is ToolDef => Boolean(t))
              .map((t) => (
                <button key={t.id} class="chip" onClick={() => openWorkspace({ tool: t.id })}>
                  {t.name}
                </button>
              ))}
          </div>
        </div>
      )}

      {filtered ? (
        <div class="cat">
          <h3>{t('popupResults')}</h3>
          <ToolGrid tools={filtered} />
        </div>
      ) : (
        CATEGORIES.map((cat) => (
          <div class="cat" key={cat}>
            <h3>{categoryLabel(cat)}</h3>
            <ToolGrid tools={toolsByCategory(cat)} />
          </div>
        ))
      )}

      <div class="privacy-line">
        <Icon name="shield" size={15} />
        {t('popupPrivacyLine')}
      </div>

      <div class="popup-foot">
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
          {t('commonOpenSource')}
        </a>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setFeedbackOpen(true);
          }}
        >
          {t('commonFeedback')}
        </a>
        <span class="spacer" />
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            chrome.runtime?.openOptionsPage?.();
          }}
        >
          {t('popupSettingsAbout')}
        </a>
      </div>
      {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
    </div>
  );
}

function FeedbackModal({ onClose }: { onClose: () => void }) {
  const [type, setType] = useState<FeedbackType>('bug');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const submit = async () => {
    const text = description.trim();
    if (!text) {
      setError(t('feedbackEmptyError'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(FEEDBACK_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extension: FEEDBACK_EXTENSION,
          version: APP_VERSION,
          type,
          description: text,
          honeypot,
          timestamp: new Date().toISOString(),
        }),
      });
      if (!response.ok) throw new Error(t('feedbackRequestFailed'));
      setSuccess(true);
      setDescription('');
      setHoneypot('');
    } catch {
      setError(t('feedbackSendError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div class="feedback-modal" onClick={(e) => { if (e.currentTarget === e.target) onClose(); }}>
      <div class="feedback-card">
        <div class="feedback-head">
          <div>
            <div class="popup-title">{t('feedbackTitle')}</div>
            <div class="popup-sub">{t('feedbackSubtitle')}</div>
          </div>
          <button type="button" class="btn btn-ghost" onClick={onClose}>{t('commonClose')}</button>
        </div>
        {success ? (
          <div class="feedback-status success">{t('feedbackSuccess')}</div>
        ) : (
          <>
            <label class="feedback-field">
              <span>{t('feedbackTypeLabel')}</span>
              <select value={type} onChange={(e) => setType((e.target as HTMLSelectElement).value as FeedbackType)}>
                <option value="bug">{t('feedbackTypeBug')}</option>
                <option value="suggestion">{t('feedbackTypeSuggestion')}</option>
                <option value="praise">{t('feedbackTypePraise')}</option>
                <option value="other">{t('feedbackTypeOther')}</option>
              </select>
            </label>
            <label class="feedback-field">
              <span>{t('feedbackDescriptionLabel')}</span>
              <textarea
                class="feedback-textarea"
                placeholder={t('feedbackDescriptionPlaceholder')}
                maxLength={2000}
                value={description}
                onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
              />
            </label>
            <label class="feedback-honeypot" aria-hidden="true">
              {t('feedbackHoneypot')}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onInput={(e) => setHoneypot((e.target as HTMLInputElement).value)}
              />
            </label>
            {error && <div class="feedback-status error">{error}</div>}
          </>
        )}
        <div class="feedback-actions">
          {success ? (
            <button type="button" class="btn btn-primary" onClick={onClose}>{t('commonDone')}</button>
          ) : (
            <>
              <button type="button" class="btn btn-ghost" onClick={onClose} disabled={submitting}>{t('commonCancel')}</button>
              <button type="button" class="btn btn-primary" onClick={submit} disabled={submitting}>
                {submitting ? t('feedbackSending') : t('feedbackSend')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ToolGrid({ tools }: { tools: ToolDef[] }) {
  return (
    <div class="tool-grid">
      {tools.map((t) => (
        <button key={t.id} class="tool-btn" title={t.short} onClick={() => openWorkspace({ tool: t.id })}>
          <span class="ic">
            <Icon name={t.icon} size={17} />
          </span>
          <span class="nm">{t.name}</span>
        </button>
      ))}
    </div>
  );
}
