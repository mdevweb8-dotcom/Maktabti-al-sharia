import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Compass,
  FolderCog,
  Heart,
  Home,
  Library,
  Moon,
  Search,
  Settings,
  Sun,
  AlertCircle,
} from 'lucide-react';
import React from 'react';
import { useLibrary } from '../context/LibraryContext';
import type { ScreenId } from '../types/library';

interface AppShellProps {
  title: string;
  showBack?: boolean;
  children: React.ReactNode;
  headerAction?: React.ReactNode;
}

const BOTTOM_TABS: Array<{ id: ScreenId; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'sciences', label: 'العلوم', icon: Compass },
  { id: 'search', label: 'البحث', icon: Search },
  { id: 'continue-reading', label: 'متابعة', icon: BookOpen },
  { id: 'settings', label: 'المزيد', icon: Settings },
];

const DESKTOP_SIDE_LINKS: Array<{
  id: ScreenId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'all-books', label: 'جميع الكتب', icon: Library },
  { id: 'sciences', label: 'العلوم الشرعية', icon: Compass },
  { id: 'search', label: 'البحث الذكي', icon: Search },
  { id: 'continue-reading', label: 'متابعة القراءة', icon: BookOpen },
  { id: 'favorites', label: 'المفضلة', icon: Heart },
  { id: 'unclassified', label: 'تحتاج مراجعة', icon: AlertCircle },
  { id: 'categories-admin', label: 'إدارة التصنيفات', icon: BookMarked },
  { id: 'sources', label: 'مصادر الكتب', icon: FolderCog },
  { id: 'settings', label: 'الإعدادات والاختبارات', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  title,
  showBack = true,
  children,
  headerAction,
}) => {
  const { currentNav, canGoBack, goBack, navigateTo, settings, setTheme, indexing, books } =
    useLibrary();

  const reviewCount = books.filter(
    (b) =>
      !b.isExcluded &&
      (b.primaryCategoryId === 'unclassified' ||
        b.indexingStatus === 'needs-review' ||
        b.indexingStatus === 'ocr-needed')
  ).length;

  return (
    <div className="min-h-screen bg-[#FBF9F4] text-[#17231E] dark:bg-[#0A1310] dark:text-[#ECF1EE]">
      <div className="mx-auto flex max-w-7xl">
        {/* Desktop Navigation Sidebar */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-l lg:border-[#0E4D3A]/10 lg:bg-[#F5F1E7]/75 lg:p-4 dark:lg:border-[#D8B25C]/12 dark:lg:bg-[#0E1915]">
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'home' })}
            className="flex items-center gap-3 rounded-2xl px-2 py-2.5 text-right transition-colors hover:bg-[#0E4D3A]/5 dark:hover:bg-white/5"
          >
            <img
              src="/src/assets/images/library_emblem_1797224318036.jpg"
              alt="شعار المكتبة الإسلامية"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-xl object-cover border border-[#C59B3B]/30"
            />
            <div className="min-w-0">
              <div className="font-classical text-base font-bold text-[#0E4D3A] dark:text-[#D8B25C] truncate">
                المكتبة الإسلامية
              </div>
              <div className="text-[11px] text-[#5C6E67] dark:text-[#8EA199] truncate">
                فهرسة شرعية ذكية
              </div>
            </div>
          </button>

          <nav className="mt-5 flex-1 space-y-1 overflow-y-auto">
            {DESKTOP_SIDE_LINKS.map((item) => {
              const Icon = item.icon;
              const active =
                currentNav.screen === item.id ||
                (item.id === 'sciences' && currentNav.screen === 'science-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo({ screen: item.id })}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0E4D3A] text-white dark:bg-[#1E6B50] dark:text-white'
                      : 'text-[#394B44] hover:bg-[#0E4D3A]/8 hover:text-[#0E4D3A] dark:text-[#B4C4BD] dark:hover:bg-white/5 dark:hover:text-[#D8B25C]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'unclassified' && reviewCount > 0 && (
                    <span className="tabular-nums text-xs opacity-80">{reviewCount}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-[#0E4D3A]/10 pt-3 dark:border-[#D8B25C]/12">
            <button
              type="button"
              onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm text-[#394B44] transition-colors hover:bg-[#0E4D3A]/8 dark:text-[#B4C4BD] dark:hover:bg-white/5"
            >
              <span>{settings.theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#D8B25C]" />
              ) : (
                <Moon className="h-4 w-4 text-[#0E4D3A]" />
              )}
            </button>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-8">
          {/* Compact Top App Bar (54px) */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#0E4D3A]/10 bg-[#FBF9F4]/92 px-4 backdrop-blur-md dark:border-[#D8B25C]/12 dark:bg-[#0A1310]/92 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              {showBack && canGoBack && currentNav.screen !== 'home' && (
                <button
                  type="button"
                  onClick={goBack}
                  aria-label="الرجوع إلى الشاشة السابقة"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#17231E] transition-colors hover:bg-[#F3EFE6] dark:text-[#ECF1EE] dark:hover:bg-[#15251F]"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
              )}
              <h1 className="font-classical truncate text-lg font-bold text-[#15221D] dark:text-[#F1F5F3]">
                {title}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {headerAction}
              <button
                type="button"
                onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
                aria-label="تبديل الوضع الليلي والنهاري"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#394B44] transition-colors hover:bg-[#F3EFE6] dark:text-[#D8B25C] dark:hover:bg-[#15251F] lg:hidden"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </button>
            </div>
          </header>

          {/* Non-blocking live background indexing banner */}
          {indexing.isRunning && (
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'indexing' })}
              className="flex w-full items-center justify-between gap-3 border-b border-[#0E4D3A]/15 bg-[#0E4D3A]/8 px-4 py-2.5 text-right text-xs transition-colors hover:bg-[#0E4D3A]/12 dark:border-[#D8B25C]/20 dark:bg-[#152C24] lg:px-8"
            >
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-[#0E4D3A] dark:text-[#63C7A3]">
                  جاري الفهرسة في الخلفية:
                </span>{' '}
                <span className="truncate text-[#394B44] dark:text-[#C8D6D0]">
                  {indexing.currentFileName}
                </span>
              </div>
              <span className="tabular-nums shrink-0 font-semibold text-[#0E4D3A] dark:text-[#D8B25C]">
                {indexing.analyzedCount} / {indexing.totalDiscovered}
              </span>
            </button>
          )}

          {/* Screen Body */}
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 lg:px-8 lg:py-7">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#0E4D3A]/12 bg-[#FBF9F4]/95 backdrop-blur-md pb-safe dark:border-[#D8B25C]/15 dark:bg-[#0A1310]/95 lg:hidden"
      >
        <div className="mx-auto grid h-15 max-w-lg grid-cols-5 items-center">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              currentNav.screen === tab.id ||
              (tab.id === 'sciences' && currentNav.screen === 'science-detail') ||
              (tab.id === 'settings' &&
                ['sources', 'unclassified', 'categories-admin', 'favorites', 'all-books'].includes(
                  currentNav.screen
                ));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo({ screen: tab.id })}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  active
                    ? 'text-[#0E4D3A] dark:text-[#D8B25C]'
                    : 'text-[#62756E] hover:text-[#17231E] dark:text-[#8EA199] dark:hover:text-[#ECF1EE]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="text-[11px] font-medium leading-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
