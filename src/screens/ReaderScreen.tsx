import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  List,
  Maximize2,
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
import { PDFJS_DOCUMENT_OPTIONS } from '../engine/pdfIndexer';
import type { BookNoteRecord, BookmarkRecord, ReaderThemeMode } from '../types/library';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

type ReaderPanel = 'none' | 'search' | 'bookmarks' | 'notes' | 'toc' | 'info';

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 3.5;

function clampZoom(val: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(val.toFixed(2))));
}

interface PdfPageSlotProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  baseWidth: number;
  baseHeight: number;
  scale: number;
  isVisible: boolean;
  readerTheme: ReaderThemeMode;
  hasNotes: boolean;
  onRegisterNode: (pageNumber: number, el: HTMLDivElement | null) => void;
}

const PdfPageSlot: React.FC<PdfPageSlotProps> = React.memo(
  ({
    pdfDoc,
    pageNumber,
    baseWidth,
    baseHeight,
    scale,
    isVisible,
    readerTheme,
    hasNotes,
    onRegisterNode,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
    const [dims, setDims] = useState<{ w: number; h: number }>({
      w: Math.max(200, Math.floor(baseWidth * scale)),
      h: Math.max(260, Math.floor(baseHeight * scale)),
    });

    useEffect(() => {
      setDims({
        w: Math.max(200, Math.floor(baseWidth * scale)),
        h: Math.max(260, Math.floor(baseHeight * scale)),
      });
    }, [baseWidth, baseHeight, scale]);

    useEffect(() => {
      if (!isVisible) {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }
        return;
      }

      let cancelled = false;

      async function render() {
        const canvas = canvasRef.current;
        if (!canvas) return;
        try {
          if (renderTaskRef.current) {
            renderTaskRef.current.cancel();
          }
          const page = await pdfDoc.getPage(pageNumber);
          if (cancelled) {
            page.cleanup();
            return;
          }

          const viewport = page.getViewport({ scale });
          const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
          const cssW = Math.floor(viewport.width);
          const cssH = Math.floor(viewport.height);

          setDims((prev) => (prev.w === cssW && prev.h === cssH ? prev : { w: cssW, h: cssH }));

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${cssW}px`;
          canvas.style.height = `${cssH}px`;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            page.cleanup();
            return;
          }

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
          page.cleanup();
        } catch {
          // Cancelled or rapidly zoomed
        }
      }

      render();
      return () => {
        cancelled = true;
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }
      };
    }, [pdfDoc, pageNumber, scale, isVisible]);

    const themeFilterClass =
      readerTheme === 'night'
        ? 'invert-[0.88] hue-rotate-180'
        : readerTheme === 'sepia'
          ? 'sepia-[0.26] brightness-[0.97]'
          : '';

    return (
      <div
        ref={(el) => onRegisterNode(pageNumber, el)}
        data-page={pageNumber}
        style={{ width: `${dims.w}px`, height: `${dims.h}px` }}
        className={`relative shrink-0 overflow-hidden rounded-lg border border-black/10 bg-white shadow-md ${themeFilterClass}`}
      >
        {isVisible ? (
          <canvas ref={canvasRef} className="block" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-white text-xs text-neutral-400 tabular-nums">
            صفحة {pageNumber}
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white tabular-nums">
          {pageNumber}
          {hasNotes ? ' · ملاحظة' : ''}
        </div>
      </div>
    );
  }
);

PdfPageSlot.displayName = 'PdfPageSlot';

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
  const [basePageSize, setBasePageSize] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });
  const [containerWidth, setContainerWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 390
  );

  const initialTargetPageRef = useRef<number>(
    (() => {
      const pendingJump = sessionStorage.getItem(`islamic_lib_jump_${bookId}`);
      if (pendingJump) {
        sessionStorage.removeItem(`islamic_lib_jump_${bookId}`);
        const parsed = parseInt(pendingJump, 10);
        if (!Number.isNaN(parsed) && parsed >= 1) return parsed;
      }
      return book?.lastReadPage && book.lastReadPage >= 1 ? book.lastReadPage : 1;
    })()
  );

  const [currentPage, setCurrentPage] = useState<number>(initialTargetPageRef.current);
  const [visiblePages, setVisiblePages] = useState<Set<number>>(
    () => new Set([initialTargetPageRef.current])
  );

  const [zoom, setZoom] = useState<number>(() => {
    const z = settings.readerZoom;
    if (!z || z > 2.2) return 1.0;
    return clampZoom(z === 1.15 ? 1.0 : z);
  });
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const [livePinchZoom, setLivePinchZoom] = useState<number | null>(null);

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

  const viewportRef = useRef<HTMLDivElement>(null);
  const pagesWrapperRef = useRef<HTMLDivElement>(null);
  const pageNodesRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const didInitialScrollRef = useRef(false);

  // Pinch & double-tap gesture state refs
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    lastFactor: number;
    midX: number;
    midY: number;
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  // Fit-to-width scale calculation
  const targetFitWidth = Math.max(260, Math.min(containerWidth - 16, 900));
  const fitScale = targetFitWidth / Math.max(1, basePageSize.width);
  const effectiveRenderScale = fitScale * zoom;

  // Measure viewport width dynamically
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activePanel]);

  // Load PDF document
  useEffect(() => {
    let active = true;
    let currentTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    didInitialScrollRef.current = false;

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
          ...PDFJS_DOCUMENT_OPTIONS,
        });
        currentTask = task;
        const loadedDoc = await task.promise;
        if (!active) {
          await task.destroy();
          return;
        }

        const firstPage = await loadedDoc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        firstPage.cleanup();

        if (!active) {
          await task.destroy();
          return;
        }

        setBasePageSize({
          width: Math.max(100, vp.width),
          height: Math.max(100, vp.height),
        });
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

  const refreshAnnotations = useCallback(async () => {
    const [bms, nts] = await Promise.all([getBookmarks(bookId), getNotes(bookId)]);
    setBookmarks(bms.sort((a, b) => a.pageNumber - b.pageNumber));
    setNotes(nts.sort((a, b) => b.createdAt - a.createdAt));
  }, [bookId, getBookmarks, getNotes]);

  useEffect(() => {
    refreshAnnotations();
  }, [refreshAnnotations]);

  // Persist reading position smoothly (debounced)
  useEffect(() => {
    setPageInput(String(currentPage));
    const t = setTimeout(() => {
      updateReadingPosition(bookId, currentPage);
    }, 350);
    return () => clearTimeout(t);
  }, [bookId, currentPage, updateReadingPosition]);

  const registerPageNode = useCallback((pageNumber: number, el: HTMLDivElement | null) => {
    if (el) {
      pageNodesRef.current.set(pageNumber, el);
    } else {
      pageNodesRef.current.delete(pageNumber);
    }
  }, []);

  const scrollToPage = useCallback(
    (target: number) => {
      const clamped = Math.max(1, Math.min(target, totalPages));
      setCurrentPage(clamped);
      setVisiblePages((prev) => {
        const next = new Set(prev);
        for (let p = Math.max(1, clamped - 2); p <= Math.min(totalPages, clamped + 2); p++) {
          next.add(p);
        }
        return next;
      });
      requestAnimationFrame(() => {
        const node = pageNodesRef.current.get(clamped);
        if (node) {
          node.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      });
    },
    [totalPages]
  );

  // Initial scroll to saved lastReadPage / TOC jump once PDF pages mount
  useEffect(() => {
    if (!loadingPdf && pdfDoc && !didInitialScrollRef.current) {
      didInitialScrollRef.current = true;
      const target = Math.max(1, Math.min(initialTargetPageRef.current, totalPages));
      if (target > 1) {
        requestAnimationFrame(() => scrollToPage(target));
      }
    }
  }, [loadingPdf, pdfDoc, totalPages, scrollToPage]);

  // IntersectionObserver for lazy virtualization + active page tracking
  useEffect(() => {
    const root = viewportRef.current;
    if (!root || !pdfDoc || loadingPdf) return;

    const io = new IntersectionObserver(
      (entries) => {
        setVisiblePages((prev) => {
          const next = new Set(prev);
          let changed = false;
          for (const entry of entries) {
            const pNum = Number((entry.target as HTMLElement).dataset.page);
            if (!pNum) continue;
            if (entry.isIntersecting) {
              for (let p = Math.max(1, pNum - 1); p <= Math.min(totalPages, pNum + 1); p++) {
                if (!next.has(p)) {
                  next.add(p);
                  changed = true;
                }
              }
            }
          }
          // Cap offscreen canvases to keep mobile memory light
          if (next.size > 14) {
            for (const p of Array.from(next)) {
              if (Math.abs(p - currentPage) > 4) {
                next.delete(p);
                changed = true;
              }
            }
          }
          return changed ? next : prev;
        });
      },
      { root, rootMargin: '850px 0px', threshold: 0.01 }
    );

    pageNodesRef.current.forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, [pdfDoc, loadingPdf, totalPages, currentPage]);

  // Track center-most visible page while scrolling
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !pdfDoc) return;

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const vpRect = vp.getBoundingClientRect();
        const centerY = vpRect.top + vpRect.height * 0.42;
        let bestPage = currentPage;
        let bestDist = Infinity;

        pageNodesRef.current.forEach((node, pNum) => {
          const r = node.getBoundingClientRect();
          const mid = (r.top + r.bottom) / 2;
          const dist = Math.abs(mid - centerY);
          if (dist < bestDist) {
            bestDist = dist;
            bestPage = pNum;
          }
        });

        if (bestPage !== currentPage) {
          setCurrentPage(bestPage);
        }
      });
    };

    vp.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      vp.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [pdfDoc, currentPage]);

  const applyZoomWithFocalPoint = useCallback(
    async (nextZoomRaw: number, focalClientX?: number, focalClientY?: number) => {
      const nextZoom = clampZoom(nextZoomRaw);
      const prevZoom = zoomRef.current;
      const vp = viewportRef.current;

      if (vp && focalClientX !== undefined && focalClientY !== undefined) {
        const rect = vp.getBoundingClientRect();
        const offsetX = focalClientX - rect.left;
        const offsetY = focalClientY - rect.top;
        const contentX = vp.scrollLeft + offsetX;
        const contentY = vp.scrollTop + offsetY;
        const ratio = nextZoom / prevZoom;

        setZoom(nextZoom);
        requestAnimationFrame(() => {
          vp.scrollLeft = Math.max(0, contentX * ratio - offsetX);
          vp.scrollTop = Math.max(0, contentY * ratio - offsetY);
        });
      } else {
        setZoom(nextZoom);
      }

      await updateSettings({ readerZoom: nextZoom });
    },
    [updateSettings]
  );

  // Two-finger pinch-to-zoom, double-tap zoom, and desktop Ctrl+Wheel zoom
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        pinchRef.current = {
          startDist: Math.max(10, getTouchDist(t1, t2)),
          startZoom: zoomRef.current,
          lastFactor: 1,
          midX: (t1.clientX + t2.clientX) / 2,
          midY: (t1.clientY + t2.clientY) / 2,
        };
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        const now = Date.now();
        const prevTap = lastTapRef.current;
        if (
          prevTap &&
          now - prevTap.time < 280 &&
          Math.hypot(t.clientX - prevTap.x, t.clientY - prevTap.y) < 36
        ) {
          lastTapRef.current = null;
          const targetZoom = zoomRef.current > 1.25 ? 1.0 : 1.85;
          applyZoomWithFocalPoint(targetZoom, t.clientX, t.clientY);
        } else {
          lastTapRef.current = { time: now, x: t.clientX, y: t.clientY };
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.max(10, getTouchDist(t1, t2));
        const rawFactor = dist / pinchRef.current.startDist;
        const clampedZoom = clampZoom(pinchRef.current.startZoom * rawFactor);
        const visualScale = clampedZoom / pinchRef.current.startZoom;

        pinchRef.current.lastFactor = visualScale;
        pinchRef.current.midX = (t1.clientX + t2.clientX) / 2;
        pinchRef.current.midY = (t1.clientY + t2.clientY) / 2;

        if (pagesWrapperRef.current) {
          pagesWrapperRef.current.style.transformOrigin = 'top center';
          pagesWrapperRef.current.style.transform = `scale(${visualScale})`;
        }
        setLivePinchZoom(clampedZoom);
      }
    };

    const handleTouchEndOrCancel = (e: TouchEvent) => {
      if (pinchRef.current && e.touches.length < 2) {
        const { startZoom, lastFactor, midX, midY } = pinchRef.current;
        pinchRef.current = null;
        if (pagesWrapperRef.current) {
          pagesWrapperRef.current.style.transform = '';
        }
        setLivePinchZoom(null);
        const finalZoom = clampZoom(startZoom * lastFactor);
        if (Math.abs(finalZoom - startZoom) > 0.02) {
          applyZoomWithFocalPoint(finalZoom, midX, midY);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.14 : -0.14;
        applyZoomWithFocalPoint(zoomRef.current + delta, e.clientX, e.clientY);
      }
    };

    vp.addEventListener('touchstart', handleTouchStart, { passive: true });
    vp.addEventListener('touchmove', handleTouchMove, { passive: false });
    vp.addEventListener('touchend', handleTouchEndOrCancel, { passive: true });
    vp.addEventListener('touchcancel', handleTouchEndOrCancel, { passive: true });
    vp.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      vp.removeEventListener('touchstart', handleTouchStart);
      vp.removeEventListener('touchmove', handleTouchMove);
      vp.removeEventListener('touchend', handleTouchEndOrCancel);
      vp.removeEventListener('touchcancel', handleTouchEndOrCancel);
      vp.removeEventListener('wheel', handleWheel);
    };
  }, [applyZoomWithFocalPoint]);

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

  const handleCycleReaderTheme = async (mode: ReaderThemeMode) => {
    setReaderTheme(mode);
    await updateSettings({ readerTheme: mode });
  };

  const currentPageBookmarked = bookmarks.some((b) => b.pageNumber === currentPage);
  const notesPageSet = new Set(notes.map((n) => n.pageNumber));
  const displayedZoomPct = Math.round((livePinchZoom ?? zoom) * 100);

  const shellBg =
    readerTheme === 'night'
      ? 'bg-[#09110E] text-[#E6ECE9]'
      : readerTheme === 'sepia'
        ? 'bg-[#EAE0C8] text-[#2F261A]'
        : 'bg-[#E8E4DA] text-[#17231E]';

  const barBg =
    readerTheme === 'night'
      ? 'bg-[#0E1915] border-[#D8B25C]/15 text-[#E6ECE9]'
      : readerTheme === 'sepia'
        ? 'bg-[#ECE1C8] border-[#7A5C1E]/20 text-[#2F261A]'
        : 'bg-white border-[#0E4D3A]/12 text-[#17231E]';

  return (
    <div className={`flex h-screen flex-col overflow-hidden ${shellBg}`}>
      {/* Top Reader Toolbar */}
      <header className={`z-30 shrink-0 border-b px-3 py-2 ${barBg}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={goBack}
              aria-label="الرجوع إلى المكتبة"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-classical truncate text-sm font-bold sm:text-base">
                {book?.title || 'قارئ PDF'}
              </h1>
              <p className="tabular-nums truncate text-[11px] opacity-75">
                صفحة {currentPage} من {totalPages}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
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

            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'notes' ? 'none' : 'notes')}
              aria-label="الملاحظات"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                activePanel === 'notes' ? 'bg-[#0E4D3A] text-white' : 'hover:bg-black/5'
              }`}
            >
              <StickyNote className="h-4.5 w-4.5" />
            </button>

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

      {/* Main Reader Area + Inline Side Panel */}
      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col lg:flex-row">
        {activePanel !== 'none' && (
          <aside
            className={`max-h-[42vh] w-full overflow-y-auto border-b p-4 lg:max-h-none lg:w-88 lg:shrink-0 lg:border-b-0 lg:border-l ${barBg}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-classical text-base font-bold">
                {activePanel === 'search' && 'البحث داخل صفحات الكتاب'}
                {activePanel === 'bookmarks' && 'العلامات المرجعية'}
                {activePanel === 'notes' && 'الملاحظات والفوائد'}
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
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {searchingBook && <p className="text-xs opacity-75">جاري البحث في الصفحات...</p>}
                  {!searchingBook && searchMatches.length === 0 && inBookQuery.trim() && (
                    <p className="text-xs opacity-75">لم يتم العثور على نتائج مطابقة.</p>
                  )}
                  {searchMatches.map((m, idx) => (
                    <button
                      key={`${m.pageNumber}-${idx}`}
                      type="button"
                      onClick={() => scrollToPage(m.pageNumber)}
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

                <div className="max-h-64 space-y-2 overflow-y-auto">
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
                        onClick={() => scrollToPage(bm.pageNumber)}
                        className="min-w-0 flex-1 text-right"
                      >
                        <div className="truncate font-semibold">{bm.label}</div>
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
                    placeholder="عبارة مرجعية (اختياري)"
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
                      <span>اللون:</span>
                      {(['gold', 'emerald', 'amber'] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setHighlightColor(c)}
                          className={`h-6 w-6 rounded-full border-2 ${
                            highlightColor === c ? 'scale-110 border-current' : 'border-transparent'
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

                <div className="max-h-60 space-y-2 overflow-y-auto">
                  {notes.length === 0 && (
                    <p className="text-xs opacity-75">لا توجد ملاحظات محفوظة بعد.</p>
                  )}
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className="space-y-1.5 rounded-xl border border-current/12 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => scrollToPage(n.pageNumber)}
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
                      {n.quote && <p className="rounded-lg bg-[#D8B25C]/20 px-2 py-1">«{n.quote}»</p>}
                      {n.content && <p>{n.content}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activePanel === 'toc' && (
              <div className="max-h-80 space-y-1 overflow-y-auto">
                {book?.toc && book.toc.length > 0 ? (
                  book.toc.map((entry, idx) => (
                    <button
                      key={`${entry.title}-${idx}`}
                      type="button"
                      onClick={() => scrollToPage(entry.pageNumber)}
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

        {/* Real Continuous Multi-Page PDF Scroll & Pinch-to-Zoom Viewport */}
        <main
          ref={viewportRef}
          dir="ltr"
          style={{ touchAction: 'pan-x pan-y' }}
          className="relative flex-1 overflow-auto px-2 py-4"
        >
          {loadingPdf && (
            <div dir="rtl" className="my-24 text-center text-sm opacity-75">
              جاري فتح ملف PDF...
            </div>
          )}

          {pdfError && (
            <div
              dir="rtl"
              className="mx-auto my-12 max-w-md rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm"
            >
              {pdfError}
            </div>
          )}

          {!loadingPdf && !pdfError && pdfDoc && (
            <div
              ref={pagesWrapperRef}
              className="mx-auto flex w-max min-w-full flex-col items-center gap-3 pb-6"
            >
              {Array.from({ length: totalPages }, (_, idx) => {
                const pageNum = idx + 1;
                return (
                  <PdfPageSlot
                    key={pageNum}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    baseWidth={basePageSize.width}
                    baseHeight={basePageSize.height}
                    scale={effectiveRenderScale}
                    isVisible={visiblePages.has(pageNum)}
                    readerTheme={readerTheme}
                    hasNotes={notesPageSet.has(pageNum)}
                    onRegisterNode={registerPageNode}
                  />
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Bottom Reader Control Bar */}
      <footer className={`z-30 shrink-0 border-t px-3 py-2 ${barBg}`}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          {/* Page navigation */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => scrollToPage(currentPage - 1)}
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
                  scrollToPage(parsed);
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
              onClick={() => scrollToPage(currentPage + 1)}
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
              onClick={() => applyZoomWithFocalPoint(zoom - 0.2)}
              aria-label="تصغير"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-current/15"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => applyZoomWithFocalPoint(1.0)}
              title="ملاءمة عرض الشاشة"
              aria-label="ملاءمة عرض الشاشة"
              className="tabular-nums flex h-10 min-w-[54px] items-center justify-center gap-1 rounded-xl border border-current/15 px-2 text-xs font-semibold"
            >
              <span>{displayedZoomPct}%</span>
              <Maximize2 className="h-3 w-3 opacity-65" />
            </button>
            <button
              type="button"
              onClick={() => applyZoomWithFocalPoint(zoom + 0.2)}
              aria-label="تكبير"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-current/15"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <div className="mx-0.5 h-5 w-px bg-current/15" />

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
