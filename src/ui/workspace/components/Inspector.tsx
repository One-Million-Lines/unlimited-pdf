import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { Icon } from '../../shared/icons';
import { getStore, type WorkspaceState } from '../store';
import { getTool } from '../../../tools/catalog';
import { formatBytes } from '../../../core/util/format';
import { parsePageRanges, RangeParseError } from '../../../core/util/range';
import type { FontKey } from '../../../tools/compile';
import type { SplitSpec } from '../../../tools/split';
import type { PagePosition } from '../../../tools/page-numbers';
import { t } from '../../../shared/i18n';

const FONTS: { key: FontKey; label: string }[] = [
  { key: 'Helvetica', label: 'Helvetica' },
  { key: 'HelveticaBold', label: 'Helvetica Bold' },
  { key: 'TimesRoman', label: 'Times' },
  { key: 'Courier', label: 'Courier' },
];

const POSITION_LABELS: Record<PagePosition, string> = {
  'top-left': t('positionTopLeft'),
  'top-center': t('positionTopCenter'),
  'top-right': t('positionTopRight'),
  'bottom-left': t('positionBottomLeft'),
  'bottom-center': t('positionBottomCenter'),
  'bottom-right': t('positionBottomRight'),
};

export function Inspector({ state }: { state: WorkspaceState }) {
  const tool = state.activeTool || (state.mode === 'merge' ? 'merge' : state.mode === 'images' ? 'images-to-pdf' : 'organize');
  const def = getTool(tool);

  return (
    <aside class="inspector" aria-label={t('inspectorAria')}>
      <h2>{def?.name ?? t('toolOrganizeName')}</h2>
      <p class="tool-desc">{def?.short}</p>
      {def?.warning && <div class="notice" style="margin-bottom:14px;">{def.warning}</div>}
      <PanelFor tool={tool} state={state} />
    </aside>
  );
}

function PanelFor({ tool, state }: { tool: string; state: WorkspaceState }) {
  switch (tool) {
    case 'merge':
      return <MergePanel state={state} />;
    case 'images-to-pdf':
      return <ImagesPanel state={state} />;
    case 'split':
      return <SplitPanel state={state} />;
    case 'watermark':
      return <WatermarkPanel state={state} />;
    case 'page-numbers':
      return <PageNumbersPanel state={state} />;
    case 'pdf-to-images':
      return <PdfToImagesPanel />;
    case 'extract-text':
      return <ExtractTextPanel />;
    case 'optimize':
      return <OptimizePanel />;
    case 'compress':
      return <CompressPanel />;
    case 'protect':
      return <ProtectPanel />;
    case 'unlock':
      return <UnlockPanel />;
    default:
      return <OrganizePanel state={state} />;
  }
}

/* ------------------------------- Organize ------------------------------- */

function OrganizePanel({ state }: { state: WorkspaceState }) {
  const store = getStore();
  const count = state.selection.length;
  const target = count > 0 ? (count === 1 ? t('organizeTargetSelectedOne') : t('organizeTargetSelected', String(count))) : t('organizeTargetAll');
  return (
    <div>
      <p class="small muted">{t('organizeActingOn', target)}</p>
      <div class="row row-wrap" style="gap:8px; margin:12px 0;">
        <button class="btn btn-sm" onClick={() => store.selectAll()}>{t('organizeSelectAll')}</button>
        <button class="btn btn-sm" onClick={() => store.clearSelection()} disabled={count === 0}>{t('organizeClear')}</button>
      </div>
      <div class="row row-wrap" style="gap:8px;">
        <button class="btn" onClick={() => store.rotate('ccw')}><Icon name="rotateCcw" size={16} /> {t('organizeLeft')}</button>
        <button class="btn" onClick={() => store.rotate('cw')}><Icon name="rotateCw" size={16} /> {t('organizeRight')}</button>
        <button class="btn" onClick={() => store.duplicateSelected()} disabled={count === 0}><Icon name="copy" size={16} /> {t('organizeDuplicate')}</button>
        <button class="btn btn-danger" onClick={() => store.deleteSelected()} disabled={count === 0}><Icon name="trash" size={16} /> {t('organizeDelete')}</button>
        <button class="btn" onClick={() => store.reverse()}>{t('organizeReverseOrder')}</button>
      </div>
      <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;" />
      <button class="btn btn-primary" style="width:100%;" disabled={!state.dirty} onClick={() => void store.runOrganizeExport()}>
        <Icon name="save" size={16} /> {t('organizeApplySave')}
      </button>
      {!state.dirty && <p class="small muted" style="margin-top:8px;">{t('organizeMakeChange')}</p>}
    </div>
  );
}

