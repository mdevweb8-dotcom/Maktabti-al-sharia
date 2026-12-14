export interface NativeEnvironmentCapabilities {
  runtime: 'capacitor-android' | 'web-browser';
  supportsDirectorySAF: boolean;
  isNativeAndroid: boolean;
  maktabDiagnosticSummary: string;
}

export interface IslamicLibraryNativePlugin {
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
      ? 'جسر Android الأصلي نشط: يدعم استقبال ACTION_SEND وACTION_SEND_MULTIPLE وACTION_OPEN_DOCUMENT وفحص مزودي الوثائق الرسميين.'
      : 'وضع الويب المحلي نشط: يدعم اختيار المجلدات والملفات محلياً دون رفع أي بيانات، بينما تتطلب صلاحيات Android الأصلية (ACTION_SEND / SAF Tree / DocumentProvider) تثبيت نسخة APK المبنية عبر Capacitor.',
  };
}
