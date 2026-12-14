import { Search } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { BookCard } from '../components/BookCard';
import { useLibrary } from '../context/LibraryContext';
import { normalizeArabic } from '../engine/arabicNormalizer';

type SortMode = 'addedAt' | 'title' | 'author' | 'pages';

export const AllBooksScreen: React.FC = () => {
  const { books, navigateTo, toggleFavorite } = useLibrary();
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('addedAt');
  const [statusFilter, setStatusFilter] = useState<'all' | 'indexed' | 'review'>('all');

  const filteredBooks = useMemo(() => {
    const normQ = normalizeArabic(query);
    return books
      .filter((b) => !b.isExcluded)
      .filter((b) => {
        if (statusFilter === 'indexed') return b.indexingStatus === 'indexed';
        if (statusFilter === 'review') {
          return (
            b.indexingStatus === 'needs-review' ||
            b.indexingStatus === 'ocr-needed' ||
            b.indexingStatus === 'corrupted' ||
            b.primaryCategoryId === 'unclassified'
          );
        }
        return true;
      })
      .filter((b) => {
        if (!normQ) return true;
        return (
          normalizeArabic(b.title).includes(normQ) ||
          normalizeArabic(b.author).includes(normQ) ||
          normalizeArabic(b.fileName).includes(normQ)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title, 'ar');
        if (sortBy === 'author') return a.author.localeCompare(b.author, 'ar');
        if (sortBy === 'pages') return b.pageCount - a.pageCount;
        return b.addedAt - a.addedAt;
      });
  }, [books, query, sortBy, statusFilter]);

  return (
    <AppShell title="جميع الكتب">
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19] sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697B74]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="تصفية بالعنوان أو المؤلف أو اسم الملف..."
              className="h-11 w-full rounded-xl border border-[#0E4D3A]/15 bg-[#FBF9F4] pr-9 pl-3 text-sm focus:border-[#0E4D3A] focus:outline-none dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#ECF1EE]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="ترتيب الكتب"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="h-11 rounded-xl border border-[#0E4D3A]/15 bg-[#FBF9F4] px-3 text-xs font-medium dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            >
              <option value="addedAt">الأحدث إضافة</option>
              <option value="title">حسب اسم الكتاب</option>
              <option value="author">حسب المؤلف</option>
              <option value="pages">الأكثر صفحات</option>
            </select>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1.5 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#14231D]">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'indexed', label: 'مصنفة ومفهرسة' },
              { id: 'review', label: 'تحتاج مراجعة' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-[#0E4D3A] shadow-sm dark:bg-[#1F352C] dark:text-[#D8B25C]'
                  : 'text-[#5C6E67] hover:text-[#17231E] dark:text-[#8EA199]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="tabular-nums text-xs text-[#5C6E67] dark:text-[#8EA199]">
          عدد النتائج: {filteredBooks.length}
        </p>

        {filteredBooks.length === 0 ? (
          <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-10 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
            لا توجد كتب مطابقة لمعايير التصفية الحالية.
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {filteredBooks.map((book) => (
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
