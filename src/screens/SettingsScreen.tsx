import {
  Bot,
  CheckCircle2,
  Cpu,
  Download,
  FlaskConical,
  Moon,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import { runMandatoryAcceptanceTests, type AcceptanceTestResult } from '../engine/acceptanceTests';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { detectEnvironmentCapabilities } from '../native/androidBridge';

export const SettingsScreen: React.FC = () => {
  const {
    settings,
    setTheme,
    updateSettings,
    navigateTo,
    resetLibrary,
    serverHealth,
    refreshServerHealth,
    activeAiProvider,
  } = useLibrary();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const env = detectEnvironmentCapabilities();

  const [testResults, setTestResults] = useState<AcceptanceTestResult[] | null>(null);
  const [runningTests, setRunningTests] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleRunTests = async () => {
    setRunningTests(true);
    const results = await runMandatoryAcceptanceTests();
    setTestResults(results);
    setRunningTests(false);
  };

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    try {
      await refreshServerHealth();
    } finally {
      setCheckingHealth(false);
    }
  };

  return (
    <AppShell title="الإعدادات والاختبارات">
      <div className="space-y-6">
        {/* AI Assistant & Server-Side Gemini / Groq Status Card */}
        <section className="rounded-3xl border border-[#C59B3B]/35 bg-white p-5 space-y-4 dark:border-[#D8B25C]/25 dark:bg-[#111E19]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0E4D3A]/10 text-[#0E4D3A] dark:bg-[#2FA37C]/15 dark:text-[#63C7A3]">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-classical text-base font-bold">
                  المساعد الذكي وتهيئة Gemini و Groq
                </h2>
                <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                  النموذج النشط حالياً: <strong>{activeAiProvider.name}</strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckHealth}
              disabled={checkingHealth}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/18 px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/25 dark:text-[#D8B25C]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
              <span>فحص الخادم</span>
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl bg-[#FBF9F4] px-3.5 py-2.5 text-xs dark:bg-[#15251F]">
              <span className="font-semibold">Gemini API</span>
              <span
                className={`font-bold ${
                  serverHealth.hasGeminiKey
                    ? 'text-[#0E4D3A] dark:text-[#63C7A3]'
                    : 'text-[#9A6B21] dark:text-[#D8B25C]'
                }`}
              >
                {serverHealth.hasGeminiKey
                  ? `مهيأ (${serverHealth.geminiSlotCount ?? 1} مسار)`
                  : 'غير مهيأ على الخادم'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#FBF9F4] px-3.5 py-2.5 text-xs dark:bg-[#15251F]">
              <span className="font-semibold">Groq API (Llama)</span>
              <span
                className={`font-bold ${
                  serverHealth.hasGroqKey
                    ? 'text-[#0E4D3A] dark:text-[#63C7A3]'
                    : 'text-[#9A6B21] dark:text-[#D8B25C]'
                }`}
              >
                {serverHealth.hasGroqKey
                  ? `مهيأ (${serverHealth.groqSlotCount ?? 1} مسار)`
                  : 'اختياري — غير مهيأ'}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FBF9F4] p-3.5 text-xs leading-relaxed text-[#4E615A] dark:bg-[#15251F] dark:text-[#A4B6AF]">
            <div className="flex items-center gap-1.5 font-bold text-[#0E4D3A] dark:text-[#63C7A3]">
              <ShieldCheck className="h-4 w-4" />
              <span>أين تُضاف مفاتيح Gemini و Groq بأمان؟</span>
            </div>
            <p className="mt-1">
              لأسباب أمنية ومنعاً لكشف المفاتيح في المتصفح، لا توجد حقول لإدخال مفاتيح API داخل
              واجهة التطبيق؛ بل تُضاف حصرياً عبر لوحة{' '}
              <code className="font-mono font-semibold">Settings &gt; Secrets</code> في الخادم
              بأسماء المتغيرات{' '}
              <code className="font-mono">GEMINI_API_KEY</code> و{' '}
              <code className="font-mono">GEMINI_API_KEYS</code> و{' '}
              <code className="font-mono">GROQ_API_KEY</code> و{' '}
              <code className="font-mono">GROQ_API_KEYS</code>، ويتولى الخادم التحويل التلقائي بين
              Gemini وGroq مع تمرير ملخص الجلسة عند نفاد الحصة أو الحظر.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'ai-assistant' })}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0E4D3A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E]"
            >
              <Bot className="h-4 w-4" />
              <span>فتح المساعد الذكي الآن</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'ai-providers' })}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold text-[#0E4D3A] hover:bg-[#F3EFE6] dark:border-[#D8B25C]/25 dark:text-[#D8B25C]"
            >
              <Cpu className="h-4 w-4" />
              <span>اختيار النموذج (Gemini / Groq)</span>
            </button>
          </div>
        </section>

        {/* Quick Navigation Shortcuts to All Management & System Screens */}
        <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'ai-assistant' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            المساعد والوكيل العلمي
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'sources' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            مصادر الكتب والمجلدات
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'unclassified' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            الكتب غير المصنفة
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'categories-admin' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            إدارة التصنيفات
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'online-search' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            البحث عبر الإنترنت
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'internal-browser' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            المتصفح الداخلي
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'downloads' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            مدير التنزيلات
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'scheduled-tasks' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            المهام المجدولة
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'task-logs' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            سجل تنفيذ المهام
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'ai-providers' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            إدارة النماذج (Gemini & Groq)
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'api-security' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            الأمان وصلاحيات الشبكة
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'api-usage' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            إحصاءات استهلاك الذكاء
          </button>
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'operation-logs' })}
            className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-right text-sm font-semibold transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
          >
            سجل العمليات والتدقيق
          </button>
        </section>

        {/* Appearance & Reading Preferences */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 space-y-5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h2 className="font-classical text-lg font-bold">المظهر وتفضيلات القراءة</h2>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">مظهر التطبيق</div>
              <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                اختر بين الوضع النهاري المريح أو الوضع الليلي الهادئ
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-[#F3EFE6] p-1 dark:bg-[#15251F]">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                  settings.theme === 'light'
                    ? 'bg-white text-[#0E4D3A] shadow-sm'
                    : 'text-[#5C6E67]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>نهاري</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                  settings.theme === 'dark'
                    ? 'bg-[#247D5E] text-white shadow-sm'
                    : 'text-[#8EA199]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>ليلي</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#0E4D3A]/8 pt-4 dark:border-[#D8B25C]/10">
            <div>
              <div className="text-sm font-semibold">تمييز الكتب المصورة (OCR لاحقاً)</div>
              <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                وضع الملفات المصورة الخالية من النص في قسم المراجعة بدلاً من إهمالها
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.ocrFallbackEnabled}
              onChange={(e) => updateSettings({ ocrFallbackEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#0E4D3A]"
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#0E4D3A]/8 pt-4 dark:border-[#D8B25C]/10">
            <div>
              <div className="text-sm font-semibold">الفحص التلقائي للملفات الجديدة عند الفتح</div>
              <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                يكتشف الملفات الجديدة والمتغيرة دون إعادة تحليل الكتب المفهرسة مسبقاً
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoScanOnLaunch}
              onChange={(e) => updateSettings({ autoScanOnLaunch: e.target.checked })}
              className="h-5 w-5 accent-[#0E4D3A]"
            />
          </div>

          {!isInstalled && isInstallable && (
            <div className="border-t border-[#0E4D3A]/8 pt-4 dark:border-[#D8B25C]/10">
              <button
                type="button"
                onClick={install}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0E4D3A] px-5 py-2 text-xs font-semibold text-white dark:bg-[#247D5E]"
              >
                <Download className="h-4 w-4" />
                <span>تثبيت التطبيق على الجهاز (للتشغيل دون إنترنت)</span>
              </button>
            </div>
          )}
        </section>

        {/* Live Acceptance Test Runner */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FlaskConical className="h-5 w-5 text-[#0E4D3A] dark:text-[#D8B25C]" />
              <div>
                <h2 className="font-classical text-lg font-bold">
                  اختبارات القبول الإلزامية (14 حالة)
                </h2>
                <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                  تشغيل اختبارات فعلية على محرك PDF، التصنيف الشرعي، البحث العربي، وقاعدة IndexedDB
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={runningTests}
              onClick={handleRunTests}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0E4D3A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#135D47] disabled:opacity-60 dark:bg-[#247D5E]"
            >
              <Play className="h-4 w-4" />
              <span>{runningTests ? 'جاري تشغيل الاختبارات...' : 'تشغيل الاختبارات الآن'}</span>
            </button>
          </div>

          {testResults && (
            <div className="space-y-2 pt-2">
              {testResults.map((res) => (
                <div
                  key={res.id}
                  className="flex items-start justify-between gap-3 rounded-2xl bg-[#FBF9F4] p-3.5 text-xs dark:bg-[#15251F]"
                >
                  <div className="flex items-start gap-2.5">
                    {res.status === 'pass' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0E4D3A] dark:text-[#63C7A3]" />
                    ) : res.status === 'device-required' ? (
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6B21] dark:text-[#D8B25C]" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    )}
                    <div>
                      <div className="font-bold">
                        {res.id}. {res.title}
                      </div>
                      <p className="mt-0.5 text-[#546760] dark:text-[#9CB0A8]">{res.detail}</p>
                    </div>
                  </div>
                  <span className="tabular-nums shrink-0 font-semibold">
                    {res.status === 'pass'
                      ? `ناجح (${res.durationMs}ms)`
                      : res.status === 'device-required'
                        ? 'يتطلب جهاز Android'
                        : 'فشل'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Native Android Architecture & Reset */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h2 className="font-classical text-lg font-bold">البيئة التشغيلية والجسر الأصلي</h2>
          <p className="text-xs leading-relaxed text-[#546760] dark:text-[#9CB0A8]">
            بيئة التشغيل الحالية: <strong>{env.isNativeAndroid ? 'Android الأصلي' : 'تطبيق ويب محلي'}</strong>. يتضمن المشروع حزمة Capacitor Android كاملة مع ملفات Kotlin الأصلية (
            <code className="font-mono">android/app/src/main/java/com/islamiclibrary/app/IslamicLibraryPlugin.kt</code>{' '}
            و<code className="font-mono">android/app/src/main/AndroidManifest.xml</code>) لدعم SAF
            Persistable URI وACTION_SEND وACTION_SEND_MULTIPLE وACTION_OPEN_DOCUMENT عند بناء
            ملف APK عبر GitHub Actions.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#0E4D3A]/8 pt-4 dark:border-[#D8B25C]/10">
            <button
              type="button"
              onClick={() => navigateTo({ screen: 'permissions' })}
              className="min-h-[42px] rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20"
            >
              فتح شاشة إعداد الصلاحيات
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-600/25 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-400/25 dark:text-red-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة تعيين الفهرس المحلي</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmReset(false);
                    await resetLibrary();
                  }}
                  className="min-h-[40px] rounded-xl bg-red-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  تأكيد مسح الفهرس فقط
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[40px] rounded-xl border border-current/20 px-3 py-1.5 text-xs"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