/* -------------------------------- Merge --------------------------------- */

function MergePanel({ state }: { state: WorkspaceState }) {
  const store = getStore();
  const total = state.mergeFiles.reduce((n, f) => n + f.pageCount, 0);
  return (
    <div>
      <p class="small muted">{t('mergePanelSummary', [String(state.mergeFiles.length), String(total)])}</p>
      <div class="notice notice-info" style="margin:12px 0;">{t('mergeFeatureLoss')}</div>
      <button class="btn btn-primary" style="width:100%;" disabled={state.mergeFiles.length < 2} onClick={() => void store.runMerge()}>
        <Icon name="merge" size={16} /> {t('mergeButton', String(state.mergeFiles.length))}
      </button>
      {state.mergeFiles.length < 2 && <p class="small muted" style="margin-top:8px;">{t('mergeAddAtLeastTwo')}</p>}
    </div>
  );
}

/* ------------------------------ Images→PDF ------------------------------ */

function ImagesPanel({ state }: { state: WorkspaceState }) {
  const store = getStore();
  const [pageSize, setPageSize] = useState('a4');
  const [orientation, setOrientation] = useState('auto');
  const [marginPt, setMarginPt] = useState(24);
  const [fit, setFit] = useState('contain');
  return (
    <div>
      <Field label={t('fieldPageSize')}>
        <select value={pageSize} onChange={(e) => setPageSize((e.target as HTMLSelectElement).value)}>
          <option value="a4">{t('paperA4')}</option>
          <option value="letter">{t('paperLetter')}</option>
          <option value="legal">{t('paperLegal')}</option>
          <option value="imageSize">{t('optionMatchImageSize')}</option>
        </select>
      </Field>
      {pageSize !== 'imageSize' && (
        <>
          <Field label={t('fieldOrientation')}>
            <select value={orientation} onChange={(e) => setOrientation((e.target as HTMLSelectElement).value)}>
              <option value="auto">{t('optionAutoPerImage')}</option>
              <option value="portrait">{t('optionPortrait')}</option>
              <option value="landscape">{t('optionLandscape')}</option>
            </select>
          </Field>
          <Field label={t('fieldFit')}>
            <select value={fit} onChange={(e) => setFit((e.target as HTMLSelectElement).value)}>
              <option value="contain">{t('optionFitInsidePage')}</option>
              <option value="cover">{t('optionFillPageMayCrop')}</option>
            </select>
          </Field>
        </>
      )}
      <Field label={t('fieldMarginPt', String(marginPt))}>
        <input type="range" min={0} max={96} value={marginPt} onInput={(e) => setMarginPt(Number((e.target as HTMLInputElement).value))} />
      </Field>
      <button class="btn btn-primary" style="width:100%;" disabled={state.imageFiles.length < 1} onClick={() => void store.runImagesToPdf({ pageSize, orientation, marginPt, fit })}>
        <Icon name="image" size={16} /> {t('imagesCreatePdf', String(state.imageFiles.length))}
      </button>
    </div>
  );
}

/* -------------------------------- Split --------------------------------- */

