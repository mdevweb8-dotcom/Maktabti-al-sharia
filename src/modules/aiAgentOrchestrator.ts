import { SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import { normalizeArabic } from '../engine/arabicNormalizer';
import { searchLibraryOffline } from '../engine/searchEngine';
import type {
  AgentToolAction,
  AiChatMessage,
  BookPagesRecord,
  BookRecord,
  FailoverHandoffInfo,
  LocalBookBrowseSnippet,
  OnlineBookCandidate,
  SecurityPolicyConfig,
} from '../types/library';
import { getApiBaseUrl, recordApiUsage } from './aiProviderManager';
import { inspectUrlWithBrowserEngine } from './browserAutomationEngine';
import { searchOnlineIslamicBooks } from './onlineSearchEngine';
import { logOperation } from './securityManager';

export interface AgentTurnContext {
  books: BookRecord[];
  pagesByBook: Map<string, BookPagesRecord>;
  modelId: string;
  history: AiChatMessage[];
  securityPolicy: SecurityPolicyConfig;
  onTriggerOnlineSearch: (query: string) => void;
  onTriggerOpenBrowser: (url: string) => void;
  onQueuePdfDownload: (url: string, title: string) => void;
}

function browseLocalBookPages(
  books: BookRecord[],
  pagesByBook: Map<string, BookPagesRecord>,
  bookTitle: string,
  query?: string,
  pageNumber?: number
): { matchedBook: BookRecord | null; snippets: LocalBookBrowseSnippet[]; contextText: string } {
  const active = books.filter((b) => !b.isExcluded);
  const normTarget = normalizeArabic(bookTitle);
  const matchedBook =
    active.find((b) => normalizeArabic(b.title).includes(normTarget)) ??
    active.find((b) => normTarget.includes(normalizeArabic(b.title))) ??
    searchLibraryOffline(bookTitle, active, pagesByBook)[0]?.book ??
    null;

  if (!matchedBook) {
    return {
      matchedBook: null,
      snippets: [],
      contextText: `لم يُعثر على كتاب بعنوان "${bookTitle}" في المكتبة المحلية.`,
    };
  }

  const pagesRecord = pagesByBook.get(matchedBook.id);
  const pages = pagesRecord?.pages ?? [];
  const snippets: LocalBookBrowseSnippet[] = [];

  if (query && query.trim()) {
    const normQ = normalizeArabic(query);
    const tokens = normQ.split(' ').filter((t) => t.length >= 2);
    for (const p of pages) {
      if (!p.normalizedText) continue;
      if (p.normalizedText.includes(normQ) || (tokens.length > 0 && tokens.every((t) => p.normalizedText.includes(t)))) {
        snippets.push({
          bookId: matchedBook.id,
          title: matchedBook.title,
          author: matchedBook.author,
          pageNumber: p.pageNumber,
          excerpt: p.text.slice(0, 420),
        });
        if (snippets.length >= 4) break;
      }
    }
  }

  if (snippets.length === 0 && pages.length > 0) {
    const targetPage = Math.max(1, pageNumber || matchedBook.lastReadPage || 1);
    const startIdx = Math.max(
      0,
      pages.findIndex((p) => p.pageNumber >= targetPage)
    );
    const slice = pages.slice(startIdx, startIdx + 3);
    for (const p of slice) {
      if (p.text.trim()) {
        snippets.push({
          bookId: matchedBook.id,
          title: matchedBook.title,
          author: matchedBook.author,
          pageNumber: p.pageNumber,
          excerpt: p.text.slice(0, 480),
        });
      }
    }
  }

  const tocLines = matchedBook.toc
    .slice(0, 10)
    .map((t) => `- ${t.title} (ص ${t.pageNumber})`)
    .join('\n');

  const contextText = [
    `الكتاب: ${matchedBook.title} | المؤلف: ${matchedBook.author} | الصفحات: ${matchedBook.pageCount}`,
    tocLines ? `الفهرس:\n${tocLines}` : '',
    snippets.length > 0
      ? `مقتطفات الصفحات:\n${snippets.map((s) => `[صفحة ${s.pageNumber}]: ${s.excerpt}`).join('\n')}`
      : `نبذة الكتاب: ${matchedBook.excerpt || 'لا يتوفر نص مستخرج من هذا الملف.'}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { matchedBook, snippets, contextText };
}

export async function runAgentOrchestratorTurn(
  userPrompt: string,
  ctx: AgentTurnContext
): Promise<AiChatMessage> {
  const startedAt = Date.now();
  const baseUrl = getApiBaseUrl();

  const activeBooks = ctx.books.filter((b) => !b.isExcluded);
  const librarySummary = activeBooks
    .slice(0, 40)
    .map(
      (b) =>
        `- ${b.title} | المؤلف: ${b.author} | التصنيف: ${
          SHARIA_SCIENCE_MAP[b.primaryCategoryId]?.name ?? b.primaryCategoryId
        } | الصفحات: ${b.pageCount}`
    )
    .join('\n');

  try {
    const resp = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: userPrompt,
        history: ctx.history.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        librarySummary,
        model: ctx.modelId,
      }),
      signal: AbortSignal.timeout(30000),
    });

    const data = (await resp.json()) as {
      reply?: string;
      toolActions?: AgentToolAction[];
      model?: string;
      latencyMs?: number;
      usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
      failover?: FailoverHandoffInfo;
      error?: string;
    };

    if (!resp.ok) {
      await recordApiUsage({
        feature: 'ai-assistant',
        modelId: ctx.modelId,
        promptTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        latencyMs: Date.now() - startedAt,
        status: 'error',
        errorMessage: data.error || `HTTP ${resp.status}`,
      });
      throw new Error(data.error || 'تعذر الاتصال بخادم الذكاء الاصطناعي.');
    }

    const toolActions = data.toolActions ?? [];
    const executedSummary: string[] = [];
    const onlineCandidatesMap = new Map<string, OnlineBookCandidate>();
    const localSnippets: LocalBookBrowseSnippet[] = [];
    const toolContextChunks: string[] = [];

    for (const action of toolActions) {
      if (action.name === 'search_local_library') {
        const q = String(action.args?.query || '').trim();
        if (q) {
          const hits = searchLibraryOffline(q, ctx.books, ctx.pagesByBook);
          executedSummary.push(
            hits.length > 0
              ? `تم البحث محلياً عن "${q}" والعثور على ${hits.length} كتاب`
              : `لم يُعثر على نتائج في الكتب المحلية لـ "${q}"`
          );
          for (const h of hits.slice(0, 4)) {
            const firstSnippet = h.snippets[0];
            if (firstSnippet) {
              localSnippets.push({
                bookId: h.book.id,
                title: h.book.title,
                author: h.book.author,
                pageNumber: firstSnippet.pageNumber,
                excerpt: firstSnippet.text,
              });
            }
            toolContextChunks.push(
              `نتيجة محلية: ${h.book.title} (${h.book.author}) — ${
                firstSnippet ? `[ص ${firstSnippet.pageNumber}] ${firstSnippet.text}` : h.book.excerpt
              }`
            );
          }
        }
      } else if (action.name === 'read_local_book_content') {
        const title = String(action.args?.bookTitle || '').trim();
        const q = action.args?.query ? String(action.args.query) : undefined;
        const pNum = action.args?.pageNumber ? Number(action.args.pageNumber) : undefined;
        if (title) {
          const browsed = browseLocalBookPages(ctx.books, ctx.pagesByBook, title, q, pNum);
          localSnippets.push(...browsed.snippets);
          toolContextChunks.push(browsed.contextText);
          executedSummary.push(
            browsed.matchedBook
              ? `تم تصفح كتاب "${browsed.matchedBook.title}" (${browsed.snippets.length} مقاطع)`
              : `تعذر العثور على كتاب بعنوان "${title}" في مكتبتك`
          );
        }
      } else if (action.name === 'search_online_books') {
        const q = String(action.args?.query || '').trim();
        if (q) {
          const online = await searchOnlineIslamicBooks(q, true);
          for (const item of online.archiveResults) {
            onlineCandidatesMap.set(item.id, item);
          }
          executedSummary.push(
            `تم جلب ${online.archiveResults.length} كتاب من الإنترنت للاستعلام "${q}"`
          );
          ctx.onTriggerOnlineSearch(q);
          toolContextChunks.push(
            [
              `نتائج البحث عبر الإنترنت عن "${q}":`,
              online.aiSummary ? `ملخص المصادر: ${online.aiSummary}` : '',
              ...online.archiveResults
                .slice(0, 5)
                .map(
                  (r) =>
                    `- ${r.title} (${r.author}) | ${r.pdfUrl ? 'يتوفر رابط PDF مباشر للتحميل' : 'صفحة عرض'} | ${r.pageUrl}`
                ),
            ]
              .filter(Boolean)
              .join('\n')
          );
        }
      } else if (action.name === 'browse_online_page') {
        const url = String(action.args?.url || '').trim();
        if (url) {
          try {
            const inspected = await inspectUrlWithBrowserEngine(url, ctx.securityPolicy);
            executedSummary.push(
              `تم تصفح الصفحة "${inspected.title}" واستخراج ${inspected.pdfLinks.length} رابط PDF`
            );
            toolContextChunks.push(
              `محتوى الصفحة (${inspected.title}):\n${inspected.excerpt}\nروابط PDF: ${inspected.pdfLinks
                .map((l) => `${l.label}: ${l.url}`)
                .join(' | ')}`
            );
            for (let i = 0; i < inspected.pdfLinks.length; i++) {
              const lnk = inspected.pdfLinks[i];
              onlineCandidatesMap.set(`web-pdf-${i}-${lnk.url}`, {
                id: `web-pdf-${Date.now()}-${i}`,
                title: lnk.label || inspected.title,
                author: 'مستخرج من الويب',
                description: inspected.excerpt.slice(0, 140),
                source: 'المتصفح الذكي',
                pageUrl: inspected.finalUrl,
                pdfUrl: lnk.url,
                fileSize: 0,
                downloads: 0,
              });
            }
          } catch (browseErr) {
            executedSummary.push(
              `تعذر تصفح الرابط: ${browseErr instanceof Error ? browseErr.message : url}`
            );
          }
        }
      } else if (action.name === 'open_internal_browser') {
        const url = String(action.args?.url || '').trim();
        if (url) {
          ctx.onTriggerOpenBrowser(url);
          executedSummary.push(`تم تجهيز المتصفح الداخلي للرابط: ${url}`);
        }
      } else if (action.name === 'queue_pdf_download') {
        const url = String(action.args?.url || '').trim();
        const title = String(action.args?.title || 'كتاب إسلامي').trim();
        if (url) {
          ctx.onQueuePdfDownload(url, title);
          executedSummary.push(`بدأ تنزيل "${title}" وإضافته لمكتبتك.`);
        }
      }
    }

    let finalText = data.reply?.trim() || '';
    let finalModel = data.model || ctx.modelId;
    let totalPromptTokens = data.usage?.promptTokens ?? 0;
    let totalOutputTokens = data.usage?.outputTokens ?? 0;
    let totalTokens = data.usage?.totalTokens ?? 0;
    let failoverInfo = data.failover;

    // Perform synthesis turn if tools fetched concrete content/books so Gemini responds with grounded details
    if (toolContextChunks.length > 0) {
      try {
        const synthResp = await fetch(`${baseUrl}/api/ai/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `بناءً على نتائج التصفح والبحث المسترجعة في السياق، قدّم إجابة واضحة ومنظمة لطلب المستخدم: "${userPrompt}"، مع الإشارة إلى الكتب أو الصفحات أو أزرار التحميل الظاهرة للمستخدم.`,
            history: ctx.history.slice(-6).map((m) => ({ role: m.role, text: m.text })),
            librarySummary,
            toolContext: toolContextChunks.join('\n\n'),
            model: finalModel,
            disableTools: true,
          }),
          signal: AbortSignal.timeout(25000),
        });
        if (synthResp.ok) {
          const synthData = (await synthResp.json()) as {
            reply?: string;
            model?: string;
            usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
            failover?: FailoverHandoffInfo;
          };
          if (synthData.reply?.trim()) {
            finalText = synthData.reply.trim();
          }
          if (synthData.model) finalModel = synthData.model;
          if (synthData.failover?.switched) failoverInfo = synthData.failover;
          totalPromptTokens += synthData.usage?.promptTokens ?? 0;
          totalOutputTokens += synthData.usage?.outputTokens ?? 0;
          totalTokens += synthData.usage?.totalTokens ?? 0;
        }
      } catch {
        // Keep initial reply or fallback summary
      }
    }

    await recordApiUsage({
      feature: toolActions.length > 0 ? 'agent-orchestrator' : 'ai-assistant',
      modelId: finalModel,
      promptTokens: totalPromptTokens,
      outputTokens: totalOutputTokens,
      totalTokens,
      latencyMs: Date.now() - startedAt,
      status: 'success',
    });

    if (failoverInfo?.switched) {
      await logOperation(
        'AiAgentOrchestrator',
        'warning',
        `انتقال تلقائي من (${failoverInfo.fromTarget}) إلى (${failoverInfo.toTarget})`,
        `${failoverInfo.reason} | ${failoverInfo.handoffSummary}`
      );
    }

    await logOperation(
      'AiAgentOrchestrator',
      'info',
      `استجابة النموذج ${finalModel}`,
      toolActions.length > 0 ? `أدوات منفذة: ${toolActions.map((a) => a.name).join(', ')}` : undefined
    );

    const fallbackText =
      executedSummary.length > 0
        ? `تم تنفيذ الإجراءات المطلوبة:\n${executedSummary.map((s) => `• ${s}`).join('\n')}`
        : 'تمت معالجة طلبك بنجاح.';

    return {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'model',
      text: finalText || fallbackText,
      createdAt: Date.now(),
      modelId: finalModel,
      toolActions,
      executedSummary,
      failover: failoverInfo,
      onlineCandidates: Array.from(onlineCandidatesMap.values()),
      localSnippets: localSnippets.slice(0, 6),
    };
  } catch (err) {
    // Graceful local + Archive.org offline-capable fallback when AI endpoint isn't available
    const localHits = searchLibraryOffline(userPrompt, ctx.books, ctx.pagesByBook);
    const localSnippets: LocalBookBrowseSnippet[] = [];
    for (const h of localHits.slice(0, 4)) {
      if (h.snippets[0]) {
        localSnippets.push({
          bookId: h.book.id,
          title: h.book.title,
          author: h.book.author,
          pageNumber: h.snippets[0].pageNumber,
          excerpt: h.snippets[0].text,
        });
      }
    }
    if (localHits.length > 0) {
      const localSummary = localHits
        .slice(0, 4)
        .map((h) => `• ${h.book.title} (${h.book.author})`)
        .join('\n');
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'model',
        text: `تعذر الاتصال بخادم الذكاء الاصطناعي الآن (${
          err instanceof Error ? err.message : 'غير متصل'
        })، ولكنني بحثت لك في مكتبتك المحلية ووجدت الكتب التالية:\n${localSummary}`,
        createdAt: Date.now(),
        modelId: 'offline-local-search',
        localSnippets,
      };
    }
    throw err;
  }
}
