import { libraryDb } from '../db/libraryDb';
import type { AiProviderConfig, ApiUsageRecord } from '../types/library';
import { logOperation } from './securityManager';

export const DEFAULT_AI_PROVIDERS: AiProviderConfig[] = [
  {
    id: 'gemini-hydrogen',
    name: 'المستشار العلمي المتقدم (Gemini 4 Hydrogen)',
    modelId: 'gemini-4-hydrogen',
    description: 'نموذج متوازن للمهام البحثية، وتنسيق وكيل المكتبة، وربط الاستعلامات الشرعية.',
    isActive: true,
    supportsSearchGrounding: true,
    supportsToolCalling: true,
    preferOfflineFirst: true,
    updatedAt: Date.now(),
  },
  {
    id: 'gemini-flash-lite',
    name: 'المساعد السريع الاقتصادي (Gemini 3.5 Flash Lite)',
    modelId: 'gemini-3.5-flash-lite',
    description: 'استجابة سريعة وخفيفة للأسئلة المباشرة وتقليل استهلاك الحصة.',
    isActive: false,
    supportsSearchGrounding: true,
    supportsToolCalling: true,
    preferOfflineFirst: true,
    updatedAt: Date.now(),
  },
  {
    id: 'groq-llama-70b',
    name: 'وكيل Groq السريع (Llama 3.3 70B Versatile)',
    modelId: 'llama-3.3-70b-versatile',
    description: 'محرك Groq فائق السرعة مع دعم استدعاء الأدوات والتحويل التلقائي مع Gemini.',
    isActive: false,
    supportsSearchGrounding: false,
    supportsToolCalling: true,
    preferOfflineFirst: true,
    updatedAt: Date.now(),
  },
  {
    id: 'groq-llama-8b',
    name: 'محرك Groq الاقتصادي (Llama 3.1 8B Instant)',
    modelId: 'llama-3.1-8b-instant',
    description: 'استجابة فورية خفيفة على Groq مناسب للمحادثات السريعة والبديل الاحتياطي.',
    isActive: false,
    supportsSearchGrounding: false,
    supportsToolCalling: true,
    preferOfflineFirst: true,
    updatedAt: Date.now(),
  },
];

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return '';
  }
  return '';
}

export async function ensureAiProvidersSeeded(): Promise<AiProviderConfig[]> {
  const existing = await libraryDb.getAllAiProviders();
  if (existing.length === 0) {
    for (const p of DEFAULT_AI_PROVIDERS) {
      await libraryDb.saveAiProvider(p);
    }
    return DEFAULT_AI_PROVIDERS;
  }

  const existingIds = new Set(existing.map((p) => p.id));
  const merged = [...existing];
  for (const def of DEFAULT_AI_PROVIDERS) {
    if (!existingIds.has(def.id)) {
      await libraryDb.saveAiProvider(def);
      merged.push(def);
    }
  }
  return merged;
}

export async function setActiveAiProvider(providerId: string): Promise<AiProviderConfig[]> {
  const providers = await ensureAiProvidersSeeded();
  const updated: AiProviderConfig[] = [];
  for (const p of providers) {
    const next: AiProviderConfig = {
      ...p,
      isActive: p.id === providerId,
      updatedAt: Date.now(),
    };
    await libraryDb.saveAiProvider(next);
    updated.push(next);
  }
  await logOperation('AiProviderManager', 'info', `تم تفعيل ملف النموذج: ${providerId}`);
  return updated;
}

export async function toggleProviderOfflinePreference(
  providerId: string,
  preferOfflineFirst: boolean
): Promise<AiProviderConfig[]> {
  const providers = await ensureAiProvidersSeeded();
  const updated: AiProviderConfig[] = [];
  for (const p of providers) {
    if (p.id === providerId) {
      const next = { ...p, preferOfflineFirst, updatedAt: Date.now() };
      await libraryDb.saveAiProvider(next);
      updated.push(next);
    } else {
      updated.push(p);
    }
  }
  return updated;
}

export interface ServerHealthSlotStatus {
  slotId: string;
  provider?: 'gemini' | 'groq';
  status: 'healthy' | 'quota_exceeded' | 'blocked';
  cooldownUntil: number;
}

export interface ServerHealthStatus {
  reachable: boolean;
  hasGeminiKey: boolean;
  hasGroqKey?: boolean;
  geminiSlotCount?: number;
  groqSlotCount?: number;
  configuredSlotCount?: number;
  healthySlotCount?: number;
  failoverEnabled?: boolean;
  slots?: ServerHealthSlotStatus[];
  defaultModel: string;
  supportedModels: string[];
  checkedAt: number;
}

export async function checkAiServerHealth(): Promise<ServerHealthStatus> {
  const baseUrl = getApiBaseUrl();
  try {
    const resp = await fetch(`${baseUrl}/api/health`, {
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) {
      return {
        reachable: false,
        hasGeminiKey: false,
        hasGroqKey: false,
        geminiSlotCount: 0,
        groqSlotCount: 0,
        configuredSlotCount: 0,
        healthySlotCount: 0,
        failoverEnabled: true,
        slots: [],
        defaultModel: 'gemini-4-hydrogen',
        supportedModels: [],
        checkedAt: Date.now(),
      };
    }
    const json = (await resp.json()) as {
      ok?: boolean;
      hasGeminiKey?: boolean;
      hasGroqKey?: boolean;
      geminiSlotCount?: number;
      groqSlotCount?: number;
      configuredSlotCount?: number;
      healthySlotCount?: number;
      failoverEnabled?: boolean;
      slots?: ServerHealthSlotStatus[];
      defaultModel?: string;
      supportedModels?: string[];
    };
    return {
      reachable: Boolean(json.ok),
      hasGeminiKey: Boolean(json.hasGeminiKey),
      hasGroqKey: Boolean(json.hasGroqKey),
      geminiSlotCount: json.geminiSlotCount ?? (json.hasGeminiKey ? 1 : 0),
      groqSlotCount: json.groqSlotCount ?? (json.hasGroqKey ? 1 : 0),
      configuredSlotCount: json.configuredSlotCount ?? (json.hasGeminiKey ? 1 : 0),
      healthySlotCount: json.healthySlotCount ?? (json.hasGeminiKey ? 1 : 0),
      failoverEnabled: json.failoverEnabled ?? true,
      slots: json.slots ?? [],
      defaultModel: json.defaultModel || 'gemini-4-hydrogen',
      supportedModels: json.supportedModels || [],
      checkedAt: Date.now(),
    };
  } catch {
    return {
      reachable: false,
      hasGeminiKey: false,
      hasGroqKey: false,
      geminiSlotCount: 0,
      groqSlotCount: 0,
      configuredSlotCount: 0,
      healthySlotCount: 0,
      failoverEnabled: true,
      slots: [],
      defaultModel: 'gemini-4-hydrogen',
      supportedModels: [],
      checkedAt: Date.now(),
    };
  }
}

export async function recordApiUsage(entry: Omit<ApiUsageRecord, 'id' | 'timestamp'>): Promise<ApiUsageRecord> {
  const record: ApiUsageRecord = {
    id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    ...entry,
  };
  await libraryDb.saveApiUsage(record);
  return record;
}
