import { Trash2 } from 'lucide-react';
import React, { useMemo } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';

export const ApiUsageScreen: React.FC = () => {
  const { apiUsage, clearApiUsage } = useLibrary();

  const stats = useMemo(() => {
    const totalRequests = apiUsage.length;
    const totalTokens = apiUsage.reduce((acc, r) => acc + r.totalTokens, 0);
    const successCount = apiUsage.filter((r) => r.status === 'success').length;
    const avgLatency =
      totalRequests > 0
        ? Math.round(apiUsage.reduce((acc, r) => acc + r.latencyMs, 0) / totalRequests)
        : 0;
    return { totalRequests, totalTokens, successCount, avgLatency };
  }, [apiUsage]);

  return (
    <AppShell
      title="إحصاءات استخدام الذكاء الاصطناعي"
      headerAction={
        apiUsage.length > 0 ? (
          <button
            type="button"
            onClick={clearApiUsage}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/25 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>مسح السجل</span>
          </button>
        ) : null
      }
    >
      <div className="space-y-6">
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
            <div className="tabular-nums text-2xl font-bold">{stats.totalRequests}</div>
            <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">إجمالي الطلبات</div>
          </div>
          <div className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
            <div className="tabular-nums text-2xl font-bold text-[#0E4D3A] dark:text-[#63C7A3]">
              {stats.totalTokens.toLocaleString('ar-EG')}
            </div>
            <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">إجمالي الرموز</div>
          </div>
          <div className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
            <div className="tabular-nums text-2xl font-bold">{stats.successCount}</div>
            <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">الطلبات الناجحة</div>
          </div>
          <div className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
            <div className="tabular-nums text-2xl font-bold text-[#9A6B21] dark:text-[#D8B25C]">
              {stats.avgLatency}ms
            </div>
            <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">متوسط الاستجابة</div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-classical text-lg font-bold">تفاصيل العمليات المسجلة</h2>
          {apiUsage.length === 0 ? (
            <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-8 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
              لم يتم تسجيل أي طلبات ذكاء اصطناعي بعد.
            </div>
          ) : (
            <div className="space-y-2.5">
              {apiUsage.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 text-xs dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
                >
                  <div>
                    <div className="font-bold">
                      {row.feature === 'agent-orchestrator'
                        ? 'تنسيق وكيل المكتبة'
                        : row.feature === 'online-search'
                          ? 'البحث عبر الإنترنت (Grounding)'
                          : 'المساعد العلمي'}{' '}
                      • <span className="font-mono">{row.modelId}</span>
                    </div>
                    <div className="mt-1 text-[#5C6E67] dark:text-[#8EA199]">
                      {new Date(row.timestamp).toLocaleString('ar-EG')}
                      {row.errorMessage ? ` • ${row.errorMessage}` : ''}
                    </div>
                  </div>
                  <div className="tabular-nums text-left font-semibold">
                    <div>{row.totalTokens} رمز</div>
                    <div className="text-[#5C6E67] dark:text-[#8EA199]">
                      {row.latencyMs}ms • {row.status === 'success' ? 'ناجح' : 'خطأ'}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
