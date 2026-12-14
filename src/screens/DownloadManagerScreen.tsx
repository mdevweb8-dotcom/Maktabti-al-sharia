import {
  BookOpen,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  RotateCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 ك.ب';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} م.ب`;
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}

export const DownloadManagerScreen: React.FC = () => {
  const {
    downloads,
    startPdfDownload,
    cancelPdfDownload,
    retryPdfDownload,
    removePdfDownload,
    navigateTo,
  } = useLibrary();

  const [manualUrl, setManualUrl] = useState('');
  const [manualTitle, setManualTitle] = useState('');

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUrl.trim()) return;
    const url = manualUrl.trim();
    const title = manualTitle.trim() || 'كتاب إسلامي PDF';
    setManualUrl('');
    setManualTitle('');
    await startPdfDownload(url, title, 'رابط مباشر');
  };

  return (
    <AppShell title="مدير التنزيلات والكتب الجديدة">
      <div className="space-y-6">
        {/* Manual Direct PDF URL Form */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-3 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h2 className="font-classical text-base font-bold">إضافة رابط PDF مباشر للتنزيل</h2>
          <form onSubmit={handleManualAdd} className="grid gap-3 sm:grid-cols-12">
            <input
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="عنوان الكتاب (اختياري)"
              className="h-11 rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3.5 text-sm sm:col-span-4 dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            />
            <input
              type="url"
              dir="ltr"
              required
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="https://archive.org/download/.../book.pdf"
              className="h-11 rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3.5 text-left text-sm sm:col-span-6 dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0E4D3A] px-4 text-xs font-bold text-white hover:bg-[#135D47] sm:col-span-2 dark:bg-[#247D5E]"
            >
              <Plus className="h-4 w-4" />
              <span>تنزيل</span>
            </button>
          </form>
        </section>

        {/* Downloads Queue */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-classical text-lg font-bold">سجل وقائمة التنزيلات ({downloads.length})</h2>
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'online-search' })}
              className="text-xs font-semibold text-[#0E4D3A] hover:underline dark:text-[#D8B25C]"
            >
              البحث عن كتب جديدة
            </button>
          </div>

          {downloads.length === 0 ? (
            <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-8 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
              لا توجد تنزيلات حالياً. يمكنك البحث عن الكتب عبر الإنترنت أو فتح المتصفح الداخلي
              لتنزيل ملفات PDF مباشرة إلى مكتبتك.
            </div>
          ) : (
            <div className="space-y-3">
              {downloads.map((item) => {
                const isActive = item.status === 'queued' || item.status === 'downloading' || item.status === 'indexing';
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 space-y-3 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {item.status === 'completed' ? (
                            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#0E4D3A] dark:text-[#63C7A3]" />
                          ) : item.status === 'failed' || item.status === 'cancelled' ? (
                            <XCircle className="h-4.5 w-4.5 shrink-0 text-red-600" />
                          ) : (
                            <Loader2 className="h-4.5 w-4.5 shrink-0 animate-spin text-[#9A6B21] dark:text-[#D8B25C]" />
                          )}
                          <h3 className="font-classical truncate text-base font-bold">{item.title}</h3>
                        </div>
                        <p dir="ltr" className="mt-1 truncate text-left text-[11px] text-[#697B74]">
                          {item.url}
                        </p>
                      </div>

                      <div className="text-left text-xs font-semibold text-[#546760] dark:text-[#9CB0A8]">
                        {item.status === 'completed' && 'مكتمل ومفهرس'}
                        {item.status === 'downloading' && `جاري التنزيل ${item.progressPercent}%`}
                        {item.status === 'indexing' && 'جاري الفهرسة والتصنيف...'}
                        {item.status === 'queued' && 'في الانتظار'}
                        {item.status === 'failed' && 'فشل التنزيل'}
                        {item.status === 'cancelled' && 'ملغى'}
                      </div>
                    </div>

                    {isActive && (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE9DC] dark:bg-[#1B2D26]">
                        <div
                          className="h-full rounded-full bg-[#0E4D3A] transition-all dark:bg-[#63C7A3]"
                          style={{ width: `${Math.max(8, item.progressPercent)}%` }}
                        />
                      </div>
                    )}

                    {item.errorMessage && (
                      <p className="text-xs text-red-700 dark:text-red-300">{item.errorMessage}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#0E4D3A]/8 pt-2.5 text-xs dark:border-[#D8B25C]/10">
                      <span className="tabular-nums text-[#5C6E67] dark:text-[#8EA199]">
                        المصدر: {item.sourceName} • {formatBytes(item.bytesDownloaded)}
                        {item.totalBytes > 0 ? ` / ${formatBytes(item.totalBytes)}` : ''}
                      </span>

                      <div className="flex items-center gap-2">
                        {item.status === 'completed' && item.bookId && (
                          <button
                            type="button"
                            onClick={() => navigateTo({ screen: 'reader', bookId: item.bookId })}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-3.5 py-1.5 font-bold text-white dark:bg-[#247D5E]"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>فتح في القارئ</span>
                          </button>
                        )}

                        {isActive && (
                          <button
                            type="button"
                            onClick={() => cancelPdfDownload(item.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-red-500/25 px-3 py-1.5 font-semibold text-red-700 dark:text-red-300"
                          >
                            <span>إلغاء</span>
                          </button>
                        )}

                        {(item.status === 'failed' || item.status === 'cancelled') && (
                          <button
                            type="button"
                            onClick={() => retryPdfDownload(item.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#0E4D3A]/20 px-3 py-1.5 font-semibold text-[#0E4D3A] dark:text-[#D8B25C]"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>إعادة المحاولة</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removePdfDownload(item.id)}
                          aria-label="حذف"
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#697B74] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
