import { ChevronLeft } from 'lucide-react';
import React, { useMemo } from 'react';
import { AppShell } from '../components/AppShell';
import { ScienceIcon } from '../components/ScienceIcon';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCES } from '../data/shariaSciences';

export const SciencesScreen: React.FC = () => {
  const { books, navigateTo } = useLibrary();

  const items = useMemo(() => {
    const active = books.filter((b) => !b.isExcluded);
    return SHARIA_SCIENCES.map((science) => {
      const matched = active.filter(
        (b) => b.primaryCategoryId === science.id || b.subCategoryIds.includes(science.id)
      );
      const primaryCount = active.filter((b) => b.primaryCategoryId === science.id).length;
      const cover = matched.find((b) => b.coverDataUrl)?.coverDataUrl ?? null;
      return {
        science,
        totalCount: matched.length,
        primaryCount,
        cover,
      };
    });
  }, [books]);

  return (
    <AppShell title="العلوم الشرعية">
      <div className="space-y-4">
        <p className="text-sm text-[#4E615A] dark:text-[#A4B6AF]">
          تصفح الأقسام الشرعية المعتمدة وتصنيفاتها الفرعية. يدعم المحرك انتماء الكتاب لأكثر من علم
          عند تعدد موضوعاته.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          {items.map(({ science, totalCount, primaryCount, cover }) => (
            <button
              key={science.id}
              type="button"
              onClick={() =>
                science.id === 'unclassified'
                  ? navigateTo({ screen: 'unclassified' })
                  : navigateTo({ screen: 'science-detail', scienceId: science.id })
              }
              className="group flex flex-col justify-between rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 text-right transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:hover:border-[#D8B25C]/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0E4D3A]/8 text-[#0E4D3A] transition-colors group-hover:bg-[#0E4D3A] group-hover:text-white dark:bg-[#2FA37C]/15 dark:text-[#63C7A3] dark:group-hover:bg-[#2FA37C] dark:group-hover:text-[#0A1310]">
                    <ScienceIcon name={science.iconName} className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="font-classical text-lg font-bold text-[#15221D] dark:text-[#F1F5F3]">
                      {science.name}
                    </h2>
                    <div className="mt-0.5 tabular-nums text-xs text-[#5C6E67] dark:text-[#8EA199]">
                      <span>{totalCount} كتاب مرتبط</span>
                      {primaryCount !== totalCount && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{primaryCount} رئيسي</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {cover ? (
                  <img
                    src={cover}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-16 w-11 shrink-0 rounded-lg border border-[#0E4D3A]/15 object-cover"
                  />
                ) : (
                  <ChevronLeft className="h-5 w-5 shrink-0 text-[#8EA199] transition-transform group-hover:-translate-x-0.5" />
                )}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#546760] dark:text-[#9CB0A8]">
                {science.description}
              </p>

              {science.subDisciplines.length > 0 && (
                <div className="mt-3 border-t border-[#0E4D3A]/8 pt-2.5 text-[11px] text-[#697B74] dark:border-[#D8B25C]/10 dark:text-[#8EA199]">
                  {science.subDisciplines.map((s) => s.name).join(' · ')}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
