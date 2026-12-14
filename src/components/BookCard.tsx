import { BookOpen, Heart, Lock } from 'lucide-react';
import React from 'react';
import { SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import type { BookRecord } from '../types/library';

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes} ب`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

interface BookCardProps {
  book: BookRecord;
  onOpenDetail: (bookId: string) => void;
  onOpenReader: (bookId: string) => void;
  onToggleFavorite: (bookId: string) => void;
  compact?: boolean;
}

export const BookCard: React.FC<BookCardProps> = ({
  book,
  onOpenDetail,
  onOpenReader,
  onToggleFavorite,
  compact = false,
}) => {
  const science = SHARIA_SCIENCE_MAP[book.primaryCategoryId];
  const progressPct =
    book.pageCount > 0 && book.lastReadPage > 1
      ? Math.min(100, Math.round((book.lastReadPage / book.pageCount) * 100))
      : 0;

  const openPrimaryAction = () => {
    if (book.indexingStatus !== 'corrupted') {
      onOpenReader(book.id);
    } else {
      onOpenDetail(book.id);
    }
  };

  return (
    <article className="group flex gap-3.5 rounded-2xl border border-[#0E4D3A]/12 bg-white p-3.5 transition-colors hover:border-[#0E4D3A]/30 dark:border-[#D8B25C]/15 dark:bg-[#111E19] dark:hover:border-[#D8B25C]/35">
      {/* Book Cover Thumbnail */}
      <button
        type="button"
        onClick={openPrimaryAction}
        aria-label={`قراءة كتاب ${book.title}`}
        className={`relative shrink-0 overflow-hidden rounded-xl border border-[#0E4D3A]/15 bg-[#0E4D3A] text-right transition-transform duration-150 group-hover:scale-[1.02] dark:border-[#D8B25C]/20 ${
          compact ? 'h-24 w-17' : 'h-30 w-22'
        }`}
      >
        {book.coverDataUrl ? (
          <img
            src={book.coverDataUrl}
            alt={`غلاف ${book.title}`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-b from-[#0E4D3A] to-[#083024] p-2 text-[#FBF9F4]">
            <div className="h-0.5 w-6 bg-[#D8B25C]/70" />
            <p className="font-classical line-clamp-3 text-[11px] font-bold leading-snug text-[#F5E8C0]">
              {book.title}
            </p>
            <div className="h-0.5 w-full bg-[#D8B25C]/40" />
          </div>
        )}
      </button>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={openPrimaryAction}
              className="min-w-0 flex-1 text-right focus-visible:outline-none"
            >
              <h3 className="font-classical line-clamp-2 text-base font-bold leading-snug text-[#15221D] transition-colors group-hover:text-[#0E4D3A] dark:text-[#F1F5F3] dark:group-hover:text-[#D8B25C]">
                {book.title}
              </h3>
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(book.id)}
              aria-label={book.isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#60726B] transition-colors hover:bg-[#F3EFE6] hover:text-[#B68A2D] dark:text-[#9CB0A8] dark:hover:bg-[#192B24]"
            >
              <Heart
                className={`h-4.5 w-4.5 ${
                  book.isFavorite ? 'fill-[#B68A2D] text-[#B68A2D]' : ''
                }`}
              />
            </button>
          </div>

          <p className="mt-0.5 truncate text-xs text-[#546760] dark:text-[#9CB0A8]">
            {book.author || 'مؤلف غير محدد'}
          </p>

          {/* Unboxed clean metadata row with typographic separators */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#697B74] dark:text-[#8EA199]">
            <span className="font-medium text-[#0E4D3A] dark:text-[#63C7A3]">
              {science?.shortName || 'غير مصنف'}
            </span>
            {book.manualOverrideLocked && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#9A6B21] dark:text-[#D8B25C]">
                  <Lock className="h-3 w-3" />
                  يدوي
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{book.pageCount} ص</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatFileSize(book.fileSize)}</span>
            {book.classificationConfidence > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">ثقة {book.classificationConfidence}%</span>
              </>
            )}
          </div>
        </div>

        {/* Bottom action row */}
        <div className="mt-2.5 flex items-center justify-between gap-2 pt-1">
          {progressPct > 0 ? (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E6E0D3] dark:bg-[#1E332B]">
                <div
                  className="h-full rounded-full bg-[#0E4D3A] dark:bg-[#2FA37C]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="tabular-nums text-[11px] text-[#546760] dark:text-[#9CB0A8]">
                ص {book.lastReadPage}
              </span>
            </div>
          ) : (
            <span className="truncate text-[11px] text-[#7A8B84] dark:text-[#7E928A]">
              {book.indexingStatus === 'corrupted'
                ? 'ملف تالف'
                : book.indexingStatus === 'ocr-needed'
                  ? 'مصور (يحتاج OCR)'
                  : book.duplicateOfId
                    ? 'نسخة مكررة (SHA-256)'
                    : book.subTopics[0] || 'مفهرس محلياً'}
            </span>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenDetail(book.id)}
              className="min-h-[38px] rounded-xl border border-[#0E4D3A]/15 px-3 py-1.5 text-xs font-medium text-[#17231E] transition-colors hover:bg-[#F3EFE6] whitespace-nowrap dark:border-[#D8B25C]/20 dark:text-[#E5ECE9] dark:hover:bg-[#1B2D26]"
            >
              التفاصيل
            </button>
            {book.indexingStatus !== 'corrupted' && (
              <button
                type="button"
                onClick={() => onOpenReader(book.id)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0E4D3A] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#135D47] whitespace-nowrap dark:bg-[#247D5E] dark:hover:bg-[#2FA37C]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                اقرأ
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
