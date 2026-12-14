import { libraryDb } from '../db/libraryDb';
import { getNativeLibraryPlugin } from '../native/androidBridge';
import type { BrowserBookmark, SecurityPolicyConfig } from '../types/library';
import { getApiBaseUrl } from './aiProviderManager';
import { logOperation, validateExternalUrl } from './securityManager';

export const DEFAULT_ISLAMIC_BOOKMARKS: BrowserBookmark[] = [
  {
    id: 'bm-archive-islamic',
    title: 'الأرشيف الإسلامي (Archive.org)',
    url: 'https://archive.org/details/islamic_books',
    description: 'مكتبة التراث والكتب المصورة المجانية بصيغة PDF.',
  },
  {
    id: 'bm-waqfeya',
    title: 'المكتبة الوقفية للكتب المصورة',
    url: 'https://waqfeya.net/',
    description: 'أكبر مكتبة فهرسية لكتب التراث الإسلامي المصورة.',
  },
  {
    id: 'bm-shamela',
    title: 'المكتبة الشاملة',
    url: 'https://shamela.ws/',
    description: 'موسوعة الكتب الشرعية والعربية والمحققة.',
  },
  {
    id: 'bm-islamhouse',
    title: 'موقع دار الإسلام (IslamHouse)',
    url: 'https://islamhouse.com/ar/main/',
    description: 'كتب إسلامية مجانية موثوقة ومترجمة للتحميل المباشر.',
  },
];

export interface BrowserInspectResult {
  finalUrl: string;
  title: string;
  isDirectPdf: boolean;
  excerpt: string;
  pdfLinks: Array<{ url: string; label: string }>;
}

export async function ensureBrowserBookmarksSeeded(): Promise<BrowserBookmark[]> {
  const existing = await libraryDb.getAllBrowserBookmarks();
  if (existing.length > 0) return existing;
  for (const bm of DEFAULT_ISLAMIC_BOOKMARKS) {
    await libraryDb.saveBrowserBookmark(bm);
  }
  return DEFAULT_ISLAMIC_BOOKMARKS;
}

export async function inspectUrlWithBrowserEngine(
  rawUrl: string,
  policy: SecurityPolicyConfig
): Promise<BrowserInspectResult> {
  const check = validateExternalUrl(rawUrl, policy, false);
  if (!check.ok || !check.normalizedUrl) {
    throw new Error(check.reason || 'الرابط غير صالح.');
  }

  const baseUrl = getApiBaseUrl();
  const resp = await fetch(`${baseUrl}/api/browser/fetch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: check.normalizedUrl }),
    signal: AbortSignal.timeout(15000),
  });

  if (!resp.ok) {
    const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `تعذر فتح الصفحة (${resp.status}).`);
  }

  const result = (await resp.json()) as BrowserInspectResult;
  await logOperation(
    'BrowserAutomationEngine',
    'info',
    `تم فحص الصفحة: ${result.title}`,
    `${result.finalUrl} (${result.pdfLinks.length} روابط PDF)`
  );
  return result;
}

export async function openNativeAndroidWebView(
  rawUrl: string,
  policy: SecurityPolicyConfig
): Promise<{ action: 'closed' | 'download_pdf' | 'page_opened'; pdfUrl?: string; title?: string; finalUrl?: string } | null> {
  const native = getNativeLibraryPlugin();
  if (!native) return null;

  const check = validateExternalUrl(rawUrl, policy, false);
  if (!check.ok || !check.normalizedUrl) {
    throw new Error(check.reason || 'الرابط غير صالح.');
  }

  await logOperation('BrowserAutomationEngine', 'info', `فتح Android WebView للرابط: ${check.normalizedUrl}`);
  return native.openInternalBrowser({
    url: check.normalizedUrl,
    allowedDomains: policy.allowedDomains,
  });
}
