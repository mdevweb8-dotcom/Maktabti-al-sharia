import {
  BookOpen,
  Check,
  EyeOff,
  Heart,
  Lock,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { formatFileSize } from '../components/BookCard';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCES, SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import type { ShariaCategoryId } from '../types/library';

export const BookDetailScreen: React.FC<{ bookId: string }> = ({ bookId }) => {
  const {
    books,
    navigateTo,
    goBack,
    toggleFavorite,
    reclassifyBookManually,
    reanalyzeBook,
    toggleExcludeBook,
    deleteBookRecord,
  } = useLibrary();

  const book = books.find((b) => b.id === bookId);

  const [selectedPrimary, setSelectedPrimary] = useState<ShariaCategoryId>(
    book?.primaryCategoryId ?? 'unclassified'
  );
  const [selectedSubs, setSelectedSubs] = useState<ShariaCategoryId[]>(book?.subCategoryIds ?? []);
  const [savedNotice, setSavedNotice] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);

  useEffect(() => {
    if (book) {
      setSelectedPrimary(book.primaryCategoryId);
      setSelectedSubs(book.subCategoryIds);
    }
  }, [book]);

  if (!book) {
    return (
      <AppShell title="تفاصيل الكتاب">
        <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-8 text-center dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <p className="text-sm text-[#5C6E67] dark:text-[#8EA199]">
            تعذر العثور على سجل هذا الكتاب في القاعدة المحلية.
          </p>
        </div>
      </AppShell>
    );
  }

  const primaryScience = SHARIA_SCIENCE_MAP[book.primaryCategoryId];

  const handleToggleSub = (id: ShariaCategoryId) => {
    if (id === selectedPrimary || id === 'unclassified') return;
    setSelectedSubs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(0, 2), id]
    );
  };

  const handleSaveManualClassification = async () => {
    await reclassifyBookManually(book.id, selectedPrimary, selectedSubs);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReanalyze = async () => {
    setReanalyzing(true);
    await reanalyzeBook(book.id);
    setReanalyzing(false);
  };

  return (
    <AppShell title="تفاصيل الكتاب">
      <div className="space-y-6">
        {/* Book Summary Header */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex flex-col gap-6 sm:flex-row">
            <div className="mx-auto h-52 w-38 shrink-0 overflow-hidden rounded-2xl border border-[#0E4D3A]/15 bg-[#0E4D3A] sm:mx-0">
              {book.coverDataUrl ? (
                <img
                  src={book.coverDataUrl}
                  alt={`غلاف ${book.title}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col justify-between bg-gradient-to-b from-[#0E4D3A] to-[#083024] p-3 text-[#F5E8C0]">
                  <div className="h-0.5 w-10 bg-[#D8B25C]/70" />
                  <p className="font-classical text-sm font-bold leading-snug">{book.title}</p>
                  <div className="text-[11px] text-[#F5E8C0]/75">{book.author}</div>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <h2 className="font-classical text-2xl font-bold leading-snug text-[#15221D] dark:text-[#F1F5F3]">
                  {book.title}
                </h2>
                <p className="mt-1 text-sm font-medium text-[#0E4D3A] dark:text-[#D8B25C]">
                  {book.author || 'مؤلف غير محدد'}
                </p>
              </div>

              <div className="grid gap-x-6 gap-y-2 text-xs text-[#4E615A] dark:text-[#A4B6AF] sm:grid-cols-2">
                <div>
                  <span className="text-[#7A8B84]">المحقق:</span>{' '}
                  <strong className="text-[#15221D] dark:text-[#ECF1EE]">
                    {book.muhaqqiq || 'غير مذكور'}
                  </strong>
                </div>
                <div>
                  <span className="text-[#7A8B84]">دار النشر:</span>{' '}
                  <strong className="text-[#15221D] dark:text-[#ECF1EE]">
                    {book.publisher || 'غير مذكورة'}
                  </strong>
                </div>
                <div>
                  <span className="text-[#7A8B84]">القسم الرئيسي:</span>{' '}
                  <strong className="text-[#0E4D3A] dark:text-[#63C7A3]">
                    {primaryScience?.name}
                  </strong>
                </div>
                <div>
                  <span className="text-[#7A8B84]">الأقسام الفرعية:</span>{' '}
                  <strong className="text-[#15221D] dark:text-[#ECF1EE]">
                    {book.subCategoryIds.length > 0
                      ? book.subCategoryIds.map((id) => SHARIA_SCIENCE_MAP[id]?.shortName).join('، ')
                      : 'لا توجد'}
                  </strong>
                </div>
                <div className="tabular-nums">
                  <span className="text-[#7A8B84]">الصفحات والحجم:</span>{' '}
                  <strong className="text-[#15221D] dark:text-[#ECF1EE]">
                    {book.pageCount} صفحة · {formatFileSize(book.fileSize)}
                  </strong>
                </div>
                <div className="tabular-nums">
                  <span className="text-[#7A8B84]">حالة الفهرسة والثقة:</span>{' '}
                  <strong className="text-[#15221D] dark:text-[#ECF1EE]">
                    {book.indexingStatus === 'indexed'
                      ? 'مفهرس'
                      : book.indexingStatus === 'ocr-needed'
                        ? 'يحتاج OCR'
                        : book.indexingStatus === 'corrupted'
                          ? 'ملف تالف'
                          : 'يحتاج مراجعة'}{' '}
                    ({book.classificationConfidence}%)
                  </strong>
                </div>
                <div className="tabular-nums">
                  <span className="text-[#7A8B84]">آخر موضع قراءة:</span>{' '}
                  <strong className="text-[#15221D] dark:text-[#ECF1EE]">
                    صفحة {book.lastReadPage} من {Math.max(1, book.pageCount)}
                  </strong>
                </div>
                <div className="truncate">
                  <span className="text-[#7A8B84]">المسار:</span>{' '}
                  <span className="font-mono text-[11px]">{book.relativePath}</span>
                </div>
              </div>

              {book.duplicateOfId && (
                <div className="rounded-xl border border-amber-600/25 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-950/30 dark:text-amber-200">
                  تم اكتشاف تطابق بصمة الملف (SHA-256) مع كتاب آخر موجود في مكتبتك.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {book.indexingStatus !== 'corrupted' && (
                  <button
                    type="button"
                    onClick={() => navigateTo({ screen: 'reader', bookId: book.id })}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0E4D3A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E] dark:hover:bg-[#2FA37C]"
                  >
                    <BookOpen className="h-4.5 w-4.5" />
                    <span>
                      {book.lastReadPage > 1
                        ? `متابعة القراءة (صفحة ${book.lastReadPage})`
                        : 'فتح في القارئ الداخلي'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleFavorite(book.id)}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-[#0E4D3A]/18 px-4 py-2.5 text-xs font-semibold text-[#17231E] transition-colors hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:text-[#ECF1EE] dark:hover:bg-[#1B2D26]"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      book.isFavorite ? 'fill-[#B68A2D] text-[#B68A2D]' : ''
                    }`}
                  />
                  <span>{book.isFavorite ? 'في المفضلة' : 'إضافة للمفضلة'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Extracted Description, Keywords & Hash */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <h3 className="font-classical text-lg font-bold text-[#15221D] dark:text-[#F1F5F3]">
            الوصف والمحتوى المستخرج
          </h3>
          <p className="text-sm leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
            {book.excerpt}
          </p>
          <p className="text-xs text-[#697B74] dark:text-[#8EA199]">
            ملاحظة المحرك: {book.extractionNote}
          </p>

          {book.keywords.length > 0 && (
            <div className="border-t border-[#0E4D3A]/10 pt-3 text-xs text-[#546760] dark:border-[#D8B25C]/12 dark:text-[#9CB0A8]">
              <span className="font-semibold text-[#15221D] dark:text-[#ECF1EE]">
                الكلمات المفتاحية:
              </span>{' '}
              {book.keywords.join(' · ')}
            </div>
          )}

          {book.sha256 && (
            <div className="border-t border-[#0E4D3A]/10 pt-3 text-[11px] text-[#7A8B84] dark:border-[#D8B25C]/12">
              بصمة SHA-256: <span className="font-mono break-all">{book.sha256}</span>
            </div>
          )}
        </section>

        {/* Extracted TOC */}
        {book.toc.length > 0 && (
          <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
            <h3 className="font-classical mb-3 text-lg font-bold text-[#15221D] dark:text-[#F1F5F3]">
              الفهرس الداخلي للكتاب
            </h3>
            <div className="divide-y divide-[#0E4D3A]/8 dark:divide-[#D8B25C]/10">
              {book.toc.map((entry, idx) => (
                <button
                  key={`${entry.title}-${idx}`}
                  type="button"
                  onClick={async () => {
                    navigateTo({ screen: 'reader', bookId: book.id });
                    sessionStorage.setItem(
                      `islamic_lib_jump_${book.id}`,
                      String(entry.pageNumber)
                    );
                  }}
                  className="flex min-h-[44px] w-full items-center justify-between gap-4 py-2.5 text-right text-sm transition-colors hover:text-[#0E4D3A] dark:hover:text-[#D8B25C]"
                >
                  <span className="truncate">{entry.title}</span>
                  <span className="tabular-nums shrink-0 text-xs text-[#697B74]">
                    ص {entry.pageNumber}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Manual Classification Editor (Locks manual override) */}
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-6 space-y-4 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-classical text-lg font-bold text-[#15221D] dark:text-[#F1F5F3]">
                تعديل التصنيف الشرعي يدوياً
              </h3>
              <p className="mt-0.5 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                عند الحفظ يدوياً يتم قفل التصنيف لحمايته من التغيير التلقائي عند إعادة الفحص.
              </p>
            </div>
            {book.manualOverrideLocked && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A6B21] dark:text-[#D8B25C]">
                <Lock className="h-3.5 w-3.5" />
                تصنيف محمي يدوياً
              </span>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#394B44] dark:text-[#BDD0C8]">
              القسم الشرعي الرئيسي
            </label>
            <select
              value={selectedPrimary}
              onChange={(e) => {
                const val = e.target.value as ShariaCategoryId;
                setSelectedPrimary(val);
                setSelectedSubs((prev) => prev.filter((x) => x !== val));
              }}
              className="h-11 w-full rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3 text-sm dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
            >
              {SHARIA_SCIENCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#394B44] dark:text-[#BDD0C8]">
              التصنيفات الفرعية الإضافية (للكتب متعددة الموضوعات)
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {SHARIA_SCIENCES.filter(
                (s) => s.id !== 'unclassified' && s.id !== selectedPrimary
              ).map((s) => {
                const checked = selectedSubs.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleToggleSub(s.id)}
                    className={`flex min-h-[40px] items-center justify-between rounded-xl border px-3 py-2 text-right text-xs font-medium transition-colors ${
                      checked
                        ? 'border-[#0E4D3A] bg-[#0E4D3A]/10 text-[#0E4D3A] dark:border-[#D8B25C] dark:bg-[#D8B25C]/15 dark:text-[#D8B25C]'
                        : 'border-[#0E4D3A]/12 bg-[#FBF9F4] text-[#4E615A] dark:border-[#D8B25C]/12 dark:bg-[#15251F] dark:text-[#9CB0A8]'
                    }`}
                  >
                    <span className="truncate">{s.shortName}</span>
                    {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveManualClassification}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0E4D3A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E]"
            >
              <Check className="h-4 w-4" />
              <span>حفظ التصنيف اليدوي</span>
            </button>

            <button
              type="button"
              disabled={reanalyzing}
              onClick={handleReanalyze}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold text-[#17231E] transition-colors hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:text-[#ECF1EE] dark:hover:bg-[#1B2D26]"
            >
              <RefreshCw className={`h-4 w-4 ${reanalyzing ? 'animate-spin' : ''}`} />
              <span>إعادة التحليل التلقائي (بموافقتي)</span>
            </button>

            {savedNotice && (
              <span className="text-xs font-semibold text-[#0E4D3A] dark:text-[#63C7A3]">
                تم حفظ التصنيف وقفله بنجاح.
              </span>
            )}
          </div>
        </section>

        {/* Exclusion / Removal Controls */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <button
            type="button"
            onClick={async () => {
              await toggleExcludeBook(book.id, !book.isExcluded);
              goBack();
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0E4D3A]/18 px-4 py-2 text-xs font-semibold text-[#4E615A] transition-colors hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:text-[#A4B6AF] dark:hover:bg-[#1B2D26]"
          >
            <EyeOff className="h-4 w-4" />
            <span>{book.isExcluded ? 'إرجاع إلى المكتبة' : 'استبعاد من المكتبة (دون حذف الملف الأصلي)'}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await deleteBookRecord(book.id);
              goBack();
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-red-600/25 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 dark:border-red-400/25 dark:text-red-300 dark:hover:bg-red-950/30"
          >
            <Trash2 className="h-4 w-4" />
            <span>إزالة من الفهرس فقط</span>
          </button>
        </section>
      </div>
    </AppShell>
  );
};
