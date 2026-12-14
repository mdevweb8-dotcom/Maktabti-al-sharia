import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_USER_SETTINGS, libraryDb } from '../db/libraryDb';
import {
  pickDirectoryWithSAF,
  scanDirectoryRecursively,
  verifyDirectoryPermission,
} from '../engine/fileAccess';
import { base64ToArrayBuffer, getNativeLibraryPlugin } from '../native/androidBridge';
import { computeSha256, extractAndIndexPdf } from '../engine/pdfIndexer';
import {
  generateCorruptedPdfBuffer,
  generateImageOnlyPdfBuffer,
  generateRealArabicPdfBuffer,
  SAMPLE_ISLAMIC_BOOKS,
} from '../engine/samplePdfGenerator';
import { applyManualClassification, classifyBookContent } from '../engine/shariaClassifier';
import {
  DEFAULT_AI_PROVIDERS,
  checkAiServerHealth,
  ensureAiProvidersSeeded,
  setActiveAiProvider,
  toggleProviderOfflinePreference as updateProviderOfflinePref,
  type ServerHealthStatus,
} from '../modules/aiProviderManager';
import { runAgentOrchestratorTurn } from '../modules/aiAgentOrchestrator';
import { ensureBrowserBookmarksSeeded } from '../modules/browserAutomationEngine';
import { executePdfDownload } from '../modules/downloadManager';
import {
  DEFAULT_SECURITY_POLICY,
  getSecurityPolicy,
  logOperation,
  saveSecurityPolicy,
} from '../modules/securityManager';
import {
  dispatchNotification,
  requestNotificationPermissionIfNeeded,
} from '../modules/notificationManager';
import {
  createScheduledTaskRecord,
  ensureScheduledTasksSeeded,
  executeScheduledTaskNow,
  syncTaskWithNativeWorkManager,
} from '../modules/taskScheduler';
import type {
  ActiveDownloadNotification,
  AiChatMessage,
  AiProviderConfig,
  ApiUsageRecord,
  BookNoteRecord,
  BookmarkRecord,
  BookPagesRecord,
  BookRecord,
  BrowserBookmark,
  DownloadItemRecord,
  FolderSource,
  IndexingProgressState,
  OperationLogRecord,
  ScanDiffReport,
  ScheduledTaskKind,
  ScheduledTaskRecord,
  ScreenId,
  SecurityPolicyConfig,
  ShariaCategoryId,
  TaskExecutionLog,
  ThemeMode,
  UserSettings,
} from '../types/library';

interface NavigationEntry {
  screen: ScreenId;
  scienceId?: ShariaCategoryId;
  bookId?: string;
}

interface LibraryContextValue {
  // Navigation
  currentNav: NavigationEntry;
  canGoBack: boolean;
  navigateTo: (entry: NavigationEntry) => void;
  goBack: () => void;

  // Data
  books: BookRecord[];
  pagesByBook: Map<string, BookPagesRecord>;
  sources: FolderSource[];
  settings: UserSettings;
  isInitialized: boolean;

  // Indexing state
  indexing: IndexingProgressState;

  // Theme & Settings
  setTheme: (theme: ThemeMode) => Promise<void>;
  updateSettings: (partial: Partial<UserSettings>) => Promise<void>;

  // Sources & Importing
  scanFullDeviceStorage: (options?: { navigateOnStart?: boolean }) => Promise<{
    added: number;
    needsFallbackInput?: boolean;
    maktabFolderDetected?: boolean;
    maktabPdfCount?: number;
    report?: ScanDiffReport;
    error?: string;
  }>;
  addFolderWithPicker: () => Promise<{ added: number; needsFallbackInput?: boolean; error?: string }>;
  importFileList: (files: FileList | File[], sourceName?: string) => Promise<{ added: number }>;
  rescanAllSources: () => Promise<ScanDiffReport>;
  removeSource: (sourceId: string) => Promise<void>;
  installSampleArabicLibrary: () => Promise<{ added: number }>;

  // Book actions
  getBookPdfBuffer: (bookId: string) => Promise<ArrayBuffer | null>;
  toggleFavorite: (bookId: string) => Promise<void>;
  updateReadingPosition: (bookId: string, pageNumber: number) => Promise<void>;
  reclassifyBookManually: (
    bookId: string,
    primaryCategoryId: ShariaCategoryId,
    subCategoryIds: ShariaCategoryId[]
  ) => Promise<void>;
  reanalyzeBook: (bookId: string) => Promise<void>;
  toggleExcludeBook: (bookId: string, excluded: boolean) => Promise<void>;
  deleteBookRecord: (bookId: string) => Promise<void>;

  // Bookmarks & Notes
  getBookmarks: (bookId: string) => Promise<BookmarkRecord[]>;
  addBookmark: (bookId: string, pageNumber: number, label: string) => Promise<void>;
  deleteBookmark: (id: string) => Promise<void>;
  getNotes: (bookId: string) => Promise<BookNoteRecord[]>;
  addNote: (
    bookId: string,
    pageNumber: number,
    content: string,
    quote?: string,
    highlightColor?: BookNoteRecord['highlightColor']
  ) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;

  // AI, Online Search, Browser, Downloads, Tasks, Security & Logs
  downloads: DownloadItemRecord[];
  downloadNotification: ActiveDownloadNotification | null;
  dismissDownloadNotification: () => void;
  startPdfDownload: (url: string, title: string, sourceName?: string) => Promise<DownloadItemRecord>;
  cancelPdfDownload: (id: string) => Promise<void>;
  retryPdfDownload: (id: string) => Promise<void>;
  removePdfDownload: (id: string) => Promise<void>;

  scheduledTasks: ScheduledTaskRecord[];
  taskLogs: TaskExecutionLog[];
  createScheduledTask: (title: string, kind: ScheduledTaskKind, intervalHours: number) => Promise<void>;
  toggleScheduledTask: (taskId: string) => Promise<void>;
  runScheduledTaskNow: (taskId: string) => Promise<void>;
  deleteScheduledTask: (taskId: string) => Promise<void>;
  clearTaskLogs: () => Promise<void>;

  aiProviders: AiProviderConfig[];
  activeAiProvider: AiProviderConfig;
  selectAiProvider: (providerId: string) => Promise<void>;
  toggleProviderOfflinePreference: (providerId: string, preferOfflineFirst: boolean) => Promise<void>;
  serverHealth: ServerHealthStatus;
  refreshServerHealth: () => Promise<ServerHealthStatus>;

  apiUsage: ApiUsageRecord[];
  clearApiUsage: () => Promise<void>;

  operationLogs: OperationLogRecord[];
  refreshOperationLogs: () => Promise<void>;
  clearOperationLogs: () => Promise<void>;

  securityPolicy: SecurityPolicyConfig;
  updateSecurityPolicy: (partial: Partial<SecurityPolicyConfig>) => Promise<void>;

  aiMessages: AiChatMessage[];
  isAiThinking: boolean;
  sendAiMessage: (text: string) => Promise<void>;
  clearAiChat: () => Promise<void>;

  browserBookmarks: BrowserBookmark[];
  addBrowserBookmark: (title: string, url: string, description: string) => Promise<void>;
  deleteBrowserBookmark: (id: string) => Promise<void>;
  pendingBrowserUrl: string;
  setPendingBrowserUrl: (url: string) => void;
  pendingOnlineQuery: string;
  setPendingOnlineQuery: (q: string) => void;

  // Diagnostics
  resetLibrary: () => Promise<void>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [pagesByBook, setPagesByBook] = useState<Map<string, BookPagesRecord>>(new Map());
  const [sources, setSources] = useState<FolderSource[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);

  const [navHistory, setNavHistory] = useState<NavigationEntry[]>([{ screen: 'splash' }]);
  const currentNav = navHistory[navHistory.length - 1];

  const [indexing, setIndexing] = useState<IndexingProgressState>({
    isRunning: false,
    totalDiscovered: 0,
    analyzedCount: 0,
    remainingCount: 0,
    currentFileName: '',
    startedAt: 0,
    lastReport: null,
  });

