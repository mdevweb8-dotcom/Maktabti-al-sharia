import { Lock, RefreshCw } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ScienceIcon } from '../components/ScienceIcon';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCES, SHARIA_SCIENCE_MAP } from '../data/shariaSciences';

export const CategoriesAdminScreen: React.FC = () => {
  const { books, settings, updateSettings, reanalyzeBook, navigateTo } = useLibrary();
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeBooks = useMemo(() => books.filter((b) => !b.isExcluded), [books]);
  const manuallyLockedBooks = useMemo(
    () => activeBooks.filter((b) => b.manualOverrideLocked),
    [activeBooks]
  );

  return (
    <AppShell title="إدارة التصنيفات الشرعية">
      <div className="space-y-6">
        {/* Confidence Threshold Control */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-classical text-lg font-bold">حد الثقة للتصنيف التلقائي</h2>
              <p className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                أي كتاب تقل درجة ثقة تصنيفه عن هذا الحد يوضع في قسم «غير مصنف / يحتاج مراجعة» بدلاً
                من فرض تصنيف خاطئ.
              </p>
            </div>
            <span className="tabular-nums text-lg font-bold text-[#0E4D3A] dark:text-[#D8B25C]">
              {settings.customConfidenceThreshold}%
            </span>
          </div>

          <input
            type="range"
            min={25}
            max={80}
            step={5}
            value={settings.customConfidenceThreshold}
            onChange={(e) =>
              updateSettings({ customConfidenceThreshold: Number(e.target.value) })
            }
            className="w-full accent-[#0E4D3A] dark:accent-[#D8B25C]"
          />
        </section>

        {/* Category Distribution Overview */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h2 className="font-classical mb-4 text-lg font-bold">توزيع الكتب على الأقسام</h2>
          <div className="divide-y divide-[#0E4D3A]/8 dark:divide-[#D8B25C]/10">
            {SHARIA_SCIENCES.map((science) => {
              const primaryCount = activeBooks.filter(
                (b) => b.primaryCategoryId === science.id
              ).length;
              const secondaryCount = activeBooks.filter(
                (b) => b.subCategoryIds.includes(science.id)
              ).length;
              return (
                <button
                  key={science.id}
                  type="button"
                  onClick={() =>
                    science.id === 'unclassified'
                      ? navigateTo({ screen: 'unclassified' })
                      : navigateTo({ screen: 'science-detail', scienceId: science.id })
                  }
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 py-3 text-right transition-colors hover:text-[#0E4D3A] dark:hover:text-[#D8B25C]"
                >
                  <div className="flex items-center gap-3">
                    <ScienceIcon name={science.iconName} className="h-4.5 w-4.5 shrink-0" />
                    <span className="text-sm font-medium">{science.name}</span>
                  </div>
                  <div className="tabular-nums text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    {primaryCount} رئيسي
                    {secondaryCount > 0 ? ` · ${secondaryCount} فرعي` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Manually Locked Overrides */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="mb-3 flex items-center gap-2">
            <Lock className="h-4.5 w-4.5 text-[#9A6B21] dark:text-[#D8B25C]" />
            <h2 className="font-classical text-lg font-bold">
              الكتب المحمية بتصنيف يدوي ({manuallyLockedBooks.length})
            </h2>
          </div>
          {manuallyLockedBooks.length === 0 ? (
            <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
              لا توجد كتب معدلة يدوياً حالياً. عند تعديل تصنيف أي كتاب من صفحته يُحفظ هنا ولا
              يتغير تلقائياً.
            </p>
          ) : (
            <div className="space-y-2.5">
              {manuallyLockedBooks.map((book) => (
                <div
                  key={book.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FBF9F4] p-3.5 text-xs dark:bg-[#15251F]"
                >
                  <button
                    type="button"
                    onClick={() => navigateTo({ screen: 'book-detail', bookId: book.id })}
                    className="min-w-0 flex-1 text-right"
                  >
                    <div className="font-bold truncate">{book.title}</div>
                    <div className="mt-0.5 text-[#5C6E67] dark:text-[#8EA199]">
                      التصنيف المعتمد: {SHARIA_SCIENCE_MAP[book.primaryCategoryId]?.name}
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === book.id}
                    onClick={async () => {
                      setBusyId(book.id);
                      await reanalyzeBook(book.id);
                      setBusyId(null);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/18 px-3 py-1.5 font-semibold hover:bg-white dark:border-[#D8B25C]/20"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busyId === book.id ? 'animate-spin' : ''}`} />
                    <span>فك القفل وإعادة التحليل</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
