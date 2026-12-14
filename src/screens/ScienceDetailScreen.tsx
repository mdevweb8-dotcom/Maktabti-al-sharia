import { Search } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { BookCard } from '../components/BookCard';
import { ScienceIcon } from '../components/ScienceIcon';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import { normalizeArabic } from '../engine/arabicNormalizer';
import type { ShariaCategoryId } from '../types/library';

type ScienceSort = 'title' | 'author' | 'addedAt';

export const ScienceDetailScreen: React.FC<{ scienceId: ShariaCategoryId }> = ({ scienceId }) => {
  const { books, navigateTo, toggleFavorite } = useLibrary();
  const science = SHARIA_SCIENCE_MAP[scienceId] ?? SHARIA_SCIENCE_MAP['general-islamic'];

  const [subFilter, setSubFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<ScienceSort>('title');
  const [query, setQuery] = useState('');

  const scienceBooks = useMemo(() => {
    const normQ = normalizeArabic(query);
    return books
      .filter((b) => !b.isExcluded)
      .filter((b) => b.primaryCategoryId === science.id || b.subCategoryIds.includes(science.id))
      .filter((b) => {
        if (subFilter === 'all') return true;
        return (
          b.subTopics.includes(subFilter) ||
          normalizeArabic(`${b.title} ${b.excerpt} ${b.keywords.join(' ')}`).includes(
            normalizeArabic(subFilter)
          )
        );
      })
      .filter((b) => {
        if (!normQ) return true;
        return (
          normalizeArabic(b.title).includes(normQ) ||
          normalizeArabic(b.author).includes(normQ) ||
          normalizeArabic(b.keywords.join(' ')).includes(normQ)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title, 'ar');
        if (sortBy === 'author') return a.author.localeCompare(b.author, 'ar');
        return b.addedAt - a.addedAt;
      });
  }, [books, science.id, subFilter, sortBy, query]);

  return (
    <AppShell title={science.name}>
      <div className="space-y-6">
        {/* Science Overview Banner */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0E4D3A] text-white dark:bg-[#247D5E]">
                <ScienceIcon name={science.iconName} className="h-7 w-7" />
              </div>
              <div>
                <h2 className="font-classical text-2xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                  {science.name}
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#546760] dark:text-[#9CB0A8]">
                  {science.description}
                </p>
                <p className="mt-2 tabular-nums text-xs font-semibold text-[#0E4D3A] dark:text-[#D8B25C]">
                  عدد الكتب في هذا القسم: {scienceBooks.length}
                </p>
              </div>
            </div>
          </div>

          {/* Sub-disciplines filter buttons */}
          {science.subDisciplines.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-[#0E4D3A]/10 pt-4 dark:border-[#D8B25C]/12">
              <button
                type="button"
                onClick={() => setSubFilter('all')}
                className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  subFilter === 'all'
                    ? 'bg-[#0E4D3A] text-white dark:bg-[#247D5E]'
                    : 'bg-[#F3EFE6] text-[#394B44] hover:bg-[#E7E1D3] dark:bg-[#15251F] dark:text-[#B4C4BD]'
                }`}
              >
                جميع الفروع
              </button>
              {science.subDisciplines.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSubFilter(sub.name)}
                  className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    subFilter === sub.name
                      ? 'bg-[#0E4D3A] text-white dark:bg-[#247D5E]'
                      : 'bg-[#F3EFE6] text-[#394B44] hover:bg-[#E7E1D3] dark:bg-[#15251F] dark:text-[#B4C4BD]'
                  }`}
                >
                  {sub.name}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Search & Sort Controls inside Science */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19] sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697B74]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`ابحث داخل قسم ${science.shortName}...`}
              className="h-11 w-full rounded-xl border border-[#0E4D3A]/15 bg-[#FBF9F4] pr-9 pl-3 text-sm focus:border-[#0E4D3A] focus:outline-none dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#ECF1EE]"
            />
          </div>

          <select
            aria-label="ترتيب كتب القسم"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ScienceSort)}
            className="h-11 rounded-xl border border-[#0E4D3A]/15 bg-[#FBF9F4] px-3 text-xs font-semibold dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
          >
            <option value="title">ترتيب حسب اسم الكتاب</option>
            <option value="author">ترتيب حسب المؤلف</option>
            <option value="addedAt">ترتيب حسب تاريخ الإضافة</option>
          </select>
        </div>

        {/* Book List */}
        {scienceBooks.length === 0 ? (
          <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-10 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
            لا توجد كتب مصنفة حالياً في هذا الفرع. يمكنك فحص مجلد كتبك أو نقل كتب يدوياً إلى هذا
            القسم.
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {scienceBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onOpenDetail={(id) => navigateTo({ screen: 'book-detail', bookId: id })}
                onOpenReader={(id) => navigateTo({ screen: 'reader', bookId: id })}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
