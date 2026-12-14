import {
  FolderOpen,
  FolderPlus,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import { supportsFileSystemAccess } from '../engine/fileAccess';
import { detectEnvironmentCapabilities } from '../native/androidBridge';

export const SourcesScreen: React.FC = () => {
  const {
    sources,
    indexing,
    scanFullDeviceStorage,
    addFolderWithPicker,
    importFileList,
    rescanAllSources,
    removeSource,
    installSampleArabicLibrary,
    navigateTo,
  } = useLibrary();

  const [dragActive, setDragActive] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [rescanning, setRescanning] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const env = detectEnvironmentCapabilities();
  const hasSAF = env.isNativeAndroid || supportsFileSystemAccess();

  const handleFullStorageScan = async () => {
    setMessage(null);
    const res = await scanFullDeviceStorage({ navigateOnStart: false });
    if (res.needsFallbackInput) {
      folderInputRef.current?.click();
      return;
    }
    if (res.error) {
      setMessage(res.error);
    } else {
      const maktabInfo = res.maktabFolderDetected
        ? ` (تم العثور على مجلد تطبيق مكتب وسحب ${res.maktabPdfCount ?? 0} كتاب PDF منه)`
        : ' (ملاحظة: إذا كانت كتب تطبيق مكتب محفوظة داخل Android/data المحمي من النظام، استخدم المشاركة أو التصدير من داخل تطبيق مكتب)';
      setMessage(`اكتمل فحص الذاكرة الكاملة: تمت إضافة/تحديث ${res.added} كتاب PDF${maktabInfo}.`);
    }
  };

  const handleSafAdd = async () => {
    setMessage(null);
    const res = await addFolderWithPicker();
    if (res.needsFallbackInput) {
      folderInputRef.current?.click();
      return;
    }
    if (res.error) setMessage(res.error);
    else if (res.added > 0) setMessage(`تمت إضافة ${res.added} كتاب من المجلد المحدد.`);
  };

  const handleImport = async (files: FileList | File[] | null, label: string) => {
    if (!files || files.length === 0) return;
    navigateTo({ screen: 'indexing' });
    await importFileList(files, label);
  };

  const handleRescan = async () => {
    setRescanning(true);
    setMessage(null);
    const report = await rescanAllSources();
    setRescanning(false);
    setMessage(
      `تم التحديث: ${report.newlyAdded} جديدة · ${report.unchangedSkipped} دون تغيير · ${report.updatedFiles} محدثة · ${report.missingFiles} مفقودة.`
    );
  };

  return (
    <AppShell title="مصادر الكتب والمجلدات">
      <div className="space-y-6">
        {/* Actions Card */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.length) {
              await handleImport(e.dataTransfer.files, 'ملفات مسحوبة');
            }
          }}
          className={`rounded-3xl border bg-white p-6 transition-colors dark:bg-[#111E19] ${
            dragActive
              ? 'border-[#0E4D3A] bg-[#0E4D3A]/5 dark:border-[#D8B25C]'
              : 'border-[#0E4D3A]/12 dark:border-[#D8B25C]/15'
          }`}
        >
          <h2 className="font-classical text-lg font-bold">إضافة مجلدات أو استيراد كتب PDF</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5C6E67] dark:text-[#8EA199]">
            يمكنك ربط مجلد دائم عبر Storage Access Framework، أو سحب ملفات PDF وإفلاتها هنا، أو
            استيراد مجلد فرعي كامل دون تعديل الملفات الأصلية.
          </p>

          {message && (
            <div className="mt-4 rounded-2xl border border-[#0E4D3A]/20 bg-[#0E4D3A]/8 p-3 text-xs text-[#0E4D3A] dark:border-[#D8B25C]/25 dark:bg-[#15251F] dark:text-[#D8B25C]">
              {message}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleFullStorageScan}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0E4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#135D47] dark:bg-[#247D5E]"
            >
              <FolderPlus className="h-4 w-4" />
              <span>إذن الوصول الكامل للذاكرة والفحص التلقائي</span>
            </button>

            {hasSAF && (
              <button
                type="button"
                onClick={handleSafAdd}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:hover:bg-[#1B2D26]"
              >
                <FolderPlus className="h-4 w-4" />
                <span>ربط مجلد محدد (SAF)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:hover:bg-[#1B2D26]"
            >
              <FolderOpen className="h-4 w-4" />
              <span>استيراد مجلد فرعي</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:hover:bg-[#1B2D26]"
            >
              <Upload className="h-4 w-4" />
              <span>اختيار ملفات PDF</span>
            </button>

            <button
              type="button"
              disabled={rescanning || indexing.isRunning}
              onClick={handleRescan}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold hover:bg-[#F3EFE6] disabled:opacity-50 dark:border-[#D8B25C]/20 dark:hover:bg-[#1B2D26]"
            >
              <RefreshCw className={`h-4 w-4 ${rescanning ? 'animate-spin' : ''}`} />
              <span>تحديث وفحص التغييرات</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                navigateTo({ screen: 'indexing' });
                await installSampleArabicLibrary();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C59B3B]/35 bg-[#C59B3B]/10 px-4 py-2 text-xs font-semibold text-[#8A5D19] dark:text-[#D8B25C]"
            >
              <Sparkles className="h-4 w-4" />
              <span>إنشاء كتب PDF عربية نموذجية</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => handleImport(e.target.files, 'ملفات مختارة')}
          />
          <input
            ref={folderInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
            className="hidden"
            onChange={(e) => handleImport(e.target.files, 'مجلد مستورد')}
          />
        </section>

        {/* Active Sources List */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h2 className="font-classical mb-3 text-lg font-bold">
            المصادر والمجلدات المسجلة ({sources.length})
          </h2>

          {sources.length === 0 ? (
            <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
              لم تتم إضافة مجلدات أو مصادر بعد.
            </p>
          ) : (
            <div className="space-y-2.5">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FBF9F4] p-4 dark:bg-[#15251F]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{src.name}</div>
                    <div className="mt-0.5 tabular-nums text-xs text-[#5C6E67] dark:text-[#8EA199]">
                      {src.kind === 'directory-handle'
                        ? 'مجلد مرتبط بصلاحية دائمة (SAF)'
                        : src.kind === 'share-target'
                          ? 'مستلم عبر قائمة المشاركة'
                          : src.kind === 'sample'
                            ? 'مكتبة نموذجية محلية'
                            : 'استيراد يدوي'}
                      {' · '}
                      {src.fileCount} ملف
                      {' · '}
                      {src.status === 'active' ? 'نشط' : 'يحتاج إعادة منح صلاحية'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSource(src.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-600/20 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-400/20 dark:text-red-300 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>إزالة من الفهرس</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Honest Maktab & Share Integration Section */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 space-y-3 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex items-center gap-2.5">
            <Share2 className="h-5 w-5 text-[#0E4D3A] dark:text-[#D8B25C]" />
            <h2 className="font-classical text-lg font-bold">
              التكامل مع تطبيق Maktab وقائمة المشاركة
            </h2>
          </div>

          <p className="text-xs leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
            {env.maktabDiagnosticSummary}
          </p>

          <div className="rounded-2xl bg-[#FBF9F4] p-4 text-xs leading-relaxed text-[#394B44] space-y-2 dark:bg-[#15251F] dark:text-[#C8D6D0]">
            <p>
              <strong>الضوابط التقنية الملتزم بها:</strong> لا يحاول التطبيق اختراق التخزين الخاص
              بتطبيق Maktab ولا يستخدم Accessibility Service. إذا كان Maktab يخزن الكتب داخل
              مجلده الخاص بصيغة داخلية مشفرة أو قاعدة بيانات دون مشاركة، فلا يمكن قراءتها مباشرة
              على Android الحديث.
            </p>
            <p>
              <strong>البدائل المدعومة فعلياً في تطبيقنا:</strong>
            </p>
            <ul className="list-disc pr-5 space-y-1">
              <li>
                استقبال الكتب عبر قائمة <strong>المشاركة (Share / ACTION_SEND)</strong> إذا وفّر
                Maktab خيار مشاركة أو تصدير الكتاب بصيغة PDF.
              </li>
              <li>
                استقبال الملفات عبر <strong>ACTION_OPEN_DOCUMENT / Document Provider</strong> إذا
                وفّر Maktab مزود وثائق رسمي (يتم فحصه في Android عبر{' '}
                <code className="font-mono">inspectMaktabAndProviders</code>).
              </li>
              <li>
                اختيار مجلد التنزيلات أو المجلد الذي يصدّر إليه المستخدم الكتب عبر{' '}
                <strong>Storage Access Framework</strong>.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </AppShell>
  );
};
