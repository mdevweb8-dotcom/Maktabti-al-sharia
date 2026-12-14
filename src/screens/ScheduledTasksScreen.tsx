import { Clock, History, Play, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import type { ScheduledTaskKind } from '../types/library';

const KIND_LABELS: Record<ScheduledTaskKind, string> = {
  'rescan-storage': 'فحص المصادر والملفات الجديدة',
  'check-maktab-share': 'فحص تطبيق مكتب ومزودي الوثائق',
  'sync-downloads': 'مراجعة حالة التنزيلات',
  'audit-duplicates': 'تدقيق التكرار والكتب غير المصنفة',
};

export const ScheduledTasksScreen: React.FC = () => {
  const {
    scheduledTasks,
    createScheduledTask,
    toggleScheduledTask,
    runScheduledTaskNow,
    deleteScheduledTask,
    navigateTo,
  } = useLibrary();

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ScheduledTaskKind>('rescan-storage');
  const [intervalHours, setIntervalHours] = useState(24);
  const [runningId, setRunningId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createScheduledTask(title || KIND_LABELS[kind], kind, intervalHours);
    setTitle('');
  };

  return (
    <AppShell
      title="المهام المجدولة والأتمتة"
      headerAction={
        <button
          type="button"
          onClick={() => navigateTo({ screen: 'task-logs' })}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C]"
        >
          <History className="h-3.5 w-3.5" />
          <span>سجل التنفيذ</span>
        </button>
      }
    >
      <div className="space-y-6">
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h2 className="font-classical text-base font-bold">إضافة مهمة خلفية مجدولة (WorkManager)</h2>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-12">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان المهمة المجدولة..."
              className="h-11 rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3.5 text-sm sm:col-span-5 dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ScheduledTaskKind)}
              className="h-11 rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3 text-sm sm:col-span-4 dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            >
              {Object.entries(KIND_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={168}
              value={intervalHours}
              onChange={(e) => setIntervalHours(Number(e.target.value) || 12)}
              className="h-11 rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3 text-sm sm:col-span-1 dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0E4D3A] px-4 text-xs font-bold text-white hover:bg-[#135D47] sm:col-span-2 dark:bg-[#247D5E]"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة</span>
            </button>
          </form>
        </section>

        <section className="space-y-3">
          <h2 className="font-classical text-lg font-bold">
            المهام المسجلة ({scheduledTasks.length})
          </h2>
          <div className="space-y-3">
            {scheduledTasks.map((task) => (
              <article
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#0E4D3A]/12 bg-white p-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4.5 w-4.5 shrink-0 text-[#0E4D3A] dark:text-[#D8B25C]" />
                    <h3 className="font-classical text-base font-bold">{task.title}</h3>
                  </div>
                  <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    النوع: {KIND_LABELS[task.kind]} • التكرار: كل {task.intervalHours} ساعة • آخر
                    تشغيل:{' '}
                    {task.lastRunAt ? new Date(task.lastRunAt).toLocaleString('ar-EG') : 'لم تُشغّل بعد'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FBF9F4] px-3 py-2 text-xs font-semibold dark:bg-[#15251F]">
                    <input
                      type="checkbox"
                      checked={task.enabled}
                      onChange={() => toggleScheduledTask(task.id)}
                      className="h-4 w-4 accent-[#0E4D3A]"
                    />
                    <span>{task.enabled ? 'مفعّلة' : 'متوقفة'}</span>
                  </label>

                  <button
                    type="button"
                    disabled={runningId === task.id || task.lastStatus === 'running'}
                    onClick={async () => {
                      setRunningId(task.id);
                      try {
                        await runScheduledTaskNow(task.id);
                      } finally {
                        setRunningId(null);
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-[#247D5E]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{runningId === task.id ? 'جاري التنفيذ...' : 'تشغيل الآن'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteScheduledTask(task.id)}
                    aria-label="حذف المهمة"
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-[#697B74] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
