import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Info,
  List,
  Moon,
  Search,
  StickyNote,
  Sun,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLibrary } from '../context/LibraryContext';
import { SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import { normalizeArabic } from '../engine/arabicNormalizer';
import type { BookNoteRecord, BookmarkRecord, ReaderThemeMode } from '../types/library';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

type ReaderPanel = 'none' | 'search' | 'bookmarks' | 'notes' | 'toc' | 'info';

export const ReaderScreen: React.FC<{ bookId: string }> = ({ bookId }) => {
  const {
    books,
    pagesByBook,
    settings,
    updateSettings,
    getBookPdfBuffer,
    updateReadingPosition,
    getBookmarks,
    addBookmark,
    deleteBookmark,
    getNotes,
    addNote,
    deleteNote,
    goBack,
    navigateTo,
  } = useLibrary();

  const book = books.find((b) => b.id === bookId);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(book?.pageCount ?? 1);
  const [currentPage, setCurrentPage] = useState<number>(() => {
    const pendingJump = sessionStorage.getItem(`islamic_lib_jump_${bookId}`);
    if (pendingJump) {
      sessionStorage.removeItem(`islamic_lib_jump_${bookId}`);
      const parsed = parseInt(pendingJump, 10);
      if (!Number.isNaN(parsed) && parsed >= 1) return parsed;
    }
    return book?.lastReadPage && book.lastReadPage >= 1 ? book.lastReadPage : 1;
  });

  const [zoom, setZoom] = useState<number>(settings.readerZoom || 1.15);
  const [readerTheme, setReaderTheme] = useState<ReaderThemeMode>(
    settings.readerTheme || (settings.theme === 'dark' ? 'night' : 'day')
  );
  const [activePanel, setActivePanel] = useState<ReaderPanel>('none');
  const [loadingPdf, setLoadingPdf] = useState(true);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pageInput, setPageInput] = useState(String(currentPage));

  // In-book search
  const [inBookQuery, setInBookQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<
    Array<{ pageNumber: number; snippet: string }>
  >([]);
  const [searchingBook, setSearchingBook] = useState(false);

  // Bookmarks & notes
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [notes, setNotes] = useState<BookNoteRecord[]>([]);
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteQuote, setNoteQuote] = useState('');
  const [highlightColor, setHighlightColor] = useState<BookNoteRecord['highlightColor']>('gold');
  const [currentPageText, setCurrentPageText] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  // Load PDF document
  useEffect(() => {
    let active = true;
    let currentTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function load() {
      setLoadingPdf(true);
      setPdfError(null);
      try {
        const buffer = await getBookPdfBuffer(bookId);
        if (!buffer) {
          throw new Error('تعذر الوصول إلى بيانات ملف PDF. يرجى إعادة التحقق من مصدر المجلد.');
        }
        const task = pdfjsLib.getDocument({
          data: new Uint8Array(buffer.slice(0)),
          useSystemFonts: true,
        });
        currentTask = task;
        const loadedDoc = await task.promise;
        if (!active) {
          await task.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setTotalPages(loadedDoc.numPages || 1);
      } catch (err) {
        if (active) {
          setPdfError(err instanceof Error ? err.message : 'تعذر فتح ملف PDF');
        }
      } finally {
        if (active) setLoadingPdf(false);
      }
    }

    load();
    return () => {
      active = false;
      currentTask?.destroy();
    };
  }, [bookId, getBookPdfBuffer]);

  // Load bookmarks and notes
  const refreshAnnotations = useCallback(async () => {
    const [bms, nts] = await Promise.all([getBookmarks(bookId), getNotes(bookId)]);
    setBookmarks(bms.sort((a, b) => a.pageNumber - b.pageNumber));
    setNotes(nts.sort((a, b) => b.createdAt - a.createdAt));
  }, [bookId, getBookmarks, getNotes]);

  useEffect(() => {
    refreshAnnotations();
  }, [refreshAnnotations]);

  // Persist reading position on every page change
  useEffect(() => {
    setPageInput(String(currentPage));
    updateReadingPosition(bookId, currentPage);
  }, [bookId, currentPage, updateReadingPosition]);

  // Render current PDF page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    async function renderPage() {
      if (!pdfDoc || !canvasRef.current) return;
      const clamped = Math.max(1, Math.min(currentPage, pdfDoc.numPages));
      if (clamped !== currentPage) {
        setCurrentPage(clamped);
        return;
      }

      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
        }
        const page = await pdfDoc.getPage(clamped);
        if (cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        const task = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        renderTaskRef.current = task;
        await task.promise;

        // Extract selectable text for highlighting/copying
        const content = await page.getTextContent();
        const text = (content.items as Array<{ str?: string }>)
          .map((it) => it.str ?? '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (!cancelled) setCurrentPageText(text);
        page.cleanup();
      } catch {
        // Cancelled render on rapid page flip
      }
    }

    renderPage();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, zoom]);

  const handleRunInBookSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const normQ = normalizeArabic(inBookQuery);
    if (!normQ) {
      setSearchMatches([]);
      return;
    }
    setSearchingBook(true);

    const indexedPages = pagesByBook.get(bookId)?.pages;
    const found: Array<{ pageNumber: number; snippet: string }> = [];

    if (pdfDoc) {
      const scanLimit = pdfDoc.numPages;
      for (let i = 1; i <= scanLimit; i++) {
        const cached = indexedPages?.find((p) => p.pageNumber === i);
        let rawText = cached?.text ?? '';
        let normText = cached?.normalizedText ?? '';

        if (!cached) {
          const p = await pdfDoc.getPage(i);
          const tc = await p.getTextContent();
          rawText = (tc.items as Array<{ str?: string }>).map((it) => it.str ?? '').join(' ');
          normText = normalizeArabic(rawText);
          p.cleanup();
        }

        if (normText.includes(normQ)) {
          const idx = normText.indexOf(normQ);
          const approxRatio = idx / Math.max(1, normText.length);
          const charStart = Math.max(0, Math.floor(approxRatio * rawText.length) - 45);
          found.push({
            pageNumber: i,
            snippet: rawText.slice(charStart, charStart + 160).trim() + '…',
          });
        }
        if (found.length >= 40) break;
      }
    }

    setSearchMatches(found);
    setSearchingBook(false);
  };

  const handleCaptureSelectionForHighlight = () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel) {
      setNoteQuote(sel);
      setActivePanel('notes');
    }
  };

  const handleChangeZoom = async (delta: number) => {
    const next = Math.max(0.7, Math.min(2.4, Number((zoom + delta).toFixed(2))));
    setZoom(next);
    await updateSettings({ readerZoom: next });
  };

  const handleCycleReaderTheme = async (mode: ReaderThemeMode) => {
    setReaderTheme(mode);
    await updateSettings({ readerTheme: mode });
  };

  const currentPageBookmarked = bookmarks.some((b) => b.pageNumber === currentPage);
  const currentPageNotes = notes.filter((n) => n.pageNumber === currentPage);

  const shellBg =
    readerTheme === 'night'
      ? 'bg-[#09110E] text-[#E6ECE9]'
      : readerTheme === 'sepia'
        ? 'bg-[#F4ECD8] text-[#2F261A]'
        : 'bg-[#F6F4EF] text-[#17231E]';

  const barBg =
    readerTheme === 'night'
      ? 'bg-[#0E1915] border-[#D8B25C]/15 text-[#E6ECE9]'
      : readerTheme === 'sepia'
        ? 'bg-[#ECE1C8] border-[#7A5C1E]/20 text-[#2F261A]'
        : 'bg-white border-[#0E4D3A]/12 text-[#17231E]';

  return (
    <div className={`flex min-h-screen flex-col ${shellBg}`}>
      {/* Top Reader Toolbar */}
      <header className={`sticky top-0 z-30 border-b px-3 py-2 ${barBg}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={goBack}
              aria-label="الرجوع إلى المكتبة"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-classical truncate text-sm font-bold sm:text-base">
                {book?.title || 'قارئ الكتب'}
              </h1>
              <p className="tabular-nums truncate text-[11px] opacity-75">
                صفحة {currentPage} من {totalPages}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {/* Search toggle */}
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'search' ? 'none' : 'search')}
              aria-label="بحث داخل الكتاب"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                activePanel === 'search' ? 'bg-[#0E4D3A] text-white' : 'hover:bg-black/5'
              }`}
            >
              <Search className="h-4.5 w-4.5" />
            </button>

            {/* Bookmark toggle */}
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'bookmarks' ? 'none' : 'bookmarks')}
              aria-label="العلامات المرجعية"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                activePanel === 'bookmarks'
                  ? 'bg-[#0E4D3A] text-white'
                  : currentPageBookmarked
                    ? 'text-[#B68A2D]'
                    : 'hover:bg-black/5'
              }`}
            >
              {currentPageBookmarked ? (
                <BookmarkCheck className="h-4.5 w-4.5" />
              ) : (
                <Bookmark className="h-4.5 w-4.5" />
              )}
            </button>

            {/* Notes & Highlights toggle */}
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'notes' ? 'none' : 'notes')}
              aria-label="الملاحظات والتظليل"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                activePanel === 'notes' ? 'bg-[#0E4D3A] text-white' : 'hover:bg-black/5'
              }`}
            >
              <StickyNote className="h-4.5 w-4.5" />
            </button>

            {/* TOC toggle */}
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'toc' ? 'none' : 'toc')}
              aria-label="فهرس الكتاب"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                activePanel === 'toc' ? 'bg-[#0E4D3A] text-white' : 'hover:bg-black/5'
              }`}
            >
              <List className="h-4.5 w-4.5" />
            </button>

            {/* Info toggle */}
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'info' ? 'none' : 'info')}
              aria-label="معلومات الكتاب"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                activePanel === 'info' ? 'bg-[#0E4D3A] text-white' : 'hover:bg-black/5'
              }`}
            >
              <Info className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Reader Area + Inline Side Panel (No Modals!) */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row">
        {/* Inline Tools Panel when active */}
        {activePanel !== 'none' && (
          <aside className={`w-full border-b p-4 lg:w-88 lg:shrink-0 lg:border-b-0 lg:border-l ${barBg}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-classical text-base font-bold">
                {activePanel === 'search' && 'البحث داخل نص الكتاب'}
                {activePanel === 'bookmarks' && 'العلامات المرجعية'}
                {activePanel === 'notes' && 'الملاحظات والتظليل'}
                {activePanel === 'toc' && 'فهرس الكتاب'}
                {activePanel === 'info' && 'بطاقة الكتاب'}
              </h2>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold hover:bg-black/5"
              >
                إخفاء
              </button>
            </div>

            {activePanel === 'search' && (
              <div className="space-y-3">
                <form onSubmit={handleRunInBookSearch} className="flex gap-2">
                  <input
                    type="search"
                    value={inBookQuery}
                    onChange={(e) => setInBookQuery(e.target.value)}
                    placeholder="ابحث داخل الكتاب..."
                    className="h-10 flex-1 rounded-xl border border-current/20 bg-transparent px-3 text-xs focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={searchingBook}
                    className="h-10 rounded-xl bg-[#0E4D3A] px-3.5 text-xs font-semibold text-white"
                  >
                    بحث
                  </button>
                </form>
                <div className="max-h-96 space-y-2 overflow-y-auto">
                  {searchingBook && <p className="text-xs opacity-75">جاري البحث في الصفحات...</p>}
                  {!searchingBook && searchMatches.length === 0 && inBookQuery.trim() && (
                    <p className="text-xs opacity-75">لم يتم العثور على نتائج مطابقة.</p>
                  )}
                  {searchMatches.map((m, idx) => (
                    <button
                      key={`${m.pageNumber}-${idx}`}
                      type="button"
                      onClick={() => setCurrentPage(m.pageNumber)}
                      className="block w-full rounded-xl border border-current/12 p-2.5 text-right text-xs transition-colors hover:bg-black/5"
                    >
                      <div className="tabular-nums font-bold text-[#0E4D3A] dark:text-[#D8B25C]">
                        صفحة {m.pageNumber}
                      </div>
                      <p className="mt-1 line-clamp-2 opacity-85">{m.snippet}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activePanel === 'bookmarks' && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await addBookmark(bookId, currentPage, bookmarkLabel);
                    setBookmarkLabel('');
                    await refreshAnnotations();
                  }}
                  className="space-y-2"
                >
                  <input
                    type="text"
                    value={bookmarkLabel}
                    onChange={(e) => setBookmarkLabel(e.target.value)}
                    placeholder={`عنوان العلامة (افتراضي: صفحة ${currentPage})`}
                    className="h-10 w-full rounded-xl border border-current/20 bg-transparent px-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="h-10 w-full rounded-xl bg-[#0E4D3A] text-xs font-semibold text-white"
                  >
                    حفظ علامة مرجعية للصفحة {currentPage}
                  </button>
                </form>

                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {bookmarks.length === 0 && (
                    <p className="text-xs opacity-75">لا توجد علامات مرجعية محفوظة لهذا الكتاب.</p>
                  )}
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-current/12 p-2.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setCurrentPage(bm.pageNumber)}
                        className="min-w-0 flex-1 text-right"
                      >
                        <div className="font-semibold truncate">{bm.label}</div>
                        <div className="tabular-nums text-[11px] opacity-70">
                          صفحة {bm.pageNumber}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteBookmark(bm.id);
                          await refreshAnnotations();
                        }}
                        aria-label="حذف العلامة"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activePanel === 'notes' && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!noteContent.trim() && !noteQuote.trim()) return;
                    await addNote(bookId, currentPage, noteContent, noteQuote, highlightColor);
                    setNoteContent('');
                    setNoteQuote('');
                    await refreshAnnotations();
                  }}
                  className="space-y-2.5"
                >
                  <input
                    type="text"
                    value={noteQuote}
                    onChange={(e) => setNoteQuote(e.target.value)}
                    placeholder="نص مقتبس أو مظلل (اختياري)"
                    className="h-10 w-full rounded-xl border border-current/20 bg-transparent px-3 text-xs"
                  />
                  <textarea
                    rows={3}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder={`أضف ملاحظة أو فائدة لصفحة ${currentPage}...`}
                    className="w-full rounded-xl border border-current/20 bg-transparent p-3 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span>لون التظليل:</span>
                      {(['gold', 'emerald', 'amber'] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setHighlightColor(c)}
                          className={`h-6 w-6 rounded-full border-2 ${
                            highlightColor === c ? 'border-current scale-110' : 'border-transparent'
                          } ${
                            c === 'gold'
                              ? 'bg-[#D8B25C]'
                              : c === 'emerald'
                                ? 'bg-[#2FA37C]'
                                : 'bg-[#D97706]'
                          }`}
                          aria-label={`لون ${c}`}
                        />
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="h-9 rounded-xl bg-[#0E4D3A] px-4 text-xs font-semibold text-white"
                    >
                      حفظ الفائدة
                    </button>
                  </div>
                </form>

                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {notes.length === 0 && (
                    <p className="text-xs opacity-75">لا توجد ملاحظات أو تظليلات محفوظة بعد.</p>
                  )}
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-current/12 p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setCurrentPage(n.pageNumber)}
                          className="tabular-nums font-bold text-[#0E4D3A] dark:text-[#D8B25C]"
                        >
                          صفحة {n.pageNumber}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteNote(n.id);
                            await refreshAnnotations();
                          }}
                          aria-label="حذف الملاحظة"
                          className="text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {n.quote && (
                        <p
                          className={`rounded-lg px-2 py-1 italic ${
                            n.highlightColor === 'emerald'
                              ? 'bg-[#2FA37C]/20'
                              : n.highlightColor === 'amber'
                                ? 'bg-amber-500/20'
                                : 'bg-[#D8B25C]/25'
                          }`}
                        >
                          «{n.quote}»
                        </p>
                      )}
                      {n.content && <p>{n.content}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activePanel === 'toc' && (
              <div className="max-h-96 space-y-1 overflow-y-auto">
                {book?.toc && book.toc.length > 0 ? (
                  book.toc.map((entry, idx) => (
                    <button
                      key={`${entry.title}-${idx}`}
                      type="button"
                      onClick={() => setCurrentPage(entry.pageNumber)}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-right text-xs hover:bg-black/5"
                    >
                      <span className="truncate">{entry.title}</span>
                      <span className="tabular-nums opacity-70">{entry.pageNumber}</span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs opacity-75">
                    لا يحتوي هذا الملف على فهرس علامات داخلي (Outline) مدمج.
                  </p>
                )}
              </div>
            )}

            {activePanel === 'info' && book && (
              <div className="space-y-3 text-xs">
                <div>
                  <span className="opacity-70">العنوان:</span>{' '}
                  <strong className="font-classical text-sm">{book.title}</strong>
                </div>
                <div>
                  <span className="opacity-70">المؤلف:</span> <strong>{book.author}</strong>
                </div>
                <div>
                  <span className="opacity-70">القسم الشرعي:</span>{' '}
                  <strong>{SHARIA_SCIENCE_MAP[book.primaryCategoryId]?.name}</strong>
                </div>
                <div className="tabular-nums">
                  <span className="opacity-70">الصفحات:</span> <strong>{totalPages}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo({ screen: 'book-detail', bookId: book.id })}
                  className="mt-2 w-full rounded-xl border border-current/20 py-2.5 text-center font-semibold hover:bg-black/5"
                >
                  فتح بطاقة تفاصيل الكتاب الكاملة
                </button>
              </div>
            )}
          </aside>
        )}

        {/* PDF Canvas Viewport */}
        <main className="flex flex-1 flex-col items-center overflow-auto px-3 py-5">
          {loadingPdf && (
            <div className="my-20 text-sm opacity-75">جاري فتح صفحات الكتاب...</div>
          )}

          {pdfError && (
            <div className="my-12 max-w-md rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm">
              {pdfError}
            </div>
          )}

          {!loadingPdf && !pdfError && (
            <div className="flex flex-col items-center gap-4">
              {/* Saved highlights/notes indicator on current page */}
              {currentPageNotes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActivePanel('notes')}
                  className="rounded-xl border border-[#D8B25C]/40 bg-[#D8B25C]/15 px-3.5 py-1.5 text-xs font-medium"
                >
                  توجد {currentPageNotes.length} ملاحظات/تظليلات محفوظة في هذه الصفحة
                </button>
              )}

              <div
                className={`overflow-hidden rounded-xl border border-black/10 shadow-md ${
                  readerTheme === 'night'
                    ? 'invert-[0.88] hue-rotate-180'
                    : readerTheme === 'sepia'
                      ? 'sepia-[0.28]'
                      : ''
                }`}
              >
                <canvas ref={canvasRef} className="block max-w-full" />
              </div>

              {/* Selectable extracted text strip for highlighting / copying on current page */}
              {currentPageText && (
                <details className={`w-full max-w-2xl rounded-2xl border p-3 text-xs ${barBg}`}>
                  <summary className="cursor-pointer font-semibold">
                    عرض النص المستخرج للصفحة {currentPage} (للنسخ والتظليل)
                  </summary>
                  <p className="font-classical mt-2.5 select-text leading-loose opacity-90">
                    {currentPageText}
                  </p>
                  <button
                    type="button"
                    onClick={handleCaptureSelectionForHighlight}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#0E4D3A] px-3 py-1.5 text-[11px] font-semibold text-white"
                  >
                    <Highlighter className="h-3.5 w-3.5" />
                    <span>تظليل النص المحدد وحفظه في الملاحظات</span>
                  </button>
                </details>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Bottom Reader Control Bar */}
      <footer className={`sticky bottom-0 z-30 border-t px-3 py-2 ${barBg}`}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          {/* Page navigation */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="الصفحة السابقة"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-current/15 disabled:opacity-35"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) {
                  setCurrentPage(Math.max(1, Math.min(parsed, totalPages)));
                }
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                aria-label="رقم الصفحة"
                className="tabular-nums h-10 w-14 rounded-xl border border-current/20 bg-transparent text-center text-xs font-bold"
              />
              <span className="tabular-nums text-xs opacity-75">/ {totalPages}</span>
            </form>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label="الصفحة التالية"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-current/15 disabled:opacity-35"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* Zoom & Reading Theme controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleChangeZoom(-0.15)}
              aria-label="تصغير"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-current/15"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="tabular-nums min-w-[42px] text-center text-xs font-medium">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleChangeZoom(0.15)}
              aria-label="تكبير"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-current/15"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <div className="mx-1 h-5 w-px bg-current/15" />

            <button
              type="button"
              onClick={() => handleCycleReaderTheme('day')}
              aria-label="وضع نهاري"
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                readerTheme === 'day' ? 'bg-[#0E4D3A] text-white' : 'opacity-70'
              }`}
            >
              <Sun className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleCycleReaderTheme('sepia')}
              aria-label="وضع ورق دافئ"
              className={`h-9 rounded-xl px-2.5 text-[11px] font-semibold ${
                readerTheme === 'sepia' ? 'bg-[#7A5C1E] text-white' : 'opacity-70'
              }`}
            >
              ورق
            </button>
            <button
              type="button"
              onClick={() => handleCycleReaderTheme('night')}
              aria-label="وضع القراءة الليلية"
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                readerTheme === 'night' ? 'bg-[#2FA37C] text-[#0A1310]' : 'opacity-70'
              }`}
            >
              <Moon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
