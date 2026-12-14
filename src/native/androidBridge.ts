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
      ? 'جسر Android الأصلي نشط: عند منح إذن الوصول الكامل لذاكرة التخزين (MANAGE_EXTERNAL_STORAGE) يتم فحص جميع المجلدات المشتركة بما فيها مجلدات تطبيق مكتب إن وُجدت في التخزين المشترك، مع دعم ACTION_SEND ومزودي الوثائق.'
      : 'وضع الويب المحلي نشط: المتصفح لا يمنح صلاحية الوصول الكامل للذاكرة الداخلية لأسباب أمنية، بينما في نسخة Android APK يطلب التطبيق إذن الوصول الكامل لذاكرة التخزين ويفحص جميع ملفات PDF تلقائياً.',
  };
}
