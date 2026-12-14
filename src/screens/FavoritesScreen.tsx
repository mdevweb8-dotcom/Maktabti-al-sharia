import { Heart } from 'lucide-react';
import React, { useMemo } from 'react';
import { AppShell } from '../components/AppShell';
import { BookCard } from '../components/BookCard';
import { useLibrary } from '../context/LibraryContext';

export const FavoritesScreen: React.FC = () => {
  const { books, navigateTo, toggleFavorite } = useLibrary();

  const favoriteBooks = useMemo(
    () => books.filter((b) => !b.isExcluded && b.isFavorite).sort((a, b) => b.updatedAt - a.updatedAt),
    [books]
  );

  return (
    <AppShell title="الكتب المفضلة">
      {favoriteBooks.length === 0 ? (
        <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-10 text-center dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <Heart className="mx-auto h-8 w-8 text-[#B68A2D]/60" />
          <h2 className="font-classical mt-3 text-lg font-bold">لا توجد كتب في المفضلة بعد</h2>
          <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
            اضغط على رمز القلب بجانب أي كتاب لإضافته إلى قائمة مفضلتك السريعة.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {favoriteBooks.map((book) => (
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
    </AppShell>
  );
};
