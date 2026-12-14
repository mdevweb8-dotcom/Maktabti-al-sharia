import * as pdfjsLib from 'pdfjs-dist';
import type {
  BookPageText,
  BookRecord,
  BookSourceType,
  TocEntry,
} from '../types/library';
import { cleanPdfFileName, normalizeArabic, normalizePdfExtractedText } from './arabicNormalizer';
import { classifyBookContent } from './shariaClassifier';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export const PDFJS_DOCUMENT_OPTIONS = {
  cMapUrl: '/cmaps/',
  cMapPacked: true,
  standardFontDataUrl: '/standard_fonts/',
  wasmUrl: '/wasm/',
  useSystemFonts: true,
};

export interface IndexedPdfOutput {
  book: BookRecord;
  pages: BookPageText[];
}

export async function computeSha256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function reconstructPageText(items: Array<{ str?: string; transform?: number[] }>): string {
  if (!items.length) return '';
  const lines: string[] = [];
  let currentLine: string[] = [];
  let lastY: number | null = null;

  for (const item of items) {
    const str = item.str ?? '';
    if (!str) continue;
    const y = item.transform?.[5] ?? null;
    if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
      if (currentLine.length > 0) {
        lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
        currentLine = [];
      }
    }
    currentLine.push(str);
    if (y !== null) lastY = y;
  }
  if (currentLine.length > 0) {
    lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
  }
  return normalizePdfExtractedText(lines.filter(Boolean).join('\n'));
}

function extractFieldFromOpening(text: string, labels: string[]): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 35)) {
    for (const label of labels) {
      const regex = new RegExp(`(?:${label})\\s*[:\\-–]?\\s*(.+)`, 'i');
      const m = line.match(regex);
      if (m && m[1]) {
        const val = m[1].trim().replace(/[،.؛]+$/, '');
        if (val.length >= 2 && val.length <= 90) {
          return val;
        }
      }
    }
  }
  return '';
}

function inferTitleFromPages(
  metaTitle: string,
  fileName: string,
  openingPages: BookPageText[]
): string {
  const cleanMeta = metaTitle?.trim();
  if (
    cleanMeta &&
    cleanMeta.length >= 3 &&
    !/^(untitled|document|microsoft word|pdf)/i.test(cleanMeta)
  ) {
    return cleanMeta;
  }

  const firstPageLines = (openingPages[0]?.text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && l.length <= 90 && !/^صفحة|^page|^\d+$/i.test(l));

  const explicitTitle = extractFieldFromOpening(openingPages[0]?.text ?? '', [
    'اسم الكتاب',
    'الكتاب',
    'عنوان الكتاب',
  ]);
  if (explicitTitle) return explicitTitle;

  if (firstPageLines.length > 0) {
    // Skip basmala if it's line 0
    const candidate =
      firstPageLines[0].includes('بسم الله الرحمن الرحيم') && firstPageLines[1]
        ? firstPageLines[1]
        : firstPageLines[0];
    if (candidate && candidate.length >= 4) {
      return candidate;
    }
  }

  return cleanPdfFileName(fileName);
}

async function resolveOutlineToToc(
  pdf: pdfjsLib.PDFDocumentProxy
): Promise<TocEntry[]> {
  try {
    const outline = await pdf.getOutline();
    if (!outline || !outline.length) return [];
    const entries: TocEntry[] = [];

    const walk = async (nodes: typeof outline) => {
      for (const node of nodes) {
        if (entries.length >= 40) break;
        let pageNumber = 1;
        try {
          if (typeof node.dest === 'string') {
            const dest = await pdf.getDestination(node.dest);
            if (Array.isArray(dest) && dest[0]) {
              pageNumber = (await pdf.getPageIndex(dest[0])) + 1;
            }
          } else if (Array.isArray(node.dest) && node.dest[0]) {
            pageNumber = (await pdf.getPageIndex(node.dest[0])) + 1;
          }
        } catch {
          pageNumber = 1;
        }
        if (node.title?.trim()) {
          entries.push({ title: node.title.trim(), pageNumber });
        }
        if (node.items?.length) {
          await walk(node.items);
        }
      }
    };

    await walk(outline);
    return entries;
  } catch {
    return [];
  }
}

