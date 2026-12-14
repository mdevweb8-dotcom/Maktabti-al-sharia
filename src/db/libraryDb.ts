import type {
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
  OperationLogRecord,
  ScanDiffReport,
  ScheduledTaskRecord,
  SecurityPolicyConfig,
  TaskExecutionLog,
  UserSettings,
} from '../types/library';

const DB_NAME = 'islamic_smart_library_db';
const DB_VERSION = 3;

export const DEFAULT_USER_SETTINGS: UserSettings = {
  id: 'user_settings',
  theme: 'light',
  readerTheme: 'day',
  readerZoom: 1.0,
  ocrFallbackEnabled: true,
  autoScanOnLaunch: true,
  hasCompletedOnboarding: false,
  customConfidenceThreshold: 42,
};

export interface SharedInboxItem {
  id: string;
  name: string;
  size: number;
  type: string;
  receivedAt: number;
  buffer: ArrayBuffer;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('books')) {
        const bookStore = db.createObjectStore('books', { keyPath: 'id' });
        bookStore.createIndex('by_category', 'primaryCategoryId', { unique: false });
        bookStore.createIndex('by_sha256', 'sha256', { unique: false });
      }
      if (!db.objectStoreNames.contains('book_pages')) {
        db.createObjectStore('book_pages', { keyPath: 'bookId' });
      }
      if (!db.objectStoreNames.contains('pdf_blobs')) {
        db.createObjectStore('pdf_blobs', { keyPath: 'bookId' });
      }
      if (!db.objectStoreNames.contains('file_handles')) {
        db.createObjectStore('file_handles', { keyPath: 'bookId' });
      }
      if (!db.objectStoreNames.contains('folder_sources')) {
        db.createObjectStore('folder_sources', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('bookmarks')) {
        const bm = db.createObjectStore('bookmarks', { keyPath: 'id' });
        bm.createIndex('by_book', 'bookId', { unique: false });
      }
      if (!db.objectStoreNames.contains('notes')) {
        const nt = db.createObjectStore('notes', { keyPath: 'id' });
        nt.createIndex('by_book', 'bookId', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('shared_inbox')) {
        db.createObjectStore('shared_inbox', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('downloads')) {
        db.createObjectStore('downloads', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('scheduled_tasks')) {
        db.createObjectStore('scheduled_tasks', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('task_logs')) {
        db.createObjectStore('task_logs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('ai_providers')) {
        db.createObjectStore('ai_providers', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('api_usage')) {
        db.createObjectStore('api_usage', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('operation_logs')) {
        db.createObjectStore('operation_logs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('ai_messages')) {
        db.createObjectStore('ai_messages', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('browser_bookmarks')) {
        db.createObjectStore('browser_bookmarks', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runTx<T>(
  storeNames: string | string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => Promise<T> | IDBRequest<T>
): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, mode);
    let resultValue: T;
    tx.oncomplete = () => resolve(resultValue);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));

    const maybePromiseOrReq = executor(tx);
    if (maybePromiseOrReq instanceof IDBRequest) {
      maybePromiseOrReq.onsuccess = () => {
        resultValue = maybePromiseOrReq.result;
      };
    } else {
      maybePromiseOrReq
        .then((res) => {
          resultValue = res;
        })
        .catch((err) => {
          reject(err);
        });
    }
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const libraryDb = {
  async getAllBooks(): Promise<BookRecord[]> {
    return runTx('books', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('books').getAll() as IDBRequest<BookRecord[]>)
    );
  },

  async getBook(bookId: string): Promise<BookRecord | undefined> {
    return runTx('books', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('books').get(bookId) as IDBRequest<BookRecord | undefined>)
    );
  },

  async saveBook(book: BookRecord): Promise<void> {
    await runTx('books', 'readwrite', (tx) => tx.objectStore('books').put(book));
  },

  async deleteBook(bookId: string): Promise<void> {
    await runTx(
      ['books', 'book_pages', 'pdf_blobs', 'file_handles'],
      'readwrite',
      async (tx) => {
        tx.objectStore('books').delete(bookId);
        tx.objectStore('book_pages').delete(bookId);
        tx.objectStore('pdf_blobs').delete(bookId);
        tx.objectStore('file_handles').delete(bookId);
      }
    );
  },

  async saveBookPages(record: BookPagesRecord): Promise<void> {
    await runTx('book_pages', 'readwrite', (tx) => tx.objectStore('book_pages').put(record));
  },

  async getBookPages(bookId: string): Promise<BookPagesRecord | undefined> {
    return runTx('book_pages', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('book_pages').get(bookId) as IDBRequest<BookPagesRecord | undefined>)
    );
  },

  async getAllBookPages(): Promise<BookPagesRecord[]> {
    return runTx('book_pages', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('book_pages').getAll() as IDBRequest<BookPagesRecord[]>)
    );
  },

  async savePdfBlob(bookId: string, buffer: ArrayBuffer): Promise<void> {
    await runTx('pdf_blobs', 'readwrite', (tx) =>
      tx.objectStore('pdf_blobs').put({ bookId, buffer })
    );
  },

  async getPdfBlob(bookId: string): Promise<ArrayBuffer | null> {
    const row = await runTx('pdf_blobs', 'readonly', (tx) =>
      reqToPromise(
        tx.objectStore('pdf_blobs').get(bookId) as IDBRequest<{ bookId: string; buffer: ArrayBuffer } | undefined>
      )
    );
    return row?.buffer ?? null;
  },

  async saveFileHandle(bookId: string, handle: FileSystemFileHandle): Promise<void> {
    await runTx('file_handles', 'readwrite', (tx) =>
      tx.objectStore('file_handles').put({ bookId, handle })
    );
  },

  async getFileHandle(bookId: string): Promise<FileSystemFileHandle | null> {
    const row = await runTx('file_handles', 'readonly', (tx) =>
      reqToPromise(
        tx.objectStore('file_handles').get(bookId) as IDBRequest<
          { bookId: string; handle: FileSystemFileHandle } | undefined
        >
      )
    );
    return row?.handle ?? null;
  },

  async getAllFolderSources(): Promise<FolderSource[]> {
    return runTx('folder_sources', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('folder_sources').getAll() as IDBRequest<FolderSource[]>)
    );
  },

  async saveFolderSource(source: FolderSource): Promise<void> {
    await runTx('folder_sources', 'readwrite', (tx) => tx.objectStore('folder_sources').put(source));
  },

  async deleteFolderSource(sourceId: string): Promise<void> {
    await runTx('folder_sources', 'readwrite', (tx) => tx.objectStore('folder_sources').delete(sourceId));
  },

  async getBookmarksForBook(bookId: string): Promise<BookmarkRecord[]> {
    return runTx('bookmarks', 'readonly', (tx) =>
      reqToPromise(
        tx.objectStore('bookmarks').index('by_book').getAll(bookId) as IDBRequest<BookmarkRecord[]>
      )
    );
  },

  async saveBookmark(bookmark: BookmarkRecord): Promise<void> {
    await runTx('bookmarks', 'readwrite', (tx) => tx.objectStore('bookmarks').put(bookmark));
  },

  async deleteBookmark(id: string): Promise<void> {
    await runTx('bookmarks', 'readwrite', (tx) => tx.objectStore('bookmarks').delete(id));
  },

  async getNotesForBook(bookId: string): Promise<BookNoteRecord[]> {
    return runTx('notes', 'readonly', (tx) =>
      reqToPromise(
        tx.objectStore('notes').index('by_book').getAll(bookId) as IDBRequest<BookNoteRecord[]>
      )
    );
  },

  async saveNote(note: BookNoteRecord): Promise<void> {
    await runTx('notes', 'readwrite', (tx) => tx.objectStore('notes').put(note));
  },

  async deleteNote(id: string): Promise<void> {
    await runTx('notes', 'readwrite', (tx) => tx.objectStore('notes').delete(id));
  },

  async getSettings(): Promise<UserSettings> {
    const existing = await runTx('settings', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('settings').get('user_settings') as IDBRequest<UserSettings | undefined>)
    );
    return existing ? { ...DEFAULT_USER_SETTINGS, ...existing } : DEFAULT_USER_SETTINGS;
  },

  async saveSettings(settings: UserSettings): Promise<void> {
    await runTx('settings', 'readwrite', (tx) => tx.objectStore('settings').put(settings));
  },

  async getLastScanReport(): Promise<ScanDiffReport | null> {
    const row = await runTx('meta', 'readonly', (tx) =>
      reqToPromise(
        tx.objectStore('meta').get('last_scan_report') as IDBRequest<
          { key: string; value: ScanDiffReport } | undefined
        >
      )
    );
    return row?.value ?? null;
  },

  async saveLastScanReport(report: ScanDiffReport): Promise<void> {
    await runTx('meta', 'readwrite', (tx) =>
      tx.objectStore('meta').put({ key: 'last_scan_report', value: report })
    );
  },

  async getSecurityPolicy(): Promise<SecurityPolicyConfig | null> {
    const row = await runTx('meta', 'readonly', (tx) =>
      reqToPromise(
        tx.objectStore('meta').get('security_policy') as IDBRequest<
          { key: string; value: SecurityPolicyConfig } | undefined
        >
      )
    );
    return row?.value ?? null;
  },

  async saveSecurityPolicy(policy: SecurityPolicyConfig): Promise<void> {
    await runTx('meta', 'readwrite', (tx) =>
      tx.objectStore('meta').put({ key: 'security_policy', value: policy })
    );
  },

  async getSharedInboxItems(): Promise<SharedInboxItem[]> {
    return runTx('shared_inbox', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('shared_inbox').getAll() as IDBRequest<SharedInboxItem[]>)
    );
  },

  async clearSharedInboxItem(id: string): Promise<void> {
    await runTx('shared_inbox', 'readwrite', (tx) => tx.objectStore('shared_inbox').delete(id));
  },

  // Downloads
  async getAllDownloads(): Promise<DownloadItemRecord[]> {
    const rows = await runTx('downloads', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('downloads').getAll() as IDBRequest<DownloadItemRecord[]>)
    );
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },

  async saveDownload(item: DownloadItemRecord): Promise<void> {
    await runTx('downloads', 'readwrite', (tx) => tx.objectStore('downloads').put(item));
  },

  async deleteDownload(id: string): Promise<void> {
    await runTx('downloads', 'readwrite', (tx) => tx.objectStore('downloads').delete(id));
  },

  // Scheduled Tasks & Logs
  async getAllScheduledTasks(): Promise<ScheduledTaskRecord[]> {
    return runTx('scheduled_tasks', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('scheduled_tasks').getAll() as IDBRequest<ScheduledTaskRecord[]>)
    );
  },

  async saveScheduledTask(task: ScheduledTaskRecord): Promise<void> {
    await runTx('scheduled_tasks', 'readwrite', (tx) => tx.objectStore('scheduled_tasks').put(task));
  },

  async deleteScheduledTask(id: string): Promise<void> {
    await runTx('scheduled_tasks', 'readwrite', (tx) => tx.objectStore('scheduled_tasks').delete(id));
  },

  async getAllTaskLogs(): Promise<TaskExecutionLog[]> {
    const rows = await runTx('task_logs', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('task_logs').getAll() as IDBRequest<TaskExecutionLog[]>)
    );
    return rows.sort((a, b) => b.startedAt - a.startedAt);
  },

  async saveTaskLog(log: TaskExecutionLog): Promise<void> {
    await runTx('task_logs', 'readwrite', (tx) => tx.objectStore('task_logs').put(log));
  },

  async clearTaskLogs(): Promise<void> {
    await runTx('task_logs', 'readwrite', (tx) => tx.objectStore('task_logs').clear());
  },

  // AI Providers, Chat & Usage
  async getAllAiProviders(): Promise<AiProviderConfig[]> {
    return runTx('ai_providers', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('ai_providers').getAll() as IDBRequest<AiProviderConfig[]>)
    );
  },

  async saveAiProvider(provider: AiProviderConfig): Promise<void> {
    await runTx('ai_providers', 'readwrite', (tx) => tx.objectStore('ai_providers').put(provider));
  },

  async getAllApiUsage(): Promise<ApiUsageRecord[]> {
    const rows = await runTx('api_usage', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('api_usage').getAll() as IDBRequest<ApiUsageRecord[]>)
    );
    return rows.sort((a, b) => b.timestamp - a.timestamp);
  },

  async saveApiUsage(record: ApiUsageRecord): Promise<void> {
    await runTx('api_usage', 'readwrite', (tx) => tx.objectStore('api_usage').put(record));
  },

  async clearApiUsage(): Promise<void> {
    await runTx('api_usage', 'readwrite', (tx) => tx.objectStore('api_usage').clear());
  },

  async getAllAiMessages(): Promise<AiChatMessage[]> {
    const rows = await runTx('ai_messages', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('ai_messages').getAll() as IDBRequest<AiChatMessage[]>)
    );
    return rows.sort((a, b) => a.createdAt - b.createdAt);
  },

  async saveAiMessage(msg: AiChatMessage): Promise<void> {
    await runTx('ai_messages', 'readwrite', (tx) => tx.objectStore('ai_messages').put(msg));
  },

  async clearAiMessages(): Promise<void> {
    await runTx('ai_messages', 'readwrite', (tx) => tx.objectStore('ai_messages').clear());
  },

  // Operation Logs
  async getAllOperationLogs(): Promise<OperationLogRecord[]> {
    const rows = await runTx('operation_logs', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('operation_logs').getAll() as IDBRequest<OperationLogRecord[]>)
    );
    return rows.sort((a, b) => b.timestamp - a.timestamp);
  },

  async saveOperationLog(log: OperationLogRecord): Promise<void> {
    await runTx('operation_logs', 'readwrite', (tx) => tx.objectStore('operation_logs').put(log));
  },

  async clearOperationLogs(): Promise<void> {
    await runTx('operation_logs', 'readwrite', (tx) => tx.objectStore('operation_logs').clear());
  },

  // Browser Bookmarks
  async getAllBrowserBookmarks(): Promise<BrowserBookmark[]> {
    return runTx('browser_bookmarks', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('browser_bookmarks').getAll() as IDBRequest<BrowserBookmark[]>)
    );
  },

  async saveBrowserBookmark(bookmark: BrowserBookmark): Promise<void> {
    await runTx('browser_bookmarks', 'readwrite', (tx) =>
      tx.objectStore('browser_bookmarks').put(bookmark)
    );
  },

  async deleteBrowserBookmark(id: string): Promise<void> {
    await runTx('browser_bookmarks', 'readwrite', (tx) =>
      tx.objectStore('browser_bookmarks').delete(id)
    );
  },

  async clearAllLibraryData(): Promise<void> {
    const stores = [
      'books',
      'book_pages',
      'pdf_blobs',
      'file_handles',
      'folder_sources',
      'bookmarks',
      'notes',
      'meta',
      'shared_inbox',
    ];
    await runTx(stores, 'readwrite', async (tx) => {
      for (const s of stores) {
        tx.objectStore(s).clear();
      }
    });
  },
};