function SplitPanel({ state }: { state: WorkspaceState }) {
  const store = getStore();
  const [mode, setMode] = useState<'everyPage' | 'fixed' | 'extract' | 'afterPages'>('extract');
  const [groupSize, setGroupSize] = useState(2);
  const [range, setRange] = useState('1-' + Math.min(state.pageCount, 1 === state.pageCount ? 1 : state.pageCount));
  const [after, setAfter] = useState('1');
  const [err, setErr] = useState<string | null>(null);

  const run = () => {
    setErr(null);
    try {
      let spec: SplitSpec;
      if (mode === 'everyPage') spec = { mode: 'everyPage' };
      else if (mode === 'fixed') spec = { mode: 'fixed', groupSize };
      else if (mode === 'extract') {
        const pages = parsePageRanges(range, state.pageCount);
        spec = { mode: 'ranges', ranges: [{ name: 'extract', pages }] };
      } else {
        const afterPages = parsePageRanges(after, state.pageCount);
        spec = { mode: 'afterPages', afterPages };
      }
      void store.runSplit(spec);
    } catch (e) {
      setErr(e instanceof RangeParseError ? e.message : (e as Error).message);
    }
  };

  return (
    <div>
      <Field label={t('splitHowTo')}>
        <select value={mode} onChange={(e) => setMode((e.target as HTMLSelectElement).value as typeof mode)}>
          <option value="extract">{t('splitExtractRange')}</option>
          <option value="everyPage">{t('splitEveryPage')}</option>
          <option value="fixed">{t('splitFixedGroups')}</option>
          <option value="afterPages">{t('splitAfterPages')}</option>
        </select>
      </Field>
      {mode === 'extract' && (
        <Field label={t('splitPagesToExtract')} hint={t('hintPageRanges')}>
          <input type="text" value={range} onInput={(e) => setRange((e.target as HTMLInputElement).value)} />
        </Field>
      )}
      {mode === 'fixed' && (
        <Field label={t('splitPagesPerFile')}>
          <input type="number" min={1} max={state.pageCount} value={groupSize} onInput={(e) => setGroupSize(Number((e.target as HTMLInputElement).value))} />
        </Field>
      )}
      {mode === 'afterPages' && (
        <Field label={t('splitCutAfterPages')} hint={t('hintCutAfterPages')}>
          <input type="text" value={after} onInput={(e) => setAfter((e.target as HTMLInputElement).value)} />
        </Field>
      )}
      {err && <div class="notice notice-danger" style="margin-bottom:12px;">{err}</div>}
      <button class="btn btn-primary" style="width:100%;" onClick={run}><Icon name="split" size={16} /> {t('splitPdf')}</button>
    </div>
  );
}

/* ------------------------------ Watermark ------------------------------- */

function WatermarkPanel({ state }: { state: WorkspaceState }) {
  const store = getStore();
  const [text, setText] = useState(t('watermarkDefaultText'));
  const [fontSize, setFontSize] = useState(60);
  const [colorHex, setColorHex] = useState('#e4453a');
  const [opacity, setOpacity] = useState(0.18);
  const [rotationDeg, setRotationDeg] = useState(45);
  const [fontKey, setFontKey] = useState<FontKey>('HelveticaBold');
  const [tile, setTile] = useState(false);
  const [pagesStr, setPagesStr] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const run = () => {
    setErr(null);
    let pages: number[] | undefined;
    if (pagesStr.trim()) {
      try {
        pages = parsePageRanges(pagesStr, state.pageCount);
      } catch (e) {
        setErr((e as Error).message);
        return;
      }
    }
    void store.runWatermark({ text, fontSize, colorHex, opacity, rotationDeg, fontKey, tile, pages });
  };

  return (
    <div>
      <Field label={t('fieldText')}><input type="text" value={text} onInput={(e) => setText((e.target as HTMLInputElement).value)} /></Field>
      <div class="row" style="gap:10px;">
        <Field label={t('fieldFontSize')}><input type="number" min={8} max={300} value={fontSize} onInput={(e) => setFontSize(Number((e.target as HTMLInputElement).value))} /></Field>
        <Field label={t('fieldColor')}><input type="color" value={colorHex} onInput={(e) => setColorHex((e.target as HTMLInputElement).value)} /></Field>
      </div>
      <Field label={t('fieldOpacity', String(Math.round(opacity * 100)))}><input type="range" min={5} max={100} value={opacity * 100} onInput={(e) => setOpacity(Number((e.target as HTMLInputElement).value) / 100)} /></Field>
      <Field label={t('fieldRotation', String(rotationDeg))}><input type="range" min={-90} max={90} value={rotationDeg} onInput={(e) => setRotationDeg(Number((e.target as HTMLInputElement).value))} /></Field>
      <Field label={t('fieldFont')}><FontSelect value={fontKey} onChange={setFontKey} /></Field>
      <Field label={t('fieldPages')} hint={t('hintBlankAll')}><input type="text" value={pagesStr} placeholder={t('placeholderAllPages')} onInput={(e) => setPagesStr((e.target as HTMLInputElement).value)} /></Field>
      <label class="row" style="gap:8px; margin-bottom:12px;"><input type="checkbox" checked={tile} onChange={(e) => setTile((e.target as HTMLInputElement).checked)} /> {t('watermarkTile')}</label>
      {err && <div class="notice notice-danger" style="margin-bottom:12px;">{err}</div>}
      <button class="btn btn-primary" style="width:100%;" onClick={run}><Icon name="stamp" size={16} /> {t('watermarkAdd')}</button>
    </div>
  );
}

