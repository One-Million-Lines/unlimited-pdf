import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../shared/icons';
import { useWorkspace, getStore } from './useWorkspace';
import { CATEGORIES, toolsByCategory, categoryLabel, getTool } from '../../tools/catalog';
import { formatBytes } from '../../core/util/format';
import { t } from '../../shared/i18n';
import { StartScreen } from './components/StartScreen';
import { PageGrid } from './components/PageGrid';
import { MergeView, ImagesView } from './components/BuilderViews';
import { Inspector, PropertiesCard } from './components/Inspector';
import { ResultPanel } from './components/ResultPanel';
import { ProgressOverlay, ErrorBanner, ImportPromptModal } from './components/Overlays';

const GITHUB_URL = 'https://github.com/One-Million-Lines/unlimited-pdf';

export function WorkspaceApp() {
  const state = useWorkspace();
  const store = getStore();
  const [showProps, setShowProps] = useState(false);

  // Auto-dismiss transient toasts.
  useEffect(() => {
    if (!state.toast) return;
    const t = setTimeout(() => store.setToast(null), 2400);
    return () => clearTimeout(t);
  }, [state.toast]);

  const isDoc = state.mode === 'document';
  const isBuilder = state.mode === 'merge' || state.mode === 'images';

  const bodyClass = state.mode === 'empty' ? 'body only-center' : isBuilder ? 'body builder' : 'body';

  return (
    <div class="ws">
      <header class="topbar">
        <div class="brand">
          <span class="logo" aria-hidden="true"><Icon name="file" size={16} /></span>
          <span>Unlimited<span>PDF</span></span>
        </div>
        {state.mode !== 'empty' && (
          <>
            <span class="doc-name" title={state.docName}>
              {isDoc ? state.docName : isBuilder ? getTool(state.mode === 'merge' ? 'merge' : 'images-to-pdf')?.name : ''}
            </span>
            {isDoc && <span class="doc-meta">{state.pageCount === 1 ? t('workspaceDocumentMetaOne', formatBytes(state.originalSize)) : t('workspaceDocumentMeta', [String(state.pageCount), formatBytes(state.originalSize)])}</span>}
          </>
        )}
        <span class="spacer" />
        {isDoc && (
          <>
            <button class="btn btn-ghost btn-icon" title={t('workspaceUndo')} aria-label={t('workspaceUndo')} disabled={!state.canUndo} onClick={() => store.undo()}><Icon name="undo" size={18} /></button>
            <button class="btn btn-ghost btn-icon" title={t('workspaceRedo')} aria-label={t('workspaceRedo')} disabled={!state.canRedo} onClick={() => store.redo()}><Icon name="redo" size={18} /></button>
            <button class="btn btn-ghost btn-icon" title={t('workspaceDocumentProperties')} aria-label={t('workspaceDocumentProperties')} onClick={() => setShowProps(true)}><Icon name="info" size={18} /></button>
          </>
        )}
        {state.mode !== 'empty' && (
          <button class="btn" onClick={() => void store.clearWorkspace()}><Icon name="x" size={15} /> {t('workspaceClearWorkspace')}</button>
        )}
        <a class="btn btn-ghost" href={GITHUB_URL} target="_blank" rel="noopener noreferrer" title={t('workspaceViewSourceGithub')}>
          <span style="font-size:13px;">{t('commonGitHub')}</span>
        </a>
      </header>

      <div class={bodyClass}>
        {isDoc && <ToolRail activeTool={state.activeTool || 'organize'} />}

        <main class="center">
          {state.mode === 'empty' && <StartScreen activeTool={state.activeTool} />}
          {isDoc && <PageGrid pages={state.effectivePages} selection={state.selection} />}
          {state.mode === 'merge' && <MergeView files={state.mergeFiles} />}
          {state.mode === 'images' && <ImagesView files={state.imageFiles} />}
        </main>

        {state.mode !== 'empty' && <Inspector state={state} />}
      </div>

      <footer class="statusbar">
        {isDoc && <span>{state.effectivePages.length === 1 ? t('workspaceStatusPageOne') : t('workspaceStatusPages', String(state.effectivePages.length))}{state.dirty ? ` · ${t('workspaceUnsavedChanges')}` : ''}</span>}
        {state.sizeWarning && <span style="color:var(--warn);">{state.sizeWarning}</span>}
        <span class="spacer" />
        <span class="privacy"><Icon name="shield" size={14} /> {t('workspacePrivacyStatus')}</span>
      </footer>

      {state.job && <ProgressOverlay job={state.job} />}
      {state.result && <ResultPanel result={state.result} />}
      {state.error && <ErrorBanner error={state.error} />}
      {state.importPrompt && <ImportPromptModal prompt={state.importPrompt} />}
      {state.toast && <div class="toast" role="status">{state.toast}</div>}

      {showProps && (
        <div class="overlay" role="dialog" aria-modal="true" aria-label={t('workspaceDocumentProperties')} onClick={() => setShowProps(false)}>
          <div class="modal" onClick={(e) => e.stopPropagation()}>
            <div class="row"><h2 style="margin:0;">{t('workspaceDocumentProperties')}</h2><span class="spacer" /><button class="btn btn-ghost btn-icon" aria-label={t('commonClose')} onClick={() => setShowProps(false)}><Icon name="x" size={18} /></button></div>
            <PropertiesCard state={state} />
          </div>
        </div>
      )}
    </div>
  );
}

function ToolRail({ activeTool }: { activeTool: string }) {
  const store = getStore();
  return (
    <nav class="rail" aria-label={t('workspaceToolsAria')}>
      <button class={`rail-item${activeTool === 'organize' ? ' active' : ''}`} onClick={() => store.setTool('organize')}>
        <span class="ic"><Icon name="grid" size={17} /></span> {getTool('organize')?.name}
      </button>
      {CATEGORIES.map((cat) => {
        const tools = toolsByCategory(cat).filter((t) => t.id !== 'organize' && t.input === 'pdf');
        if (tools.length === 0) return null;
        return (
          <div key={cat}>
            <h4>{categoryLabel(cat)}</h4>
            {tools.map((t) => (
              <button key={t.id} class={`rail-item${activeTool === t.id ? ' active' : ''}`} onClick={() => store.setTool(t.id)} title={t.short}>
                <span class="ic"><Icon name={t.icon} size={17} /></span> {t.name}
              </button>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
