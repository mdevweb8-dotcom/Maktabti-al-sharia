import { CheckCircle2, FileText, FolderSearch, ArrowLeft } from 'lucide-react';
import React from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';

export const IndexingScreen: React.FC = () => {
  const { indexing, navigateTo } = useLibrary();

  const pct =
    indexing.totalDiscovered > 0
      ? Math.min(100, Math.round((indexing.analyzedCount / indexing.totalDiscovered) * 100))
      : indexing.isRunning
        ? 0
        : 100;

  return (
    <AppShell title="فهرسة المكتبة وتحليل الكتب">
      <div className="mx-auto max-w-2xl space-y-6">
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0E4D3A]/10 text-[#0E4D3A] dark:bg-[#2FA37C]/15 dark:text-[#63C7A3]">
              {indexing.isRunning ? (
                <FolderSearch className="h-6 w-6" />
              ) : (
                <CheckCircle2 className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="font-classical text-xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                {indexing.isRunning
                  ? 'جاري تحليل الكتب وتصنيفها شرعياً...'
                  : 'اكتملت الفهرسة والتصنيف بنجاح'}
              </h2>
              <p className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                يتم استخراج النصوص والفهارس وبصمة الملفات محلياً دون تجميد الواجهة.
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-xs font-medium">
              <span className="text-[#4E615A] dark:text-[#A4B6AF]">نسبة التقدم</span>
              <span className="tabular-nums font-bold text-[#0E4D3A] dark:text-[#D8B25C]">
                {pct}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#ECE6D8] dark:bg-[#1B2D26]">
              <div
                className="h-full rounded-full bg-[#0E4D3A] transition-all duration-200 dark:bg-[#2FA37C]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Real counters */}
          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#FBF9F4] p-4 text-center dark:bg-[#15251F]">
              <div className="tabular-nums text-2xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                {indexing.totalDiscovered}
              </div>
              <div className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">ملفات مكتشفة</div>
            </div>
            <div className="rounded-2xl bg-[#FBF9F4] p-4 text-center dark:bg-[#15251F]">
              <div className="tabular-nums text-2xl font-bold text-[#0E4D3A] dark:text-[#63C7A3]">
                {indexing.analyzedCount}
              </div>
              <div className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">تم تحليلها</div>
            </div>
            <div className="rounded-2xl bg-[#FBF9F4] p-4 text-center dark:bg-[#15251F]">
              <div className="tabular-nums text-2xl font-bold text-[#9A6B21] dark:text-[#D8B25C]">
                {indexing.remainingCount}
              </div>
              <div className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">متبقية</div>
            </div>
          </div>

          {indexing.isRunning && indexing.currentFileName && (
            <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-[#0E4D3A]/10 bg-[#FBF9F4] px-4 py-3 text-xs dark:border-[#D8B25C]/12 dark:bg-[#15251F]">
              <FileText className="h-4 w-4 shrink-0 text-[#0E4D3A] dark:text-[#D8B25C]" />
              <span className="truncate text-[#394B44] dark:text-[#C8D6D0]">
                الملف الحالي: {indexing.currentFileName}
              </span>
            </div>
          )}

          {!indexing.isRunning && indexing.lastReport && (
            <div className="mt-6 space-y-3 border-t border-[#0E4D3A]/10 pt-5 dark:border-[#D8B25C]/12">
              <h3 className="text-sm font-bold text-[#15221D] dark:text-[#F1F5F3]">
                تقرير الفحص الأخير
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-[#FBF9F4] p-3 dark:bg-[#15251F]">
                  <span className="text-[#5C6E67] dark:text-[#8EA199]">مضافة حديثاً:</span>{' '}
                  <strong className="tabular-nums">{indexing.lastReport.newlyAdded}</strong>
                </div>
                <div className="rounded-xl bg-[#FBF9F4] p-3 dark:bg-[#15251F]">
                  <span className="text-[#5C6E67] dark:text-[#8EA199]">محدّثة:</span>{' '}
                  <strong className="tabular-nums">{indexing.lastReport.updatedFiles}</strong>
                </div>
                <div className="rounded-xl bg-[#FBF9F4] p-3 dark:bg-[#15251F]">
                  <span className="text-[#5C6E67] dark:text-[#8EA199]">مكررة (SHA-256):</span>{' '}
                  <strong className="tabular-nums">{indexing.lastReport.duplicatesDetected}</strong>
                </div>
                <div className="rounded-xl bg-[#FBF9F4] p-3 dark:bg-[#15251F]">
                  <span className="text-[#5C6E67] dark:text-[#8EA199]">تحتاج مراجعة:</span>{' '}
                  <strong className="tabular-nums">{indexing.lastReport.needsReviewCount}</strong>
                </div>
                <div className="rounded-xl bg-[#FBF9F4] p-3 dark:bg-[#15251F]">
                  <span className="text-[#5C6E67] dark:text-[#8EA199]">ملفات مفقودة:</span>{' '}
                  <strong className="tabular-nums">{indexing.lastReport.missingFiles}</strong>
                </div>
                <div className="rounded-xl bg-[#FBF9F4] p-3 dark:bg-[#15251F]">
                  <span className="text-[#5C6E67] dark:text-[#8EA199]">تعذر استخراجها:</span>{' '}
                  <strong className="tabular-nums">{indexing.lastReport.failedOrCorrupted}</strong>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'unclassified' })}
              className="min-h-[44px] rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold text-[#15221D] transition-colors hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:text-[#E5ECE9] dark:hover:bg-[#1B2D26]"
            >
              مراجعة الكتب غير المصنفة
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'home' })}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0E4D3A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E] dark:hover:bg-[#2FA37C]"
            >
              <span>{indexing.isRunning ? 'المتابعة في الخلفية والانتقال للرئيسية' : 'الانتقال إلى المكتبة الرئيسية'}</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
};
