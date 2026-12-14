import { libraryDb } from '../db/libraryDb';
import { getNativeLibraryPlugin } from '../native/androidBridge';
import type {
  BookRecord,
  ScanDiffReport,
  ScheduledTaskKind,
  ScheduledTaskRecord,
  TaskExecutionLog,
} from '../types/library';
import { dispatchNotification } from './notificationManager';
import { logOperation } from './securityManager';

export const DEFAULT_SCHEDULED_TASKS: ScheduledTaskRecord[] = [
  {
    id: 'task-rescan-storage',
    title: 'فحص المصادر والمجلدات بحثاً عن كتب PDF جديدة',
    kind: 'rescan-storage',
    intervalHours: 24,
    enabled: true,
    lastRunAt: null,
    nextRunAt: Date.now() + 24 * 3600 * 1000,
    lastStatus: 'idle',
    createdAt: Date.now(),
  },
  {
    id: 'task-check-maktab',
    title: 'التحقق من ملفات تطبيق مكتب ومزودي الوثائق',
    kind: 'check-maktab-share',
    intervalHours: 12,
    enabled: true,
    lastRunAt: null,
    nextRunAt: Date.now() + 12 * 3600 * 1000,
    lastStatus: 'idle',
    createdAt: Date.now(),
  },
  {
    id: 'task-audit-duplicates',
    title: 'تدقيق الكتب المكررة (SHA-256) والكتب غير المصنفة',
    kind: 'audit-duplicates',
    intervalHours: 48,
    enabled: false,
    lastRunAt: null,
    nextRunAt: Date.now() + 48 * 3600 * 1000,
    lastStatus: 'idle',
    createdAt: Date.now(),
  },
];

export async function ensureScheduledTasksSeeded(): Promise<ScheduledTaskRecord[]> {
  const existing = await libraryDb.getAllScheduledTasks();
  if (existing.length > 0) return existing;
  for (const t of DEFAULT_SCHEDULED_TASKS) {
    await libraryDb.saveScheduledTask(t);
  }
  return DEFAULT_SCHEDULED_TASKS;
}

export async function syncTaskWithNativeWorkManager(task: ScheduledTaskRecord): Promise<void> {
  const native = getNativeLibraryPlugin();
  if (!native) return;
  try {
    if (task.enabled) {
      await native.scheduleBackgroundWork({
        taskId: task.id,
        taskKind: task.kind,
        intervalHours: Math.max(1, task.intervalHours),
      });
    } else {
      await native.cancelBackgroundWork({ taskId: task.id });
    }
  } catch {
    // Non-fatal in preview or restricted OEM battery saver
  }
}

export interface TaskRunnerDeps {
  books: BookRecord[];
  rescanAllSources: () => Promise<ScanDiffReport>;
}

export async function executeScheduledTaskNow(
  task: ScheduledTaskRecord,
  deps: TaskRunnerDeps
): Promise<{ task: ScheduledTaskRecord; log: TaskExecutionLog }> {
  const startedAt = Date.now();
  const runningTask: ScheduledTaskRecord = { ...task, lastStatus: 'running' };
  await libraryDb.saveScheduledTask(runningTask);

  try {
    let summary = '';
    if (task.kind === 'rescan-storage') {
      const report = await deps.rescanAllSources();
      summary = `اكتشف الفحص ${report.discoveredTotal} ملفاً: ${report.newlyAdded} جديد، ${report.updatedFiles} محدّث، ${report.unchangedSkipped} دون تغيير.`;
    } else if (task.kind === 'check-maktab-share') {
      const native = getNativeLibraryPlugin();
      if (native) {
        const info = await native.inspectMaktabAndProviders();
        summary = `فحص Android SDK ${info.sdkInt}: إذن الذاكرة الكاملة=${
          info.hasManageExternalStorage ? 'ممنوح' : 'غير ممنوح'
        }، مزودو الوثائق=${info.documentProviders.length}، مجلد/مزود مكتب=${
          info.maktabDocumentProviderFound ? 'موجود' : 'غير ظاهر'
        }.`;
      } else {
        const pending = await libraryDb.getSharedInboxItems();
        summary = `فحص صندوق المشاركة المحلي: ${pending.length} ملف بانتظار الاستيراد.`;
      }
    } else if (task.kind === 'sync-downloads') {
      const allDownloads = await libraryDb.getAllDownloads();
      const pending = allDownloads.filter((d) => d.status === 'queued' || d.status === 'downloading');
      const completed = allDownloads.filter((d) => d.status === 'completed');
      summary = `حالة التنزيلات: ${completed.length} مكتمل، ${pending.length} قيد الانتظار أو التنزيل.`;
    } else {
      const dupes = deps.books.filter((b) => b.duplicateOfId !== null);
      const unclassified = deps.books.filter(
        (b) => !b.isExcluded && (b.primaryCategoryId === 'unclassified' || b.indexingStatus === 'needs-review')
      );
      summary = `تدقيق الفهرس: ${deps.books.length} كتاب إجمالي، ${dupes.length} نسخة مكررة، ${unclassified.length} تحتاج مراجعة تصنيف.`;
    }

    const finishedAt = Date.now();
    const updatedTask: ScheduledTaskRecord = {
      ...task,
      lastRunAt: finishedAt,
      nextRunAt: finishedAt + task.intervalHours * 3600 * 1000,
      lastStatus: 'success',
    };
    const log: TaskExecutionLog = {
      id: `tlog-${finishedAt}-${Math.random().toString(36).slice(2, 6)}`,
      taskId: task.id,
      taskTitle: task.title,
      startedAt,
      finishedAt,
      status: 'success',
      summary,
    };

    await libraryDb.saveScheduledTask(updatedTask);
    await libraryDb.saveTaskLog(log);
    await logOperation('TaskScheduler', 'info', `اكتملت المهمة: ${task.title}`, summary);
    await dispatchNotification(`اكتملت المهمة: ${task.title}`, summary);
    return { task: updatedTask, log };
  } catch (err) {
    const finishedAt = Date.now();
    const msg = err instanceof Error ? err.message : 'فشل تنفيذ المهمة.';
    const updatedTask: ScheduledTaskRecord = {
      ...task,
      lastRunAt: finishedAt,
      nextRunAt: finishedAt + task.intervalHours * 3600 * 1000,
      lastStatus: 'failed',
    };
    const log: TaskExecutionLog = {
      id: `tlog-${finishedAt}-${Math.random().toString(36).slice(2, 6)}`,
      taskId: task.id,
      taskTitle: task.title,
      startedAt,
      finishedAt,
      status: 'failed',
      summary: msg,
    };
    await libraryDb.saveScheduledTask(updatedTask);
    await libraryDb.saveTaskLog(log);
    await logOperation('TaskScheduler', 'error', `فشلت المهمة: ${task.title}`, msg);
    return { task: updatedTask, log };
  }
}

export function createScheduledTaskRecord(
  title: string,
  kind: ScheduledTaskKind,
  intervalHours: number
): ScheduledTaskRecord {
  const now = Date.now();
  return {
    id: `task-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim() || 'مهمة مجدولة جديدة',
    kind,
    intervalHours: Math.max(1, intervalHours),
    enabled: true,
    lastRunAt: null,
    nextRunAt: now + Math.max(1, intervalHours) * 3600 * 1000,
    lastStatus: 'idle',
    createdAt: now,
  };
}
