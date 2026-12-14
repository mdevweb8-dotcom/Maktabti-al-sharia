import type { OnlineBookCandidate } from '../types/library';
import { getApiBaseUrl, recordApiUsage } from './aiProviderManager';
import { logOperation } from './securityManager';

export interface OnlineSearchResponse {
  query: string;
  archiveResults: OnlineBookCandidate[];
  aiSummary: string;
  webLinks: Array<{ title: string; uri: string }>;
  latencyMs: number;
  usedDirectArchiveFallback: boolean;
}

async function searchArchiveDirectFallback(query: string): Promise<OnlineBookCandidate[]> {
  const archiveUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
    `(${query}) AND mediatype:(texts)`
  )}&fl[]=identifier,title,creator,description,downloads&sort[]=downloads desc&rows=8&output=json`;

  const resp = await fetch(archiveUrl, { signal: AbortSignal.timeout(9000) });
  if (!resp.ok) return [];
  const json = (await resp.json()) as {
    response?: {
      docs?: Array<{
        identifier: string;
        title?: string | string[];
        creator?: string | string[];
        description?: string | string[];
        downloads?: number;
      }>;
    };
  };

  const docs = json.response?.docs ?? [];
  const settled = await Promise.allSettled(
    docs.slice(0, 6).map(async (doc) => {
      const title = Array.isArray(doc.title) ? doc.title[0] : doc.title || doc.identifier;
      const author = Array.isArray(doc.creator)
        ? doc.creator.join('، ')
        : doc.creator || 'غير محدد';
      const rawDesc = Array.isArray(doc.description)
        ? doc.description[0]
        : doc.description || '';
      const description = String(rawDesc).replace(/<[^>]+>/g, ' ').slice(0, 220).trim();

      let pdfUrl: string | null = null;
      let fileSize = 0;
      try {
        const metaResp = await fetch(
          `https://archive.org/metadata/${encodeURIComponent(doc.identifier)}/files`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (metaResp.ok) {
          const metaJson = (await metaResp.json()) as {
            result?: Array<{ name?: string; size?: string | number }>;
          };
          const pdfFile = (metaJson.result ?? []).find(
            (f) => f.name?.toLowerCase().endsWith('.pdf') && !f.name.toLowerCase().includes('_bw.pdf')
          ) ?? (metaJson.result ?? []).find((f) => f.name?.toLowerCase().endsWith('.pdf'));
          if (pdfFile?.name) {
            pdfUrl = `https://archive.org/download/${encodeURIComponent(
              doc.identifier
            )}/${encodeURIComponent(pdfFile.name)}`;
            fileSize = Number(pdfFile.size || 0);
          }
        }
      } catch {
        // Keep page URL
      }

      return {
        id: `ia-${doc.identifier}`,
        title: String(title),
        author: String(author),
        description,
        source: 'Archive.org (مباشر)',
        pageUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
        pdfUrl,
        fileSize,
        downloads: Number(doc.downloads || 0),
      } satisfies OnlineBookCandidate;
    })
  );

  return settled
    .filter((r): r is PromiseFulfilledResult<OnlineBookCandidate> => r.status === 'fulfilled')
    .map((r) => r.value);
}

export async function searchOnlineIslamicBooks(
  query: string,
  useAiGrounding = true
): Promise<OnlineSearchResponse> {
  const startedAt = Date.now();
  const baseUrl = getApiBaseUrl();

  try {
    const resp = await fetch(`${baseUrl}/api/ai/online-search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, useAiGrounding }),
      signal: AbortSignal.timeout(20000),
    });

    if (resp.ok) {
      const data = (await resp.json()) as {
        query: string;
        archiveResults: OnlineBookCandidate[];
        aiSummary: string;
        webLinks: Array<{ title: string; uri: string }>;
        latencyMs: number;
        usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
      };

      if (data.usage && data.usage.totalTokens > 0) {
        await recordApiUsage({
          feature: 'online-search',
          modelId: 'gemini-4-hydrogen',
          promptTokens: data.usage.promptTokens,
          outputTokens: data.usage.outputTokens,
          totalTokens: data.usage.totalTokens,
          latencyMs: data.latencyMs,
          status: 'success',
        });
      }

      await logOperation(
        'OnlineSearchEngine',
        'info',
        `تم البحث عن "${query}" (${data.archiveResults.length} نتيجة PDF)`
      );

      return {
        query: data.query,
        archiveResults: data.archiveResults ?? [],
        aiSummary: data.aiSummary ?? '',
        webLinks: data.webLinks ?? [],
        latencyMs: data.latencyMs ?? Date.now() - startedAt,
        usedDirectArchiveFallback: false,
      };
    }
  } catch {
    // Fallback to direct Archive.org HTTPS query (especially useful inside standalone APK)
  }

  const fallbackResults = await searchArchiveDirectFallback(query);
  await logOperation(
    'OnlineSearchEngine',
    'warning',
    `استخدام البحث المباشر عبر Archive.org للاستعلام "${query}"`,
    `النتائج: ${fallbackResults.length}`
  );

  return {
    query,
    archiveResults: fallbackResults,
    aiSummary: '',
    webLinks: [],
    latencyMs: Date.now() - startedAt,
    usedDirectArchiveFallback: true,
  };
}
