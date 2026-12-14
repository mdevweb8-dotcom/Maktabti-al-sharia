import { ArrowLeft, BookOpen, Bot, Compass, FolderSearch, Globe, ShieldCheck } from 'lucide-react';
import React from 'react';
import { useLibrary } from '../context/LibraryContext';

export const OnboardingScreen: React.FC = () => {
  const { navigateTo, updateSettings, installSampleArabicLibrary } = useLibrary();

  const handleContinuePermissions = async () => {
    navigateTo({ screen: 'permissions' });
  };

  const handleSkipToHome = async () => {
    await updateSettings({ hasCompletedOnboarding: true });
    navigateTo({ screen: 'home' });
  };

  return (
    <div className="min-h-screen bg-[#FBF9F4] px-4 py-8 text-[#17231E] dark:bg-[#0A1310] dark:text-[#ECF1EE]">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="overflow-hidden rounded-3xl border border-[#0E4D3A]/12 bg-white shadow-sm dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="grid items-stretch md:grid-cols-12">
            <div className="space-y-5 p-6 md:col-span-7 md:p-8">
              <div className="flex items-center gap-3">
                <img
                  src="/src/assets/images/library_emblem_1797224318036.jpg"
                  alt="شعار المكتبة الإسلامية الذكية"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-2xl border border-[#C59B3B]/35 object-cover"
                />
                <div>
                  <p className="text-xs font-semibold text-[#0E4D3A] dark:text-[#D8B25C]">
                    الإصدار المتكامل • يعمل بدون إنترنت أولاً
                  </p>
                  <h1 className="font-classical text-2xl font-bold text-[#15221D] dark:text-[#F1F5F3]">
                    المكتبة الإسلامية الذكية
                  </h1>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                منظومة متكاملة لاكتشاف ملفات PDF على جهازك، وقراءتها وفهرسة صفحاتها وتصنيفها
                تلقائياً ضمن العلوم الشرعية، مع دعم البحث الذكي عبر المصادر الإسلامية المفتوحة
                وإدارة التنزيلات والمهام المجدولة.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-[#FBF9F4] p-3.5 dark:bg-[#15251F]">
                  <FolderSearch className="h-5 w-5 text-[#0E4D3A] dark:text-[#63C7A3]" />
                  <h2 className="mt-2 text-sm font-bold">اكتشاف شامل للملفات</h2>
                  <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    فحص ذاكرة التخزين والمجلدات المشتركة وملفات المشاركة تلقائياً.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FBF9F4] p-3.5 dark:bg-[#15251F]">
                  <Compass className="h-5 w-5 text-[#9A6B21] dark:text-[#D8B25C]" />
                  <h2 className="mt-2 text-sm font-bold">تصنيف شرعي دقيق</h2>
                  <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    فرز تلقائي في 17 علماً شرعياً مع فهرس نصي للبحث دون إنترنت.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FBF9F4] p-3.5 dark:bg-[#15251F]">
                  <Bot className="h-5 w-5 text-[#0E4D3A] dark:text-[#63C7A3]" />
                  <h2 className="mt-2 text-sm font-bold">مساعد ووكيل علمي</h2>
                  <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    يربط مكتبتك المحلية بالبحث العلمي المفتوح وتنزيل الكتب المسموح بها.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FBF9F4] p-3.5 dark:bg-[#15251F]">
                  <Globe className="h-5 w-5 text-[#9A6B21] dark:text-[#D8B25C]" />
                  <h2 className="mt-2 text-sm font-bold">متصفح ومدير تنزيلات</h2>
                  <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    تصفح المكتبات الوقفية واستخراج روابط PDF والتحقق من سلامتها.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleContinuePermissions}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#0E4D3A] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E] dark:hover:bg-[#2FA37C]"
                >
                  <ShieldCheck className="h-4.5 w-4.5" />
                  <span>البدء ومنح صلاحيات الكتب</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    navigateTo({ screen: 'indexing' });
                    await installSampleArabicLibrary();
                  }}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-[#C59B3B]/45 px-5 py-3 text-sm font-semibold text-[#8A5D19] transition-colors hover:bg-[#C59B3B]/10 dark:text-[#D8B25C]"
                >
                  <BookOpen className="h-4.5 w-4.5" />
                  <span>تجربة بمكتبة نموذجية فورية</span>
                </button>

                <button
                  type="button"
                  onClick={handleSkipToHome}
                  className="min-h-[44px] px-3 text-xs font-semibold text-[#5C6E67] hover:text-[#0E4D3A] dark:text-[#9CB0A8] dark:hover:text-[#D8B25C]"
                >
                  تخطي للرئيسية
                </button>
              </div>
            </div>

            <div className="hidden md:block md:col-span-5">
              <img
                src="/src/assets/images/islamic_library_hero_1797224317941.jpg"
                alt="قاعة المطالعة الإسلامية"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
