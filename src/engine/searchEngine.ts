import { SHARIA_SCIENCE_MAP } from '../data/shariaSciences';
import type { BookPagesRecord, BookRecord, SearchHit } from '../types/library';
import { extractSnippetAround, normalizeArabic } from './arabicNormalizer';

export function searchLibraryOffline(
  query: string,
  books: BookRecord[],
  pagesByBook: Map<string, BookPagesRecord>
): SearchHit[] {
  const normQuery = normalizeArabic(query);
  if (!normQuery) return [];

  const tokens = normQuery.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const hits: SearchHit[] = [];

  for (const book of books) {
    if (book.isExcluded) continue;

    let score = 0;
    const matchedIn = new Set<SearchHit['matchedIn'][number]>();
    const snippets: SearchHit['snippets'] = [];

    const normTitle = normalizeArabic(book.title);
    const normAuthor = normalizeArabic(`${book.author} ${book.muhaqqiq}`);
    const catName = normalizeArabic(
      [
        SHARIA_SCIENCE_MAP[book.primaryCategoryId]?.name ?? '',
        ...book.subCategoryIds.map((id) => SHARIA_SCIENCE_MAP[id]?.name ?? ''),
        ...book.subTopics,
      ].join(' ')
    );
    const normKeywords = normalizeArabic(book.keywords.join(' '));
    const normToc = normalizeArabic(book.toc.map((t) => t.title).join(' '));

    // Exact phrase matches
    if (normTitle.includes(normQuery)) {
      score += 55;
      matchedIn.add('title');
    }
    if (normAuthor.includes(normQuery)) {
      score += 48;
      matchedIn.add('author');
    }
    if (catName.includes(normQuery)) {
      score += 36;
      matchedIn.add('category');
    }
    if (normToc.includes(normQuery)) {
      score += 30;
      matchedIn.add('toc');
    }

    // Token matches across metadata
    let metaTokenHits = 0;
    for (const token of tokens) {
      if (normTitle.includes(token)) {
        score += 18;
        matchedIn.add('title');
        metaTokenHits++;
      }
      if (normAuthor.includes(token)) {
        score += 16;
        matchedIn.add('author');
        metaTokenHits++;
      }
      if (catName.includes(token)) {
        score += 12;
        matchedIn.add('category');
        metaTokenHits++;
      }
      if (normKeywords.includes(token)) {
        score += 10;
        matchedIn.add('keywords');
        metaTokenHits++;
      }
      if (normToc.includes(token)) {
        score += 10;
        matchedIn.add('toc');
        metaTokenHits++;
      }
    }

    // Full-text page search
    const pagesRecord = pagesByBook.get(book.id);
    if (pagesRecord) {
      for (const page of pagesRecord.pages) {
        if (!page.normalizedText) continue;
        const phraseMatch = page.normalizedText.includes(normQuery);
        const allTokensMatch = tokens.every((t) => page.normalizedText.includes(t));

        if (phraseMatch || allTokensMatch) {
          score += phraseMatch ? 24 : 12;
          matchedIn.add('content');
          if (snippets.length < 3) {
            snippets.push({
              pageNumber: page.pageNumber,
              text: extractSnippetAround(page.text, normQuery),
            });
          }
        }
      }
    }

    // Ensure multi-token queries match broadly enough to be relevant
    if (score > 0 && (metaTokenHits > 0 || matchedIn.has('content'))) {
      hits.push({
        book,
        score,
        matchedIn: Array.from(matchedIn),
        snippets,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score);
}
