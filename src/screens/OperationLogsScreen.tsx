import { AlertTriangle, Info, RefreshCw, Trash2, XCircle } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import type { OperationLevel } from '../types/library';

export const OperationLogsScreen: React.FC = () => {
  const { operationLogs, refreshOperationLogs, clearOperationLogs } = useLibrary();
  const [filter, setFilter] = useState<'all' | OperationLevel>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return operationLogs;
    return operationLogs.filter((l) => l.level === filter);
  }, [filter, operationLogs]);

  return (
    <AppShell
      title="سجل العمليات والتدقيق"
      headerAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={refreshOperationLogs}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>تحديث</span>
          </button>
          {operationLogs.length > 0 && (
            <button
              type="button"
              onClick={clearOperationLogs}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/25 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'الكل'],
              ['info', 'معلومات'],
              ['warning', 'تنبيهات'],
              ['error', 'أخطاء'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`min-h-[38px] rounded-xl px-4 text-xs font-bold transition-colors ${
                filter === val
                  ? 'bg-[#0E4D3A] text-white dark:bg-[#247D5E]'
                  : 'bg-white text-[#394B44] border border-[#0E4D3A]/12 dark:bg-[#111E19] dark:text-[#B4C4BD]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-8 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
            لا توجد سجلات مطابقة للفلتر الحالي.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((log) => (
              <article
                key={log.id}
                className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 space-y-1 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-bold">
                    {log.level === 'error' ? (
                      <XCircle className="h-4 w-4 text-red-600" />
                    ) : log.level === 'warning' ? (
                      <AlertTriangle className="h-4 w-4 text-[#9A6B21] dark:text-[#D8B25C]" />
                    ) : (
                      <Info className="h-4 w-4 text-[#0E4D3A] dark:text-[#63C7A3]" />
                    )}
                    <span>{log.module}</span>
                  </div>
                  <span className="tabular-nums text-[#5C6E67] dark:text-[#8EA199]">
                    {new Date(log.timestamp).toLocaleString('ar-EG')}
                  </span>
                </div>
                <p className="text-sm font-medium">{log.message}</p>
                {log.details && (
                  <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">{log.details}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
