import type {
  BookNoteRecord,
  BookmarkRecord,
  BookPagesRecord,
  BookRecord,
  FolderSource,
  ScanDiffReport,
  UserSettings,
} from '../types/library';

const DB_NAME = 'islamic_smart_library_db';
const DB_VERSION = 2;

export const DEFAULT_USER_SETTINGS: UserSettings = {
  id: 'user_settings',
  theme: 'light',
  readerTheme: 'day',
  readerZoom: 1.15,
  ocrFallbackEnabled: true,
  autoScanOnLaunch: true,
  hasCompletedOnboarding: false,
  customConfidenceThreshold: 45,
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

  async getSharedInboxItems(): Promise<SharedInboxItem[]> {
    return runTx('shared_inbox', 'readonly', (tx) =>
      reqToPromise(tx.objectStore('shared_inbox').getAll() as IDBRequest<SharedInboxItem[]>)
    );
  },

  async clearSharedInboxItem(id: string): Promise<void> {
    await runTx('shared_inbox', 'readwrite', (tx) => tx.objectStore('shared_inbox').delete(id));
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
