export interface NativeEnvironmentCapabilities {
  runtime: 'capacitor-android' | 'web-browser';
  supportsDirectorySAF: boolean;
  isNativeAndroid: boolean;
  maktabDiagnosticSummary: string;
}

export interface IslamicLibraryNativePlugin {
  hasAllFilesPermission: () => Promise<{ granted: boolean; sdkInt: number }>;
  requestAllFilesPermission: () => Promise<{ granted: boolean }>;
  scanFullExternalStorage: () => Promise<{
    files: Array<{
      path: string;
      uri: string;
      name: string;
      relativePath: string;
      size: number;
      lastModified: number;
    }>;
    maktabFolderDetected: boolean;
    maktabPdfCount: number;
  }>;
  pickBooksFolder: () => Promise<{ uri: string; name: string }>;
  pickSinglePdf: () => Promise<{ items: Array<{ uri: string; name: string; size: number }> }>;
  scanPersistedFolder: (opts: { uri: string }) => Promise<{
    files: Array<{
      uri: string;
      name: string;
      relativePath: string;
      size: number;
      lastModified: number;
    }>;
  }>;
  readPdfBase64: (opts: { uri: string }) => Promise<{
    base64: string;
    sha256: string;
    size: number;
  }>;
  inspectMaktabAndProviders: () => Promise<{
    sdkInt: number;
    hasManageExternalStorage: boolean;
    maktabDocumentProviderFound: boolean;
    documentProviders: Array<{ packageName: string; authority: string }>;
  }>;
  getPendingSharedPdfs: () => Promise<{
    items: Array<{ uri: string; name: string; size: number }>;
  }>;
  getSecurityStatus: () => Promise<{
    keystoreAvailable: boolean;
    aliasExists: boolean;
    algorithm: string;
    isDebuggable: boolean;
    networkCleartextAllowed: boolean;
  }>;
  encryptVaultEntry: (opts: { aliasKey: string; plaintext: string }) => Promise<{
    ciphertextBase64: string;
    ivBase64: string;
  }>;
  decryptVaultEntry: (opts: {
    aliasKey: string;
    ciphertextBase64: string;
    ivBase64: string;
  }) => Promise<{ plaintext: string }>;
  openInternalBrowser: (opts: { url: string; allowedDomains: string[] }) => Promise<{
    action: 'closed' | 'download_pdf' | 'page_opened';
    pdfUrl?: string;
    title?: string;
    finalUrl?: string;
  }>;
  startNativeDownload: (opts: { url: string; fileName: string; title: string }) => Promise<{
    downloadId: number;
    destinationPath: string;
  }>;
  getNativeDownloadStatus: (opts: { downloadId: number }) => Promise<{
    status: 'pending' | 'running' | 'paused' | 'successful' | 'failed';
    bytesDownloaded: number;
    totalBytes: number;
    localUri?: string;
    reason?: string;
  }>;
  scheduleBackgroundWork: (opts: {
    taskId: string;
    taskKind: string;
    intervalHours: number;
  }) => Promise<{ scheduled: boolean; uniqueWorkName: string }>;
  cancelBackgroundWork: (opts: { taskId: string }) => Promise<{ cancelled: boolean }>;
  syncBookToSqlite: (opts: {
    id: string;
    title: string;
    author: string;
    categoryId: string;
    pageCount: number;
    fileSize: number;
    fileName: string;
    relativePath: string;
    sha256: string;
  }) => Promise<{ synced: boolean }>;
  getSqliteStats: () => Promise<{
    booksCount: number;
    downloadsCount: number;
    tasksCount: number;
    logsCount: number;
    dbPath: string;
  }>;
  postLocalNotification: (opts: {
    title: string;
    body: string;
    channelId?: string;
  }) => Promise<{ posted: boolean }>;
  addListener?: (
    eventName: 'sharedPdfsReceived',
    listenerFunc: (data: { items: Array<{ uri: string; name: string; size: number }> }) => void
  ) => Promise<{ remove: () => Promise<void> }>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    IslamicLibraryNative?: IslamicLibraryNativePlugin;
  };
}

export function getCapacitorBridge(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap ?? null;
}

export function getNativeLibraryPlugin(): IslamicLibraryNativePlugin | null {
  const cap = getCapacitorBridge();
  if (!cap?.isNativePlatform?.() || cap?.getPlatform?.() !== 'android') return null;
  return cap.Plugins?.IslamicLibraryNative ?? null;
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function detectEnvironmentCapabilities(): NativeEnvironmentCapabilities {
  const cap = getCapacitorBridge();
  const isNativeAndroid = Boolean(
    cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android'
  );

  return {
    runtime: isNativeAndroid ? 'capacitor-android' : 'web-browser',
    supportsDirectorySAF: isNativeAndroid,
    isNativeAndroid,
    maktabDiagnosticSummary: isNativeAndroid
      ? 'جسر Android الأصلي نشط: يدعم فحص الذاكرة الكاملة (MANAGE_EXTERNAL_STORAGE) وSQLite وAndroid Keystore وDownloadManager وWorkManager وWebView الداخلي.'
      : 'وضع الويب المحلي نشط: يدعم IndexedDB وخادم Express للبحث والذكاء الاصطناعي وتنزيل PDF، بينما يتاح الجسر الأصلي الكامل في نسخة Android APK.',
  };
}