/* ----------------------------- Page numbers ----------------------------- */

function PageNumbersPanel({ state }: { state: WorkspaceState }) {
  const store = getStore();
  const [format, setFormat] = useState('{n} / {total}');
  const [startNumber, setStartNumber] = useState(1);
  const [position, setPosition] = useState<PagePosition>('bottom-center');
  const [fontSize, setFontSize] = useState(11);
  const [colorHex, setColorHex] = useState('#333333');
  const [fontKey, setFontKey] = useState<FontKey>('Helvetica');
  const [marginPt, setMarginPt] = useState(28);
  void state;

  const run = () => void store.runPageNumbers({ format, startNumber, position, fontSize, colorHex, fontKey, marginPt });

  return (
    <div>
      <Field label={t('pageNumbersFormat')} hint={t('pageNumbersFormatHint')}><input type="text" value={format} onInput={(e) => setFormat((e.target as HTMLInputElement).value)} /></Field>
      <div class="row" style="gap:10px;">
        <Field label={t('pageNumbersStartAt')}><input type="number" min={0} value={startNumber} onInput={(e) => setStartNumber(Number((e.target as HTMLInputElement).value))} /></Field>
        <Field label={t('fieldFontSize')}><input type="number" min={6} max={48} value={fontSize} onInput={(e) => setFontSize(Number((e.target as HTMLInputElement).value))} /></Field>
      </div>
      <Field label={t('pageNumbersPosition')}>
        <select value={position} onChange={(e) => setPosition((e.target as HTMLSelectElement).value as PagePosition)}>
          {(['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'] as PagePosition[]).map((p) => (
            <option value={p} key={p}>{POSITION_LABELS[p]}</option>
          ))}
        </select>
      </Field>
      <div class="row" style="gap:10px;">
        <Field label={t('fieldColor')}><input type="color" value={colorHex} onInput={(e) => setColorHex((e.target as HTMLInputElement).value)} /></Field>
        <Field label={t('fieldMarginPt', String(marginPt))}><input type="range" min={8} max={72} value={marginPt} onInput={(e) => setMarginPt(Number((e.target as HTMLInputElement).value))} /></Field>
      </div>
      <Field label={t('fieldFont')}><FontSelect value={fontKey} onChange={setFontKey} /></Field>
      <button class="btn btn-primary" style="width:100%;" onClick={run}><Icon name="hash" size={16} /> {t('pageNumbersAdd')}</button>
    </div>
  );
}

/* ----------------------------- PDF → images ----------------------------- */

