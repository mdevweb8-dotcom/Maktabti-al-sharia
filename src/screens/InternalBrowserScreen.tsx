import {
  BookmarkPlus,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import {
  inspectUrlWithBrowserEngine,
  openNativeAndroidWebView,
  type BrowserInspectResult,
} from '../modules/browserAutomationEngine';
import { detectEnvironmentCapabilities } from '../native/androidBridge';

export const InternalBrowserScreen: React.FC = () => {
  const {
    pendingBrowserUrl,
    setPendingBrowserUrl,
    browserBookmarks,
    addBrowserBookmark,
    deleteBrowserBookmark,
    securityPolicy,
    startPdfDownload,
    navigateTo,
  } = useLibrary();

  const env = detectEnvironmentCapabilities();
  const [urlInput, setUrlInput] = useState(
    pendingBrowserUrl || 'https://archive.org/details/islamic_books'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageData, setPageData] = useState<BrowserInspectResult | null>(null);

  const inspectPage = async (targetUrl: string) => {
    const clean = targetUrl.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await inspectUrlWithBrowserEngine(clean, securityPolicy);
      setPageData(res);
      setUrlInput(res.finalUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر فحص الصفحة.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingBrowserUrl) {
      setUrlInput(pendingBrowserUrl);
      inspectPage(pendingBrowserUrl);
      setPendingBrowserUrl('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingBrowserUrl]);

  const handleOpenNativeWebView = async () => {
    setError(null);
    try {
      const res = await openNativeAndroidWebView(urlInput, securityPolicy);
      if (res?.action === 'download_pdf' && res.pdfUrl) {
        navigateTo({ screen: 'downloads' });
        await startPdfDownload(res.pdfUrl, res.title || 'كتاب PDF', 'المتصفح الأصلي');
      } else if (res?.finalUrl) {
        setUrlInput(res.finalUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر فتح WebView الأصلي.');
    }
  };

  const handleSaveBookmark = async () => {
    await addBrowserBookmark(
      pageData?.title || urlInput,
      urlInput,
      'مرجع مضاف من المتصفح الداخلي'
    );
  };

  return (
    <AppShell
      title="المتصفح الداخلي للمكتبات"
      headerAction={
        <button
          type="button"
          onClick={() => navigateTo({ screen: 'downloads' })}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>التنزيلات</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Address Bar */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-3 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              inspectPage(urlInput);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#697B74]" />
              <input
                type="url"
                dir="ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://archive.org/details/..."
                className="h-12 w-full rounded-2xl border border-[#0E4D3A]/18 bg-[#FBF9F4] pr-10 pl-4 text-left text-sm text-[#17231E] focus:border-[#0E4D3A] focus:outline-none dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#ECF1EE]"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !urlInput.trim()}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#0E4D3A] px-5 text-sm font-bold text-white transition-colors hover:bg-[#135D47] disabled:opacity-50 dark:bg-[#247D5E]"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
              <span>{loading ? 'جاري الفحص...' : 'فحص الروابط'}</span>
            </button>

            {env.isNativeAndroid && (
              <button
                type="button"
                onClick={handleOpenNativeWebView}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#C59B3B]/45 px-4 text-sm font-bold text-[#8A5D19] dark:text-[#D8B25C]"
              >
                <Smartphone className="h-4 w-4" />
                <span>WebView الأصلي</span>
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6E67] dark:text-[#8EA199]">
            <span>
              يستخرج المتصفح الداخلي روابط ملفات PDF المتاحة في الصفحة ويرسلها إلى مدير التنزيلات
              بأمان.
            </span>
            <button
              type="button"
              onClick={handleSaveBookmark}
              className="inline-flex items-center gap-1 font-semibold text-[#0E4D3A] hover:underline dark:text-[#D8B25C]"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>حفظ في المفضلة السريعة</span>
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-red-500/25 bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
            {error}
          </div>
        )}

        {/* Inspected Page Result */}
        {pageData && (
          <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
            <div className="space-y-1">
              <h2 className="font-classical text-lg font-bold">{pageData.title}</h2>
              <p dir="ltr" className="truncate text-left text-xs text-[#5C6E67] dark:text-[#8EA199]">
                {pageData.finalUrl}
              </p>
              {pageData.excerpt && (
                <p className="pt-2 text-xs leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                  {pageData.excerpt}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-[#0E4D3A]/10 pt-4 dark:border-[#D8B25C]/12">
              <h3 className="text-sm font-bold text-[#0E4D3A] dark:text-[#D8B25C]">
                روابط PDF المكتشفة في الصفحة ({pageData.pdfLinks.length})
              </h3>
              {pageData.pdfLinks.length === 0 ? (
                <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                  لم يُعثر على روابط `.pdf` مباشرة في هذه الصفحة. يمكنك فتح صفحة كتاب محددة أو
                  استخدام Android WebView في نسخة APK لتتبع التحويلات التلقائية.
                </p>
              ) : (
                <div className="space-y-2">
                  {pageData.pdfLinks.map((lnk, i) => (
                    <div
                      key={`${lnk.url}-${i}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FBF9F4] p-3.5 dark:bg-[#15251F]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-bold">
                          <FileText className="h-4 w-4 shrink-0 text-[#0E4D3A] dark:text-[#63C7A3]" />
                          <span className="truncate">{lnk.label}</span>
                        </div>
                        <div
                          dir="ltr"
                          className="mt-0.5 truncate text-left text-[11px] text-[#5C6E67] dark:text-[#8EA199]"
                        >
                          {lnk.url}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          navigateTo({ screen: 'downloads' });
                          await startPdfDownload(lnk.url, lnk.label || pageData.title, 'المتصفح الداخلي');
                        }}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-4 py-2 text-xs font-bold text-white dark:bg-[#247D5E]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>تنزيل للمكتبة</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Islamic Library Bookmarks */}
        <section className="space-y-3">
          <h2 className="font-classical text-lg font-bold">المكتبات الإسلامية المرجعية</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {browserBookmarks.map((bm) => (
              <div
                key={bm.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput(bm.url);
                    inspectPage(bm.url);
                  }}
                  className="min-w-0 flex-1 text-right"
                >
                  <div className="font-classical text-base font-bold text-[#0E4D3A] hover:underline dark:text-[#D8B25C]">
                    {bm.title}
                  </div>
                  <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    {bm.description}
                  </p>
                  <div
                    dir="ltr"
                    className="mt-1 truncate text-left text-[11px] text-[#697B74]"
                  >
                    {bm.url}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteBrowserBookmark(bm.id)}
                  aria-label="حذف الإشارة"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#697B74] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
