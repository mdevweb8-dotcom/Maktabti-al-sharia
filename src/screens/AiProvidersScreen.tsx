import { Activity, Bot, CheckCircle2, Cpu, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';

export const AiProvidersScreen: React.FC = () => {
  const {
    aiProviders,
    selectAiProvider,
    toggleProviderOfflinePreference,
    serverHealth,
    refreshServerHealth,
    navigateTo,
  } = useLibrary();
  const [checking, setChecking] = useState(false);

  const handleRefresh = async () => {
    setChecking(true);
    try {
      await refreshServerHealth();
    } finally {
      setChecking(false);
    }
  };

  return (
    <AppShell
      title="إدارة نماذج الذكاء الاصطناعي"
      headerAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'ai-assistant' })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-3 py-1.5 text-xs font-semibold text-white dark:bg-[#247D5E]"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>المساعد</span>
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={checking}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>فحص</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Server AI Proxy & Failover Pool Status */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {serverHealth.reachable ? (
                <CheckCircle2 className="h-5 w-5 text-[#0E4D3A] dark:text-[#63C7A3]" />
              ) : (
                <XCircle className="h-5 w-5 text-[#9A6B21] dark:text-[#D8B25C]" />
              )}
              <div>
                <h2 className="font-classical text-base font-bold">
                  بوابة الذكاء الاصطناعي والتحويل التلقائي (Gemini & Groq)
                </h2>
                <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                  {serverHealth.reachable
                    ? serverHealth.hasGeminiKey || serverHealth.hasGroqKey
                      ? `متصل بالخادم — Gemini (${serverHealth.geminiSlotCount ?? 0}) • Groq (${
                          serverHealth.groqSlotCount ?? 0
                        }) — المسارات النشطة: ${serverHealth.healthySlotCount ?? 1} / ${
                          serverHealth.configuredSlotCount ?? 1
                        }`
                      : 'متصل بالخادم، والمفاتيح تُدار عبر إعدادات الخادم الآمنة (Secrets).'
                    : 'غير متصل بالخادم — تستمر ميزات الفهرسة والقراءة والبحث المحلي بشكل كامل دون إنترنت.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigateTo({ screen: 'api-usage' })}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#0E4D3A]/18 px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/20 dark:text-[#D8B25C]"
            >
              <Activity className="h-3.5 w-3.5" />
              <span>الاستهلاك</span>
            </button>
          </div>

          <div className="rounded-2xl bg-[#FBF9F4] p-3.5 text-xs leading-relaxed text-[#4E615A] dark:bg-[#15251F] dark:text-[#A4B6AF]">
            <div className="flex items-center gap-1.5 font-bold text-[#0E4D3A] dark:text-[#63C7A3]">
              <ShieldCheck className="h-4 w-4" />
              <span>آلية التحويل التلقائي بين مفاتيح ونماذج Gemini و Groq</span>
            </div>
            <p className="mt-1">
              عند تجاوز الحصة (429) أو حظر أحد المسارات على الخادم، يقوم الخادم تلقائياً بتلخيص
              سياق المحادثة وملخص المكتبة ثم الانتقال مباشرةً إلى المفتاح أو المزود البديل (بين{' '}
              <strong>Gemini</strong> و<strong>Groq</strong>) دون انقطاع. تُضبط مفاتيح الاعتماد
              حصرياً في إعدادات الخادم الآمنة (
              <code className="font-mono">Settings &gt; Secrets</code>:{' '}
              <code className="font-mono">GEMINI_API_KEY</code>،{' '}
              <code className="font-mono">GEMINI_API_KEYS</code>،{' '}
              <code className="font-mono">GROQ_API_KEY</code>،{' '}
              <code className="font-mono">GROQ_API_KEYS</code>) ولا تُخزّن في المتصفح.
            </p>

            {serverHealth.slots && serverHealth.slots.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {serverHealth.slots.map((slot) => (
                  <span
                    key={slot.slotId}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold ${
                      slot.status === 'healthy'
                        ? 'bg-[#0E4D3A]/10 text-[#0E4D3A] dark:bg-[#2FA37C]/20 dark:text-[#63C7A3]'
                        : 'bg-red-500/10 text-red-700 dark:text-red-300'
                    }`}
                  >
                    {slot.slotId} ({slot.provider === 'groq' ? 'Groq' : 'Gemini'}):{' '}
                    {slot.status === 'healthy'
                      ? 'متاح'
                      : slot.status === 'quota_exceeded'
                        ? 'نفاد الحصة'
                        : 'محظور مؤقتاً'}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Provider Profiles */}
        <section className="space-y-3">
          <h2 className="font-classical text-lg font-bold">ملفات النماذج المدعومة</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {aiProviders.map((provider) => (
              <article
                key={provider.id}
                className={`rounded-3xl border p-5 space-y-4 transition-colors ${
                  provider.isActive
                    ? 'border-[#0E4D3A] bg-white shadow-sm dark:border-[#63C7A3] dark:bg-[#111E19]'
                    : 'border-[#0E4D3A]/12 bg-white dark:border-[#D8B25C]/15 dark:bg-[#111E19]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0E4D3A]/10 text-[#0E4D3A] dark:bg-[#2FA37C]/15 dark:text-[#63C7A3]">
                      <Cpu className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-classical text-base font-bold">{provider.name}</h3>
                      <p dir="ltr" className="text-left text-xs font-mono text-[#5C6E67] dark:text-[#8EA199]">
                        {provider.modelId}
                      </p>
                    </div>
                  </div>
                  {provider.isActive && (
                    <span className="rounded-lg bg-[#0E4D3A] px-2.5 py-1 text-[11px] font-bold text-white dark:bg-[#247D5E]">
                      نشط
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                  {provider.description}
                </p>

                <label className="flex items-center justify-between gap-2 rounded-2xl bg-[#FBF9F4] px-3.5 py-2.5 text-xs dark:bg-[#15251F]">
                  <span>تفضيل البحث المحلي قبل استدعاء الشبكة</span>
                  <input
                    type="checkbox"
                    checked={provider.preferOfflineFirst}
                    onChange={(e) =>
                      toggleProviderOfflinePreference(provider.id, e.target.checked)
                    }
                    className="h-4 w-4 accent-[#0E4D3A]"
                  />
                </label>

                <button
                  type="button"
                  disabled={provider.isActive}
                  onClick={() => selectAiProvider(provider.id)}
                  className={`min-h-[42px] w-full rounded-xl text-xs font-bold transition-colors ${
                    provider.isActive
                      ? 'bg-[#F3EFE6] text-[#5C6E67] dark:bg-[#15251F] dark:text-[#8EA199]'
                      : 'bg-[#0E4D3A] text-white hover:bg-[#135D47] dark:bg-[#247D5E]'
                  }`}
                >
                  {provider.isActive ? 'النموذج المستخدم حالياً' : 'اعتماد هذا النموذج'}
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