function PdfToImagesPanel() {
  const store = getStore();
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(0.9);
  const [pages, setPages] = useState('');
  return (
    <div>
      <Field label={t('pageNumbersFormat')}>
        <div class="seg" role="group" aria-label={t('pdfToImagesFormatAria')}>
          {(['png', 'jpeg', 'webp'] as const).map((f) => (
            <button key={f} class={format === f ? 'on' : ''} onClick={() => setFormat(f)}>{f.toUpperCase()}</button>
          ))}
        </div>
      </Field>
      <Field label={t('fieldResolution')}>
        <select value={dpi} onChange={(e) => setDpi(Number((e.target as HTMLSelectElement).value))}>
          {[72, 96, 150, 200, 300].map((d) => <option value={d} key={d}>{d} DPI</option>)}
        </select>
      </Field>
      {format !== 'png' && (
        <Field label={t('fieldQuality', String(Math.round(quality * 100)))}>
          <input type="range" min={30} max={100} value={quality * 100} onInput={(e) => setQuality(Number((e.target as HTMLInputElement).value) / 100)} />
        </Field>
      )}
      <Field label={t('fieldPages')} hint={t('hintBlankAll')}><input type="text" value={pages} placeholder={t('placeholderAllPages')} onInput={(e) => setPages((e.target as HTMLInputElement).value)} /></Field>
      <button class="btn btn-primary" style="width:100%;" onClick={() => void store.runPdfToImages({ dpi, format, quality, pages })}>
        <Icon name="camera" size={16} /> {t('pdfToImagesExport')}
      </button>
    </div>
  );
}

/* ----------------------------- Extract text ----------------------------- */

function ExtractTextPanel() {
  const store = getStore();
  return (
    <div>
      <p class="small muted">{t('extractTextDesc')}</p>
      <button class="btn btn-primary" style="width:100%;" onClick={() => void store.runExtractText()}><Icon name="text" size={16} /> {t('extractTextButton')}</button>
    </div>
  );
}

/* ------------------------------- Optimize ------------------------------- */

function OptimizePanel() {
  const store = getStore();
  const [removeMetadata, setRemoveMetadata] = useState(false);
  return (
    <div>
      <p class="small muted">{t('optimizeDesc')}</p>
      <label class="row" style="gap:8px; margin:12px 0;"><input type="checkbox" checked={removeMetadata} onChange={(e) => setRemoveMetadata((e.target as HTMLInputElement).checked)} /> {t('optimizeRemoveMetadata')}</label>
      <button class="btn btn-primary" style="width:100%;" onClick={() => void store.runOptimize(removeMetadata)}><Icon name="zap" size={16} /> {t('optimizeButton')}</button>
    </div>
  );
}

/* ------------------------------- Compress ------------------------------- */

function CompressPanel() {
  const store = getStore();
  const [dpi, setDpi] = useState(120);
  const [quality, setQuality] = useState(0.7);
  return (
    <div>
      <Field label={t('fieldResolution')}>
        <select value={dpi} onChange={(e) => setDpi(Number((e.target as HTMLSelectElement).value))}>
          {[72, 96, 120, 150, 200].map((d) => <option value={d} key={d}>{d} DPI</option>)}
        </select>
      </Field>
      <Field label={t('fieldJpegQuality', String(Math.round(quality * 100)))}>
        <input type="range" min={30} max={95} value={quality * 100} onInput={(e) => setQuality(Number((e.target as HTMLInputElement).value) / 100)} />
      </Field>
      <button class="btn btn-primary" style="width:100%;" onClick={() => void store.runCompress({ dpi, quality, grayscale: false })}>
        <Icon name="compress" size={16} /> {t('compressButton')}
      </button>
    </div>
  );
}

/* -------------------------------- Protect ------------------------------- */

