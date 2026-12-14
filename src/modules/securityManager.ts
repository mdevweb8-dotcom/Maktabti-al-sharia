import { libraryDb } from '../db/libraryDb';
import { getNativeLibraryPlugin } from '../native/androidBridge';
import type { OperationLevel, OperationLogRecord, SecurityPolicyConfig } from '../types/library';

export const DEFAULT_ALLOWED_DOMAINS: string[] = [
  'archive.org',
  'waqfeya.net',
  'shamela.ws',
  'islamhouse.com',
  'ketabpedia.com',
  'noor-book.com',
  'almeshkat.net',
  'islamweb.net',
];

export const DEFAULT_SECURITY_POLICY: SecurityPolicyConfig = {
  id: 'security_policy',
  enforceHttpsOnly: true,
  blockPrivateNetworks: true,
  verifyPdfHeaderMagic: true,
  allowedDomains: DEFAULT_ALLOWED_DOMAINS,
  updatedAt: Date.now(),
};

export async function logOperation(
  module: string,
  level: OperationLevel,
  message: string,
  details?: string
): Promise<OperationLogRecord> {
  const entry: OperationLogRecord = {
    id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    module,
    level,
    message,
    details,
  };
  try {
    await libraryDb.saveOperationLog(entry);
  } catch {
    // Non-fatal if IndexedDB isn't ready
  }
  return entry;
}

export async function getSecurityPolicy(): Promise<SecurityPolicyConfig> {
  const existing = await libraryDb.getSecurityPolicy();
  if (existing) return existing;
  await libraryDb.saveSecurityPolicy(DEFAULT_SECURITY_POLICY);
  return DEFAULT_SECURITY_POLICY;
}

export async function saveSecurityPolicy(policy: SecurityPolicyConfig): Promise<SecurityPolicyConfig> {
  const updated: SecurityPolicyConfig = { ...policy, id: 'security_policy', updatedAt: Date.now() };
  await libraryDb.saveSecurityPolicy(updated);
  await logOperation('SecurityManager', 'info', 'تم تحديث سياسة الأمان والروابط الموثوقة');
  return updated;
}

function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '[::1]' ||
    h.endsWith('.local') ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  );
}

export function validateExternalUrl(
  rawUrl: string,
  policy: SecurityPolicyConfig,
  requireAllowlist = false
): { ok: boolean; normalizedUrl?: string; hostname?: string; reason?: string } {
  try {
    const trimmed = rawUrl.trim();
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);

    if (policy.enforceHttpsOnly && parsed.protocol !== 'https:') {
      return { ok: false, reason: 'سياسة الأمان تشترط استخدام HTTPS المشفر فقط.' };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, reason: 'البروتوكول غير مدعوم.' };
    }
    if (policy.blockPrivateNetworks && isPrivateHost(parsed.hostname)) {
      return { ok: false, reason: 'تم حظر الشبكات المحلية أو العناوين الخاصة.' };
    }

    if (requireAllowlist && policy.allowedDomains.length > 0) {
      const host = parsed.hostname.toLowerCase();
      const matched = policy.allowedDomains.some(
        (d) => host === d.toLowerCase() || host.endsWith(`.${d.toLowerCase()}`)
      );
      if (!matched) {
        return {
          ok: false,
          reason: `النطاق (${parsed.hostname}) غير مدرج في قائمة المواقع الإسلامية الموثوقة.`,
        };
      }
    }

    return { ok: true, normalizedUrl: parsed.toString(), hostname: parsed.hostname };
  } catch {
    return { ok: false, reason: 'صيغة الرابط غير صالحة.' };
  }
}

export async function inspectNativeSecurityStatus(): Promise<{
  nativeAvailable: boolean;
  keystoreAvailable: boolean;
  aliasExists: boolean;
  algorithm: string;
  isDebuggable: boolean;
  networkCleartextAllowed: boolean;
}> {
  const native = getNativeLibraryPlugin();
  if (!native) {
    return {
      nativeAvailable: false,
      keystoreAvailable: false,
      aliasExists: false,
      algorithm: 'الخادم المشفر (Server-Side Proxy)',
      isDebuggable: false,
      networkCleartextAllowed: false,
    };
  }
  const status = await native.getSecurityStatus();
  return {
    nativeAvailable: true,
    ...status,
  };
}
