import { Database, Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';
import { inspectNativeSecurityStatus } from '../modules/securityManager';
import { getNativeLibraryPlugin } from '../native/androidBridge';

export const ApiSecurityScreen: React.FC = () => {
  const { securityPolicy, updateSecurityPolicy, serverHealth } = useLibrary();

  const [domainInput, setDomainInput] = useState('');
  const [nativeSec, setNativeSec] = useState<{
    nativeAvailable: boolean;
    keystoreAvailable: boolean;
    aliasExists: boolean;
    algorithm: string;
    isDebuggable: boolean;
    networkCleartextAllowed: boolean;
  } | null>(null);
  const [sqliteStats, setSqliteStats] = useState<{
    booksCount: number;
    downloadsCount: number;
    tasksCount: number;
    logsCount: number;
    dbPath: string;
  } | null>(null);

  useEffect(() => {
    inspectNativeSecurityStatus().then(setNativeSec).catch(() => undefined);
    const native = getNativeLibraryPlugin();
    if (native) {
      native.getSqliteStats().then(setSqliteStats).catch(() => undefined);
    }
  }, []);

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!clean || securityPolicy.allowedDomains.includes(clean)) return;
    await updateSecurityPolicy({
      allowedDomains: [...securityPolicy.allowedDomains, clean],
    });
    setDomainInput('');
  };

  const handleRemoveDomain = async (domain: string) => {
    await updateSecurityPolicy({
      allowedDomains: securityPolicy.allowedDomains.filter((d) => d !== domain),
    });
  };

  return (
    <AppShell title="الأمان وصلاحيات الشبكة">
      <div className="space-y-6">
        {/* Android Keystore & Server Proxy Architecture Card */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-[#0E4D3A] dark:text-[#D8B25C]" />
            <h2 className="font-classical text-lg font-bold">
              حماية المفاتيح والتشفير (Android Keystore &amp; Server Proxy)
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#FBF9F4] p-4 space-y-1.5 dark:bg-[#15251F]">
              <div className="text-xs font-bold text-[#0E4D3A] dark:text-[#63C7A3]">
                عزل مفاتيح الذكاء الاصطناعي على الخادم
              </div>
              <p className="text-xs leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                تُدار مفاتيح مزود الذكاء الاصطناعي حصرياً داخل بيئة الخادم المحمية، ولا تُخزّن أو
                تُعرض داخل المتصفح أو واجهة التطبيق.
              </p>
              <div className="pt-1 text-xs font-semibold">
                الحالة:{' '}
                {serverHealth.reachable
                  ? serverHealth.hasGeminiKey
                    ? 'مهيأة ومفعّلة على الخادم'
                    : 'بانتظار التهيئة في أسرار البيئة'
                  : 'وضع عدم الاتصال'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FBF9F4] p-4 space-y-1.5 dark:bg-[#15251F]">
              <div className="text-xs font-bold text-[#9A6B21] dark:text-[#D8B25C]">
                مخزن المفاتيح العتادي Android Keystore
              </div>
              <p className="text-xs leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
                {nativeSec?.nativeAvailable
                  ? `نشط (${nativeSec.algorithm}) — الحماية العتادية: ${
                      nativeSec.keystoreAvailable ? 'متاحة' : 'غير متاحة'
                    }`
                  : 'يعمل عند تثبيت التطبيق بصيغة Android APK لتشفير البيانات الحساسة بعتاد الهاتف.'}
              </p>
              {nativeSec?.nativeAvailable && (
                <div className="pt-1 text-xs font-semibold">
                  منع HTTP غير المشفر: {nativeSec.networkCleartextAllowed ? 'لا' : 'نعم'}
                </div>
              )}
            </div>
          </div>

          {sqliteStats && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0E4D3A]/10 bg-[#FBF9F4] p-3.5 text-xs dark:border-[#D8B25C]/15 dark:bg-[#15251F]">
              <div className="flex items-center gap-2 font-bold">
                <Database className="h-4 w-4 text-[#0E4D3A] dark:text-[#63C7A3]" />
                <span>قاعدة SQLite الأصلية على Android</span>
              </div>
              <div className="tabular-nums text-[#4E615A] dark:text-[#A4B6AF]">
                كتب: {sqliteStats.booksCount} • تنزيلات: {sqliteStats.downloadsCount} • مهام:{' '}
                {sqliteStats.tasksCount} • سجلات: {sqliteStats.logsCount}
              </div>
            </div>
          )}
        </section>

        {/* Network & PDF Verification Policies */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0E4D3A] dark:text-[#D8B25C]" />
            <h2 className="font-classical text-lg font-bold">سياسات التحقق وحماية التنزيلات</h2>
          </div>

          <label className="flex items-center justify-between gap-3 border-b border-[#0E4D3A]/8 pb-3 text-sm dark:border-[#D8B25C]/10">
            <div>
              <div className="font-semibold">فرض الاتصال المشفر HTTPS فقط</div>
              <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                يرفض فتح أو تنزيل أي رابط لا يستخدم بروتوكول HTTPS الآمن.
              </div>
            </div>
            <input
              type="checkbox"
              checked={securityPolicy.enforceHttpsOnly}
              onChange={(e) => updateSecurityPolicy({ enforceHttpsOnly: e.target.checked })}
              className="h-5 w-5 accent-[#0E4D3A]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 border-b border-[#0E4D3A]/8 pb-3 text-sm dark:border-[#D8B25C]/10">
            <div>
              <div className="font-semibold">حظر عناوين الشبكة المحلية (حماية SSRF)</div>
              <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                يمنع المتصفح الداخلي ومدير التنزيلات من الوصول إلى localhost أو الشبكات الخاصة.
              </div>
            </div>
            <input
              type="checkbox"
              checked={securityPolicy.blockPrivateNetworks}
              onChange={(e) => updateSecurityPolicy({ blockPrivateNetworks: e.target.checked })}
              className="h-5 w-5 accent-[#0E4D3A]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-sm">
            <div>
              <div className="font-semibold">التحقق من ترويسة ملف PDF (%PDF-) قبل الفهرسة</div>
              <div className="text-xs text-[#5C6E67] dark:text-[#8EA199]">
                يتأكد من أن الملف المنزل هو مستند PDF حقيقي قبل إدخاله في المكتبة.
              </div>
            </div>
            <input
              type="checkbox"
              checked={securityPolicy.verifyPdfHeaderMagic}
              onChange={(e) => updateSecurityPolicy({ verifyPdfHeaderMagic: e.target.checked })}
              className="h-5 w-5 accent-[#0E4D3A]"
            />
          </label>
        </section>

        {/* Allowed Islamic Domains */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h2 className="font-classical text-lg font-bold">
            النطاقات الإسلامية الموثوقة ({securityPolicy.allowedDomains.length})
          </h2>

          <form onSubmit={handleAddDomain} className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="example.org"
              className="h-11 flex-1 rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3.5 text-left text-sm dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-4 text-xs font-bold text-white dark:bg-[#247D5E]"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة نطاق</span>
            </button>
          </form>

          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {securityPolicy.allowedDomains.map((dom) => (
              <div
                key={dom}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#FBF9F4] px-3 py-2 text-xs dark:bg-[#15251F]"
              >
                <span dir="ltr" className="truncate font-mono">
                  {dom}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveDomain(dom)}
                  aria-label="إزالة النطاق"
                  className="text-[#697B74] hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
