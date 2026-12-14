import { libraryDb } from '../db/libraryDb';
import { extractAndIndexPdf } from '../engine/pdfIndexer';
import { base64ToArrayBuffer, getNativeLibraryPlugin } from '../native/androidBridge';
import type { DownloadItemRecord, FolderSource, SecurityPolicyConfig } from '../types/library';
import { getApiBaseUrl } from './aiProviderManager';
import { dispatchNotification } from './notificationManager';
import { logOperation, validateExternalUrl } from './securityManager';

const DOWNLOADS_SOURCE_ID = 'source-online-downloads';

export async function ensureDownloadsSource(): Promise<void> {
  const all = await libraryDb.getAllFolderSources();
  if (!all.some((s) => s.id === DOWNLOADS_SOURCE_ID)) {
    const source: FolderSource = {
      id: DOWNLOADS_SOURCE_ID,
      name: 'الكتب المنزلة من الإنترنت',
      kind: 'manual-import',
      addedAt: Date.now(),
      lastScannedAt: Date.now(),
      fileCount: 0,
      status: 'active',
    };
    await libraryDb.saveFolderSource(source);
  }
}

export function isValidPdfBytes(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 64) return false;
  const header = new Uint8Array(buffer.slice(0, 5));
  return (
    header[0] === 0x25 && // %
    header[1] === 0x50 && // P
    header[2] === 0x44 && // D
    header[3] === 0x46 && // F
    header[4] === 0x2d // -
  );
}

export interface DownloadExecutionCallbacks {
  onUpdate: (item: DownloadItemRecord) => void;
  onBookIndexed: () => Promise<void>;
  confidenceThreshold: number;
  policy: SecurityPolicyConfig;
  signal?: AbortSignal;
}

