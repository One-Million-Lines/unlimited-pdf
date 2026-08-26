/**
 * Shared pdf-lib helpers: safe loading with encryption/damage classification,
 * and deterministic serialization.
 */
import { PDFDocument } from 'pdf-lib';
import { ToolError } from '../core/pipeline/types';
import { t } from '../shared/i18n';

export interface LoadOptions {
  /** Attempt to ignore encryption (used only for read-only inspection). */
  ignoreEncryption?: boolean;
}

/** Load a PDF, mapping parser failures to actionable ToolError categories. */
export async function loadPdf(
  bytes: Uint8Array | ArrayBuffer,
  opts: LoadOptions = {},
): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, {
      ignoreEncryption: opts.ignoreEncryption ?? false,
      updateMetadata: false,
    });
  } catch (e) {
    const name = (e as { name?: string })?.name ?? '';
    const message = (e as { message?: string })?.message ?? String(e);
    if (name === 'EncryptedPDFError' || /encrypt/i.test(message)) {
      throw new ToolError(
        'passwordRequired',
        t('errorPasswordProtectedUnsupported'),
      );
    }
    throw new ToolError(
      'damaged',
      t('errorPdfCouldNotRead'),
      message,
    );
  }
}

/**
 * Serialize with object streams for a smaller file. useObjectStreams packs
 * indirect objects together — a safe, lossless size win where applicable.
 */
export async function savePdf(doc: PDFDocument): Promise<Uint8Array> {
  return doc.save({ useObjectStreams: true, addDefaultPage: false });
}
