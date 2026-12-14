import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
const GROQ_MODELS = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'] as const;
const ALLOWED_MODELS = new Set<string>([...GEMINI_MODELS, ...GROQ_MODELS]);

interface ServerKeySlot {
  slotId: string;
  provider: 'gemini' | 'groq';
  key: string;
  status: 'healthy' | 'quota_exceeded' | 'blocked';
  cooldownUntil: number;
  lastError?: string;
}

const slotStates = new Map<
  string,
  { status: ServerKeySlot['status']; cooldownUntil: number; lastError?: string }
>();

function buildProviderSlots(provider: 'gemini' | 'groq', rawKeys: string[]): ServerKeySlot[] {
  const uniqueKeys = Array.from(new Set(rawKeys));
  const now = Date.now();
  return uniqueKeys.map((key, idx) => {
    const slotId = `${provider}-${idx + 1}`;
    const prev = slotStates.get(slotId);
    const expired = prev && prev.cooldownUntil > 0 && now >= prev.cooldownUntil;
    const status: ServerKeySlot['status'] = expired ? 'healthy' : prev?.status ?? 'healthy';
    return {
      slotId,
      provider,
      key,
      status,
      cooldownUntil: expired ? 0 : prev?.cooldownUntil ?? 0,
      lastError: expired ? undefined : prev?.lastError,
    };
  });
}

function getConfiguredKeyPool(): ServerKeySlot[] {
  const geminiRaw: string[] = [];
  if (process.env.GEMINI_API_KEY?.trim()) {
    geminiRaw.push(process.env.GEMINI_API_KEY.trim());
  }
  if (process.env.GEMINI_API_KEYS?.trim()) {
    for (const part of process.env.GEMINI_API_KEYS.split(',')) {
      const trimmed = part.trim();
      if (trimmed) geminiRaw.push(trimmed);
    }
  }

  const groqRaw: string[] = [];
  if (process.env.GROQ_API_KEY?.trim()) {
    groqRaw.push(process.env.GROQ_API_KEY.trim());
  }
  if (process.env.GROQ_API_KEYS?.trim()) {
    for (const part of process.env.GROQ_API_KEYS.split(',')) {
      const trimmed = part.trim();
      if (trimmed) groqRaw.push(trimmed);
    }
  }

  return [
    ...buildProviderSlots('gemini', geminiRaw),
    ...buildProviderSlots('groq', groqRaw),
  ];
}

function createGeminiClientForKey(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaOrBlockedError(err: unknown): { matched: boolean; kind: 'quota_exceeded' | 'blocked'; label: string } {
  const msg = (err instanceof Error ? err.message : String(err)).toUpperCase();
  if (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('QUOTA') ||
    msg.includes('RATE_LIMIT') ||
    msg.includes('TOO_MANY_REQUESTS')
  ) {
    return { matched: true, kind: 'quota_exceeded', label: 'نفاد الحصة أو تجاوز حد الطلبات (429)' };
  }
  if (
    msg.includes('403') ||
    msg.includes('401') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('BLOCKED') ||
    msg.includes('SUSPENDED')
  ) {
    return { matched: true, kind: 'blocked', label: 'حظر الصلاحية أو تعذر الاعتماد (403/401)' };
  }
  return { matched: false, kind: 'quota_exceeded', label: '' };
}

function buildArabicHandoffSummary(
  history: Array<{ role: 'user' | 'model'; text: string }>,
  currentMessage: string,
  librarySummary: string
): string {
  const recent = history.slice(-6);
  const userTopics = recent
    .filter((m) => m.role === 'user' && m.text.trim())
    .map((m) => m.text.trim().slice(0, 120));
  const lastModelReply = recent
    .filter((m) => m.role === 'model' && m.text.trim())
    .slice(-1)[0]?.text
    ?.trim()
    .slice(0, 220);

  const parts: string[] = [];
  parts.push(`ملخص سياق الجلسة للانتقال التلقائي:`);
  if (userTopics.length > 0) {
    parts.push(`• استفسارات المستخدم السابقة: ${userTopics.join(' | ')}`);
  }
  if (lastModelReply) {
    parts.push(`• آخر خلاصة مقدمة: ${lastModelReply}`);
  }
  if (librarySummary.trim()) {
    const bookCount = librarySummary.trim().split('\n').length;
    parts.push(`• الكتب المتاحة في ملخص المكتبة المحلية: ${bookCount} كتاباً مفهرساً.`);
  }
  parts.push(`• الطلب الحالي المطلوب إكماله: ${currentMessage.trim().slice(0, 180)}`);
  return parts.join('\n');
}

function isSafePublicUrl(rawUrl: string): { ok: boolean; url?: URL; reason?: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, reason: 'يُسمح فقط ببروتوكول HTTP/HTTPS.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return { ok: false, reason: 'تم حظر عنوان شبكة داخلي لأسباب أمنية.' };
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, reason: 'رابط غير صالح.' };
  }
}

