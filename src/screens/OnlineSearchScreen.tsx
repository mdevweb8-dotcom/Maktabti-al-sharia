import {
  BookOpen,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import { searchOnlineIslamicBooks, type OnlineSearchResponse } from '../modules/onlineSearchEngine';

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'حجم غير محدد';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} م.ب`;
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}

export const OnlineSearchScreen: React.FC = () => {
  const {
    pendingOnlineQuery,
    setPendingOnlineQuery,
    startPdfDownload,
    setPendingBrowserUrl,
    navigateTo,
    downloads,
  } = useLibrary();

  const [query, setQuery] = useState(pendingOnlineQuery || '');
  const [useAiGrounding, setUseAiGrounding] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OnlineSearchResponse | null>(null);

  const runSearch = async (searchTerm: string) => {
    const clean = searchTerm.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await searchOnlineIslamicBooks(clean, useAiGrounding);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إجراء البحث عبر الإنترنت.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingOnlineQuery.trim()) {
      const q = pendingOnlineQuery.trim();
      setQuery(q);
      setPendingOnlineQuery('');
      runSearch(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOnlineQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const handleQueueDownload = async (pdfUrl: string, title: string, source: string) => {
    await startPdfDownload(pdfUrl, title, source);
  };

  const handleOpenInBrowser = (url: string) => {
    setPendingBrowserUrl(url);
    navigateTo({ screen: 'internal-browser' });
  };

  return (
    <AppShell
      title="البحث عن كتب عبر الإنترنت"
      headerAction={
        <button
          type="button"
          onClick={() => navigateTo({ screen: 'downloads' })}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>التنزيلات ({downloads.length})</span>
        </button>
      }
    >
      <div className="space-y-6">
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#697B74]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث عن كتاب تراثي أو علم شرعي (مثلاً: رياض الصالحين، العقيدة الواسطية، الرحيق المختوم)..."
                className="h-12 w-full rounded-2xl border border-[#0E4D3A]/18 bg-[#FBF9F4] pr-10 pl-4 text-sm text-[#17231E] focus:border-[#0E4D3A] focus:outline-none dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#ECF1EE]"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#0E4D3A] px-6 text-sm font-bold text-white transition-colors hover:bg-[#135D47] disabled:opacity-50 dark:bg-[#247D5E]"
            >
              {loading ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Globe className="h-4.5 w-4.5" />}
              <span>{loading ? 'جاري البحث...' : 'بحث في المصادر'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#4E615A] dark:text-[#A4B6AF]">
              <input
                type="checkbox"
                checked={useAiGrounding}
                onChange={(e) => setUseAiGrounding(e.target.checked)}
                className="h-4 w-4 accent-[#0E4D3A]"
              />
              <span>تضمين ملخص البحث الذكي عبر Google Search Grounding (عند الاتصال بالخادم)</span>
            </label>

            <div className="flex flex-wrap gap-2">
              {['العقيدة الطحاوية', 'الأربعون النووية', 'فقه السنة', 'تفسير السعدي'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQuery(sample);
                    runSearch(sample);
                  }}
                  className="rounded-xl bg-[#F3EFE6] px-3 py-1.5 font-medium text-[#394B44] hover:bg-[#0E4D3A]/10 dark:bg-[#15251F] dark:text-[#B4C4BD]"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl border border-red-500/25 bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-6">
            {result.aiSummary && (
              <section className="rounded-3xl border border-[#C59B3B]/35 bg-white p-5 space-y-3 dark:border-[#D8B25C]/25 dark:bg-[#111E19]">
                <div className="flex items-center gap-2 text-sm font-bold text-[#9A6B21] dark:text-[#D8B25C]">
                  <Sparkles className="h-4.5 w-4.5" />
                  <span>ملخص المصادر العلمية الموثوقة</span>
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#2D3E37] dark:text-[#DCE6E2]">
                  {result.aiSummary}
                </p>
                {result.webLinks.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {result.webLinks.slice(0, 6).map((link, idx) => (
                      <button
                        key={`${link.uri}-${idx}`}
                        type="button"
                        onClick={() => handleOpenInBrowser(link.uri)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-[#FBF9F4] px-3 py-1.5 text-xs font-medium text-[#0E4D3A] hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span className="max-w-[220px] truncate">{link.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-classical text-lg font-bold">
                  نتائج Archive.org المفتوحة ({result.archiveResults.length})
                </h2>
                <span className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                  الزمن: {result.latencyMs}ms
                </span>
              </div>

              {result.archiveResults.length === 0 ? (
                <div className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-6 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
                  لم يتم العثور على كتب PDF مطابقة في Archive.org لهذه العبارة. جرّب استخدام المتصفح
                  الداخلي للبحث في المكتبة الوقفية أو الشاملة.
                </div>
              ) : (
                <div className="grid gap-3.5 md:grid-cols-2">
                  {result.archiveResults.map((item) => {
                    const activeDl = item.pdfUrl
                      ? downloads.find((d) => d.url === item.pdfUrl)
                      : undefined;
                    const doneBookId =
                      activeDl?.status === 'completed' ? activeDl.bookId : undefined;
                    const busyProgress =
                      activeDl && ['queued', 'downloading', 'indexing'].includes(activeDl.status)
                        ? activeDl.progressPercent
                        : null;

                    return (
                      <article
                        key={item.id}
                        className="flex flex-col justify-between rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 space-y-3 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-classical text-base font-bold text-[#15221D] dark:text-[#F1F5F3]">
                              {item.title}
                            </h3>
                            <span className="shrink-0 rounded-lg bg-[#0E4D3A]/8 px-2 py-0.5 text-[11px] font-semibold text-[#0E4D3A] dark:bg-[#2FA37C]/15 dark:text-[#63C7A3]">
                              {item.source}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#546760] dark:text-[#9CB0A8]">
                            المؤلف: {item.author} • {formatFileSize(item.fileSize)} • التنزيلات:{' '}
                            {item.downloads.toLocaleString('ar-EG')}
                          </p>
                          {item.description && (
                            <p className="line-clamp-2 text-xs leading-relaxed text-[#5C6E67] dark:text-[#8EA199]">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#0E4D3A]/8 dark:border-[#D8B25C]/10">
                          {doneBookId ? (
                            <button
                              type="button"
                              onClick={() => navigateTo({ screen: 'reader', bookId: doneBookId })}
                              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0E4D3A] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E]"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>فتح الكتاب في القارئ</span>
                            </button>
                          ) : busyProgress !== null ? (
                            <span className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0E4D3A]/12 px-3.5 py-2 text-xs font-bold text-[#0E4D3A] dark:bg-[#2FA37C]/20 dark:text-[#63C7A3]">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>جاري التحميل ({busyProgress}%)</span>
                            </span>
                          ) : item.pdfUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleQueueDownload(item.pdfUrl!, item.title, item.source)
                              }
                              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0E4D3A] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>تحميل وإضافة لمكتبتي</span>
                            </button>
                          ) : (
                            <span className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F3EFE6] px-3 py-2 text-xs text-[#5C6E67] dark:bg-[#15251F]">
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>يتطلب فتح الصفحة لجلب الرابط</span>
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenInBrowser(item.pageUrl)}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#0E4D3A]/18 px-3.5 py-2 text-xs font-semibold text-[#0E4D3A] hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:text-[#D8B25C]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>المتصفح الداخلي</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
};