export async function executePdfDownload(
  item: DownloadItemRecord,
  callbacks: DownloadExecutionCallbacks
): Promise<DownloadItemRecord> {
  const saveAndEmit = async (next: DownloadItemRecord) => {
    await libraryDb.saveDownload(next);
    callbacks.onUpdate(next);
    return next;
  };

  const check = validateExternalUrl(item.url, callbacks.policy, false);
  if (!check.ok || !check.normalizedUrl) {
    const failed = await saveAndEmit({
      ...item,
      status: 'failed',
      errorMessage: check.reason || 'رابط غير مسموح وفق سياسة الأمان.',
      updatedAt: Date.now(),
    });
    await logOperation('DownloadManager', 'error', `رفض تنزيل غير آمن: ${item.title}`, failed.errorMessage);
    return failed;
  }

  let current = await saveAndEmit({
    ...item,
    url: check.normalizedUrl,
    status: 'downloading',
    progressPercent: 10,
    errorMessage: undefined,
    updatedAt: Date.now(),
  });

  try {
    let buffer: ArrayBuffer | null = null;
    const native = getNativeLibraryPlugin();

    // Path 1: Native Android DownloadManager on Capacitor Android
    if (native) {
      const safeFileName =
        (item.title || 'islamic_book')
          .replace(/[^\u0600-\u06FFa-zA-Z0-9_\- ]+/g, '')
          .trim()
          .slice(0, 60) || `book_${Date.now()}`;
      const started = await native.startNativeDownload({
        url: check.normalizedUrl,
        fileName: `${safeFileName}.pdf`,
        title: item.title,
      });

      current = await saveAndEmit({
        ...current,
        nativeDownloadId: started.downloadId,
        progressPercent: 20,
        updatedAt: Date.now(),
      });

      // Poll native DownloadManager status safely until complete/failed/timeout
      let doneUri: string | undefined;
      for (let attempt = 0; attempt < 90; attempt++) {
        if (callbacks.signal?.aborted) {
          throw new Error('تم إلغاء التنزيل.');
        }
        await new Promise((r) => setTimeout(r, 800));
        const st = await native.getNativeDownloadStatus({ downloadId: started.downloadId });
        const pct =
          st.totalBytes > 0
            ? Math.min(92, Math.max(20, Math.round((st.bytesDownloaded / st.totalBytes) * 100)))
            : Math.min(85, 20 + attempt * 2);

        current = await saveAndEmit({
          ...current,
          bytesDownloaded: st.bytesDownloaded,
          totalBytes: st.totalBytes,
          progressPercent: pct,
          updatedAt: Date.now(),
        });

        if (st.status === 'successful') {
          doneUri = st.localUri || started.destinationPath;
          break;
        }
        if (st.status === 'failed') {
          throw new Error(st.reason || 'فشل مدير التنزيلات الأصلي في جلب الملف.');
        }
      }

      if (!doneUri) {
        throw new Error('انتهت مهلة انتظار التنزيل الأصلي.');
      }

      const fileRes = await native.readPdfBase64({ uri: doneUri });
      buffer = base64ToArrayBuffer(fileRes.base64);
    } else {
      // Path 2: Web Express verified proxy (/api/download/proxy) with direct HTTPS fallback
      const baseUrl = getApiBaseUrl();
      const proxyUrl = `${baseUrl}/api/download/proxy?url=${encodeURIComponent(check.normalizedUrl)}`;
      let resp = await fetch(proxyUrl, { signal: callbacks.signal ?? AbortSignal.timeout(45000) });

      if (!resp.ok && resp.status === 404) {
        resp = await fetch(check.normalizedUrl, {
          signal: callbacks.signal ?? AbortSignal.timeout(45000),
        });
      }

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `فشل التحميل (${resp.status})`);
      }

      const contentLength = Number(resp.headers.get('content-length') || 0);
      current = await saveAndEmit({
        ...current,
        progressPercent: 55,
        totalBytes: contentLength,
        updatedAt: Date.now(),
      });

      buffer = await resp.arrayBuffer();
      current = await saveAndEmit({
        ...current,
        progressPercent: 85,
        bytesDownloaded: buffer.byteLength,
        totalBytes: contentLength || buffer.byteLength,
        updatedAt: Date.now(),
      });
    }

    if (callbacks.policy.verifyPdfHeaderMagic && !isValidPdfBytes(buffer)) {
      throw new Error('الملف الذي تم تنزيله لا يبدأ بترويسة %PDF- الصالحة.');
    }

    current = await saveAndEmit({
      ...current,
      status: 'indexing',
      progressPercent: 92,
      updatedAt: Date.now(),
    });

    await ensureDownloadsSource();
    const bookId = `book-dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fileName = `${(item.title || 'downloaded_book').slice(0, 60)}.pdf`;

    const { book, pages } = await extractAndIndexPdf({
      id: bookId,
      buffer,
      fileName,
      relativePath: `downloads/${fileName}`,
      fileSize: buffer.byteLength,
      lastModified: Date.now(),
      sourceId: DOWNLOADS_SOURCE_ID,
      sourceType: 'imported-blob',
      confidenceThreshold: callbacks.confidenceThreshold,
    });

    await libraryDb.saveBook(book);
    await libraryDb.saveBookPages({ bookId: book.id, pages });
    await libraryDb.savePdfBlob(book.id, buffer);
    await callbacks.onBookIndexed();

    const completed = await saveAndEmit({
      ...current,
      status: 'completed',
      progressPercent: 100,
      bytesDownloaded: buffer.byteLength,
      totalBytes: buffer.byteLength,
      bookId: book.id,
      updatedAt: Date.now(),
    });

    await logOperation('DownloadManager', 'info', `اكتمل تنزيل وفهرسة الكتاب: ${book.title}`);
    await dispatchNotification('اكتمل تنزيل الكتاب', `تمت فهرسة "${book.title}" وإضافته للمكتبة.`);
    return completed;
  } catch (err) {
    const isCancelled = callbacks.signal?.aborted;
    const message = err instanceof Error ? err.message : 'فشل تنزيل الملف.';
    const finalState = await saveAndEmit({
      ...current,
      status: isCancelled ? 'cancelled' : 'failed',
      errorMessage: isCancelled ? 'تم إلغاء التنزيل بناءً على طلبك.' : message,
      updatedAt: Date.now(),
    });
    await logOperation('DownloadManager', isCancelled ? 'warning' : 'error', `${item.title}: ${message}`);
    return finalState;
  }
}