const AGENT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'search_local_library',
    description: 'البحث في الكتب المفهرسة محلياً داخل المكتبة الإسلامية للمستخدم.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'كلمة البحث أو اسم الكتاب أو المؤلف' },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_online_books',
    description: 'البحث عن كتب إسلامية متاحة بصيغة PDF عبر المصادر المفتوحة على الإنترنت.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'اسم الكتاب أو الموضوع الشرعي للبحث عبر الإنترنت' },
      },
      required: ['query'],
    },
  },
  {
    name: 'read_local_book_content',
    description:
      'تصفح وقراءة صفحات ونصوص محددة من كتاب معين داخل مكتبة المستخدم المحلية أو البحث داخل صفحاته.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bookTitle: { type: Type.STRING, description: 'اسم الكتاب أو جزء من عنوانه' },
        query: { type: Type.STRING, description: 'موضوع أو كلمة للبحث داخل هذا الكتاب (اختياري)' },
        pageNumber: { type: Type.NUMBER, description: 'رقم الصفحة المطلوب تصفحها (اختياري)' },
      },
      required: ['bookTitle'],
    },
  },
  {
    name: 'browse_online_page',
    description:
      'تصفح وقراءة محتوى صفحة كتاب أو موقع إسلامي على الإنترنت لاستخراج نبذة الصفحة وروابط ملفات PDF المتاحة للتحميل.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: 'رابط الصفحة الكامل بصيغة HTTPS' },
      },
      required: ['url'],
    },
  },
  {
    name: 'open_internal_browser',
    description: 'فتح رابط موثوق داخل المتصفح الداخلي للتحقق من الكتب أو روابط PDF.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: 'رابط HTTPS كامل للموقع الإسلامي أو صفحة الكتاب' },
      },
      required: ['url'],
    },
  },
  {
    name: 'queue_pdf_download',
    description: 'إضافة رابط PDF مباشر وموثوق إلى مدير التنزيلات لفحصه وفهرسته في المكتبة.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: 'رابط PDF المباشر' },
        title: { type: Type.STRING, description: 'عنوان مقترح للكتاب' },
      },
      required: ['url', 'title'],
    },
  },
];

