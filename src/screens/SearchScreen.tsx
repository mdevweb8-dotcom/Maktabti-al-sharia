import { BookOpen, Search } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import { searchLibraryOffline } from '../engine/searchEngine';

const SUGGESTED_QUERIES = [
  'أصول الفقه',
  'الإمام النووي',
  'الصلاة',
  'شرح صحيح البخاري',
  'توحيد الألوهية',
  'أسباب النزول',
];

const FIELD_LABELS: Record<string, string> = {
  title: 'عنوان الكتاب',
  author: 'اسم المؤلف',
  category: 'القسم الشرعي',
  toc: 'الفهرس',
  keywords: 'الكلمات المفتاحية',
  content: 'محتوى الصفحات',
};

export const SearchScreen: React.FC = () => {
  const { books, pagesByBook, navigateTo } = useLibrary();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const pending = sessionStorage.getItem('islamic_lib_pending_search');
    if (pending) {
      sessionStorage.removeItem('islamic_lib_pending_search');
      setQuery(pending);
    }
  }, []);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchLibraryOffline(query, books, pagesByBook);
  }, [query, books, pagesByBook]);

  return (
    <AppShell title="البحث الذكي في المكتبة">
      <div className="space-y-6">
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#697B74]" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في أسماء الكتب، المؤلفين، الأقسام، الفهارس، والنصوص دون إنترنت..."
              className="h-12 w-full rounded-2xl border border-[#0E4D3A]/20 bg-[#FBF9F4] pr-11 pl-4 text-sm focus:border-[#0E4D3A] focus:outline-none dark:border-[#D8B25C]/25 dark:bg-[#15251F] dark:text-[#ECF1EE]"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#697B74] dark:text-[#8EA199]">أمثلة بحث سريعة:</span>
            {SUGGESTED_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuery(q)}
                className="min-h-[34px] rounded-xl bg-[#F3EFE6] px-3 py-1 text-xs font-medium text-[#17231E] transition-colors hover:bg-[#E7E1D3] dark:bg-[#15251F] dark:text-[#C8D6D0] dark:hover:bg-[#1D3129]"
              >
                {q}
              </button>
            ))}
          </div>
        </section>

        {query.trim() ? (
          <div className="space-y-4">
            <p className="tabular-nums text-xs text-[#5C6E67] dark:text-[#8EA199]">
              نتائج البحث عن «{query}»: {results.length} كتاب
            </p>

            {results.length === 0 ? (
              <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-10 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
                لم يُعثر على نتائج مطابقة في الكتب المفهرسة حالياً. تأكد من فهرسة الكتب في صفحة
                المصادر.
              </div>
            ) : (
              <div className="space-y-3.5">
                {results.map((hit) => (
                  <article
                    key={hit.book.id}
                    className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => navigateTo({ screen: 'book-detail', bookId: hit.book.id })}
                          className="text-right"
                        >
                          <h3 className="font-classical text-lg font-bold text-[#15221D] hover:text-[#0E4D3A] dark:text-[#F1F5F3] dark:hover:text-[#D8B25C]">
                            {hit.book.title}
                          </h3>
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#5C6E67] dark:text-[#9CB0A8]">
                          <span>{hit.book.author}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#0E4D3A] dark:text-[#63C7A3]">
                            {SHARIA_SCIENCE_MAP[hit.book.primaryCategoryId]?.name}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            طابق في: {hit.matchedIn.map((f) => FIELD_LABELS[f]).join('، ')}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigateTo({ screen: 'reader', bookId: hit.book.id })}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-[#247D5E]"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>فتح الكتاب</span>
                      </button>
                    </div>

                    {hit.snippets.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-[#0E4D3A]/10 pt-3 dark:border-[#D8B25C]/12">
                        {hit.snippets.map((snip, idx) => (
                          <button
                            key={`${snip.pageNumber}-${idx}`}
                            type="button"
                            onClick={() => {
                              sessionStorage.setItem(
                                `islamic_lib_jump_${hit.book.id}`,
                                String(snip.pageNumber)
                              );
                              navigateTo({ screen: 'reader', bookId: hit.book.id });
                            }}
                            className="block w-full rounded-xl bg-[#FBF9F4] p-3 text-right text-xs transition-colors hover:bg-[#F3EFE6] dark:bg-[#15251F] dark:hover:bg-[#1B2D26]"
                          >
                            <span className="tabular-nums font-bold text-[#0E4D3A] dark:text-[#D8B25C]">
                              صفحة {snip.pageNumber}:
                            </span>{' '}
                            <span className="leading-relaxed text-[#394B44] dark:text-[#C8D6D0]">
                              {snip.text}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-8 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
            اكتب كلمة أو اسم مؤلف أو مسألة شرعية للبحث الفوري في مكتبتك دون اتصال بالإنترنت. يدعم
            البحث مطابقة الهمزات والتشكيل تلقائياً.
          </div>
        )}
      </div>
    </AppShell>
  );
};
