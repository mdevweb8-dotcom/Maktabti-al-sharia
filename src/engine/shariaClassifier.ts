import { SHARIA_SCIENCES, SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import type {
  BookPageText,
  BookRecord,
  ShariaCategoryId,
  TocEntry,
} from '../types/library';
import { countOccurrences, isArabicTextPresent, normalizeArabic } from './arabicNormalizer';

export interface ClassificationInput {
  title: string;
  fileName: string;
  author: string;
  pdfKeywords: string;
  toc: TocEntry[];
  pages: BookPageText[];
  confidenceThreshold?: number;
}

export interface ClassificationResult {
  primaryCategoryId: ShariaCategoryId;
  subCategoryIds: ShariaCategoryId[];
  subTopics: string[];
  keywords: string[];
  confidence: number;
  needsReview: boolean;
  reason: string;
}

const KNOWN_SCHOLARS: Array<{ names: string[]; categories: ShariaCategoryId[] }> = [
  { names: ['النووي', 'يحيى بن شرف النووي'], categories: ['hadith', 'fiqh', 'akhlaq'] },
  { names: ['البخاري', 'محمد بن اسماعيل البخاري'], categories: ['hadith'] },
  { names: ['مسلم بن الحجاج', 'الامام مسلم'], categories: ['hadith'] },
  { names: ['ابن حجر', 'العسقلاني'], categories: ['hadith', 'scholars-biographies'] },
  { names: ['ابن كثير', 'اسماعيل بن كثير'], categories: ['quran', 'history'] },
  { names: ['القرطبي', 'الطبري', 'السعدي', 'البغوي'], categories: ['quran'] },
  { names: ['ابن تيمية', 'شيخ الاسلام'], categories: ['aqeedah', 'fatawa', 'fiqh'] },
  { names: ['ابن القيم', 'ابن قيم الجوزية'], categories: ['tazkiyah', 'aqeedah', 'seerah', 'fiqh'] },
  { names: ['الشاطبي', 'الامام الشافعي', 'ابن قدامة'], categories: ['usul-fiqh', 'fiqh'] },
  { names: ['السيوطي', 'جلال الدين السيوطي'], categories: ['quran', 'hadith', 'qawaid-fiqhiyyah', 'arabic'] },
  { names: ['الذهبي', 'شمس الدين الذهبي'], categories: ['scholars-biographies', 'history', 'hadith'] },
  { names: ['ابن هشام', 'المباركفوري'], categories: ['seerah'] },
  { names: ['العثيمين', 'ابن عثيمين', 'ابن باز'], categories: ['fiqh', 'aqeedah', 'fatawa'] },
  { names: ['الالباني', 'ناصر الدين الالباني'], categories: ['hadith'] },
  { names: ['ابن مالك', 'ابن هشام الانصاري', 'الجرجاني', 'ابن منظور'], categories: ['arabic'] },
  { names: ['القرافي', 'ابن رجب الحنبلي', 'ابن نجيم'], categories: ['qawaid-fiqhiyyah', 'fiqh'] },
  { names: ['الغزالي', 'ابو حامد الغزالي'], categories: ['tazkiyah', 'usul-fiqh', 'akhlaq'] },
];

const NON_ISLAMIC_SIGNALS = [
  'فاتورة ضريبية',
  'invoice',
  'curriculum vitae',
  'resume',
  'سيرة ذاتية',
  'تقرير مالي',
  'عقد ايجار',
  'كشف حساب',
  'user manual',
  'receipt',
  'datasheet',
  'specifications',
  'api documentation',
];

export function classifyBookContent(input: ClassificationInput): ClassificationResult {
  const threshold = input.confidenceThreshold ?? 45;
  const normalizedTitle = normalizeArabic(`${input.title} ${input.fileName}`);
  const normalizedAuthor = normalizeArabic(input.author);
  const normalizedKeywords = normalizeArabic(input.pdfKeywords);
  const normalizedToc = normalizeArabic(input.toc.map((t) => t.title).join(' '));

  const openingText = input.pages
    .slice(0, 4)
    .map((p) => p.normalizedText)
    .join(' ');
  const fullBodyText = input.pages.map((p) => p.normalizedText).join(' ');
  const rawJoined = input.pages.map((p) => p.text).join(' ');

  // Check if readable text is missing (likely scanned PDF)
  const totalAlphaChars = rawJoined.replace(/\s+/g, '').length;
  if (totalAlphaChars < 40) {
    return {
      primaryCategoryId: 'unclassified',
      subCategoryIds: [],
      subTopics: [],
      keywords: [],
      confidence: 0,
      needsReview: true,
      reason: 'لا يحتوي الملف على نص قابل للاستخراج (قد يكون مصوراً ويحتاج OCR أو تصنيفاً يدوياً).',
    };
  }

  // Check non-Islamic document filter
  const nonIslamicHits = NON_ISLAMIC_SIGNALS.filter(
    (sig) =>
      normalizedTitle.includes(normalizeArabic(sig)) ||
      openingText.includes(normalizeArabic(sig))
  );
  if (nonIslamicHits.length > 0 && !isArabicTextPresent(rawJoined)) {
    return {
      primaryCategoryId: 'unclassified',
      subCategoryIds: [],
      subTopics: [],
      keywords: [],
      confidence: 8,
      needsReview: true,
      reason: 'يبدو أن الملف وثيقة إدارية أو تقنية غير شرعية؛ تم وضعه في قسم المراجعة.',
    };
  }

  const scores: Record<ShariaCategoryId, number> = {} as Record<ShariaCategoryId, number>;
  const matchedKeywordsPerCat: Record<ShariaCategoryId, Set<string>> = {} as Record<
    ShariaCategoryId,
    Set<string>
  >;
  const matchedSubTopicsPerCat: Record<ShariaCategoryId, Set<string>> = {} as Record<
    ShariaCategoryId,
    Set<string>
  >;

  for (const science of SHARIA_SCIENCES) {
    if (science.id === 'unclassified') continue;
    let score = 0;
    const kwSet = new Set<string>();
    const subSet = new Set<string>();

    // 1. Title & filename patterns (high weight, not sole factor)
    for (const pattern of science.titlePatterns) {
      const normPat = normalizeArabic(pattern);
      if (normPat && normalizedTitle.includes(normPat)) {
        score += 24;
        kwSet.add(pattern);
      }
      if (normPat && normalizedToc.includes(normPat)) {
        score += 10;
        kwSet.add(pattern);
      }
    }

    // 2. Strong domain keywords in opening, TOC, and body
    for (const kw of science.strongKeywords) {
      const normKw = normalizeArabic(kw);
      if (!normKw) continue;
      if (normalizedTitle.includes(normKw)) {
        score += 18;
        kwSet.add(kw);
      }
      if (normalizedToc.includes(normKw)) {
        score += 11;
        kwSet.add(kw);
      }
      if (openingText.includes(normKw)) {
        score += 9;
        kwSet.add(kw);
      }
      const bodyCount = countOccurrences(fullBodyText, normKw);
      if (bodyCount > 0) {
        score += Math.min(18, 3.5 * Math.log2(bodyCount + 1));
        kwSet.add(kw);
      }
    }

    // 3. Supporting keywords
    for (const kw of science.supportingKeywords) {
      const normKw = normalizeArabic(kw);
      if (!normKw) continue;
      const count = countOccurrences(fullBodyText, normKw);
      if (count > 0) {
        score += Math.min(9, 1.8 * Math.log2(count + 1));
        if (count >= 2) kwSet.add(kw);
      }
      if (normalizedKeywords.includes(normKw)) {
        score += 5;
        kwSet.add(kw);
      }
    }

    // 4. Sub-disciplines scoring
    for (const sub of science.subDisciplines) {
      let subHits = 0;
      for (const kw of sub.keywords) {
        const normKw = normalizeArabic(kw);
        if (!normKw) continue;
        if (normalizedTitle.includes(normKw) || normalizedToc.includes(normKw)) {
          subHits += 3;
          score += 6;
          kwSet.add(kw);
        } else {
          const c = countOccurrences(fullBodyText, normKw);
          if (c > 0) {
            subHits += c;
            score += Math.min(8, 2 * Math.log2(c + 1));
            kwSet.add(kw);
          }
        }
      }
      if (subHits >= 2) {
        subSet.add(sub.name);
      }
    }

    scores[science.id] = score;
    matchedKeywordsPerCat[science.id] = kwSet;
    matchedSubTopicsPerCat[science.id] = subSet;
  }

  // 5. Known author scholar prior (gentle boost, supports multi-discipline works)
  for (const scholar of KNOWN_SCHOLARS) {
    const matched = scholar.names.some(
      (n) =>
        normalizedAuthor.includes(normalizeArabic(n)) ||
        normalizedTitle.includes(normalizeArabic(n)) ||
        openingText.slice(0, 600).includes(normalizeArabic(n))
    );
    if (matched) {
      scholar.categories.forEach((catId, idx) => {
        scores[catId] = (scores[catId] ?? 0) + (idx === 0 ? 10 : 5);
      });
    }
  }

  // Rule: Do not classify specialized Usul al-Fiqh / Qawaid / Fatawa books as generic Fiqh
  if ((scores['usul-fiqh'] ?? 0) >= 22 && (scores['fiqh'] ?? 0) > 0) {
    if (normalizedTitle.includes(normalizeArabic('اصول')) || (scores['usul-fiqh'] ?? 0) >= (scores['fiqh'] ?? 0) * 0.8) {
      scores['usul-fiqh'] += 12;
    }
  }
  if ((scores['qawaid-fiqhiyyah'] ?? 0) >= 20) {
    if (normalizedTitle.includes(normalizeArabic('قواعد')) || normalizedTitle.includes(normalizeArabic('اشباه'))) {
      scores['qawaid-fiqhiyyah'] += 14;
    }
  }
  if ((scores['fatawa'] ?? 0) >= 20) {
    if (normalizedTitle.includes(normalizeArabic('فتاو'))) {
      scores['fatawa'] += 14;
    }
  }

  // Sort ranked categories (excluding general-islamic unless others are weak)
  const ranked = (Object.entries(scores) as Array<[ShariaCategoryId, number]>)
    .filter(([id]) => id !== 'unclassified')
    .sort((a, b) => b[1] - a[1]);

  const [topId, topScore] = ranked[0] ?? ['unclassified', 0];

  // Check if non-Islamic PDF happened to have zero Sharia score
  if (topScore < 14) {
    return {
      primaryCategoryId: 'unclassified',
      subCategoryIds: [],
      subTopics: [],
      keywords: [],
      confidence: Math.round(topScore * 2),
      needsReview: true,
      reason: 'لم تتوفر مؤشرات شرعية كافية للتصنيف التلقائي الواثق؛ يُرجى المراجعة.',
    };
  }

  // Compute confidence (0-99)
  const rawConfidence = Math.min(99, Math.round(30 + topScore * 1.15));

  // Multi-discipline secondary categories
  const subCategoryIds = ranked
    .slice(1, 4)
    .filter(([id, sc]) => id !== 'general-islamic' && sc >= Math.max(16, topScore * 0.28))
    .map(([id]) => id);

  const subTopics = Array.from(matchedSubTopicsPerCat[topId] ?? []).slice(0, 5);
  const allKeywords = new Set<string>(matchedKeywordsPerCat[topId] ?? []);
  for (const subId of subCategoryIds) {
    for (const kw of matchedKeywordsPerCat[subId] ?? []) {
      allKeywords.add(kw);
    }
  }

  if (rawConfidence < threshold) {
    return {
      primaryCategoryId: 'unclassified',
      subCategoryIds: [topId, ...subCategoryIds].slice(0, 2),
      subTopics,
      keywords: Array.from(allKeywords).slice(0, 10),
      confidence: rawConfidence,
      needsReview: true,
      reason: `درجة الثقة (${rawConfidence}%) أقل من حد الاعتماد (${threshold}%)؛ مرشح مقترح: ${SHARIA_SCIENCE_MAP[topId].name}.`,
    };
  }

  return {
    primaryCategoryId: topId,
    subCategoryIds,
    subTopics,
    keywords: Array.from(allKeywords).slice(0, 10),
    confidence: rawConfidence,
    needsReview: false,
    reason: `تم التصنيف اعتماداً على تحليل العنوان والفهرس والمقدمة ومحتوى الفصول (${SHARIA_SCIENCE_MAP[topId].name}).`,
  };
}

export function applyManualClassification(
  book: BookRecord,
  primaryCategoryId: ShariaCategoryId,
  subCategoryIds: ShariaCategoryId[]
): BookRecord {
  return {
    ...book,
    primaryCategoryId,
    subCategoryIds: subCategoryIds.filter((id) => id !== primaryCategoryId && id !== 'unclassified'),
    indexingStatus: primaryCategoryId === 'unclassified' ? 'needs-review' : 'indexed',
    manualOverrideLocked: true,
    classificationConfidence: primaryCategoryId === 'unclassified' ? book.classificationConfidence : 100,
    updatedAt: Date.now(),
  };
}