const GROQ_OPENAI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'search_local_library',
      description: 'البحث في الكتب المفهرسة محلياً داخل المكتبة الإسلامية للمستخدم.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'كلمة البحث أو اسم الكتاب أو المؤلف' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_online_books',
      description: 'البحث عن كتب إسلامية متاحة بصيغة PDF عبر المصادر المفتوحة على الإنترنت.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'اسم الكتاب أو الموضوع الشرعي للبحث عبر الإنترنت' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_local_book_content',
      description:
        'تصفح وقراءة صفحات ونصوص محددة من كتاب معين داخل مكتبة المستخدم المحلية أو البحث داخل صفحاته.',
      parameters: {
        type: 'object',
        properties: {
          bookTitle: { type: 'string', description: 'اسم الكتاب أو جزء من عنوانه' },
          query: { type: 'string', description: 'موضوع أو كلمة للبحث داخل هذا الكتاب' },
          pageNumber: { type: 'number', description: 'رقم الصفحة المطلوب تصفحها' },
        },
        required: ['bookTitle'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'browse_online_page',
      description:
        'تصفح وقراءة محتوى صفحة كتاب أو موقع إسلامي على الإنترنت لاستخراج نبذة الصفحة وروابط ملفات PDF المتاحة للتحميل.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'رابط الصفحة الكامل بصيغة HTTPS' },
        },
        required: ['url'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_internal_browser',
      description: 'فتح رابط موثوق داخل المتصفح الداخلي للتحقق من الكتب أو روابط PDF.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'رابط HTTPS كامل للموقع الإسلامي أو صفحة الكتاب' },
        },
        required: ['url'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'queue_pdf_download',
      description: 'إضافة رابط PDF مباشر وموثوق إلى مدير التنزيلات لفحصه وفهرسته في المكتبة.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'رابط PDF المباشر' },
          title: { type: 'string', description: 'عنوان مقترح للكتاب' },
        },
        required: ['url', 'title'],
      },
    },
  },
];

