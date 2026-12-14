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
  | 'onboarding'
  | 'permissions'
  | 'indexing'
  | 'home'
  | 'all-books'
  | 'sciences'
  | 'science-detail'
  | 'book-detail'
  | 'reader'
  | 'search'
  | 'online-search'
  | 'ai-assistant'
  | 'internal-browser'
  | 'downloads'
  | 'scheduled-tasks'
  | 'task-logs'
  | 'ai-providers'
  | 'api-security'
  | 'api-usage'
  | 'favorites'
  | 'continue-reading'
  | 'unclassified'
  | 'categories-admin'
  | 'settings'
  | 'sources'
  | 'operation-logs';

export interface SearchHit {
  book: BookRecord;
  score: number;
  matchedIn: Array<'title' | 'author' | 'category' | 'toc' | 'keywords' | 'content'>;
  snippets: Array<{
    pageNumber: number;
    text: string;
  }>;
}

export interface OnlineBookCandidate {
  id: string;
  title: string;
  author: string;
  description: string;
  source: string;
  pageUrl: string;
  pdfUrl: string | null;
  fileSize: number;
  downloads: number;
}

export interface AiProviderConfig {
  id: string;
  name: string;
  modelId:
    | 'gemini-4-hydrogen'
    | 'gemini-3.5-flash-lite'
    | 'llama-3.3-70b-versatile'
    | 'llama-3.1-8b-instant';
  description: string;
  isActive: boolean;
  supportsSearchGrounding: boolean;
  supportsToolCalling: boolean;
  preferOfflineFirst: boolean;
  updatedAt: number;
}

export interface ApiUsageRecord {
  id: string;
  timestamp: number;
  feature: 'ai-assistant' | 'online-search' | 'agent-orchestrator';
  modelId: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  status: 'success' | 'error';
  errorMessage?: string;
}

export interface AgentToolAction {
  name: string;
  args: Record<string, unknown>;
}

export interface FailoverHandoffInfo {
  switched: boolean;
  fromTarget: string;
  toTarget: string;
  reason: string;
  handoffSummary: string;
}

export interface LocalBookBrowseSnippet {
  bookId: string;
  title: string;
  author: string;
  pageNumber: number;
  excerpt: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  modelId?: string;
  toolActions?: AgentToolAction[];
  executedSummary?: string[];
  failover?: FailoverHandoffInfo;
  onlineCandidates?: OnlineBookCandidate[];
  localSnippets?: LocalBookBrowseSnippet[];
}

export type DownloadStatus =
  | 'queued'
  | 'downloading'
  | 'indexing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ActiveDownloadNotification {
  id: string;
  downloadId: string;
  title: string;
  status: DownloadStatus;
  progressPercent: number;
  message: string;
  bookId?: string;
  updatedAt: number;
}

export interface DownloadItemRecord {
  id: string;
  title: string;
  url: string;
  sourceName: string;
  status: DownloadStatus;
  progressPercent: number;
  bytesDownloaded: number;
  totalBytes: number;
  bookId?: string;
  nativeDownloadId?: number;
  errorMessage?: string;
  createdAt: number;
  updatedAt: number;
}

export type ScheduledTaskKind =
  | 'rescan-storage'
  | 'check-maktab-share'
  | 'sync-downloads'
  | 'audit-duplicates';

export interface ScheduledTaskRecord {
  id: string;
  title: string;
  kind: ScheduledTaskKind;
  intervalHours: number;
  enabled: boolean;
  lastRunAt: number | null;
  nextRunAt: number;
  lastStatus: 'idle' | 'running' | 'success' | 'failed';
  createdAt: number;
}

export interface TaskExecutionLog {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: number;
  finishedAt: number;
  status: 'success' | 'failed';
  summary: string;
}

export type OperationLevel = 'info' | 'warning' | 'error';

export interface OperationLogRecord {
  id: string;
  timestamp: number;
  module: string;
  level: OperationLevel;
  message: string;
  details?: string;
}

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  description: string;
}

export interface SecurityPolicyConfig {
  id: 'security_policy';
  enforceHttpsOnly: boolean;
  blockPrivateNetworks: boolean;
  verifyPdfHeaderMagic: boolean;
  allowedDomains: string[];
  updatedAt: number;
}

