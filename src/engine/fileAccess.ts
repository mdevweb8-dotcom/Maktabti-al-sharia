export interface DiscoveredFileEntry {
  file: File;
  fileHandle?: FileSystemFileHandle;
  relativePath: string;
}

export function isCrossOriginSubframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self === window.top) return false;
    // Accessing top.location.href throws SecurityError if cross-origin
    void window.top?.location?.href;
    return false;
  } catch {
    return true;
  }
}

export function supportsFileSystemAccess(): boolean {
  if (typeof window === 'undefined') return false;
  if (isCrossOriginSubframe()) return false;
  return (
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
    'function'
  );
}

export type SafPickOutcome =
  | { status: 'picked'; handle: FileSystemDirectoryHandle }
  | { status: 'cancelled' }
  | { status: 'fallback-needed' };

export async function pickDirectoryWithSAF(): Promise<SafPickOutcome> {
  if (!supportsFileSystemAccess()) {
    return { status: 'fallback-needed' };
  }
  const win = window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
  };
  if (!win.showDirectoryPicker) {
    return { status: 'fallback-needed' };
  }
  try {
    const handle = await win.showDirectoryPicker({ mode: 'read' });
    return { status: 'picked', handle };
  } catch (err) {
    const domErr = err as DOMException | undefined;
    if (domErr?.name === 'AbortError') {
      return { status: 'cancelled' };
    }
    // Cross-origin subframe or blocked FS access -> transparently fall back to folder input
    if (
      domErr?.name === 'SecurityError' ||
      (err instanceof Error && /cross origin|sub frame|not allowed/i.test(err.message))
    ) {
      return { status: 'fallback-needed' };
    }
    return { status: 'fallback-needed' };
  }
}

export async function verifyDirectoryPermission(
  handle: FileSystemDirectoryHandle,
  requestIfNeeded = false
): Promise<boolean> {
  try {
    const h = handle as FileSystemDirectoryHandle & {
      queryPermission?: (desc: { mode: 'read' }) => Promise<PermissionState>;
      requestPermission?: (desc: { mode: 'read' }) => Promise<PermissionState>;
    };
    if (!h.queryPermission) return true;
    const state = await h.queryPermission({ mode: 'read' });
    if (state === 'granted') return true;
    if (requestIfNeeded && h.requestPermission) {
      const requested = await h.requestPermission({ mode: 'read' });
      return requested === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

export async function scanDirectoryRecursively(
  dirHandle: FileSystemDirectoryHandle,
  prefixPath = ''
): Promise<DiscoveredFileEntry[]> {
  const results: DiscoveredFileEntry[] = [];
  const dir = dirHandle as FileSystemDirectoryHandle & {
    values: () => AsyncIterable<FileSystemHandle>;
  };

  for await (const entry of dir.values()) {
    const relPath = prefixPath ? `${prefixPath}/${entry.name}` : entry.name;
    if (entry.kind === 'file') {
      if (entry.name.toLowerCase().endsWith('.pdf')) {
        try {
          const fileHandle = entry as FileSystemFileHandle;
          const file = await fileHandle.getFile();
          results.push({
            file,
            fileHandle,
            relativePath: relPath,
          });
        } catch {
          // Skip unreadable entry gracefully
        }
      }
    } else if (entry.kind === 'directory') {
      try {
        const subResults = await scanDirectoryRecursively(
          entry as FileSystemDirectoryHandle,
          relPath
        );
        results.push(...subResults);
      } catch {
        // Skip restricted subfolder gracefully
      }
    }
  }
  return results;
}
