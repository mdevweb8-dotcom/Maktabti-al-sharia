const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL_REGEX = /\u0640/g;

/**
 * Normalizes Arabic text for resilient offline classification and search:
 * - Removes tashkeel / harakat and tatweel
 * - Normalizes hamza / alif forms (أ إ آ ٱ -> ا)
 * - Normalizes alif maqsura (ى -> ي) and ta marbuta (ة -> ه)
 * - Normalizes hamza on waw/ya (ؤ -> و, ئ -> ي)
 * - Collapses extra whitespace
 */
export function normalizeArabic(input: string): string {
  if (!input) return '';
  return input
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(TATWEEL_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function cleanPdfFileName(fileName: string): string {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isArabicTextPresent(text: string): boolean {
  const matches = text.match(/[\u0600-\u06FF]/g);
  return (matches?.length ?? 0) >= 12;
}

export function countOccurrences(haystackNormalized: string, needleNormalized: string): number {
  if (!haystackNormalized || !needleNormalized) return 0;
  let count = 0;
  let index = 0;
  while (true) {
    index = haystackNormalized.indexOf(needleNormalized, index);
    if (index === -1) break;
    count++;
    index += needleNormalized.length;
    if (count >= 40) break;
  }
  return count;
}

export function extractSnippetAround(
  originalText: string,
  normalizedQuery: string,
  maxLength = 170
): string {
  if (!originalText) return '';
  const tokens = normalizedQuery.split(' ').filter((t) => t.length >= 2);
  const words = originalText.split(/\s+/);
  let matchWordIdx = -1;

  for (let i = 0; i < words.length; i++) {
    const normWord = normalizeArabic(words[i]);
    if (tokens.some((t) => normWord.includes(t))) {
      matchWordIdx = i;
      break;
    }
  }

  if (matchWordIdx === -1) {
    return originalText.slice(0, maxLength).trim() + (originalText.length > maxLength ? '…' : '');
  }

  const start = Math.max(0, matchWordIdx - 8);
  const end = Math.min(words.length, matchWordIdx + 18);
  const slice = words.slice(start, end).join(' ');
  return `${start > 0 ? '…' : ''}${slice}${end < words.length ? '…' : ''}`;
}