async function renderCoverThumbnail(
  pdf: pdfjsLib.PDFDocumentProxy
): Promise<string | null> {
  try {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const targetWidth = 260;
    const scale = targetWidth / Math.max(1, viewport.width);
    const scaledViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(scaledViewport.width);
    canvas.height = Math.round(scaledViewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: scaledViewport,
      canvas,
    }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    page.cleanup();
    return dataUrl;
  } catch {
    return null;
  }
}

export async function extractAndIndexPdf(params: {
  id: string;
  buffer: ArrayBuffer;
  fileName: string;
  relativePath: string;
  fileSize: number;
  lastModified: number;
  sourceId: string;
  sourceType: BookSourceType;
  existingBook?: BookRecord;
  confidenceThreshold?: number;
}): Promise<IndexedPdfOutput> {
  const now = Date.now();
  const sha256 = await computeSha256(params.buffer);

  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(params.buffer.slice(0)),
      ...PDFJS_DOCUMENT_OPTIONS,
    });
    const pdf = await loadingTask.promise;

    const pageCount = pdf.numPages || 1;
    let metaTitle = '';
    let metaAuthor = '';
    let metaKeywords = '';
    let metaSubject = '';

    try {
      const meta = await pdf.getMetadata();
      const info = (meta?.info ?? {}) as Record<string, unknown>;
      metaTitle = typeof info.Title === 'string' ? info.Title : '';
      metaAuthor = typeof info.Author === 'string' ? info.Author : '';
      metaKeywords = typeof info.Keywords === 'string' ? info.Keywords : '';
      metaSubject = typeof info.Subject === 'string' ? info.Subject : '';
    } catch {
      // Metadata optional
    }

    const toc = await resolveOutlineToToc(pdf);
    const coverDataUrl = await renderCoverThumbnail(pdf);

    // Sample up to 60 pages: opening pages + distributed body/end pages for large books
    const pagesToReadSet = new Set<number>();
    const openingLimit = Math.min(pageCount, 36);
    for (let p = 1; p <= openingLimit; p++) {
      pagesToReadSet.add(p);
    }
    if (pageCount > 36) {
      const remainingBudget = 24;
      const step = Math.max(1, Math.floor((pageCount - 36) / remainingBudget));
      for (let p = 37; p <= pageCount && pagesToReadSet.size < 60; p += step) {
        pagesToReadSet.add(p);
      }
      // Also inspect the last 2 pages (colophon / index)
      if (pageCount > 40) {
        pagesToReadSet.add(pageCount - 1);
        pagesToReadSet.add(pageCount);
      }
    }
    const pagesToRead = Array.from(pagesToReadSet).sort((a, b) => a - b);
    const pages: BookPageText[] = [];

    for (let idx = 0; idx < pagesToRead.length; idx++) {
      const pageNum = pagesToRead[idx];
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const rawText = reconstructPageText(
        textContent.items as Array<{ str?: string; transform?: number[] }>
      );
      pages.push({
        pageNumber: pageNum,
        text: rawText,
        normalizedText: normalizeArabic(rawText),
      });
      page.cleanup();

      // Yield periodically so UI stays silky smooth
      if (idx % 5 === 4) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await loadingTask.destroy();

    const openingText = pages.slice(0, 4).map((p) => p.text).join('\n');
    const inferredTitle = inferTitleFromPages(metaTitle, params.fileName, pages);
    const inferredAuthor =
      metaAuthor?.trim() ||
      extractFieldFromOpening(openingText, ['تأليف', 'المؤلف', 'جمع وإعداد', 'إعداد', 'بقلم']) ||
      'غير محدد';
    const inferredMuhaqqiq = extractFieldFromOpening(openingText, [
      'تحقيق',
      'حققه',
      'علق عليه',
      'اعتنى به',
      'دراسة وتحقيق',
    ]);
    const inferredPublisher = extractFieldFromOpening(openingText, [
      'دار النشر',
      'الناشر',
      'مطبعة',
      'نشر',
    ]);

    const excerptSource = pages
      .slice(0, 3)
      .map((p) => p.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const excerpt =
      excerptSource.length > 20
        ? excerptSource.slice(0, 260) + (excerptSource.length > 260 ? '…' : '')
        : 'ملف PDF مصور أو خالٍ من النص القابل للنسخ.';

    const totalExtractedChars = pages.reduce((sum, p) => sum + p.text.replace(/\s+/g, '').length, 0);
    const isOcrNeeded = totalExtractedChars < 40;

    const classification = classifyBookContent({
      title: inferredTitle,
      fileName: params.fileName,
      author: inferredAuthor,
      pdfKeywords: `${metaKeywords} ${metaSubject}`.trim(),
      relativePath: params.relativePath,
      toc,
      pages,
      confidenceThreshold: params.confidenceThreshold,
    });

    const prev = params.existingBook;
    const preserveManual = Boolean(prev?.manualOverrideLocked);

    const book: BookRecord = {
      id: params.id,
      title: inferredTitle,
      author: inferredAuthor,
      muhaqqiq: inferredMuhaqqiq,
      publisher: inferredPublisher,
      pageCount,
      fileSize: params.fileSize,
      fileName: params.fileName,
      relativePath: params.relativePath,
      sourceId: params.sourceId,
      sourceType: params.sourceType,
      sha256,
      duplicateOfId: prev?.duplicateOfId ?? null,
      lastModified: params.lastModified,
      primaryCategoryId: preserveManual
        ? prev!.primaryCategoryId
        : classification.primaryCategoryId,
      subCategoryIds: preserveManual
        ? prev!.subCategoryIds
        : classification.subCategoryIds,
      subTopics: preserveManual ? prev!.subTopics : classification.subTopics,
      keywords: classification.keywords,
      excerpt,
      toc,
      indexingStatus: preserveManual
        ? 'indexed'
        : isOcrNeeded
          ? 'ocr-needed'
          : classification.needsReview
            ? 'needs-review'
            : 'indexed',
      classificationConfidence: preserveManual
        ? prev!.classificationConfidence
        : classification.confidence,
      manualOverrideLocked: preserveManual,
      isFavorite: prev?.isFavorite ?? false,
      isExcluded: prev?.isExcluded ?? false,
      lastReadPage: prev?.lastReadPage ?? 1,
      lastReadAt: prev?.lastReadAt ?? null,
      addedAt: prev?.addedAt ?? now,
      updatedAt: now,
      coverDataUrl: coverDataUrl ?? prev?.coverDataUrl ?? null,
      extractionNote: isOcrNeeded
        ? 'ملف مصور (بدون نص مستخرج) — جاهز للمراجعة أو التصنيف اليدوي.'
        : classification.reason,
    };

    return { book, pages };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'تعذر قراءة ملف PDF';
    const prev = params.existingBook;
    const book: BookRecord = {
      id: params.id,
      title: prev?.title ?? cleanPdfFileName(params.fileName),
      author: prev?.author ?? 'غير محدد',
      muhaqqiq: prev?.muhaqqiq ?? '',
      publisher: prev?.publisher ?? '',
      pageCount: prev?.pageCount ?? 0,
      fileSize: params.fileSize,
      fileName: params.fileName,
      relativePath: params.relativePath,
      sourceId: params.sourceId,
      sourceType: params.sourceType,
      sha256,
      duplicateOfId: prev?.duplicateOfId ?? null,
      lastModified: params.lastModified,
      primaryCategoryId: prev?.manualOverrideLocked ? prev.primaryCategoryId : 'unclassified',
      subCategoryIds: prev?.subCategoryIds ?? [],
      subTopics: prev?.subTopics ?? [],
      keywords: prev?.keywords ?? [],
      excerpt: 'تعذر استخراج النص من هذا الملف (قد يكون تالفاً أو محمياً بكلمة مرور).',
      toc: [],
      indexingStatus: 'corrupted',
      classificationConfidence: 0,
      manualOverrideLocked: prev?.manualOverrideLocked ?? false,
      isFavorite: prev?.isFavorite ?? false,
      isExcluded: prev?.isExcluded ?? false,
      lastReadPage: prev?.lastReadPage ?? 1,
      lastReadAt: prev?.lastReadAt ?? null,
      addedAt: prev?.addedAt ?? now,
      updatedAt: now,
      coverDataUrl: prev?.coverDataUrl ?? null,
      extractionNote: `خطأ في قراءة الملف: ${message}`,
    };

    return { book, pages: [] };
  }
}
