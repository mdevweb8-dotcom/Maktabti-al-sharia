const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL_REGEX = /\u0640/g;

const COMMON_ARABIC_MARKERS = [
  'الله',
  'كتاب',
  'باب',
  'قال',
  'صلى',
  'وسلم',
  'الرحمن',
  'الرحيم',
  'فصل',
  'مسالة',
  'حديث',
  'تفسير',
  'الفقه',
  'العقيدة',
];

/**
 * Converts Arabic Presentation Forms-A/B into standard Arabic Unicode (NFKC)
 * and repairs visual-reversed Arabic lines produced by legacy PDF generators.
 */
export function normalizePdfExtractedText(input: string): string {
  if (!input) return '';
  const nfkc = input.normalize('NFKC');
  const lines = nfkc.split('\n');
  const fixedLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return '';
    const arabicChars = (trimmed.match(/[\u0600-\u06FF]/g) ?? []).length;
    if (arabicChars < 6) return trimmed;

    let forwardHits = 0;
    let reversedHits = 0;
    const reversedLine = Array.from(trimmed).reverse().join('');
    for (const marker of COMMON_ARABIC_MARKERS) {
      if (trimmed.includes(marker)) forwardHits++;
      if (reversedLine.includes(marker)) reversedHits++;
    }
    return reversedHits > forwardHits + 1 ? reversedLine : trimmed;
  });
  return fixedLines.filter(Boolean).join('\n');
}

/**
 * Normalizes Arabic text for resilient offline classification and search:
 * - Normalizes Arabic Presentation Forms (NFKC)
 * - Removes tashkeel / harakat and tatweel
 * - Normalizes hamza / alif forms (أ إ آ ٱ -> ا)
 * - Normalizes alif maqsura (ى -> ي) and ta marbuta (ة -> ه)
 * - Normalizes hamza on waw/ya (ؤ -> و, ئ -> ي)
 * - Collapses extra whitespace
 */
export function normalizeArabic(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFKC')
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
    .normalize('NFKC')
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isArabicTextPresent(text: string): boolean {
  const matches = text.normalize('NFKC').match(/[\u0600-\u06FF]/g);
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