  const [downloads, setDownloads] = useState<DownloadItemRecord[]>([]);
  const [downloadNotification, setDownloadNotification] =
    useState<ActiveDownloadNotification | null>(null);
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTaskRecord[]>([]);
  const [taskLogs, setTaskLogs] = useState<TaskExecutionLog[]>([]);
  const [aiProviders, setAiProviders] = useState<AiProviderConfig[]>(DEFAULT_AI_PROVIDERS);
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus>({
    reachable: false,
    hasGeminiKey: false,
    defaultModel: 'gemini-4-hydrogen',
    supportedModels: [],
    checkedAt: 0,
  });
  const [apiUsage, setApiUsage] = useState<ApiUsageRecord[]>([]);
  const [operationLogs, setOperationLogs] = useState<OperationLogRecord[]>([]);
  const [securityPolicy, setSecurityPolicy] = useState<SecurityPolicyConfig>(DEFAULT_SECURITY_POLICY);
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [browserBookmarks, setBrowserBookmarks] = useState<BrowserBookmark[]>([]);
  const [pendingBrowserUrl, setPendingBrowserUrl] = useState(
    'https://archive.org/details/islamic_books'
  );
  const [pendingOnlineQuery, setPendingOnlineQuery] = useState('');

  const downloadControllersRef = useRef<Map<string, AbortController>>(new Map());
  const booksRef = useRef<BookRecord[]>([]);
  booksRef.current = books;
  const pagesRef = useRef<Map<string, BookPagesRecord>>(new Map());
  pagesRef.current = pagesByBook;
  const settingsRef = useRef<UserSettings>(settings);
  settingsRef.current = settings;
  const securityPolicyRef = useRef<SecurityPolicyConfig>(securityPolicy);
  securityPolicyRef.current = securityPolicy;
  const aiMessagesRef = useRef<AiChatMessage[]>(aiMessages);
  aiMessagesRef.current = aiMessages;
  const aiProvidersRef = useRef<AiProviderConfig[]>(aiProviders);
  aiProvidersRef.current = aiProviders;

  // Apply theme class cleanly to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const navigateTo = useCallback((entry: NavigationEntry) => {
    setNavHistory((prev) => {
      const top = prev[prev.length - 1];
      if (
        top.screen === entry.screen &&
        top.scienceId === entry.scienceId &&
        top.bookId === entry.bookId
      ) {
        return prev;
      }
      return [...prev.slice(-24), entry];
    });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const goBack = useCallback(() => {
    setNavHistory((prev) => {
      if (prev.length <= 1) return [{ screen: 'home' }];
      return prev.slice(0, -1);
    });
  }, []);

  const refreshFromDb = useCallback(async () => {
    const [
      allBooks,
      allPages,
      allSources,
      userSettings,
      lastReport,
      allDownloads,
      seededTasks,
      allTaskLogs,
      seededProviders,
      allUsage,
      allOpLogs,
      policy,
      allMsgs,
      seededBookmarks,
    ] = await Promise.all([
      libraryDb.getAllBooks(),
      libraryDb.getAllBookPages(),
      libraryDb.getAllFolderSources(),
      libraryDb.getSettings(),
      libraryDb.getLastScanReport(),
      libraryDb.getAllDownloads(),
      ensureScheduledTasksSeeded(),
      libraryDb.getAllTaskLogs(),
      ensureAiProvidersSeeded(),
      libraryDb.getAllApiUsage(),
      libraryDb.getAllOperationLogs(),
      getSecurityPolicy(),
      libraryDb.getAllAiMessages(),
      ensureBrowserBookmarksSeeded(),
    ]);

    const pageMap = new Map<string, BookPagesRecord>();
    for (const p of allPages) {
      pageMap.set(p.bookId, p);
    }

    setBooks(allBooks);
    setPagesByBook(pageMap);
    setSources(allSources);
    setSettings(userSettings);
    setIndexing((prev) => ({ ...prev, lastReport }));
    setDownloads(allDownloads);
    setScheduledTasks(seededTasks);
    setTaskLogs(allTaskLogs);
    setAiProviders(seededProviders);
    setApiUsage(allUsage);
    setOperationLogs(allOpLogs);
    setSecurityPolicy(policy);
    setAiMessages(allMsgs);
    setBrowserBookmarks(seededBookmarks);

    const nativePlugin = getNativeLibraryPlugin();
    if (nativePlugin && allBooks.length > 0) {
      for (const b of allBooks.slice(0, 60)) {
        nativePlugin
          .syncBookToSqlite({
            id: b.id,
            title: b.title,
            author: b.author,
            categoryId: b.primaryCategoryId,
            pageCount: b.pageCount,
            fileSize: b.fileSize,
            fileName: b.fileName,
            relativePath: b.relativePath,
            sha256: b.sha256,
          })
          .catch(() => undefined);
      }
    }

    return { allBooks, allSources, userSettings };
  }, []);

