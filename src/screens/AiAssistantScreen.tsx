import {
  BookOpen,
  Bot,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Send,
  Settings2,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useLibrary } from '../context/LibraryContext';

const SUGGESTED_PROMPTS = [
  'تصفح أهم كتب مكتبتي الحالية ولخص لي أبرز مباحثها',
  'اجلب لي كتب PDF عن الأربعين النووية من الإنترنت مع أزرار التحميل',
  'اقترح لي منهجاً متدرجاً لدراسة الفقه والعقيدة انطلاقاً من كتبي الحالية',
  'تصفح رابط https://archive.org/details/islamic_books واستخرج روابط الكتب المتاحة',
];

export const AiAssistantScreen: React.FC = () => {
  const {
    aiMessages,
    isAiThinking,
    sendAiMessage,
    clearAiChat,
    activeAiProvider,
    serverHealth,
    navigateTo,
    setPendingBrowserUrl,
    setPendingOnlineQuery,
    startPdfDownload,
    downloads,
    updateReadingPosition,
  } = useLibrary();

  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages.length, isAiThinking]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isAiThinking) return;
    const text = input;
    setInput('');
    await sendAiMessage(text);
  };

  return (
    <AppShell
      title="المساعد والوكيل العلمي"
      headerAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'ai-providers' })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0E4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/20 dark:bg-[#15251F] dark:text-[#D8B25C]"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>النموذج</span>
          </button>
          {aiMessages.length > 0 && (
            <button
              type="button"
              onClick={clearAiChat}
              aria-label="مسح المحادثة"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/25 text-red-700 hover:bg-red-50 dark:text-red-300"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Status strip */}
        <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#0E4D3A]/12 bg-white px-4 py-3 text-xs dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          <div className="flex items-center gap-2">
            <Bot className="h-4.5 w-4.5 text-[#0E4D3A] dark:text-[#D8B25C]" />
            <span>
              النموذج النشط: <strong>{activeAiProvider.name}</strong>
            </span>
          </div>
          <div className="text-[#5C6E67] dark:text-[#8EA199]">
            {serverHealth.reachable
              ? serverHealth.hasGeminiKey
                ? 'الخادم متصل وجاهز لتصفح كتبك والإنترنت'
                : 'الخادم متصل (وضع البحث المحلي المتاح؛ مفتاح Gemini غير مهيأ)'
              : 'وضع البحث المحلي غير المتصل'}
          </div>
        </section>

        {/* Messages area */}
        <section className="min-h-[420px] space-y-3 rounded-3xl border border-[#0E4D3A]/12 bg-white p-4 sm:p-5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]">
          {aiMessages.length === 0 ? (
            <div className="py-8 text-center space-y-5">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0E4D3A]/10 text-[#0E4D3A] dark:bg-[#2FA37C]/15 dark:text-[#63C7A3]">
                <Bot className="h-7 w-7" />
              </div>
              <div>
                <h2 className="font-classical text-xl font-bold">
                  أهلاً بك مع المنسق العلمي للمكتبة الإسلامية
                </h2>
                <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#5C6E67] dark:text-[#8EA199]">
                  يستطيع الوكيل تصفح صفحات وفهارس أي كتاب في مكتبتك، والبحث وجلب الكتب من الإنترنت
                  مع إظهار أزرار التحميل المباشر وإشعارات التقدم الحية.
                </p>
              </div>
              <div className="mx-auto grid max-w-2xl gap-2 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendAiMessage(p)}
                    className="rounded-2xl border border-[#0E4D3A]/12 bg-[#FBF9F4] p-3 text-right text-xs font-medium text-[#2A3B34] transition-colors hover:border-[#0E4D3A]/35 dark:border-[#D8B25C]/15 dark:bg-[#15251F] dark:text-[#D5E0DC]"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            aiMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#0E4D3A] text-white dark:bg-[#1E6B50]'
                      : 'border border-[#0E4D3A]/10 bg-[#FBF9F4] text-[#17231E] dark:border-[#D8B25C]/15 dark:bg-[#15251F] dark:text-[#ECF1EE]'
                  }`}
                >
                  {msg.failover?.switched && (
                    <div className="mb-2.5 rounded-xl border border-[#C59B3B]/35 bg-[#C59B3B]/10 p-2.5 text-xs text-[#6B4B14] dark:border-[#D8B25C]/30 dark:bg-[#D8B25C]/10 dark:text-[#F5E8C0]">
                      <div className="font-bold">
                        تم الانتقال التلقائي: {msg.failover.fromTarget} ← {msg.failover.toTarget}
                      </div>
                      <div className="mt-0.5 opacity-90">السبب: {msg.failover.reason}</div>
                      <div className="mt-1 whitespace-pre-line opacity-90">
                        {msg.failover.handoffSummary}
                      </div>
                    </div>
                  )}
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {msg.executedSummary && msg.executedSummary.length > 0 && (
                    <div className="mt-2.5 space-y-1 border-t border-current/12 pt-2 text-xs opacity-90">
                      {msg.executedSummary.map((line, i) => (
                        <div key={i}>• {line}</div>
                      ))}
                    </div>
                  )}

                  {/* Local Book Browsed Snippets */}
                  {msg.localSnippets && msg.localSnippets.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[#0E4D3A]/12 pt-3 dark:border-[#D8B25C]/15">
                      <div className="text-xs font-bold text-[#0E4D3A] dark:text-[#63C7A3]">
                        مقتطفات متصفَّحة من مكتبتك:
                      </div>
                      <div className="grid gap-2">
                        {msg.localSnippets.map((snippet, idx) => (
                          <div
                            key={`${snippet.bookId}-${snippet.pageNumber}-${idx}`}
                            className="rounded-xl border border-[#0E4D3A]/12 bg-white p-3 text-xs space-y-1.5 dark:border-[#D8B25C]/15 dark:bg-[#111E19]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#15221D] dark:text-[#F1F5F3]">
                                {snippet.title} — {snippet.author}
                              </span>
                              <span className="shrink-0 rounded-md bg-[#0E4D3A]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0E4D3A] dark:bg-[#2FA37C]/20 dark:text-[#63C7A3]">
                                ص {snippet.pageNumber}
                              </span>
                            </div>
                            <p className="line-clamp-3 leading-relaxed text-[#4E615A] dark:text-[#B4C4BD]">
                              {snippet.excerpt}
                            </p>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateReadingPosition(snippet.bookId, snippet.pageNumber);
                                navigateTo({ screen: 'reader', bookId: snippet.bookId });
                              }}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#0E4D3A] px-2.5 py-1 text-[11px] font-bold text-white dark:bg-[#247D5E]"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>تصفح الصفحة في القارئ</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Online Book Candidates with Direct Download Buttons */}
                  {msg.onlineCandidates && msg.onlineCandidates.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[#0E4D3A]/12 pt-3 dark:border-[#D8B25C]/15">
                      <div className="text-xs font-bold text-[#9A6B21] dark:text-[#D8B25C]">
                        كتب ومصادر مجلوبة من الإنترنت ({msg.onlineCandidates.length}):
                      </div>
                      <div className="grid gap-2.5">
                        {msg.onlineCandidates.slice(0, 6).map((candidate) => {
                          const matchedDl = candidate.pdfUrl
                            ? downloads.find((d) => d.url === candidate.pdfUrl)
                            : undefined;
                          const doneBookId =
                            matchedDl?.status === 'completed' ? matchedDl.bookId : undefined;
                          const busyProgress =
                            matchedDl &&
                            ['queued', 'downloading', 'indexing'].includes(matchedDl.status)
                              ? matchedDl.progressPercent
                              : null;

                          return (
                            <div
                              key={candidate.id}
                              className="rounded-xl border border-[#0E4D3A]/15 bg-white p-3 text-xs space-y-2 dark:border-[#D8B25C]/20 dark:bg-[#111E19]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="font-bold text-[#15221D] dark:text-[#F1F5F3]">
                                    {candidate.title}
                                  </div>
                                  <div className="text-[11px] text-[#5C6E67] dark:text-[#8EA199]">
                                    {candidate.author} • {candidate.source}
                                  </div>
                                </div>
                                {doneBookId && (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#0E4D3A]/10 px-2 py-0.5 text-[10px] font-bold text-[#0E4D3A] dark:bg-[#2FA37C]/20 dark:text-[#63C7A3]">
                                    <CheckCircle2 className="h-3 w-3" />
                                    <span>في مكتبتك</span>
                                  </span>
                                )}
                              </div>
                              {candidate.description && (
                                <p className="line-clamp-2 text-[11px] text-[#4E615A] dark:text-[#A4B6AF]">
                                  {candidate.description}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2">
                                {doneBookId ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigateTo({ screen: 'reader', bookId: doneBookId })
                                    }
                                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0E4D3A] px-3 py-1 text-[11px] font-bold text-white dark:bg-[#247D5E]"
                                  >
                                    <BookOpen className="h-3.5 w-3.5" />
                                    <span>فتح الكتاب في القارئ</span>
                                  </button>
                                ) : busyProgress !== null ? (
                                  <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0E4D3A]/12 px-3 py-1 text-[11px] font-bold text-[#0E4D3A] dark:bg-[#2FA37C]/20 dark:text-[#63C7A3]">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    <span>جاري التنزيل ({busyProgress}%)</span>
                                  </span>
                                ) : candidate.pdfUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void startPdfDownload(
                                        candidate.pdfUrl!,
                                        candidate.title,
                                        candidate.source
                                      );
                                    }}
                                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0E4D3A] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#135D47] dark:bg-[#247D5E]"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span>تحميل وإضافة لمكتبتي</span>
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingBrowserUrl(candidate.pageUrl);
                                    navigateTo({ screen: 'internal-browser' });
                                  }}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#0E4D3A]/18 px-2.5 py-1 text-[11px] font-semibold text-[#0E4D3A] dark:border-[#D8B25C]/25 dark:text-[#D8B25C]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  <span>فحص في المتصفح</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {msg.toolActions && msg.toolActions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {msg.toolActions.map((act, idx) => {
                        if (act.name === 'search_online_books') {
                          const q = String(act.args?.query || '');
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setPendingOnlineQuery(q);
                                navigateTo({ screen: 'online-search' });
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#0E4D3A] px-3 py-1 text-xs font-semibold text-white dark:bg-[#247D5E]"
                            >
                              <Search className="h-3.5 w-3.5" />
                              <span>عرض كل النتائج في البحث الإلكتروني</span>
                            </button>
                          );
                        }
                        if (act.name === 'open_internal_browser' || act.name === 'browse_online_page') {
                          const url = String(act.args?.url || '');
                          if (!url) return null;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setPendingBrowserUrl(url);
                                navigateTo({ screen: 'internal-browser' });
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#9A6B21] px-3 py-1 text-xs font-semibold text-white"
                            >
                              <Globe className="h-3.5 w-3.5" />
                              <span>فتح المتصفح الداخلي</span>
                            </button>
                          );
                        }
                        if (act.name === 'queue_pdf_download') {
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => navigateTo({ screen: 'downloads' })}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#0E4D3A] px-3 py-1 text-xs font-semibold text-white"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>متابعة التنزيلات</span>
                            </button>
                          );
                        }
                        return null;
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isAiThinking && (
            <div className="flex justify-end">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#0E4D3A]/10 bg-[#FBF9F4] px-4 py-2.5 text-xs text-[#546760] dark:border-[#D8B25C]/15 dark:bg-[#15251F] dark:text-[#9CB0A8]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري التصفح والتحليل...</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </section>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اطلب تصفح كتاب في مكتبتك، أو جلب كتب PDF من الإنترنت، أو فحص رابط..."
            className="h-12 flex-1 rounded-2xl border border-[#0E4D3A]/18 bg-white px-4 text-sm text-[#17231E] focus:border-[#0E4D3A] focus:outline-none dark:border-[#D8B25C]/20 dark:bg-[#111E19] dark:text-[#ECF1EE]"
          />
          <button
            type="submit"
            disabled={isAiThinking || !input.trim()}
            aria-label="إرسال"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#0E4D3A] px-5 text-sm font-bold text-white transition-colors hover:bg-[#135D47] disabled:opacity-50 dark:bg-[#247D5E]"
          >
            <Send className="h-4.5 w-4.5" />
            <span>إرسال</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
};
