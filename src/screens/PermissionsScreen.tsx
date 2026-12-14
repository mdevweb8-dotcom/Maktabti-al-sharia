import {
  BookOpen,
  CheckCircle2,
  FolderOpen,
  FolderPlus,
  HardDrive,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useLibrary } from '../context/LibraryContext';
import { supportsFileSystemAccess } from '../engine/fileAccess';
import { detectEnvironmentCapabilities } from '../native/androidBridge';

export const PermissionsScreen: React.FC = () => {
  const {
    scanFullDeviceStorage,
    addFolderWithPicker,
    importFileList,
    installSampleArabicLibrary,
    navigateTo,
    updateSettings,
    books,
  } = useLibrary();

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const env = detectEnvironmentCapabilities();
  const hasSAF = env.isNativeAndroid || supportsFileSystemAccess();

  const handleFullStorageAccess = async () => {
    setBusy(true);
    setStatusMessage(null);
    const res = await scanFullDeviceStorage();
    setBusy(false);
    if (res.needsFallbackInput) {
      folderInputRef.current?.click();
      return;
    }
    if (res.error) {
      setStatusMessage(res.error);
    }
  };

  const handlePickSafFolder = async () => {
    setBusy(true);
    setStatusMessage(null);
    const res = await addFolderWithPicker();
    setBusy(false);
    if (res.needsFallbackInput) {
      folderInputRef.current?.click();
      return;
    }
    if (res.error) {
      setStatusMessage(res.error);
    } else if (res.added > 0) {
      navigateTo({ screen: 'home' });
    }
  };

  const handleFilesSelected = async (files: FileList | null, label: string) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setStatusMessage(null);
    navigateTo({ screen: 'indexing' });
    await importFileList(files, label);
    setBusy(false);
  };

  const handleLoadSamples = async () => {
    setBusy(true);
    setStatusMessage(null);
    navigateTo({ screen: 'indexing' });
    await installSampleArabicLibrary();
    setBusy(false);
  };

  const handleSkipToHome = async () => {
    await updateSettings({ hasCompletedOnboarding: true });
    navigateTo({ screen: 'home' });
  };

  return (
    <div className="min-h-screen bg-[#FBF9F4] text-[#17231E] dark:bg-[#0A1310] dark:text-[#ECF1EE]">
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-4 py-10 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Brand & Hero Explanation */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19] lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <img
                  src="/src/assets/images/library_emblem_1797224318036.jpg"
                  alt="شعار المكتبة الإسلامية"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-2xl object-cover border border-[#C59B3B]/30"
                />
                <div>
                  <h1 className="font-classical text-xl font-bold text-[#0E4D3A] dark:text-[#D8B25C]">
                    المكتبة الإسلامية
                  </h1>
                  <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                    إعداد صلاحيات الوصول للوثائق
                  </p>
                </div>
              </div>

              <h2 className="font-classical mt-6 text-2xl font-bold leading-snug text-[#15221D] dark:text-[#F1F5F3]">
                ابنِ مكتبتك الشرعية من ملفات جهازك دون رفع أي كتاب
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                يحتاج التطبيق إلى إذن الوصول إلى مجلد الكتب أو ملفات PDF الموجودة لديك حتى يتمكن من
                اكتشافها، وقراءة محتواها محلياً، وتصنيفها تلقائياً بحسب العلوم الشرعية.
              </p>

              <ul className="mt-5 space-y-3 text-xs text-[#394B44] dark:text-[#BDD0C8]">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0E4D3A] dark:text-[#63C7A3]" />
                  <span>عمل كامل دون إنترنت: لا يتم إرسال أي نص أو كتاب إلى خوادم خارجية.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-[#0E4D3A] dark:text-[#63C7A3]" />
                  <span>لا حذف ولا تعديل ولا نقل: تبقى كتبك الأصلية في أماكنها كما هي.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0E4D3A] dark:text-[#63C7A3]" />
                  <span>
                    استخدام صلاحيات الوصول الدائمة (SAF Persistable Permissions) لإعادة الفحص تلقائياً.
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl border border-[#0E4D3A]/10 dark:border-[#D8B25C]/15">
              <img
                src="/src/assets/images/islamic_library_hero_1797224317941.jpg"
                alt="قاعة المكتبة الإسلامية"
                referrerPolicy="no-referrer"
                className="h-36 w-full object-cover"
              />
            </div>
          </div>

          {/* Action Panel */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19] lg:col-span-7">
            <div>
              <h3 className="font-classical text-lg font-bold text-[#15221D] dark:text-[#F1F5F3]">
                اختر مصدر كتبك الأول
              </h3>
              <p className="mt-1 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                البيئة الحالية: {env.runtime === 'capacitor-android' ? 'تطبيق Android الأصلي' : 'تطبيق ويب محلي'}
              </p>

              {statusMessage && (
                <div className="mt-4 rounded-2xl border border-amber-600/25 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-950/40 dark:text-amber-200">
                  {statusMessage}
                </div>
              )}

              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFullStorageAccess}
                  className="flex min-h-[58px] w-full items-center justify-between gap-4 rounded-2xl bg-[#0E4D3A] px-5 py-4 text-right text-white transition-colors hover:bg-[#135D47] disabled:opacity-60 dark:bg-[#247D5E] dark:hover:bg-[#2FA37C]"
                >
                  <div className="flex items-center gap-3.5">
                    <HardDrive className="h-6 w-6 shrink-0 text-[#F5E8C0]" />
                    <div>
                      <div className="text-sm font-bold">
                        منح إذن الوصول الكامل لذاكرة التخزين والفحص التلقائي
                      </div>
                      <div className="mt-0.5 text-xs text-white/85">
                        فحص جميع مجلدات الجهاز وملفات الكتب المشتركة وسحب كل ملفات PDF تلقائياً
                      </div>
                    </div>
                  </div>
                </button>

                {hasSAF && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePickSafFolder}
                    className="flex min-h-[54px] w-full items-center justify-between gap-4 rounded-2xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-5 py-3.5 text-right transition-colors hover:border-[#0E4D3A]/40 hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:hover:border-[#D8B25C]/45"
                  >
                    <div className="flex items-center gap-3.5">
                      <FolderPlus className="h-5 w-5 shrink-0 text-[#0E4D3A] dark:text-[#D8B25C]" />
                      <div>
                        <div className="text-sm font-semibold text-[#15221D] dark:text-[#F1F5F3]">
                          اختيار مجلد محدد (SAF)
                        </div>
                        <div className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                          فحص مجلد معين ومجلداته الفرعية مع حفظ الإذن
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => folderInputRef.current?.click()}
                  className="flex min-h-[54px] w-full items-center justify-between gap-4 rounded-2xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-5 py-3.5 text-right transition-colors hover:border-[#0E4D3A]/40 hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:hover:border-[#D8B25C]/45"
                >
                  <div className="flex items-center gap-3.5">
                    <FolderOpen className="h-5 w-5 shrink-0 text-[#0E4D3A] dark:text-[#D8B25C]" />
                    <div>
                      <div className="text-sm font-semibold text-[#15221D] dark:text-[#F1F5F3]">
                        استيراد مجلد كتب كامل (مع المجلدات الفرعية)
                      </div>
                      <div className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                        يفحص جميع ملفات PDF داخل المجلد المحدد
                      </div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[54px] w-full items-center justify-between gap-4 rounded-2xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-5 py-3.5 text-right transition-colors hover:border-[#0E4D3A]/40 hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:hover:border-[#D8B25C]/45"
                >
                  <div className="flex items-center gap-3.5">
                    <Upload className="h-5 w-5 shrink-0 text-[#0E4D3A] dark:text-[#D8B25C]" />
                    <div>
                      <div className="text-sm font-semibold text-[#15221D] dark:text-[#F1F5F3]">
                        اختيار ملفات PDF محددة
                      </div>
                      <div className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                        دعم اختيار ملف أو عدة كتب دفعة واحدة
                      </div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLoadSamples}
                  className="flex min-h-[54px] w-full items-center justify-between gap-4 rounded-2xl border border-[#C59B3B]/35 bg-[#C59B3B]/10 px-5 py-3.5 text-right transition-colors hover:bg-[#C59B3B]/18 dark:border-[#D8B25C]/30 dark:bg-[#D8B25C]/10 dark:hover:bg-[#D8B25C]/18"
                >
                  <div className="flex items-center gap-3.5">
                    <Sparkles className="h-5 w-5 shrink-0 text-[#9A6B21] dark:text-[#D8B25C]" />
                    <div>
                      <div className="text-sm font-semibold text-[#15221D] dark:text-[#F5E8C0]">
                        توليد وفهرسة كتب PDF عربية حقيقية للاختبار
                      </div>
                      <div className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#B4C4BD]">
                        ينشئ ملفات PDF فعلية (البخاري، الموافقات، رياض الصالحين، التفسير، العقيدة، الفقه + حالات اختبار)
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files, 'ملفات مختارة')}
              />
              <input
                ref={folderInputRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files, 'مجلد مستورد')}
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#0E4D3A]/10 pt-4 dark:border-[#D8B25C]/12">
              <p className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                يمكنك إضافة المجلدات أو استقبال ملفات من تطبيقات أخرى لاحقاً في أي وقت.
              </p>
              <button
                type="button"
                onClick={handleSkipToHome}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-[#0E4D3A] transition-colors hover:bg-[#0E4D3A]/8 dark:text-[#D8B25C] dark:hover:bg-white/5"
              >
                <BookOpen className="h-4 w-4" />
                {books.length > 0 ? 'العودة إلى المكتبة' : 'دخول المكتبة الآن'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