async function callGroqChatCompletion(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  userText: string;
  disableTools: boolean;
}) {
  const messages = [
    { role: 'system', content: params.systemInstruction },
    ...params.history.slice(-10).map((item) => ({
      role: item.role === 'model' ? 'assistant' : 'user',
      content: String(item.text || ''),
    })),
    { role: 'user', content: params.userText },
  ];

  const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages,
      temperature: 0.4,
      ...(params.disableTools ? {} : { tools: GROQ_OPENAI_TOOLS, tool_choice: 'auto' }),
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Groq HTTP ${resp.status}: ${errText.slice(0, 240)}`);
  }

  const json = (await resp.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };

  const choiceMsg = json.choices?.[0]?.message;
  const toolActions = (choiceMsg?.tool_calls ?? []).map((tc) => {
    let parsedArgs: Record<string, unknown> = {};
    try {
      parsedArgs = JSON.parse(tc.function?.arguments || '{}') as Record<string, unknown>;
    } catch {
      parsedArgs = {};
    }
    return {
      name: tc.function?.name || '',
      args: parsedArgs,
    };
  });

  return {
    reply: choiceMsg?.content ?? '',
    toolActions,
    usage: {
      promptTokens: json.usage?.prompt_tokens ?? 0,
      outputTokens: json.usage?.completion_tokens ?? 0,
      totalTokens: json.usage?.total_tokens ?? 0,
    },
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use((req, res, next) => {
    if (req.path === '/sw.js' || req.path === '/' || req.path === '/index.html') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    }
    next();
  });

  // 1. Health & Server-Managed AI Readiness
  app.get('/api/health', (_req: Request, res: Response) => {
    const pool = getConfiguredKeyPool();
    const geminiSlots = pool.filter((s) => s.provider === 'gemini');
    const groqSlots = pool.filter((s) => s.provider === 'groq');
    const healthyCount = pool.filter((s) => s.status === 'healthy').length;
    res.json({
      ok: true,
      hasGeminiKey: geminiSlots.length > 0,
      hasGroqKey: groqSlots.length > 0,
      geminiSlotCount: geminiSlots.length,
      groqSlotCount: groqSlots.length,
      configuredSlotCount: pool.length,
      healthySlotCount: healthyCount,
      failoverEnabled: true,
      defaultModel: 'gemini-4-hydrogen',
      supportedModels: Array.from(ALLOWED_MODELS),
      slots: pool.map((s) => ({
        slotId: s.slotId,
        provider: s.provider,
        status: s.status,
        cooldownUntil: s.cooldownUntil,
      })),
      timestamp: Date.now(),
    });
  });

  // 2. AI Assistant & Agent Orchestrator Route (with Automatic Failover & Handoff Summary)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const {
        message,
        history = [],
        librarySummary = '',
        model = 'gemini-4-hydrogen',
        toolContext = '',
        disableTools = false,
      } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        librarySummary?: string;
        model?: string;
        toolContext?: string;
        disableTools?: boolean;
      };

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'الرسالة مطلوبة.' });
        return;
      }

      const pool = getConfiguredKeyPool();
      if (pool.length === 0) {
        res.status(503).json({
          error:
            'لا توجد مفاتيح Gemini أو Groq مهيأة على الخادم. يرجى إضافتها في Settings > Secrets (GEMINI_API_KEY / GROQ_API_KEY).',
          code: 'AI_API_KEYS_MISSING',
        });
        return;
      }

      const requestedIsGroq = GROQ_MODELS.includes(model as (typeof GROQ_MODELS)[number]);
      const orderedModelsForProvider = (provider: 'gemini' | 'groq'): string[] => {
        if (provider === 'groq') {
          if (requestedIsGroq && ALLOWED_MODELS.has(model)) {
            return [model, ...GROQ_MODELS.filter((m) => m !== model)];
          }
          return [...GROQ_MODELS];
        }
        if (!requestedIsGroq && ALLOWED_MODELS.has(model)) {
          return [model, ...GEMINI_MODELS.filter((m) => m !== model)];
        }
        return [...GEMINI_MODELS];
      };

      const healthyPool = pool.filter((s) => s.status === 'healthy');
      const workingPool = healthyPool.length > 0 ? healthyPool : pool;
      const preferredProvider: 'gemini' | 'groq' = requestedIsGroq ? 'groq' : 'gemini';
      const orderedSlots = [
        ...workingPool.filter((s) => s.provider === preferredProvider),
        ...workingPool.filter((s) => s.provider !== preferredProvider),
      ];

      const baseSystemInstruction = [
        'أنت المساعد الذكي والمنسق العلمي لتطبيق «المكتبة الإسلامية الذكية».',
        'أجب باللغة العربية الفصيحة الواضحة وبأدب علمي رفيع.',
        'عندما يسألك المستخدم عن كتاب في مكتبته أو محتوى كتاب، استخدم read_local_book_content أو search_local_library لتصفح الصفحات الفعلية.',
        'عندما يطلب المستخدم جلب كتب من الإنترنت أو البحث عن كتاب متاح أو تصفح رابط، استخدم search_online_books أو browse_online_page.',
        librarySummary ? `\nملخص مكتبة المستخدم الحالية:\n${librarySummary}` : '',
        toolContext ? `\nنتائج التصفح والبحث المسترجعة الآن:\n${toolContext}` : '',
      ].join('\n');

      const handoffSummary = buildArabicHandoffSummary(history, message, librarySummary);
      let switched = false;
      let firstFailureLabel = '';
      const firstProviderModels = orderedModelsForProvider(orderedSlots[0].provider);
      let firstTarget = `${orderedSlots[0].slotId} / ${firstProviderModels[0]}`;
      let lastError: unknown = null;

      // Try slot + model combinations across Gemini & Groq with automatic failover + context handoff summary
      for (let sIdx = 0; sIdx < orderedSlots.length; sIdx++) {
        const slot = orderedSlots[sIdx];
        const slotModels = orderedModelsForProvider(slot.provider);

        for (let mIdx = 0; mIdx < slotModels.length; mIdx++) {
          const candidateModel = slotModels[mIdx];
          const isFallbackAttempt = sIdx > 0 || mIdx > 0;
          const userPromptText = isFallbackAttempt
            ? `${handoffSummary}\n\nبناءً على ملخص الانتقال أعلاه، أجب مباشرة عن طلب المستخدم:\n${message.trim()}`
            : message.trim();

          try {
            if (slot.provider === 'groq') {
              const groqRes = await callGroqChatCompletion({
                apiKey: slot.key,
                model: candidateModel,
                systemInstruction: baseSystemInstruction,
                history,
                userText: userPromptText,
                disableTools,
              });
              slotStates.set(slot.slotId, { status: 'healthy', cooldownUntil: 0 });
              res.json({
                reply: groqRes.reply,
                toolActions: groqRes.toolActions,
                model: candidateModel,
                providerUsed: 'groq',
                latencyMs: Date.now() - startedAt,
                usage: groqRes.usage,
                failover: isFallbackAttempt
                  ? {
                      switched: true,
                      fromTarget: firstTarget,
                      toTarget: `${slot.slotId} / ${candidateModel}`,
                      reason: firstFailureLabel || 'تعذر المسار الأساسي وتم الانتقال تلقائياً',
                      handoffSummary,
                    }
                  : undefined,
              });
              return;
            }

            const ai = createGeminiClientForKey(slot.key);
            const contents = [
              ...history.slice(-10).map((item) => ({
                role: item.role === 'model' ? 'model' : 'user',
                parts: [{ text: String(item.text || '') }],
              })),
              {
                role: 'user',
                parts: [{ text: userPromptText }],
              },
            ];

            const response = await ai.models.generateContent({
              model: candidateModel,
              contents,
              config: {
                systemInstruction: baseSystemInstruction,
                ...(disableTools ? {} : { tools: [{ functionDeclarations: AGENT_TOOLS }] }),
              },
            });

            slotStates.set(slot.slotId, { status: 'healthy', cooldownUntil: 0 });

            const functionCalls = (response.functionCalls ?? []).map((fc) => ({
              name: fc.name ?? '',
              args: (fc.args ?? {}) as Record<string, unknown>,
            }));

            const usage = response.usageMetadata ?? {};
            res.json({
              reply: response.text ?? '',
              toolActions: functionCalls,
              model: candidateModel,
              providerUsed: 'gemini',
              latencyMs: Date.now() - startedAt,
              usage: {
                promptTokens: usage.promptTokenCount ?? 0,
                outputTokens: usage.candidatesTokenCount ?? 0,
                totalTokens: usage.totalTokenCount ?? 0,
              },
              failover: isFallbackAttempt
                ? {
                    switched: true,
                    fromTarget: firstTarget,
                    toTarget: `${slot.slotId} / ${candidateModel}`,
                    reason: firstFailureLabel || 'تعذر المسار الأساسي وتم الانتقال تلقائياً',
                    handoffSummary,
                  }
                : undefined,
            });
            return;
          } catch (attemptErr) {
            lastError = attemptErr;
            const check = isQuotaOrBlockedError(attemptErr);
            if (!switched) {
              switched = true;
              firstTarget = `${slot.slotId} / ${candidateModel}`;
              firstFailureLabel = check.matched
                ? check.label
                : attemptErr instanceof Error
                  ? attemptErr.message
                  : 'تعذر الاستجابة من المسار الأساسي';
            }
            if (check.matched) {
              slotStates.set(slot.slotId, {
                status: check.kind,
                cooldownUntil:
                  Date.now() + (check.kind === 'quota_exceeded' ? 5 * 60 * 1000 : 15 * 60 * 1000),
                lastError: check.label,
              });
              break;
            }
          }
        }
      }

      const finalMsg =
        lastError instanceof Error ? lastError.message : 'فشل الاتصال بخدمة الذكاء الاصطناعي';
      res.status(502).json({
        error: finalMsg,
        code: 'AI_UPSTREAM_ERROR',
        handoffSummary,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل الاتصال بخدمة الذكاء الاصطناعي';
      res.status(502).json({ error: msg, code: 'AI_UPSTREAM_ERROR' });
    }
  });

  // 3. Real Online Islamic Books Search (Archive.org + optional Gemini Search Grounding)
  app.post('/api/ai/online-search', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const { query, useAiGrounding = true } = req.body as {
        query?: string;
        useAiGrounding?: boolean;
      };

      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'عبارة البحث مطلوبة.' });
        return;
      }

      const trimmedQuery = query.trim();

      // A. Query Archive.org texts directly (public domain / open Islamic heritage PDFs)
      const archiveSearchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
        `(${trimmedQuery}) AND mediatype:(texts)`
      )}&fl[]=identifier,title,creator,description,downloads,language,date&sort[]=downloads desc&rows=10&output=json`;

      const archiveResults: Array<{
        id: string;
        title: string;
        author: string;
        description: string;
        source: string;
        pageUrl: string;
        pdfUrl: string | null;
        fileSize: number;
        downloads: number;
      }> = [];

      try {
        const searchResp = await fetch(archiveSearchUrl, {
          signal: AbortSignal.timeout(8000),
        });
        if (searchResp.ok) {
          const json = (await searchResp.json()) as {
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
            docs.slice(0, 7).map(async (doc) => {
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
                    result?: Array<{
                      name?: string;
                      format?: string;
                      size?: string | number;
                    }>;
                  };
                  const pdfFile = (metaJson.result ?? []).find(
                    (f) =>
                      f.name?.toLowerCase().endsWith('.pdf') &&
                      !f.name.toLowerCase().includes('_bw.pdf')
                  ) ?? (metaJson.result ?? []).find((f) => f.name?.toLowerCase().endsWith('.pdf'));

                  if (pdfFile?.name) {
                    pdfUrl = `https://archive.org/download/${encodeURIComponent(
                      doc.identifier
                    )}/${encodeURIComponent(pdfFile.name)}`;
                    fileSize = Number(pdfFile.size || 0);
                  }
                }
              } catch {
                // Keep pageUrl even if metadata lookup times out
              }

              return {
                id: `ia-${doc.identifier}`,
                title: String(title),
                author: String(author),
                description,
                source: 'Archive.org',
                pageUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
                pdfUrl,
                fileSize,
                downloads: Number(doc.downloads || 0),
              };
            })
          );

          for (const item of settled) {
            if (item.status === 'fulfilled') {
              archiveResults.push(item.value);
            }
          }
        }
      } catch {
        // Non-fatal if Archive.org unreachable; AI grounding may still return web sources
      }

      // B. Optional Gemini Google Search Grounding
      let aiSummary = '';
      const webLinks: Array<{ title: string; uri: string }> = [];
      let usage = { promptTokens: 0, outputTokens: 0, totalTokens: 0 };

      const pool = getConfiguredKeyPool().filter((s) => s.provider === 'gemini');
      if (useAiGrounding && pool.length > 0) {
        const healthySlots = pool.filter((s) => s.status === 'healthy');
        const candidates = healthySlots.length > 0 ? healthySlots : pool;
        for (const slot of candidates) {
          try {
            const ai = createGeminiClientForKey(slot.key);
            const groundResp = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `ابحث عن مصادر وكتب إسلامية موثوقة متاحة للقراءة أو التنزيل الشرعي المسموح حول: "${trimmedQuery}". اذكر نبذة مختصرة عن أهم الكتب والمصادر الموثوقة في هذا الموضوع.`,
              config: {
                tools: [{ googleSearch: {} }],
              },
            });
            aiSummary = groundResp.text ?? '';
            const chunks = groundResp.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
            for (const ch of chunks) {
              const web = (ch as { web?: { uri?: string; title?: string } }).web;
              if (web?.uri) {
                webLinks.push({
                  title: web.title || web.uri,
                  uri: web.uri,
                });
              }
            }
            const u = groundResp.usageMetadata ?? {};
            usage = {
              promptTokens: u.promptTokenCount ?? 0,
              outputTokens: u.candidatesTokenCount ?? 0,
              totalTokens: u.totalTokenCount ?? 0,
            };
            slotStates.set(slot.slotId, { status: 'healthy', cooldownUntil: 0 });
            break;
          } catch (aiErr) {
            const check = isQuotaOrBlockedError(aiErr);
            if (check.matched) {
              slotStates.set(slot.slotId, {
                status: check.kind,
                cooldownUntil: Date.now() + 5 * 60 * 1000,
                lastError: check.label,
              });
            }
            if (!archiveResults.length && slot === candidates[candidates.length - 1]) {
              throw aiErr;
            }
          }
        }
      }

      res.json({
        query: trimmedQuery,
        archiveResults,
        aiSummary,
        webLinks,
        latencyMs: Date.now() - startedAt,
        usage,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'فشل البحث عبر الإنترنت.',
      });
    }
  });

  // 4. Internal Browser Server-Side Fetch & PDF Link Extractor
  app.post('/api/browser/fetch', async (req: Request, res: Response) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url) {
        res.status(400).json({ error: 'الرابط مطلوب.' });
        return;
      }
      const check = isSafePublicUrl(url);
      if (!check.ok || !check.url) {
        res.status(400).json({ error: check.reason || 'رابط غير مسموح.' });
        return;
      }

      const resp = await fetch(check.url.toString(), {
        headers: {
          'User-Agent': 'IslamicSmartLibrary-Browser/1.0',
          Accept: 'text/html,application/xhtml+xml,application/pdf,*/*',
        },
        signal: AbortSignal.timeout(12000),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (contentType.includes('application/pdf') || check.url.pathname.toLowerCase().endsWith('.pdf')) {
        res.json({
          finalUrl: resp.url || check.url.toString(),
          title: decodeURIComponent(path.basename(check.url.pathname) || 'ملف PDF'),
          isDirectPdf: true,
          excerpt: 'ملف PDF مباشر جاهز للتنزيل والفهرسة في مكتبتك.',
          pdfLinks: [
            {
              url: resp.url || check.url.toString(),
              label: decodeURIComponent(path.basename(check.url.pathname) || 'تنزيل الكتاب (PDF)'),
            },
          ],
        });
        return;
      }

      const html = await resp.text();
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : check.url.hostname;

      const pdfLinksMap = new Map<string, string>();
      const anchorRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      let m: RegExpExecArray | null;
      while ((m = anchorRegex.exec(html)) !== null) {
        const href = m[1].trim();
        const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
        try {
          const resolved = new URL(href, resp.url || check.url.toString());
          if (
            resolved.pathname.toLowerCase().endsWith('.pdf') ||
            resolved.search.toLowerCase().includes('.pdf') ||
            /download.*\.pdf/i.test(resolved.toString())
          ) {
            const safe = isSafePublicUrl(resolved.toString());
            if (safe.ok) {
              pdfLinksMap.set(resolved.toString(), label || path.basename(resolved.pathname) || 'ملف PDF');
            }
          }
        } catch {
          // ignore malformed href
        }
        if (pdfLinksMap.size >= 40) break;
      }

      const textExcerpt = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 600);

      res.json({
        finalUrl: resp.url || check.url.toString(),
        title: pageTitle,
        isDirectPdf: false,
        excerpt: textExcerpt,
        pdfLinks: Array.from(pdfLinksMap.entries()).map(([linkUrl, label]) => ({
          url: linkUrl,
          label,
        })),
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'تعذر قراءة الصفحة في المتصفح الداخلي.',
      });
    }
  });

  // 5. Verified PDF Download Proxy
  app.get('/api/download/proxy', async (req: Request, res: Response) => {
    try {
      const rawUrl = String(req.query.url || '');
      const check = isSafePublicUrl(rawUrl);
      if (!check.ok || !check.url) {
        res.status(400).json({ error: check.reason || 'رابط غير مسموح.' });
        return;
      }

      const upstream = await fetch(check.url.toString(), {
        headers: { 'User-Agent': 'IslamicSmartLibrary-Downloader/1.0' },
        signal: AbortSignal.timeout(45000),
      });

      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `فشل التحميل من المصدر (${upstream.status}).` });
        return;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      const maxBytes = 100 * 1024 * 1024;
      if (arrayBuffer.byteLength > maxBytes) {
        res.status(413).json({ error: 'حجم الملف يتجاوز الحد الأقصى المسموح به (100 ميجابايت).' });
        return;
      }

      const bytes = new Uint8Array(arrayBuffer);
      const headerStr = String.fromCharCode(...bytes.slice(0, 5));
      const contentType = upstream.headers.get('content-type') || '';
      if (!headerStr.startsWith('%PDF') && !contentType.includes('application/pdf')) {
        res.status(415).json({ error: 'الملف المحمل ليس بصيغة PDF صالحة.' });
        return;
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', String(bytes.byteLength));
      res.send(Buffer.from(bytes));
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'تعذر تنزيل الملف.',
      });
    }
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Islamic Smart Library server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
