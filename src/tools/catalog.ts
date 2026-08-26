/**
 * Catalog of tools that are actually shipped in Phase 1. The popup and
 * workspace render navigation strictly from this list, so no unfinished tool is
 * ever exposed in production (spec §15, §21).
 */
import { t } from '../shared/i18n';

export type ToolCategory = 'Organize' | 'Convert' | 'Edit' | 'Optimize' | 'Secure';

/** What a tool needs to start: a single PDF, multiple PDFs, or images. */
export type ToolInput = 'pdf' | 'pdfs' | 'images';

export interface ToolDef {
  id: string;
  name: string;
  short: string;
  category: ToolCategory;
  input: ToolInput;
  /** Icon key resolved to an inline SVG in the UI. */
  icon: string;
  /** Destructive-change warning shown before processing where relevant. */
  warning?: string;
}

function msg(key: string): string {
  return t(key);
}

export const TOOLS: ToolDef[] = [
  {
    id: 'organize',
    get name() { return msg('toolOrganizeName'); },
    get short() { return msg('toolOrganizeShort'); },
    category: 'Organize',
    input: 'pdf',
    icon: 'grid',
  },
  {
    id: 'merge',
    get name() { return msg('toolMergeName'); },
    get short() { return msg('toolMergeShort'); },
    category: 'Organize',
    input: 'pdfs',
    icon: 'merge',
  },
  {
    id: 'split',
    get name() { return msg('toolSplitName'); },
    get short() { return msg('toolSplitShort'); },
    category: 'Organize',
    input: 'pdf',
    icon: 'split',
  },
  {
    id: 'images-to-pdf',
    get name() { return msg('toolImagesToPdfName'); },
    get short() { return msg('toolImagesToPdfShort'); },
    category: 'Convert',
    input: 'images',
    icon: 'image',
  },
  {
    id: 'pdf-to-images',
    get name() { return msg('toolPdfToImagesName'); },
    get short() { return msg('toolPdfToImagesShort'); },
    category: 'Convert',
    input: 'pdf',
    icon: 'camera',
  },
  {
    id: 'extract-text',
    get name() { return msg('toolExtractTextName'); },
    get short() { return msg('toolExtractTextShort'); },
    category: 'Convert',
    input: 'pdf',
    icon: 'text',
  },
  {
    id: 'watermark',
    get name() { return msg('toolWatermarkName'); },
    get short() { return msg('toolWatermarkShort'); },
    category: 'Edit',
    input: 'pdf',
    icon: 'stamp',
  },
  {
    id: 'page-numbers',
    get name() { return msg('toolPageNumbersName'); },
    get short() { return msg('toolPageNumbersShort'); },
    category: 'Edit',
    input: 'pdf',
    icon: 'hash',
  },
  {
    id: 'optimize',
    get name() { return msg('toolOptimizeName'); },
    get short() { return msg('toolOptimizeShort'); },
    category: 'Optimize',
    input: 'pdf',
    icon: 'zap',
  },
  {
    id: 'compress',
    get name() { return msg('toolCompressName'); },
    get short() { return msg('toolCompressShort'); },
    category: 'Optimize',
    input: 'pdf',
    icon: 'compress',
    get warning() { return msg('toolCompressWarning'); },
  },
  {
    id: 'protect',
    get name() { return msg('toolProtectName'); },
    get short() { return msg('toolProtectShort'); },
    category: 'Secure',
    input: 'pdf',
    icon: 'lock',
  },
  {
    id: 'unlock',
    get name() { return msg('toolUnlockName'); },
    get short() { return msg('toolUnlockShort'); },
    category: 'Secure',
    input: 'pdf',
    icon: 'unlock',
  },
];

export const CATEGORIES: ToolCategory[] = ['Organize', 'Convert', 'Edit', 'Optimize', 'Secure'];

export function categoryLabel(category: ToolCategory): string {
  return t({
    Organize: 'categoryOrganize',
    Convert: 'categoryConvert',
    Edit: 'categoryEdit',
    Optimize: 'categoryOptimize',
    Secure: 'categorySecure',
  }[category]);
}

export function getTool(id: string): ToolDef | undefined {
  return TOOLS.find((t) => t.id === id);
}

export function toolsByCategory(category: ToolCategory): ToolDef[] {
  return TOOLS.filter((t) => t.category === category);
}
