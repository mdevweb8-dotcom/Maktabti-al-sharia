export type ShariaCategoryId =
  | 'quran'
  | 'hadith'
  | 'aqeedah'
  | 'fiqh'
  | 'usul-fiqh'
  | 'qawaid-fiqhiyyah'
  | 'seerah'
  | 'history'
  | 'arabic'
  | 'dawah'
  | 'akhlaq'
  | 'tazkiyah'
  | 'fatawa'
  | 'comparative-religion'
  | 'scholars-biographies'
  | 'general-islamic'
  | 'unclassified';

export interface SubDiscipline {
  id: string;
  name: string;
  keywords: string[];
}

export interface ShariaScienceDefinition {
  id: ShariaCategoryId;
  name: string;
  shortName: string;
  description: string;
  iconName: string;
  accentHex: string;
  subDisciplines: SubDiscipline[];
  titlePatterns: string[];
  strongKeywords: string[];
  supportingKeywords: string[];
}

export type IndexingStatus =
  | 'pending'
  | 'indexed'
  | 'needs-review'
  | 'ocr-needed'
  | 'corrupted';

export type BookSourceType =
  | 'fs-handle'
  | 'imported-blob'
  | 'shared-inbox'
  | 'sample-pdf';

export interface TocEntry {
  title: string;
  pageNumber: number;
}

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  muhaqqiq: string;
  publisher: string;
  pageCount: number;
  fileSize: number;
  fileName: string;
  relativePath: string;
  sourceId: string;
  sourceType: BookSourceType;
  sha256: string;
  duplicateOfId: string | null;
  lastModified: number;
  primaryCategoryId: ShariaCategoryId;
  subCategoryIds: ShariaCategoryId[];
  subTopics: string[];
  keywords: string[];
  excerpt: string;
  toc: TocEntry[];
  indexingStatus: IndexingStatus;
  classificationConfidence: number;
  manualOverrideLocked: boolean;
  isFavorite: boolean;
  isExcluded: boolean;
  lastReadPage: number;
  lastReadAt: number | null;
  addedAt: number;
  updatedAt: number;
  coverDataUrl: string | null;
  extractionNote: string;
}

export interface BookPageText {
  pageNumber: number;
  text: string;
  normalizedText: string;
}

export interface BookPagesRecord {
  bookId: string;
  pages: BookPageText[];
}

export interface FolderSource {
  id: string;
  name: string;
  kind: 'directory-handle' | 'manual-import' | 'share-target' | 'sample';
  handle?: FileSystemDirectoryHandle;
  addedAt: number;
  lastScannedAt: number | null;
  fileCount: number;
  status: 'active' | 'permission-needed' | 'unavailable';
}

export interface BookmarkRecord {
  id: string;
  bookId: string;
  pageNumber: number;
  label: string;
  createdAt: number;
}

export interface BookNoteRecord {
  id: string;
  bookId: string;
  pageNumber: number;
  quote: string;
  content: string;
  highlightColor: 'gold' | 'emerald' | 'amber';
  createdAt: number;
}

export type ThemeMode = 'light' | 'dark';
export type ReaderThemeMode = 'day' | 'sepia' | 'night';

export interface UserSettings {
  id: 'user_settings';
  theme: ThemeMode;
  readerTheme: ReaderThemeMode;
  readerZoom: number;
  ocrFallbackEnabled: boolean;
  autoScanOnLaunch: boolean;
  hasCompletedOnboarding: boolean;
  customConfidenceThreshold: number;
}

export interface ScanDiffReport {
  timestamp: number;
  discoveredTotal: number;
  newlyAdded: number;
  unchangedSkipped: number;
  updatedFiles: number;
  missingFiles: number;
  duplicatesDetected: number;
  failedOrCorrupted: number;
  needsReviewCount: number;
}

export interface IndexingProgressState {
  isRunning: boolean;
  totalDiscovered: number;
  analyzedCount: number;
  remainingCount: number;
  currentFileName: string;
  startedAt: number;
  lastReport: ScanDiffReport | null;
}

export type ScreenId =
  | 'splash'
  | 'permissions'
  | 'indexing'
  | 'home'
  | 'all-books'
  | 'sciences'
  | 'science-detail'
  | 'book-detail'
  | 'reader'
  | 'search'
  | 'favorites'
  | 'continue-reading'
  | 'unclassified'
  | 'categories-admin'
  | 'settings'
  | 'sources';

export interface SearchHit {
  book: BookRecord;
  score: number;
  matchedIn: Array<'title' | 'author' | 'category' | 'toc' | 'keywords' | 'content'>;
  snippets: Array<{
    pageNumber: number;
    text: string;
  }>;
}
