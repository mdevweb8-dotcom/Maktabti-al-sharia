import { BookOpen } from 'lucide-react';
import React, { useMemo } from 'react';
import { AppShell } from '../components/AppShell';
import { BookCard } from '../components/BookCard';
import { useLibrary } from '../context/LibraryContext';

export const ContinueReadingScreen: React.FC = () => {
  const { books, navigateTo, toggleFavorite } = useLibrary();

  const readingBooks = useMemo(
    () =>
      books
        .filter((b) => !b.isExcluded && b.lastReadAt !== null && b.indexingStatus !== 'corrupted')
        .sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0)),
    [books]
  );

  return (
    <AppShell title="متابعة القراءة">
      {readingBooks.length === 0 ? (
        <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-10 text-center dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <BookOpen className="mx-auto h-8 w-8 text-[#0E4D3A]/60 dark:text-[#D8B25C]/60" />
          <h2 className="font-classical mt-3 text-lg font-bold">سجل القراءة فارغ حالياً</h2>
          <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
            عند فتح أي كتاب في القارئ الداخلي سيُحفظ موضع قراءتك تلقائياً لتتابع من حيث توقفت.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
            مرتبة حسب آخر كتاب قمت بقراءته، مع حفظ رقم الصفحة تلقائياً دون إنترنت.
          </p>
          <div className="grid gap-3.5 md:grid-cols-2">
            {readingBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onOpenDetail={(id) => navigateTo({ screen: 'book-detail', bookId: id })}
                onOpenReader={(id) => navigateTo({ screen: 'reader', bookId: id })}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
};
