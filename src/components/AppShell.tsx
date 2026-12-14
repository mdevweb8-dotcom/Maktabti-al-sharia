import {
  Activity,
  AlertCircle,
  ArrowRight,
  BookMarked,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  Download,
  FileSearch,
  FolderCog,
  Globe,
  Heart,
  Home,
  Library,
  Loader2,
  Moon,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  X,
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
  { id: 'ai-assistant', label: 'المساعد', icon: Bot },
  { id: 'ai-providers', label: 'النموذج', icon: Cpu },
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
  { id: 'search', label: 'البحث المحلي', icon: Search },
  { id: 'continue-reading', label: 'متابعة القراءة', icon: BookOpen },
  { id: 'favorites', label: 'المفضلة', icon: Heart },
  { id: 'ai-assistant', label: 'المساعد الذكي', icon: Bot },
  { id: 'online-search', label: 'البحث الإلكتروني', icon: FileSearch },
  { id: 'internal-browser', label: 'المتصفح الداخلي', icon: Globe },
  { id: 'downloads', label: 'مدير التنزيلات', icon: Download },
  { id: 'unclassified', label: 'تحتاج مراجعة', icon: AlertCircle },
  { id: 'categories-admin', label: 'إدارة التصنيفات', icon: BookMarked },
  { id: 'sources', label: 'مصادر الكتب', icon: FolderCog },
  { id: 'scheduled-tasks', label: 'المهام المجدولة', icon: Clock },
  { id: 'ai-providers', label: 'النماذج الذكية', icon: Cpu },
  { id: 'api-security', label: 'الأمان والصلاحيات', icon: ShieldCheck },
  { id: 'api-usage', label: 'إحصاءات الاستهلاك', icon: Activity },
  { id: 'operation-logs', label: 'سجل العمليات', icon: ScrollText },
  { id: 'settings', label: 'الإعدادات والاختبارات', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  title,
  showBack = true,
  children,
  headerAction,
}) => {
  const {
    currentNav,
    canGoBack,
    goBack,
    navigateTo,
    settings,
    setTheme,
    indexing,
    books,
    downloadNotification,
    dismissDownloadNotification,
  } = useLibrary();

  const reviewCount = books.filter(
    (b) =>
      !b.isExcluded &&
      (b.primaryCategoryId === 'unclassified' || b.indexingStatus === 'needs-review')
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

      {/* Live Download Notification Toast */}
      {downloadNotification && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed top-16 left-4 right-4 z-50 mx-auto max-w-lg rounded-2xl border border-[#0E4D3A]/20 bg-white/95 p-3.5 shadow-xl backdrop-blur-md dark:border-[#D8B25C]/25 dark:bg-[#111E19]/95"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0">
              {downloadNotification.status === 'completed' ? (
                <CheckCircle2 className="h-5 w-5 text-[#0E4D3A] dark:text-[#63C7A3]" />
              ) : downloadNotification.status === 'failed' ||
                downloadNotification.status === 'cancelled' ? (
                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
              ) : (
                <Loader2 className="h-5 w-5 animate-spin text-[#0E4D3A] dark:text-[#D8B25C]" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-bold text-[#15221D] dark:text-[#F1F5F3]">
                  {downloadNotification.title}
                </p>
                <span className="tabular-nums shrink-0 text-[11px] font-bold text-[#0E4D3A] dark:text-[#D8B25C]">
                  {downloadNotification.progressPercent}%
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                {downloadNotification.message}
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#1A2B24]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    downloadNotification.status === 'failed' ||
                    downloadNotification.status === 'cancelled'
                      ? 'bg-red-500'
                      : 'bg-[#0E4D3A] dark:bg-[#63C7A3]'
                  }`}
                  style={{ width: `${Math.max(4, downloadNotification.progressPercent)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {downloadNotification.status === 'completed' && downloadNotification.bookId && (
                  <button
                    type="button"
                    onClick={() => {
                      const bookId = downloadNotification.bookId!;
                      dismissDownloadNotification();
                      navigateTo({ screen: 'reader', bookId });
                    }}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#0E4D3A] px-2.5 py-1 text-[11px] font-bold text-white dark:bg-[#247D5E]"
                  >
                    <BookOpen className="h-3 w-3" />
                    <span>فتح الكتاب الآن</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigateTo({ screen: 'downloads' })}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#0E4D3A]/18 px-2.5 py-1 text-[11px] font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/25 dark:text-[#D8B25C]"
                >
                  <Download className="h-3 w-3" />
                  <span>التنزيلات</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissDownloadNotification}
              aria-label="إغلاق إشعار التنزيل"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C6E67] hover:bg-[#F3EFE6] dark:text-[#8EA199] dark:hover:bg-[#15251F]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Floating Action Button: Opens Dedicated Full AI Assistant Screen */}
      {currentNav.screen !== 'ai-assistant' && (
        <button
          type="button"
          onClick={() => navigateTo({ screen: 'ai-assistant' })}
          aria-label="فتح المساعد الذكي في شاشة مستقلة"
          className="fixed bottom-[74px] left-4 z-50 inline-flex items-center gap-2 rounded-2xl bg-[#0E4D3A] px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-xl shadow-black/25 ring-2 ring-[#C59B3B]/70 transition-transform hover:scale-105 hover:bg-[#135D47] active:scale-95 dark:bg-[#1E6B50] dark:ring-[#D8B25C]/70 lg:bottom-6 lg:left-6"
        >
          <Bot className="h-5 w-5 text-[#F5D98A]" />
          <span>المساعد الذكي</span>
        </button>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#0E4D3A]/12 bg-[#FBF9F4]/95 backdrop-blur-md pb-safe dark:border-[#D8B25C]/15 dark:bg-[#0A1310]/95 lg:hidden"
      >
        <div className="mx-auto grid h-15 max-w-lg grid-cols-6 items-center">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              currentNav.screen === tab.id ||
              (tab.id === 'sciences' && currentNav.screen === 'science-detail') ||
              (tab.id === 'ai-assistant' &&
                ['online-search', 'internal-browser', 'downloads'].includes(currentNav.screen)) ||
              (tab.id === 'settings' &&
                [
                  'sources',
                  'unclassified',
                  'categories-admin',
                  'favorites',
                  'all-books',
                  'continue-reading',
                  'scheduled-tasks',
                  'task-logs',
                  'api-security',
                  'api-usage',
                  'operation-logs',
                ].includes(currentNav.screen));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo({ screen: tab.id })}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-0.5 transition-colors ${
                  active
                    ? 'text-[#0E4D3A] dark:text-[#D8B25C]'
                    : 'text-[#62756E] hover:text-[#17231E] dark:text-[#8EA199] dark:hover:text-[#ECF1EE]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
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
