import {
  AlertCircle,
  BookOpen,
  Bot,
  ChevronLeft,
  Download,
  FileSearch,
  FolderPlus,
  Globe,
  Heart,
  RefreshCw,
  Search,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { BookCard } from '../components/BookCard';
import { ScienceIcon } from '../components/ScienceIcon';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCES } from '../data/shariaSciences';

export const HomeScreen: React.FC = () => {
  const {
    books,
    navigateTo,
    toggleFavorite,
    rescanAllSources,
    indexing,
    installSampleArabicLibrary,
  } = useLibrary();

  const [quickQuery, setQuickQuery] = useState('');
  const [rescanning, setRescanning] = useState(false);

  const activeBooks = useMemo(() => books.filter((b) => !b.isExcluded), [books]);
  const indexedCount = useMemo(
    () => activeBooks.filter((b) => b.indexingStatus === 'indexed').length,
    [activeBooks]
  );

  const continueReadingBooks = useMemo(
    () =>
      activeBooks
        .filter((b) => b.lastReadAt !== null && b.indexingStatus !== 'corrupted')
        .sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))
        .slice(0, 4),
    [activeBooks]
  );

  const recentlyAddedBooks = useMemo(
    () => [...activeBooks].sort((a, b) => b.addedAt - a.addedAt).slice(0, 4),
    [activeBooks]
  );

  const favoriteBooks = useMemo(
    () => activeBooks.filter((b) => b.isFavorite).slice(0, 4),
    [activeBooks]
  );

  const unclassifiedCount = useMemo(
    () =>
      activeBooks.filter(
        (b) => b.primaryCategoryId === 'unclassified' || b.indexingStatus === 'needs-review'
      ).length,
    [activeBooks]
  );

  const scienceStats = useMemo(() => {
    return SHARIA_SCIENCES.map((science) => {
      const matched = activeBooks.filter(
        (b) =>
          b.primaryCategoryId === science.id || b.subCategoryIds.includes(science.id)
      );
      const coverBook = matched.find((b) => b.coverDataUrl);
      return {
        science,
        count: matched.length,
        coverDataUrl: coverBook?.coverDataUrl ?? null,
      };
    });
  }, [activeBooks]);

  const activeSciencesCount = useMemo(
    () =>
      scienceStats.filter((s) => s.science.id !== 'unclassified' && s.count > 0).length,
    [scienceStats]
  );

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickQuery.trim()) {
      sessionStorage.setItem('islamic_lib_pending_search', quickQuery.trim());
    }
    navigateTo({ screen: 'search' });
  };

  const handleRescan = async () => {
    setRescanning(true);
    try {
      await rescanAllSources();
    } finally {
      setRescanning(false);
    }
  };

  return (
    <AppShell
      title="المكتبة الإسلامية"
      showBack={false}
      headerAction={
        <button
          type="button"
          onClick={handleRescan}
          disabled={rescanning || indexing.isRunning}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] transition-colors hover:bg-[#F3EFE6] disabled:opacity-50 whitespace-nowrap dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C] dark:hover:bg-[#1B2D26]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${rescanning ? 'animate-spin' : ''}`} />
          <span>إعادة فحص الملفات</span>
        </button>
      }
    >
      <div className="space-y-8">
        {/* Hero Welcome & Search Anchor */}
        <section className="overflow-hidden rounded-3xl border border-[#0E4D3A]/12 bg-white dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="grid items-stretch lg:grid-cols-12">
            <div className="flex flex-col justify-between p-6 lg:col-span-7 lg:p-8">
              <div>
                <div className="flex items-center gap-3">
                  <img
                    src="/src/assets/images/library_emblem_1797224318036.jpg"
                    alt="شعار المكتبة"
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 rounded-xl border border-[#C59B3B]/30 object-cover"
                  />
                  <div>
                    <p className="text-xs font-medium text-[#0E4D3A] dark:text-[#D8B25C]">
                      السلام عليكم ورحمة الله وبركاته
                    </p>
                    <h2 className="font-classical text-2xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                      مكتبتك الشرعية الشخصية
                    </h2>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                  ابحث في عناوين الكتب، وأسماء المؤلفين، والفهارس، والنصوص المستخرجة مباشرة دون
                  إنترنت.
                </p>

                <form onSubmit={handleQuickSearchSubmit} className="mt-5 flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#697B74]" />
                    <input
                      type="search"
                      value={quickQuery}
                      onChange={(e) => setQuickQuery(e.target.value)}
                      placeholder="ابحث عن كتاب، مؤلف، حديث، أو مسألة فقهية..."
                      className="h-12 w-full rounded-2xl border border-[#0E4D3A]/18 bg-[#FBF9F4] pr-10 pl-4 text-sm text-[#17231E] placeholder:text-[#7A8B84] focus:border-[#0E4D3A] focus:outline-none dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#ECF1EE] dark:focus:border-[#D8B25C]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-12 shrink-0 rounded-2xl bg-[#0E4D3A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#135D47] whitespace-nowrap dark:bg-[#247D5E] dark:hover:bg-[#2FA37C]"
                  >
                    بحث
                  </button>
                </form>
              </div>

              {/* 3-Column Metrics Strip */}
              <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#0E4D3A]/10 pt-5 dark:border-[#D8B25C]/12">
                <button
                  type="button"
                  onClick={() => navigateTo({ screen: 'all-books' })}
                  className="rounded-2xl bg-[#FBF9F4] p-3 text-right transition-colors hover:bg-[#F3EFE6] dark:bg-[#15251F] dark:hover:bg-[#1B2D26]"
                >
                  <div className="tabular-nums text-2xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                    {activeBooks.length}
                  </div>
                  <div className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    إجمالي الكتب
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo({ screen: 'all-books' })}
                  className="rounded-2xl bg-[#FBF9F4] p-3 text-right transition-colors hover:bg-[#F3EFE6] dark:bg-[#15251F] dark:hover:bg-[#1B2D26]"
                >
                  <div className="tabular-nums text-2xl font-bold text-[#0E4D3A] dark:text-[#63C7A3]">
                    {indexedCount}
                  </div>
                  <div className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    كتب مفهرسة
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo({ screen: 'sciences' })}
                  className="rounded-2xl bg-[#FBF9F4] p-3 text-right transition-colors hover:bg-[#F3EFE6] dark:bg-[#15251F] dark:hover:bg-[#1B2D26]"
                >
                  <div className="tabular-nums text-2xl font-bold text-[#9A6B21] dark:text-[#D8B25C]">
                    {activeSciencesCount} / 16
                  </div>
                  <div className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    العلوم النشطة
                  </div>
                </button>
              </div>
            </div>

            <div className="relative hidden lg:block lg:col-span-5">
              <img
                src="/src/assets/images/islamic_library_hero_1797224317941.jpg"
                alt="قاعة المطالعة في المكتبة الإسلامية"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Smart Research & Online Discovery Quick Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'ai-assistant' })}
            className="flex items-center gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-3.5 text-right transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0E4D3A]/10 text-[#0E4D3A] dark:bg-[#2FA37C]/15 dark:text-[#63C7A3]">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">المساعد العلمي</div>
              <div className="truncate text-[11px] text-[#5C6E67] dark:text-[#8EA199]">وكيل البحث والكتب</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigateTo({ screen: 'online-search' })}
            className="flex items-center gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-3.5 text-right transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C59B3B]/15 text-[#9A6B21] dark:text-[#D8B25C]">
              <FileSearch className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">بحث عن كتب PDF</div>
              <div className="truncate text-[11px] text-[#5C6E67] dark:text-[#8EA199]">Archive ومصادر مفتوحة</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigateTo({ screen: 'internal-browser' })}
            className="flex items-center gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-3.5 text-right transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0E4D3A]/10 text-[#0E4D3A] dark:bg-[#2FA37C]/15 dark:text-[#63C7A3]">
              <Globe className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">المتصفح الداخلي</div>
              <div className="truncate text-[11px] text-[#5C6E67] dark:text-[#8EA199]">استخراج روابط PDF</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigateTo({ screen: 'downloads' })}
            className="flex items-center gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-3.5 text-right transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C59B3B]/15 text-[#9A6B21] dark:text-[#D8B25C]">
              <Download className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">مدير التنزيلات</div>
              <div className="truncate text-[11px] text-[#5C6E67] dark:text-[#8EA199]">فهرسة تلقائية مباشرة</div>
            </div>
          </button>
        </section>

        {/* Empty State Onboarding Callout if 0 books */}
        {activeBooks.length === 0 && (
          <section className="rounded-3xl border border-[#C59B3B]/30 bg-white p-6 text-center dark:border-[#D8B25C]/25 dark:bg-[#111E19]">
            <h3 className="font-classical text-xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
              لم تتم فهرسة أي كتاب بعد
            </h3>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#546760] dark:text-[#9CB0A8]">
              امنح التطبيق صلاحية الوصول لمجلد الكتب على جهازك، أو استورد ملفات PDF، أو أنشئ
              المكتبة النموذجية العربية لتجربة الفهرسة والتصنيف والقارئ فوراً.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigateTo({ screen: 'sources' })}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0E4D3A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E]"
              >
                <FolderPlus className="h-4.5 w-4.5" />
                إضافة مجلد أو ملفات PDF
              </button>
              <button
                type="button"
                onClick={async () => {
                  navigateTo({ screen: 'indexing' });
                  await installSampleArabicLibrary();
                }}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-[#C59B3B]/45 px-5 py-2.5 text-sm font-semibold text-[#8A5D19] transition-colors hover:bg-[#C59B3B]/10 dark:text-[#D8B25C]"
              >
                <BookOpen className="h-4.5 w-4.5" />
                إنشاء كتب PDF تجريبية حقيقية
              </button>
            </div>
          </section>
        )}

        {/* Needs Review Notice (only if unclassified > 0) */}
        {unclassifiedCount > 0 && (
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'unclassified' })}
            className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[#C59B3B]/35 bg-[#C59B3B]/10 px-5 py-3.5 text-right transition-colors hover:bg-[#C59B3B]/18 dark:border-[#D8B25C]/30 dark:bg-[#D8B25C]/10"
          >
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-[#9A6B21] dark:text-[#D8B25C]" />
              <div className="text-sm">
                <strong className="text-[#15221D] dark:text-[#F5E8C0]">
                  يوجد {unclassifiedCount} ملفات غير مصنفة أو تحتاج مراجعة
                </strong>
                <span className="mr-2 text-xs text-[#546760] dark:text-[#B4C4BD]">
                  اضغط للمراجعة والتصنيف اليدوي أو الاستبعاد
                </span>
              </div>
            </div>
            <ChevronLeft className="h-4.5 w-4.5 shrink-0 text-[#9A6B21] dark:text-[#D8B25C]" />
          </button>
        )}

        {/* Continue Reading */}
        {continueReadingBooks.length > 0 && (
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-classical text-xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                متابعة القراءة والكتب المقروءة مؤخراً
              </h2>
              <button
                type="button"
                onClick={() => navigateTo({ screen: 'continue-reading' })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E4D3A] hover:underline dark:text-[#D8B25C]"
              >
                <span>عرض الكل</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              {continueReadingBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  compact
                  onOpenDetail={(id) => navigateTo({ screen: 'book-detail', bookId: id })}
                  onOpenReader={(id) => navigateTo({ screen: 'reader', bookId: id })}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          </section>
        )}

        {/* Sharia Sciences Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-classical text-xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                الأقسام والعلوم الشرعية
              </h2>
              <p className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                اضغط على أي علم لفتح شاشته المستقلة وتصفح كتبه وتصنيفاته الفرعية
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'sciences' })}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E4D3A] hover:underline dark:text-[#D8B25C]"
            >
              <span>جميع العلوم</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {scienceStats.map(({ science, count, coverDataUrl }) => (
              <button
                key={science.id}
                type="button"
                onClick={() =>
                  science.id === 'unclassified'
                    ? navigateTo({ screen: 'unclassified' })
                    : navigateTo({ screen: 'science-detail', scienceId: science.id })
                }
                className="group flex items-center justify-between gap-3.5 rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:hover:border-[#D8B25C]/40"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0E4D3A]/8 text-[#0E4D3A] transition-colors group-hover:bg-[#0E4D3A] group-hover:text-white dark:bg-[#2FA37C]/15 dark:text-[#63C7A3] dark:group-hover:bg-[#2FA37C] dark:group-hover:text-[#0A1310]">
                    <ScienceIcon name={science.iconName} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-classical truncate text-base font-bold text-[#15221D] dark:text-[#F1F5F3]">
                      {science.name}
                    </h3>
                    <p className="mt-0.5 tabular-nums text-xs text-[#5C6E67] dark:text-[#8EA199]">
                      {count} {count === 1 ? 'كتاب' : 'كتب'}
                    </p>
                  </div>
                </div>

                {coverDataUrl ? (
                  <img
                    src={coverDataUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-14 w-10 shrink-0 rounded-lg border border-[#0E4D3A]/15 object-cover"
                  />
                ) : (
                  <ChevronLeft className="h-4.5 w-4.5 shrink-0 text-[#8EA199] transition-transform group-hover:-translate-x-0.5" />
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Favorites Shelf */}
        {favoriteBooks.length > 0 && (
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-classical flex items-center gap-2 text-xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                <Heart className="h-5 w-5 text-[#B68A2D]" />
                <span>الكتب المفضلة</span>
              </h2>
              <button
                type="button"
                onClick={() => navigateTo({ screen: 'favorites' })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E4D3A] hover:underline dark:text-[#D8B25C]"
              >
                <span>عرض الكل</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              {favoriteBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  compact
                  onOpenDetail={(id) => navigateTo({ screen: 'book-detail', bookId: id })}
                  onOpenReader={(id) => navigateTo({ screen: 'reader', bookId: id })}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          </section>
        )}

        {/* Recently Added */}
        {recentlyAddedBooks.length > 0 && (
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-classical text-xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                آخر الكتب المضافة
              </h2>
              <button
                type="button"
                onClick={() => navigateTo({ screen: 'all-books' })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E4D3A] hover:underline dark:text-[#D8B25C]"
              >
                <span>جميع الكتب</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              {recentlyAddedBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onOpenDetail={(id) => navigateTo({ screen: 'book-detail', bookId: id })}
                  onOpenReader={(id) => navigateTo({ screen: 'reader', bookId: id })}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
};