function ProtectPanel() {
  const store = getStore();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const mismatch = confirm !== '' && password !== confirm;
  const strength = scorePassword(password);

  return (
    <div>
      <p class="small muted" style="margin-bottom:12px;">
        {t('protectDesc')}
      </p>
      <Field label={t('fieldPassword')}>
        <div style="position:relative;">
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
            autocomplete="new-password"
            style="padding-right:40px;"
          />
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            style="position:absolute;right:4px;top:50%;transform:translateY(-50%);padding:4px 7px;"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? t('protectHidePassword') : t('protectShowPassword')}
          >
            {show ? '🙈' : '👁'}
          </button>
        </div>
      </Field>
      {password && (
        <div style="margin:-6px 0 10px;">
          <div style={`height:4px;border-radius:2px;background:${['var(--danger)','var(--warn)','var(--ok)'][strength]};width:${(strength+1)*33}%;transition:width .2s;`} />
          <span class="small muted">{[t('commonWeak'), t('commonFair'), t('commonStrong')][strength]}</span>
        </div>
      )}
      <Field label={t('fieldConfirmPassword')}>
        <input
          type={show ? 'text' : 'password'}
          value={confirm}
          onInput={(e) => setConfirm((e.target as HTMLInputElement).value)}
          autocomplete="new-password"
        />
      </Field>
      {mismatch && <div class="notice notice-danger small" style="margin-bottom:10px;">{t('protectMismatch')}</div>}
      <button
        class="btn btn-primary"
        style="width:100%;"
        disabled={!password || mismatch || password === ''}
        onClick={() => { if (password && !mismatch) void store.runProtect(password); }}
      >
        <Icon name="lock" size={16} /> {t('protectButton')}
      </button>
    </div>
  );
}

/* -------------------------------- Unlock -------------------------------- */

function UnlockPanel() {
  const store = getStore();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);

  return (
    <div>
      <p class="small muted" style="margin-bottom:12px;">
        {t('unlockDesc')}
      </p>
      <Field label={t('fieldPassword')}>
        <div style="position:relative;">
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
            autocomplete="current-password"
            style="padding-right:40px;"
          />
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            style="position:absolute;right:4px;top:50%;transform:translateY(-50%);padding:4px 7px;"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? t('protectHidePassword') : t('protectShowPassword')}
          >
            {show ? '🙈' : '👁'}
          </button>
        </div>
      </Field>
      <button
        class="btn btn-primary"
        style="width:100%;"
        disabled={!password}
        onClick={() => { if (password) void store.runUnlock(password); }}
      >
        <Icon name="unlock" size={16} /> {t('unlockButton')}
      </button>
    </div>
  );
}

function scorePassword(p: string): 0 | 1 | 2 {
  if (p.length < 6) return 0;
  const hasLower = /[a-z]/.test(p);
  const hasUpper = /[A-Z]/.test(p);
  const hasDigit = /\d/.test(p);
  const hasSymbol = /[^a-zA-Z\d]/.test(p);
  const variety = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;
  if (p.length >= 12 && variety >= 3) return 2;
  if (p.length >= 8 && variety >= 2) return 1;
  return 0;
}

/* ------------------------------- Properties ----------------------------- */

export function PropertiesCard({ state }: { state: WorkspaceState }) {
  const p = state.properties;
  if (!p) return null;
  const rows: [string, string | undefined][] = [
    [t('propTitle'), p.title],
    [t('propAuthor'), p.author],
    [t('propSubject'), p.subject],
    [t('propKeywords'), p.keywords],
    [t('propCreator'), p.creator],
    [t('propProducer'), p.producer],
    [t('propCreated'), p.creationDate],
    [t('propModified'), p.modificationDate],
    [t('propPdfVersion'), p.pdfVersion],
    [t('propPages'), String(p.pageCount)],
    [t('propFileSize'), formatBytes(state.originalSize)],
    [t('propHasFormFields'), p.hasAcroForm ? t('commonYes') : t('commonNo')],
  ];
  return (
    <table class="props-table">
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <tr key={k}><td class="k">{k}</td><td>{v}</td></tr>
      ))}
    </table>
  );
}

/* -------------------------------- shared -------------------------------- */

function Field({ label, hint, children }: { label: string; hint?: string; children: JSX.Element | JSX.Element[] }) {
  return (
    <div class="field">
      <label>{label}</label>
      {children}
      {hint && <span class="hint">{hint}</span>}
    </div>
  );
}

function FontSelect({ value, onChange }: { value: FontKey; onChange: (f: FontKey) => void }) {
  return (
    <select value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value as FontKey)}>
      {FONTS.map((f) => <option value={f.key} key={f.key}>{f.label}</option>)}
    </select>
  );
}