  const processSharedInbox = useCallback(async (existingBooks: BookRecord[]) => {
    const sharedItems = await libraryDb.getSharedInboxItems();
    if (sharedItems.length === 0) return 0;

    let added = 0;
    const shareSourceId = 'source-share-target';
    const existingSources = await libraryDb.getAllFolderSources();
    if (!existingSources.some((s) => s.id === shareSourceId)) {
      await libraryDb.saveFolderSource({
        id: shareSourceId,
        name: 'ملفات مستلمة عبر المشاركة',
        kind: 'share-target',
        addedAt: Date.now(),
        lastScannedAt: Date.now(),
        fileCount: 0,
        status: 'active',
      });
    }

    const knownSha = new Map<string, string>();
    for (const b of existingBooks) {
      if (b.sha256) knownSha.set(b.sha256, b.id);
    }

    for (const item of sharedItems) {
      const bookId = `book-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const { book, pages } = await extractAndIndexPdf({
        id: bookId,
        buffer: item.buffer,
        fileName: item.name,
        relativePath: `shared/${item.name}`,
        fileSize: item.size,
        lastModified: item.receivedAt,
        sourceId: shareSourceId,
        sourceType: 'shared-inbox',
        confidenceThreshold: settingsRef.current.customConfidenceThreshold,
      });

      const dupId = knownSha.get(book.sha256);
      if (dupId) {
        book.duplicateOfId = dupId;
      } else {
        knownSha.set(book.sha256, book.id);
      }

      await libraryDb.saveBook(book);
      await libraryDb.saveBookPages({ bookId: book.id, pages });
      await libraryDb.savePdfBlob(book.id, item.buffer);
      await libraryDb.clearSharedInboxItem(item.id);
      added++;
    }

    await refreshFromDb();
    return added;
  }, [refreshFromDb]);

  const importNativeSharedItems = useCallback(
    async (items: Array<{ uri: string; name: string; size: number }>) => {
      const nativePlugin = getNativeLibraryPlugin();
      if (!nativePlugin || items.length === 0) return 0;

      const shareSourceId = 'source-share-target';
      const existingSources = await libraryDb.getAllFolderSources();
      if (!existingSources.some((s) => s.id === shareSourceId)) {
        await libraryDb.saveFolderSource({
          id: shareSourceId,
          name: 'ملفات مستلمة عبر المشاركة',
          kind: 'share-target',
          addedAt: Date.now(),
          lastScannedAt: Date.now(),
          fileCount: 0,
          status: 'active',
        });
      }

      const knownSha = new Map<string, string>();
      for (const b of booksRef.current) {
        if (b.sha256) knownSha.set(b.sha256, b.id);
      }

      let added = 0;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        try {
          const data = await nativePlugin.readPdfBase64({ uri: item.uri });
          const buffer = base64ToArrayBuffer(data.base64);
          const bookId = `book-shared-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
          const fileName = item.name?.toLowerCase().endsWith('.pdf')
            ? item.name
            : `${item.name || 'shared_book'}.pdf`;

          const { book, pages } = await extractAndIndexPdf({
            id: bookId,
            buffer,
            fileName,
            relativePath: `shared/${fileName}`,
            fileSize: item.size || data.size || buffer.byteLength,
            lastModified: Date.now(),
            sourceId: shareSourceId,
            sourceType: 'shared-inbox',
            confidenceThreshold: settingsRef.current.customConfidenceThreshold,
          });

          const dupId = knownSha.get(book.sha256);
          if (dupId) {
            book.duplicateOfId = dupId;
          } else {
            knownSha.set(book.sha256, book.id);
          }

          await libraryDb.saveBook(book);
          await libraryDb.saveBookPages({ bookId: book.id, pages });
          await libraryDb.savePdfBlob(book.id, buffer);
          added++;
        } catch {
          // Ignore unreadable shared URI
        }
      }

      if (added > 0) {
        await libraryDb.saveSettings({ ...settingsRef.current, hasCompletedOnboarding: true });
        await refreshFromDb();
      }
      return added;
    },
    [refreshFromDb]
  );

  // Initial startup load + Web File Handling + Share Target + Android Shared Intents check
  useEffect(() => {
    let cancelled = false;
    let removeShareListener: (() => Promise<void>) | undefined;

    async function init() {
      // Purge stale Service Worker caches & register updated SW
      if ('caches' in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((k) => k === 'islamic-library-v1' || k === 'islamic-library-v2')
                .map((k) => caches.delete(k))
            )
          )
          .catch(() => undefined);
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => reg.update().catch(() => undefined))
          .catch(() => {
            // Non-fatal in preview environments that block SW
          });
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!sessionStorage.getItem('islamic_lib_sw_refreshed_v3')) {
            sessionStorage.setItem('islamic_lib_sw_refreshed_v3', '1');
            window.location.reload();
          }
        });
      }

      const { allBooks, userSettings } = await refreshFromDb();
      if (cancelled) return;

      await processSharedInbox(allBooks);

      const nativePlugin = getNativeLibraryPlugin();
      if (nativePlugin) {
        try {
          const pendingNative = await nativePlugin.getPendingSharedPdfs();
          if (pendingNative.items?.length) {
            await importNativeSharedItems(pendingNative.items);
          }
          const handle = await nativePlugin.addListener?.('sharedPdfsReceived', async (evt) => {
            if (evt.items?.length) {
              await importNativeSharedItems(evt.items);
            }
          });
          removeShareListener = handle?.remove;
        } catch {
          // Non-fatal
        }
      }

      // Handle PWA File Handling API (opening .pdf directly with app)
      const launchQueue = (window as unknown as {
        launchQueue?: {
          setConsumer: (cb: (params: { files?: FileSystemFileHandle[] }) => void) => void;
        };
      }).launchQueue;

      if (launchQueue) {
        launchQueue.setConsumer(async (launchParams) => {
          if (!launchParams.files?.length) return;
          const importedFiles: File[] = [];
          for (const handle of launchParams.files) {
            try {
              const f = await handle.getFile();
              if (f.name.toLowerCase().endsWith('.pdf')) {
                importedFiles.push(f);
              }
            } catch {
              // ignore unreadable handle
            }
          }
          if (importedFiles.length > 0) {
            await importFileListInternal(importedFiles, 'فتح مباشر لملف PDF');
          }
        });
      }

      const params = new URLSearchParams(window.location.search);
      const requestedScreen = params.get('screen') as ScreenId | null;

      setIsInitialized(true);
      checkAiServerHealth().then((h) => {
        if (!cancelled) setServerHealth(h);
      });

      // Transition off splash cleanly after short branded arrival
      setTimeout(() => {
        if (cancelled) return;
        if (requestedScreen === 'sources') {
          setNavHistory([{ screen: 'home' }, { screen: 'sources' }]);
        } else if (userSettings.hasCompletedOnboarding || allBooks.length > 0) {
          setNavHistory([{ screen: 'home' }]);
        } else {
          setNavHistory([{ screen: 'onboarding' }]);
        }
      }, 650);
    }

    init();
    return () => {
      cancelled = true;
      removeShareListener?.().catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const importFileListInternal = useCallback(
    async (files: FileList | File[], sourceName = 'ملفات مستوردة يدوياً'): Promise<{ added: number }> => {
      const pdfFiles = Array.from(files).filter(
        (f) => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf'
      );
      if (pdfFiles.length === 0) return { added: 0 };

      const sourceId = `source-import-${Date.now()}`;
      const source: FolderSource = {
        id: sourceId,
        name: sourceName,
        kind: 'manual-import',
        addedAt: Date.now(),
        lastScannedAt: Date.now(),
        fileCount: pdfFiles.length,
        status: 'active',
      };
      await libraryDb.saveFolderSource(source);

      setIndexing((prev) => ({
        ...prev,
        isRunning: true,
        totalDiscovered: pdfFiles.length,
        analyzedCount: 0,
        remainingCount: pdfFiles.length,
        currentFileName: pdfFiles[0].name,
        startedAt: Date.now(),
      }));

      const knownSha = new Map<string, string>();
      for (const b of booksRef.current) {
        if (b.sha256) knownSha.set(b.sha256, b.id);
      }

      let added = 0;
      let duplicates = 0;
      let failed = 0;
      let needsReview = 0;

      for (let i = 0; i < pdfFiles.length; i++) {
        const file = pdfFiles[i];
        setIndexing((prev) => ({
          ...prev,
          analyzedCount: i,
          remainingCount: pdfFiles.length - i,
          currentFileName: file.name,
        }));

        const buffer = await file.arrayBuffer();
        const relPath =
          (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
          `${sourceName}/${file.name}`;
        const bookId = `book-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;

        const { book, pages } = await extractAndIndexPdf({
          id: bookId,
          buffer,
          fileName: file.name,
          relativePath: relPath,
          fileSize: file.size,
          lastModified: file.lastModified || Date.now(),
          sourceId,
          sourceType: 'imported-blob',
          confidenceThreshold: settingsRef.current.customConfidenceThreshold,
        });

        const existingDupId = knownSha.get(book.sha256);
        if (existingDupId) {
          book.duplicateOfId = existingDupId;
          duplicates++;
        } else {
          knownSha.set(book.sha256, book.id);
        }

        if (book.indexingStatus === 'corrupted') failed++;
        if (book.indexingStatus === 'needs-review' || book.indexingStatus === 'ocr-needed') {
          needsReview++;
        }

        await libraryDb.saveBook(book);
        await libraryDb.saveBookPages({ bookId: book.id, pages });
        await libraryDb.savePdfBlob(book.id, buffer);
        added++;
      }

      const report: ScanDiffReport = {
        timestamp: Date.now(),
        discoveredTotal: pdfFiles.length,
        newlyAdded: added,
        unchangedSkipped: 0,
        updatedFiles: 0,
        missingFiles: 0,
        duplicatesDetected: duplicates,
        failedOrCorrupted: failed,
        needsReviewCount: needsReview,
      };
      await libraryDb.saveLastScanReport(report);
      await libraryDb.saveSettings({ ...settingsRef.current, hasCompletedOnboarding: true });
      await refreshFromDb();

      setIndexing({
        isRunning: false,
        totalDiscovered: pdfFiles.length,
        analyzedCount: pdfFiles.length,
        remainingCount: 0,
        currentFileName: '',
        startedAt: 0,
        lastReport: report,
      });

      return { added };
    },
    [refreshFromDb]
  );

  const scanDirectorySource = useCallback(
    async (
      source: FolderSource,
      existingBooks: BookRecord[]
    ): Promise<ScanDiffReport> => {
      if (!source.handle) {
        return {
          timestamp: Date.now(),
          discoveredTotal: 0,
          newlyAdded: 0,
          unchangedSkipped: 0,
          updatedFiles: 0,
          missingFiles: 0,
          duplicatesDetected: 0,
          failedOrCorrupted: 0,
          needsReviewCount: 0,
        };
      }

      const granted = await verifyDirectoryPermission(source.handle, true);
      if (!granted) {
        await libraryDb.saveFolderSource({ ...source, status: 'permission-needed' });
        await refreshFromDb();
        throw new Error('لم يتم منح صلاحية القراءة للمجلد المحدد.');
      }

      const discovered = await scanDirectoryRecursively(source.handle, source.name);
      const existingForSource = existingBooks.filter((b) => b.sourceId === source.id);
      const existingByPath = new Map(existingForSource.map((b) => [b.relativePath, b]));
      const seenPaths = new Set<string>();

      const knownSha = new Map<string, string>();
      for (const b of existingBooks) {
        if (b.sha256) knownSha.set(b.sha256, b.id);
      }

      let newlyAdded = 0;
      let unchangedSkipped = 0;
      let updatedFiles = 0;
      let duplicatesDetected = 0;
      let failedOrCorrupted = 0;
      let needsReviewCount = 0;

      setIndexing((prev) => ({
        ...prev,
        isRunning: true,
        totalDiscovered: discovered.length,
        analyzedCount: 0,
        remainingCount: discovered.length,
        currentFileName: discovered[0]?.file.name ?? '',
        startedAt: Date.now(),
      }));

      for (let i = 0; i < discovered.length; i++) {
        const entry = discovered[i];
        seenPaths.add(entry.relativePath);

        setIndexing((prev) => ({
          ...prev,
          analyzedCount: i,
          remainingCount: discovered.length - i,
          currentFileName: entry.file.name,
        }));

        const existing = existingByPath.get(entry.relativePath);
        if (
          existing &&
          existing.lastModified === entry.file.lastModified &&
          existing.fileSize === entry.file.size &&
          existing.indexingStatus !== 'pending'
        ) {
          unchangedSkipped++;
          continue;
        }

        const buffer = await entry.file.arrayBuffer();
        const sha256 = await computeSha256(buffer);
        if (existing && existing.sha256 === sha256) {
          // Only timestamp changed, content identical
          await libraryDb.saveBook({
            ...existing,
            lastModified: entry.file.lastModified,
            updatedAt: Date.now(),
          });
          unchangedSkipped++;
          continue;
        }

        const bookId =
          existing?.id ??
          `book-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;

        const { book, pages } = await extractAndIndexPdf({
          id: bookId,
          buffer,
          fileName: entry.file.name,
          relativePath: entry.relativePath,
          fileSize: entry.file.size,
          lastModified: entry.file.lastModified,
          sourceId: source.id,
          sourceType: 'fs-handle',
          existingBook: existing,
          confidenceThreshold: settingsRef.current.customConfidenceThreshold,
        });

        const dupId = knownSha.get(book.sha256);
        if (dupId && dupId !== book.id) {
          book.duplicateOfId = dupId;
          duplicatesDetected++;
        } else {
          knownSha.set(book.sha256, book.id);
        }

        if (book.indexingStatus === 'corrupted') failedOrCorrupted++;
        if (book.indexingStatus === 'needs-review' || book.indexingStatus === 'ocr-needed') {
          needsReviewCount++;
        }

        await libraryDb.saveBook(book);
        await libraryDb.saveBookPages({ bookId: book.id, pages });
        if (entry.fileHandle) {
          // Store persistable FileSystemFileHandle without duplicating PDF bytes
          await libraryDb.saveFileHandle(book.id, entry.fileHandle);
        } else {
          await libraryDb.savePdfBlob(book.id, buffer);
        }

        if (existing) updatedFiles++;
        else newlyAdded++;
      }

      // Detect missing/deleted files from this folder source
      let missingFiles = 0;
      for (const oldBook of existingForSource) {
        if (!seenPaths.has(oldBook.relativePath)) {
          await libraryDb.deleteBook(oldBook.id);
          missingFiles++;
        }
      }

      await libraryDb.saveFolderSource({
        ...source,
        lastScannedAt: Date.now(),
        fileCount: discovered.length,
        status: 'active',
      });

      const report: ScanDiffReport = {
        timestamp: Date.now(),
        discoveredTotal: discovered.length,
        newlyAdded,
        unchangedSkipped,
        updatedFiles,
        missingFiles,
        duplicatesDetected,
        failedOrCorrupted,
        needsReviewCount,
      };
      return report;
    },
    [refreshFromDb]
  );

  const addFolderWithPicker = useCallback(async (): Promise<{
    added: number;
    needsFallbackInput?: boolean;
    error?: string;
  }> => {
    const nativePlugin = getNativeLibraryPlugin();
    if (nativePlugin) {
      try {
        const picked = await nativePlugin.pickBooksFolder();
        const sourceId = `source-android-${Date.now()}`;
        const source: FolderSource = {
          id: sourceId,
          name: picked.name || 'مجلد الكتب',
          kind: 'directory-handle',
          addedAt: Date.now(),
          lastScannedAt: Date.now(),
          fileCount: 0,
          status: 'active',
        };
        await libraryDb.saveFolderSource(source);
        await libraryDb.saveSettings({ ...settingsRef.current, hasCompletedOnboarding: true });

        setNavHistory((prev) => [...prev, { screen: 'indexing' }]);
        const scanned = await nativePlugin.scanPersistedFolder({ uri: picked.uri });
        const files = scanned.files || [];

        setIndexing((prev) => ({
          ...prev,
          isRunning: true,
          totalDiscovered: files.length,
          analyzedCount: 0,
          remainingCount: files.length,
          currentFileName: files[0]?.name ?? '',
          startedAt: Date.now(),
        }));

        const knownSha = new Map<string, string>();
        for (const b of booksRef.current) {
          if (b.sha256) knownSha.set(b.sha256, b.id);
        }

        let added = 0;
        let duplicates = 0;
        let failed = 0;
        let needsReview = 0;

        for (let i = 0; i < files.length; i++) {
          const item = files[i];
          setIndexing((prev) => ({
            ...prev,
            analyzedCount: i,
            remainingCount: files.length - i,
            currentFileName: item.name,
          }));

          const data = await nativePlugin.readPdfBase64({ uri: item.uri });
          const buffer = base64ToArrayBuffer(data.base64);
          const bookId = `book-android-${Date.now()}-${i}`;
          const { book, pages } = await extractAndIndexPdf({
            id: bookId,
            buffer,
            fileName: item.name,
            relativePath: item.uri,
            fileSize: item.size || buffer.byteLength,
            lastModified: item.lastModified || Date.now(),
            sourceId,
            sourceType: 'fs-handle',
            confidenceThreshold: settingsRef.current.customConfidenceThreshold,
          });

          const dupId = knownSha.get(book.sha256);
          if (dupId) {
            book.duplicateOfId = dupId;
            duplicates++;
          } else {
            knownSha.set(book.sha256, book.id);
          }
          if (book.indexingStatus === 'corrupted') failed++;
          if (book.indexingStatus === 'needs-review' || book.indexingStatus === 'ocr-needed') {
            needsReview++;
          }

          await libraryDb.saveBook(book);
          await libraryDb.saveBookPages({ bookId: book.id, pages });
          added++;
        }

        await libraryDb.saveFolderSource({ ...source, fileCount: files.length });
        const report: ScanDiffReport = {
          timestamp: Date.now(),
          discoveredTotal: files.length,
          newlyAdded: added,
          unchangedSkipped: 0,
          updatedFiles: 0,
          missingFiles: 0,
          duplicatesDetected: duplicates,
          failedOrCorrupted: failed,
          needsReviewCount: needsReview,
        };
        await libraryDb.saveLastScanReport(report);
        await refreshFromDb();
        setIndexing({
          isRunning: false,
          totalDiscovered: files.length,
          analyzedCount: files.length,
          remainingCount: 0,
          currentFileName: '',
          startedAt: 0,
          lastReport: report,
        });
        return { added };
      } catch (err) {
        setIndexing((prev) => ({ ...prev, isRunning: false }));
        return {
          added: 0,
          error: err instanceof Error ? err.message : 'تعذر الوصول إلى المجلد المحدد على Android.',
        };
      }
    }

    try {
      const outcome = await pickDirectoryWithSAF();
      if (outcome.status === 'cancelled') return { added: 0 };
      if (outcome.status === 'fallback-needed') {
        return { added: 0, needsFallbackInput: true };
      }

      const dirHandle = outcome.handle;
      const source: FolderSource = {
        id: `source-dir-${Date.now()}`,
        name: dirHandle.name,
        kind: 'directory-handle',
        handle: dirHandle,
        addedAt: Date.now(),
        lastScannedAt: null,
        fileCount: 0,
        status: 'active',
      };
      await libraryDb.saveFolderSource(source);
      await libraryDb.saveSettings({ ...settingsRef.current, hasCompletedOnboarding: true });

      setNavHistory((prev) => [...prev, { screen: 'indexing' }]);
      const report = await scanDirectorySource(source, booksRef.current);
      await libraryDb.saveLastScanReport(report);
      await refreshFromDb();

      setIndexing({
        isRunning: false,
        totalDiscovered: report.discoveredTotal,
        analyzedCount: report.discoveredTotal,
        remainingCount: 0,
        currentFileName: '',
        startedAt: 0,
        lastReport: report,
      });

      return { added: report.newlyAdded };
    } catch {
      setIndexing((prev) => ({ ...prev, isRunning: false }));
      return { added: 0, needsFallbackInput: true };
    }
  }, [refreshFromDb, scanDirectorySource]);

  const scanFullDeviceStorage = useCallback(
    async (options?: { navigateOnStart?: boolean }): Promise<{
      added: number;
      needsFallbackInput?: boolean;
      maktabFolderDetected?: boolean;
      maktabPdfCount?: number;
      report?: ScanDiffReport;
      error?: string;
    }> => {
      const navigateOnStart = options?.navigateOnStart ?? true;
      const nativePlugin = getNativeLibraryPlugin();
      if (!nativePlugin) {
        // Browser environment cannot access OS root storage directly; use folder selector fallback
        return { added: 0, needsFallbackInput: true };
      }

      try {
        const permCheck = await nativePlugin.hasAllFilesPermission();
        let granted = permCheck.granted;
        if (!granted) {
          const req = await nativePlugin.requestAllFilesPermission();
          granted = req.granted;
        }

        if (!granted) {
          return {
            added: 0,
            error:
              'لم يتم تفعيل إذن الوصول الكامل لجميع الملفات. يرجى تفعيله من إعدادات النظام ليتمكن التطبيق من فحص جميع كتب PDF على الجهاز.',
          };
        }

        const sourceId = 'source-android-full-storage';
        const source: FolderSource = {
          id: sourceId,
          name: 'ذاكرة التخزين الكاملة للجهاز',
          kind: 'directory-handle',
          addedAt: Date.now(),
          lastScannedAt: Date.now(),
          fileCount: 0,
          status: 'active',
        };
        await libraryDb.saveFolderSource(source);
        await libraryDb.saveSettings({ ...settingsRef.current, hasCompletedOnboarding: true });

        if (navigateOnStart) {
          setNavHistory((prev) => [...prev, { screen: 'indexing' }]);
        }
        const scanned = await nativePlugin.scanFullExternalStorage();
        const files = scanned.files || [];

        const existingForSource = booksRef.current.filter((b) => b.sourceId === sourceId);
        const existingByPath = new Map(existingForSource.map((b) => [b.relativePath, b]));
        const seenPaths = new Set<string>();
        const knownSha = new Map<string, string>();
        for (const b of booksRef.current) {
          if (b.sha256) knownSha.set(b.sha256, b.id);
        }

        setIndexing((prev) => ({
          ...prev,
          isRunning: true,
          totalDiscovered: files.length,
          analyzedCount: 0,
          remainingCount: files.length,
          currentFileName: files[0]?.name ?? '',
          startedAt: Date.now(),
        }));

        let added = 0;
        let unchangedSkipped = 0;
        let updatedFiles = 0;
        let duplicates = 0;
        let failed = 0;
        let needsReview = 0;

        for (let i = 0; i < files.length; i++) {
          const item = files[i];
          const storagePath = item.path || item.uri;
          seenPaths.add(storagePath);

          setIndexing((prev) => ({
            ...prev,
            analyzedCount: i,
            remainingCount: files.length - i,
            currentFileName: item.name,
          }));

          const existing = existingByPath.get(storagePath);
          if (
            existing &&
            existing.lastModified === item.lastModified &&
            existing.fileSize === item.size &&
            existing.indexingStatus !== 'pending'
          ) {
            unchangedSkipped++;
            continue;
          }

          try {
            const data = await nativePlugin.readPdfBase64({ uri: storagePath });
            const buffer = base64ToArrayBuffer(data.base64);
            const bookId = existing?.id ?? `book-fs-${Date.now()}-${i}`;
            const { book, pages } = await extractAndIndexPdf({
              id: bookId,
              buffer,
              fileName: item.name,
              relativePath: storagePath,
              fileSize: item.size || buffer.byteLength,
              lastModified: item.lastModified || Date.now(),
              sourceId,
              sourceType: 'fs-handle',
              existingBook: existing,
              confidenceThreshold: settingsRef.current.customConfidenceThreshold,
            });

            const dupId = knownSha.get(book.sha256);
            if (dupId && dupId !== book.id) {
              book.duplicateOfId = dupId;
              duplicates++;
            } else {
              knownSha.set(book.sha256, book.id);
            }
            if (book.indexingStatus === 'corrupted') failed++;
            if (book.indexingStatus === 'needs-review' || book.indexingStatus === 'ocr-needed') {
              needsReview++;
            }

            await libraryDb.saveBook(book);
            await libraryDb.saveBookPages({ bookId: book.id, pages });
            if (existing) updatedFiles++;
            else added++;
          } catch {
            failed++;
          }
        }

        let missingFiles = 0;
        for (const oldBook of existingForSource) {
          if (!seenPaths.has(oldBook.relativePath)) {
            await libraryDb.deleteBook(oldBook.id);
            missingFiles++;
          }
        }

        await libraryDb.saveFolderSource({
          ...source,
          fileCount: files.length,
          lastScannedAt: Date.now(),
        });

        const report: ScanDiffReport = {
          timestamp: Date.now(),
          discoveredTotal: files.length,
          newlyAdded: added,
          unchangedSkipped,
          updatedFiles,
          missingFiles,
          duplicatesDetected: duplicates,
          failedOrCorrupted: failed,
          needsReviewCount: needsReview,
        };
        await libraryDb.saveLastScanReport(report);
        await refreshFromDb();
        setIndexing({
          isRunning: false,
          totalDiscovered: files.length,
          analyzedCount: files.length,
          remainingCount: 0,
          currentFileName: '',
          startedAt: 0,
          lastReport: report,
        });

        return {
          added,
          maktabFolderDetected: scanned.maktabFolderDetected,
          maktabPdfCount: scanned.maktabPdfCount,
          report,
        };
      } catch (err) {
        setIndexing((prev) => ({ ...prev, isRunning: false }));
        return {
          added: 0,
          error: err instanceof Error ? err.message : 'تعذر فحص ذاكرة التخزين الكاملة.',
        };
      }
    },
    [refreshFromDb]
  );

  const rescanAllSources = useCallback(async (): Promise<ScanDiffReport> => {
    const allSources = await libraryDb.getAllFolderSources();
    const aggregate: ScanDiffReport = {
      timestamp: Date.now(),
      discoveredTotal: 0,
      newlyAdded: 0,
      unchangedSkipped: 0,
      updatedFiles: 0,
      missingFiles: 0,
      duplicatesDetected: 0,
      failedOrCorrupted: 0,
      needsReviewCount: 0,
    };

    const nativePlugin = getNativeLibraryPlugin();
    if (nativePlugin) {
      const perm = await nativePlugin.hasAllFilesPermission();
      if (perm.granted) {
        const res = await scanFullDeviceStorage({ navigateOnStart: false });
        if (res.report) {
          aggregate.discoveredTotal += res.report.discoveredTotal;
          aggregate.newlyAdded += res.report.newlyAdded;
          aggregate.unchangedSkipped += res.report.unchangedSkipped;
          aggregate.updatedFiles += res.report.updatedFiles;
          aggregate.missingFiles += res.report.missingFiles;
          aggregate.duplicatesDetected += res.report.duplicatesDetected;
          aggregate.failedOrCorrupted += res.report.failedOrCorrupted;
          aggregate.needsReviewCount += res.report.needsReviewCount;
        }
      }
    }

    for (const src of allSources) {
      if (src.kind === 'directory-handle' && src.handle) {
        try {
          const r = await scanDirectorySource(src, booksRef.current);
          aggregate.discoveredTotal += r.discoveredTotal;
          aggregate.newlyAdded += r.newlyAdded;
          aggregate.unchangedSkipped += r.unchangedSkipped;
          aggregate.updatedFiles += r.updatedFiles;
          aggregate.missingFiles += r.missingFiles;
          aggregate.duplicatesDetected += r.duplicatesDetected;
          aggregate.failedOrCorrupted += r.failedOrCorrupted;
          aggregate.needsReviewCount += r.needsReviewCount;
        } catch {
          // Permission may need re-grant
        }
      }
    }

    await processSharedInbox(booksRef.current);
    await libraryDb.saveLastScanReport(aggregate);
    await refreshFromDb();
    setIndexing((prev) => ({ ...prev, isRunning: false, lastReport: aggregate }));
    return aggregate;
  }, [processSharedInbox, refreshFromDb, scanDirectorySource, scanFullDeviceStorage]);

  const removeSource = useCallback(
    async (sourceId: string) => {
      const sourceBooks = booksRef.current.filter((b) => b.sourceId === sourceId);
      for (const b of sourceBooks) {
        await libraryDb.deleteBook(b.id);
      }
      await libraryDb.deleteFolderSource(sourceId);
      await refreshFromDb();
    },
    [refreshFromDb]
  );

  const installSampleArabicLibrary = useCallback(async (): Promise<{ added: number }> => {
    const sampleSourceId = 'source-sample-arabic-library';
    const totalCount = SAMPLE_ISLAMIC_BOOKS.length + 2; // +1 image-only, +1 corrupted sample for honest edge-case visibility

    setIndexing((prev) => ({
      ...prev,
      isRunning: true,
      totalDiscovered: totalCount,
      analyzedCount: 0,
      remainingCount: totalCount,
      currentFileName: SAMPLE_ISLAMIC_BOOKS[0].fileName,
      startedAt: Date.now(),
    }));

    await libraryDb.saveFolderSource({
      id: sampleSourceId,
      name: 'مكتبة نموذجية عربية حقيقية (PDF)',
      kind: 'sample',
      addedAt: Date.now(),
      lastScannedAt: Date.now(),
      fileCount: totalCount,
      status: 'active',
    });

    const knownSha = new Map<string, string>();
    for (const b of booksRef.current) {
      if (b.sha256) knownSha.set(b.sha256, b.id);
    }

    let added = 0;
    let duplicates = 0;
    let failed = 0;
    let needsReview = 0;

    for (let i = 0; i < SAMPLE_ISLAMIC_BOOKS.length; i++) {
      const spec = SAMPLE_ISLAMIC_BOOKS[i];
      setIndexing((prev) => ({
        ...prev,
        analyzedCount: i,
        remainingCount: totalCount - i,
        currentFileName: spec.fileName,
      }));

      const buffer = await generateRealArabicPdfBuffer(spec);
      const bookId = `sample-${spec.fileName.replace('.pdf', '')}`;
      const { book, pages } = await extractAndIndexPdf({
        id: bookId,
        buffer,
        fileName: spec.fileName,
        relativePath: `كتب إسلامية نموذجية/${spec.fileName}`,
        fileSize: buffer.byteLength,
        lastModified: Date.now(),
        sourceId: sampleSourceId,
        sourceType: 'sample-pdf',
        confidenceThreshold: settingsRef.current.customConfidenceThreshold,
      });

      const dupId = knownSha.get(book.sha256);
      if (dupId && dupId !== book.id) {
        book.duplicateOfId = dupId;
        duplicates++;
      } else {
        knownSha.set(book.sha256, book.id);
      }
      if (book.indexingStatus === 'needs-review') needsReview++;

      await libraryDb.saveBook(book);
      await libraryDb.saveBookPages({ bookId: book.id, pages });
      await libraryDb.savePdfBlob(book.id, buffer);
      added++;
    }

    // Add 1 scanned/image-only PDF (tests OCR-needed detection)
    setIndexing((prev) => ({
      ...prev,
      analyzedCount: SAMPLE_ISLAMIC_BOOKS.length,
      remainingCount: 2,
      currentFileName: 'scanned_manuscript_no_text.pdf',
    }));
    const imgOnlyBuffer = await generateImageOnlyPdfBuffer();
    const imgIndexed = await extractAndIndexPdf({
      id: 'sample-scanned-manuscript',
      buffer: imgOnlyBuffer,
      fileName: 'scanned_manuscript_no_text.pdf',
      relativePath: 'مخطوطات مصورة/scanned_manuscript_no_text.pdf',
      fileSize: imgOnlyBuffer.byteLength,
      lastModified: Date.now(),
      sourceId: sampleSourceId,
      sourceType: 'sample-pdf',
      confidenceThreshold: settingsRef.current.customConfidenceThreshold,
    });
    needsReview++;
    await libraryDb.saveBook(imgIndexed.book);
    await libraryDb.saveBookPages({ bookId: imgIndexed.book.id, pages: imgIndexed.pages });
    await libraryDb.savePdfBlob(imgIndexed.book.id, imgOnlyBuffer);
    added++;

    // Add 1 intentionally corrupted PDF (tests resilient error handling)
    setIndexing((prev) => ({
      ...prev,
      analyzedCount: SAMPLE_ISLAMIC_BOOKS.length + 1,
      remainingCount: 1,
      currentFileName: 'corrupted_file_sample.pdf',
    }));
    const badBuffer = generateCorruptedPdfBuffer();
    const badIndexed = await extractAndIndexPdf({
      id: 'sample-corrupted-file',
      buffer: badBuffer,
      fileName: 'corrupted_file_sample.pdf',
      relativePath: 'ملفات تالفة/corrupted_file_sample.pdf',
      fileSize: badBuffer.byteLength,
      lastModified: Date.now(),
      sourceId: sampleSourceId,
      sourceType: 'sample-pdf',
      confidenceThreshold: settingsRef.current.customConfidenceThreshold,
    });
    failed++;
    await libraryDb.saveBook(badIndexed.book);
    await libraryDb.saveBookPages({ bookId: badIndexed.book.id, pages: [] });
    await libraryDb.savePdfBlob(badIndexed.book.id, badBuffer);
    added++;

    const report: ScanDiffReport = {
      timestamp: Date.now(),
      discoveredTotal: totalCount,
      newlyAdded: added,
      unchangedSkipped: 0,
      updatedFiles: 0,
      missingFiles: 0,
      duplicatesDetected: duplicates,
      failedOrCorrupted: failed,
      needsReviewCount: needsReview,
    };

    await libraryDb.saveLastScanReport(report);
    await libraryDb.saveSettings({ ...settingsRef.current, hasCompletedOnboarding: true });
    await refreshFromDb();

    setIndexing({
      isRunning: false,
      totalDiscovered: totalCount,
      analyzedCount: totalCount,
      remainingCount: 0,
      currentFileName: '',
      startedAt: 0,
      lastReport: report,
    });

    return { added };
  }, [refreshFromDb]);

  const getBookPdfBuffer = useCallback(async (bookId: string): Promise<ArrayBuffer | null> => {
    const book = booksRef.current.find((b) => b.id === bookId);
    const nativePlugin = getNativeLibraryPlugin();
    if (
      nativePlugin &&
      book?.relativePath &&
      (book.relativePath.startsWith('content://') ||
        book.relativePath.startsWith('file://') ||
        book.relativePath.startsWith('/'))
    ) {
      try {
        const res = await nativePlugin.readPdfBase64({ uri: book.relativePath });
        return base64ToArrayBuffer(res.base64);
      } catch {
        // Fallback to cached blob
      }
    }
    const fileHandle = await libraryDb.getFileHandle(bookId);
    if (fileHandle) {
      try {
        const h = fileHandle as FileSystemFileHandle & {
          queryPermission?: (desc: { mode: 'read' }) => Promise<PermissionState>;
          requestPermission?: (desc: { mode: 'read' }) => Promise<PermissionState>;
        };
        if (h.queryPermission) {
          const state = await h.queryPermission({ mode: 'read' });
          if (state !== 'granted' && h.requestPermission) {
            await h.requestPermission({ mode: 'read' });
          }
        }
        const f = await fileHandle.getFile();
        return await f.arrayBuffer();
      } catch {
        // Fallback to cached blob if any
      }
    }
    return await libraryDb.getPdfBlob(bookId);
  }, []);

  const toggleFavorite = useCallback(async (bookId: string) => {
    const book = booksRef.current.find((b) => b.id === bookId);
    if (!book) return;
    const updated = { ...book, isFavorite: !book.isFavorite, updatedAt: Date.now() };
    await libraryDb.saveBook(updated);
    setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));
  }, []);

  const updateReadingPosition = useCallback(async (bookId: string, pageNumber: number) => {
    const book = booksRef.current.find((b) => b.id === bookId);
    if (!book) return;
    const clampedPage = Math.max(1, Math.min(pageNumber, Math.max(1, book.pageCount)));
    const updated: BookRecord = {
      ...book,
      lastReadPage: clampedPage,
      lastReadAt: Date.now(),
      updatedAt: Date.now(),
    };
    await libraryDb.saveBook(updated);
    setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));
  }, []);

  const reclassifyBookManually = useCallback(
    async (
      bookId: string,
      primaryCategoryId: ShariaCategoryId,
      subCategoryIds: ShariaCategoryId[]
    ) => {
      const book = booksRef.current.find((b) => b.id === bookId);
      if (!book) return;
      const updated = applyManualClassification(book, primaryCategoryId, subCategoryIds);
      await libraryDb.saveBook(updated);
      setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));
    },
    []
  );

  const reanalyzeBook = useCallback(async (bookId: string) => {
    const book = booksRef.current.find((b) => b.id === bookId);
    const pagesRec = await libraryDb.getBookPages(bookId);
    if (!book || !pagesRec) return;

    const classification = classifyBookContent({
      title: book.title,
      fileName: book.fileName,
      author: book.author,
      pdfKeywords: book.keywords.join(' '),
      toc: book.toc,
      pages: pagesRec.pages,
      confidenceThreshold: settingsRef.current.customConfidenceThreshold,
    });

    const updated: BookRecord = {
      ...book,
      primaryCategoryId: classification.primaryCategoryId,
      subCategoryIds: classification.subCategoryIds,
      subTopics: classification.subTopics,
      keywords: classification.keywords,
      classificationConfidence: classification.confidence,
      indexingStatus: classification.needsReview ? 'needs-review' : 'indexed',
      manualOverrideLocked: false,
      extractionNote: classification.reason,
      updatedAt: Date.now(),
    };
    await libraryDb.saveBook(updated);
    setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));
  }, []);

  const toggleExcludeBook = useCallback(async (bookId: string, excluded: boolean) => {
    const book = booksRef.current.find((b) => b.id === bookId);
    if (!book) return;
    const updated = { ...book, isExcluded: excluded, updatedAt: Date.now() };
    await libraryDb.saveBook(updated);
    setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));
  }, []);

  const deleteBookRecord = useCallback(async (bookId: string) => {
    await libraryDb.deleteBook(bookId);
    setBooks((prev) => prev.filter((b) => b.id !== bookId));
  }, []);

  const setTheme = useCallback(async (theme: ThemeMode) => {
    const next = { ...settingsRef.current, theme };
    setSettings(next);
    await libraryDb.saveSettings(next);
  }, []);

  const updateSettings = useCallback(async (partial: Partial<UserSettings>) => {
    const next = { ...settingsRef.current, ...partial };
    setSettings(next);
    await libraryDb.saveSettings(next);
  }, []);

  const getBookmarks = useCallback((bookId: string) => libraryDb.getBookmarksForBook(bookId), []);
  const addBookmark = useCallback(async (bookId: string, pageNumber: number, label: string) => {
    await libraryDb.saveBookmark({
      id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bookId,
      pageNumber,
      label: label.trim() || `علامة في صفحة ${pageNumber}`,
      createdAt: Date.now(),
    });
  }, []);
  const deleteBookmark = useCallback((id: string) => libraryDb.deleteBookmark(id), []);

  const getNotes = useCallback((bookId: string) => libraryDb.getNotesForBook(bookId), []);
  const addNote = useCallback(
    async (
      bookId: string,
      pageNumber: number,
      content: string,
      quote = '',
      highlightColor: BookNoteRecord['highlightColor'] = 'gold'
    ) => {
      await libraryDb.saveNote({
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        bookId,
        pageNumber,
        quote: quote.trim(),
        content: content.trim(),
        highlightColor,
        createdAt: Date.now(),
      });
    },
    []
  );
  const deleteNote = useCallback((id: string) => libraryDb.deleteNote(id), []);

  const refreshOperationLogs = useCallback(async () => {
    const logs = await libraryDb.getAllOperationLogs();
    setOperationLogs(logs);
  }, []);

  const clearOperationLogs = useCallback(async () => {
    await libraryDb.clearOperationLogs();
    setOperationLogs([]);
  }, []);

  const refreshServerHealth = useCallback(async () => {
    const health = await checkAiServerHealth();
    setServerHealth(health);
    return health;
  }, []);

  const dismissDownloadNotification = useCallback(() => {
    setDownloadNotification(null);
  }, []);

  const startPdfDownload = useCallback(
    async (
      url: string,
      title: string,
      sourceName = 'الإنترنت'
    ): Promise<DownloadItemRecord> => {
      const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = Date.now();
      const cleanTitle = title.trim() || 'كتاب إسلامي';
      const initial: DownloadItemRecord = {
        id,
        title: cleanTitle,
        url: url.trim(),
        sourceName,
        status: 'queued',
        progressPercent: 0,
        bytesDownloaded: 0,
        totalBytes: 0,
        createdAt: now,
        updatedAt: now,
      };
      await libraryDb.saveDownload(initial);
      setDownloads((prev) => [initial, ...prev]);

      void requestNotificationPermissionIfNeeded();
      setDownloadNotification({
        id: `notif-${id}`,
        downloadId: id,
        title: cleanTitle,
        status: 'queued',
        progressPercent: 5,
        message: 'جاري تجهيز الاتصال وبدء التنزيل...',
        updatedAt: now,
      });
      void dispatchNotification('بدء تحميل الكتاب', `جاري تنزيل "${cleanTitle}" إلى مكتبتك.`);

      const controller = new AbortController();
      downloadControllersRef.current.set(id, controller);

      const statusMessage = (item: DownloadItemRecord): string => {
        if (item.status === 'queued') return 'في قائمة الانتظار...';
        if (item.status === 'downloading') return `جاري التنزيل (${item.progressPercent}%)...`;
        if (item.status === 'indexing') return 'جاري قراءة الكتاب وفهرسته في المكتبة...';
        if (item.status === 'completed') return 'اكتمل التحميل والفهرسة وأُضيف الكتاب لمكتبتك.';
        if (item.status === 'cancelled') return item.errorMessage || 'تم إلغاء التنزيل.';
        return item.errorMessage || 'تعذر إتمام تنزيل الملف.';
      };

      const finalItem = await executePdfDownload(initial, {
        onUpdate: (updated) => {
          setDownloads((prev) => {
            const exists = prev.some((d) => d.id === updated.id);
            return exists
              ? prev.map((d) => (d.id === updated.id ? updated : d))
              : [updated, ...prev];
          });
          setDownloadNotification({
            id: `notif-${updated.id}`,
            downloadId: updated.id,
            title: updated.title,
            status: updated.status,
            progressPercent: updated.progressPercent,
            message: statusMessage(updated),
            bookId: updated.bookId,
            updatedAt: Date.now(),
          });
        },
        onBookIndexed: async () => {
          await refreshFromDb();
        },
        confidenceThreshold: settingsRef.current.customConfidenceThreshold,
        policy: securityPolicyRef.current,
        signal: controller.signal,
      });

      downloadControllersRef.current.delete(id);
      if (finalItem.status === 'failed') {
        void dispatchNotification(
          'تعذر تحميل الكتاب',
          `${cleanTitle}: ${finalItem.errorMessage || 'فشل التنزيل.'}`
        );
      }
      await refreshOperationLogs();
      return finalItem;
    },
    [refreshFromDb, refreshOperationLogs]
  );

  const cancelPdfDownload = useCallback(async (id: string) => {
    const ctrl = downloadControllersRef.current.get(id);
    if (ctrl) ctrl.abort();
    const all = await libraryDb.getAllDownloads();
    const target = all.find((d) => d.id === id);
    if (target && (target.status === 'queued' || target.status === 'downloading')) {
      const updated: DownloadItemRecord = {
        ...target,
        status: 'cancelled',
        errorMessage: 'تم إلغاء التنزيل.',
        updatedAt: Date.now(),
      };
      await libraryDb.saveDownload(updated);
      setDownloads((prev) => prev.map((d) => (d.id === id ? updated : d)));
    }
  }, []);

  const retryPdfDownload = useCallback(
    async (id: string) => {
      const all = await libraryDb.getAllDownloads();
      const target = all.find((d) => d.id === id);
      if (!target) return;
      await libraryDb.deleteDownload(id);
      setDownloads((prev) => prev.filter((d) => d.id !== id));
      await startPdfDownload(target.url, target.title, target.sourceName);
    },
    [startPdfDownload]
  );

  const removePdfDownload = useCallback(async (id: string) => {
    const ctrl = downloadControllersRef.current.get(id);
    if (ctrl) ctrl.abort();
    await libraryDb.deleteDownload(id);
    setDownloads((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const createScheduledTask = useCallback(
    async (title: string, kind: ScheduledTaskKind, intervalHours: number) => {
      const task = createScheduledTaskRecord(title, kind, intervalHours);
      await libraryDb.saveScheduledTask(task);
      await syncTaskWithNativeWorkManager(task);
      setScheduledTasks((prev) => [...prev, task]);
      await logOperation('TaskScheduler', 'info', `إضافة مهمة مجدولة: ${task.title}`);
      await refreshOperationLogs();
    },
    [refreshOperationLogs]
  );

  const toggleScheduledTask = useCallback(
    async (taskId: string) => {
      const all = await libraryDb.getAllScheduledTasks();
      const target = all.find((t) => t.id === taskId);
      if (!target) return;
      const updated: ScheduledTaskRecord = { ...target, enabled: !target.enabled };
      await libraryDb.saveScheduledTask(updated);
      await syncTaskWithNativeWorkManager(updated);
      setScheduledTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      await logOperation(
        'TaskScheduler',
        'info',
        `${updated.enabled ? 'تفعيل' : 'تعطيل'} المهمة: ${updated.title}`
      );
      await refreshOperationLogs();
    },
    [refreshOperationLogs]
  );

  const runScheduledTaskNow = useCallback(
    async (taskId: string) => {
      const all = await libraryDb.getAllScheduledTasks();
      const target = all.find((t) => t.id === taskId);
      if (!target) return;
      setScheduledTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, lastStatus: 'running' } : t))
      );
      const { task, log } = await executeScheduledTaskNow(target, {
        books: booksRef.current,
        rescanAllSources,
      });
      setScheduledTasks((prev) => prev.map((t) => (t.id === taskId ? task : t)));
      setTaskLogs((prev) => [log, ...prev]);
      await refreshOperationLogs();
    },
    [refreshOperationLogs, rescanAllSources]
  );

  const deleteScheduledTask = useCallback(
    async (taskId: string) => {
      const all = await libraryDb.getAllScheduledTasks();
      const target = all.find((t) => t.id === taskId);
      if (target) {
        await syncTaskWithNativeWorkManager({ ...target, enabled: false });
      }
      await libraryDb.deleteScheduledTask(taskId);
      setScheduledTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
    []
  );

  const clearTaskLogs = useCallback(async () => {
    await libraryDb.clearTaskLogs();
    setTaskLogs([]);
  }, []);

  const selectAiProvider = useCallback(
    async (providerId: string) => {
      const updated = await setActiveAiProvider(providerId);
      setAiProviders(updated);
      await refreshOperationLogs();
    },
    [refreshOperationLogs]
  );

  const toggleProviderOfflinePreference = useCallback(
    async (providerId: string, preferOfflineFirst: boolean) => {
      const updated = await updateProviderOfflinePref(providerId, preferOfflineFirst);
      setAiProviders(updated);
    },
    []
  );

  const clearApiUsage = useCallback(async () => {
    await libraryDb.clearApiUsage();
    setApiUsage([]);
  }, []);

  const updateSecurityPolicy = useCallback(
    async (partial: Partial<SecurityPolicyConfig>) => {
      const next = await saveSecurityPolicy({ ...securityPolicyRef.current, ...partial });
      setSecurityPolicy(next);
      await refreshOperationLogs();
    },
    [refreshOperationLogs]
  );

  const activeAiProvider = useMemo(
    () => aiProviders.find((p) => p.isActive) ?? aiProviders[0] ?? DEFAULT_AI_PROVIDERS[0],
    [aiProviders]
  );

  const sendAiMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isAiThinking) return;

      const userMsg: AiChatMessage = {
        id: `msg-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: trimmed,
        createdAt: Date.now(),
      };
      await libraryDb.saveAiMessage(userMsg);
      setAiMessages((prev) => [...prev, userMsg]);
      setIsAiThinking(true);

      try {
        const activeModel =
          aiProvidersRef.current.find((p) => p.isActive)?.modelId ?? 'gemini-4-hydrogen';
        const replyMsg = await runAgentOrchestratorTurn(trimmed, {
          books: booksRef.current,
          pagesByBook: pagesRef.current,
          modelId: activeModel,
          history: [...aiMessagesRef.current, userMsg],
          securityPolicy: securityPolicyRef.current,
          onTriggerOnlineSearch: (q) => setPendingOnlineQuery(q),
          onTriggerOpenBrowser: (url) => setPendingBrowserUrl(url),
          onQueuePdfDownload: (url, title) => {
            startPdfDownload(url, title, 'المساعد الذكي').catch(() => undefined);
          },
        });
        await libraryDb.saveAiMessage(replyMsg);
        setAiMessages((prev) => [...prev, replyMsg]);
      } catch (err) {
        const errMsg: AiChatMessage = {
          id: `msg-e-${Date.now()}`,
          role: 'model',
          text:
            err instanceof Error
              ? err.message
              : 'تعذر إتمام الطلب الآن. تأكد من تشغيل الخادم وتوفر الاتصال.',
          createdAt: Date.now(),
        };
        await libraryDb.saveAiMessage(errMsg);
        setAiMessages((prev) => [...prev, errMsg]);
      } finally {
        setIsAiThinking(false);
        const [usageRows, opRows] = await Promise.all([
          libraryDb.getAllApiUsage(),
          libraryDb.getAllOperationLogs(),
        ]);
        setApiUsage(usageRows);
        setOperationLogs(opRows);
      }
    },
    [isAiThinking, startPdfDownload]
  );

  const clearAiChat = useCallback(async () => {
    await libraryDb.clearAiMessages();
    setAiMessages([]);
  }, []);

  const addBrowserBookmark = useCallback(
    async (title: string, url: string, description: string) => {
      const bm: BrowserBookmark = {
        id: `bm-web-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim() || url,
        url: url.trim(),
        description: description.trim(),
      };
      await libraryDb.saveBrowserBookmark(bm);
      setBrowserBookmarks((prev) => [...prev, bm]);
    },
    []
  );

  const deleteBrowserBookmark = useCallback(async (id: string) => {
    await libraryDb.deleteBrowserBookmark(id);
    setBrowserBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const resetLibrary = useCallback(async () => {
    await libraryDb.clearAllLibraryData();
    await libraryDb.saveSettings(DEFAULT_USER_SETTINGS);
    await refreshFromDb();
    setNavHistory([{ screen: 'onboarding' }]);
  }, [refreshFromDb]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      currentNav,
      canGoBack: navHistory.length > 1,
      navigateTo,
      goBack,
      books,
      pagesByBook,
      sources,
      settings,
      isInitialized,
      indexing,
      setTheme,
      updateSettings,
      scanFullDeviceStorage,
      addFolderWithPicker,
      importFileList: importFileListInternal,
      rescanAllSources,
      removeSource,
      installSampleArabicLibrary,
      getBookPdfBuffer,
      toggleFavorite,
      updateReadingPosition,
      reclassifyBookManually,
      reanalyzeBook,
      toggleExcludeBook,
      deleteBookRecord,
      getBookmarks,
      addBookmark,
      deleteBookmark,
      getNotes,
      addNote,
      deleteNote,
      downloads,
      downloadNotification,
      dismissDownloadNotification,
      startPdfDownload,
      cancelPdfDownload,
      retryPdfDownload,
      removePdfDownload,
      scheduledTasks,
      taskLogs,
      createScheduledTask,
      toggleScheduledTask,
      runScheduledTaskNow,
      deleteScheduledTask,
      clearTaskLogs,
      aiProviders,
      activeAiProvider,
      selectAiProvider,
      toggleProviderOfflinePreference,
      serverHealth,
      refreshServerHealth,
      apiUsage,
      clearApiUsage,
      operationLogs,
      refreshOperationLogs,
      clearOperationLogs,
      securityPolicy,
      updateSecurityPolicy,
      aiMessages,
      isAiThinking,
      sendAiMessage,
      clearAiChat,
      browserBookmarks,
      addBrowserBookmark,
      deleteBrowserBookmark,
      pendingBrowserUrl,
      setPendingBrowserUrl,
      pendingOnlineQuery,
      setPendingOnlineQuery,
      resetLibrary,
    }),
    [
      currentNav,
      navHistory.length,
      navigateTo,
      goBack,
      books,
      pagesByBook,
      sources,
      settings,
      isInitialized,
      indexing,
      setTheme,
      updateSettings,
      scanFullDeviceStorage,
      addFolderWithPicker,
      importFileListInternal,
      rescanAllSources,
      removeSource,
      installSampleArabicLibrary,
      getBookPdfBuffer,
      toggleFavorite,
      updateReadingPosition,
      reclassifyBookManually,
      reanalyzeBook,
      toggleExcludeBook,
      deleteBookRecord,
      getBookmarks,
      addBookmark,
      deleteBookmark,
      getNotes,
      addNote,
      deleteNote,
      downloads,
      downloadNotification,
      dismissDownloadNotification,
      startPdfDownload,
      cancelPdfDownload,
      retryPdfDownload,
      removePdfDownload,
      scheduledTasks,
      taskLogs,
      createScheduledTask,
      toggleScheduledTask,
      runScheduledTaskNow,
      deleteScheduledTask,
      clearTaskLogs,
      aiProviders,
      activeAiProvider,
      selectAiProvider,
      toggleProviderOfflinePreference,
      serverHealth,
      refreshServerHealth,
      apiUsage,
      clearApiUsage,
      operationLogs,
      refreshOperationLogs,
      clearOperationLogs,
      securityPolicy,
      updateSecurityPolicy,
      aiMessages,
      isAiThinking,
      sendAiMessage,
      clearAiChat,
      browserBookmarks,
      addBrowserBookmark,
      deleteBrowserBookmark,
      pendingBrowserUrl,
      pendingOnlineQuery,
      resetLibrary,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within LibraryProvider');
  return ctx;
}
