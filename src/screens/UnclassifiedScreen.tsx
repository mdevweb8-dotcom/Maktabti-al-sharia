import { AlertCircle, Check, EyeOff, FileWarning } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { formatFileSize } from '../components/BookCard';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCES } from '../data/shariaSciences';
import type { ShariaCategoryId } from '../types/library';

export const UnclassifiedScreen: React.FC = () => {
  const { books, navigateTo, reclassifyBookManually, toggleExcludeBook } = useLibrary();
  const [selectedMap, setSelectedMap] = useState<Record<string, ShariaCategoryId>>({});

  const reviewBooks = useMemo(
    () =>
      books.filter(
        (b) =>
          !b.isExcluded &&
          (b.primaryCategoryId === 'unclassified' ||
            b.indexingStatus === 'needs-review' ||
            b.indexingStatus === 'corrupted')
      ),
    [books]
  );

  return (
    <AppShell title="الكتب غير المصنفة وتحتاج مراجعة">
      <div className="space-y-5">
        <section className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9A6B21] dark:text-[#D8B25C]" />
            <div className="text-xs leading-relaxed text-[#4E615A] dark:text-[#A4B6AF]">
              لا يفرض المحرك تصنيفاً غير مؤكد، ولا يفقد أي ملف. ستجد هنا الملفات ذات الثقة
              المنخفضة، والملفات المصورة دون عنوان واضح، والوثائق غير الشرعية، والملفات التالفة
              لتراجعها يدوياً أو تستبعدها من المكتبة.
            </div>
          </div>
        </section>

        {reviewBooks.length === 0 ? (
          <div className="rounded-3xl border border-[#0E4D3A]/12 bg-white p-10 text-center text-sm text-[#5C6E67] dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:text-[#8EA199]">
            جميع الكتب الحالية مصنفة بوضوح ولا توجد ملفات بانتظار المراجعة.
          </div>
        ) : (
          <div className="space-y-3.5">
            {reviewBooks.map((book) => {
              const targetCat = selectedMap[book.id] ?? 'general-islamic';
              return (
                <article
                  key={book.id}
                  className="rounded-2xl border border-[#0E4D3A]/12 bg-white p-5 space-y-3 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          navigateTo({
                            screen: book.indexingStatus !== 'corrupted' ? 'reader' : 'book-detail',
                            bookId: book.id,
                          })
                        }
                        className="text-right"
                      >
                        <h3 className="font-classical text-base font-bold text-[#15221D] hover:text-[#0E4D3A] dark:text-[#F1F5F3]">
                          {book.title}
                        </h3>
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#5C6E67] dark:text-[#8EA199]">
                        <span>{book.fileName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatFileSize(book.fileSize)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#9A6B21] dark:text-[#D8B25C]">
                          <FileWarning className="h-3.5 w-3.5" />
                          {book.indexingStatus === 'corrupted'
                            ? 'ملف تالف'
                            : book.indexingStatus === 'ocr-needed'
                              ? 'مصور بدون نص'
                              : 'يحتاج مراجعة'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#546760] dark:text-[#9CB0A8]">
                        {book.extractionNote}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[#0E4D3A]/8 pt-3 dark:border-[#D8B25C]/10">
                    <select
                      aria-label={`اختيار تصنيف لكتاب ${book.title}`}
                      value={targetCat}
                      onChange={(e) =>
                        setSelectedMap((prev) => ({
                          ...prev,
                          [book.id]: e.target.value as ShariaCategoryId,
                        }))
                      }
                      className="h-10 min-w-[200px] flex-1 rounded-xl border border-[#0E4D3A]/18 bg-[#FBF9F4] px-3 text-xs dark:border-[#D8B25C]/20 dark:bg-[#15251F]"
                    >
                      {SHARIA_SCIENCES.filter((s) => s.id !== 'unclassified').map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => reclassifyBookManually(book.id, targetCat, [])}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-[#247D5E]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>اعتماد التصنيف</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExcludeBook(book.id, true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/18 px-3.5 py-1.5 text-xs font-medium text-[#5C6E67] hover:bg-[#F3EFE6] dark:border-[#D8B25C]/20 dark:text-[#9CB0A8]"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>استبعاد (غير إسلامي)</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
