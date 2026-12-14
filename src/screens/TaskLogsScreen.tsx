import { CheckCircle2, Trash2, XCircle } from 'lucide-react';
import React from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';

export const TaskLogsScreen: React.FC = () => {
  const { taskLogs, clearTaskLogs } = useLibrary();

  return (
    <AppShell
      title="سجل تنفيذ المهام المجدولة"
      headerAction={
        taskLogs.length > 0 ? (
          <button
            type="button"
            onClick={clearTaskLogs}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/25 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>مسح السجل</span>
          </button>
        ) : null
      }
    >
      <div className="space-y-3">
        {taskLogs.length === 0 ? (
          <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-8 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
            لا توجد سجلات تنفيذ حتى الآن. قم بتشغيل أي مهمة مجدولة لعرض نتائجها هنا.
          </div>
        ) : (
          taskLogs.map((log) => (
            <article
              key={log.id}
              className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 space-y-1.5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {log.status === 'success' ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-[#0E4D3A] dark:text-[#63C7A3]" />
                  ) : (
                    <XCircle className="h-4.5 w-4.5 text-red-600" />
                  )}
                  <h3 className="font-classical text-base font-bold">{log.taskTitle}</h3>
                </div>
                <span className="tabular-nums text-xs text-[#5C6E67] dark:text-[#8EA199]">
                  {new Date(log.finishedAt).toLocaleString('ar-EG')} ({log.finishedAt - log.startedAt}ms)
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                {log.summary}
              </p>
            </article>
          ))
        )}
      </div>
    </AppShell>
  );
};
