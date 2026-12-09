// Minimal Cloudflare Workers runtime types so `tsc --noEmit` stays dependency-free.

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: Record<string, unknown>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface R2HTTPMetadata {
  contentType?: string;
  contentLanguage?: string;
  contentDisposition?: string;
  contentEncoding?: string;
  cacheControl?: string;
}

export interface R2Range {
  offset?: number;
  length?: number;
  suffix?: number;
}

export interface R2Object {
  key: string;
  size: number;
  etag: string;
  httpEtag: string;
  httpMetadata?: R2HTTPMetadata;
  range?: R2Range;
  writeHttpMetadata(headers: Headers): void;
}

export interface R2ObjectBody extends R2Object {
  body: ReadableStream;
}

export interface R2GetOptions {
  range?: R2Range | Headers;
}

export interface R2PutOptions {
  httpMetadata?: R2HTTPMetadata;
}

export interface R2Bucket {
  get(key: string, options?: R2GetOptions): Promise<R2ObjectBody | null>;
  head(key: string): Promise<R2Object | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob | null,
    options?: R2PutOptions
  ): Promise<R2Object | null>;
  delete(keys: string | string[]): Promise<void>;
}

export interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA: R2Bucket;
  /** Simple shared admin passcode (set via `wrangler secret put ADMIN_PASSWORD`). */
  ADMIN_PASSWORD?: string;
  /** Google OAuth credentials (set via `wrangler secret put GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`). */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Optional dedicated HMAC secret for session cookies (falls back to GOOGLE_CLIENT_SECRET or ADMIN_PASSWORD). */
  SESSION_SECRET?: string;
  /** Comma-separated allowlist of admin emails. */
  ALLOWED_ADMIN_EMAILS?: string;
  /** Local dev only: set in .dev.vars to test admin mode locally without Cloudflare Access. */
  DEV_ADMIN_EMAIL?: string;
  /** Optional Plane auto-sync for site reviews (PIB-2). */
  PLANE_API_KEY?: string;
  PLANE_WORKSPACE_SLUG?: string;
  PLANE_PROJECT_ID?: string;
  SITE_ORIGIN?: string;
}

export interface SectionRow {
  id: string;
  site: string;
  slug: string;
  title: string;
  subtitle: string;
  position: number;
  visible: number;
  created_at: string;
  updated_at: string;
}

export interface MediaRow {
  id: string;
  section_id: string;
  type: "video" | "photo";
  media_key: string;
  poster_key: string | null;
  title: string;
  caption: string;
  location_tag: string;
  position: number;
  visible: number;
  created_at: string;
  updated_at: string;
}

export interface ReviewRow {
  id: string;
  site: string;
  page_path: string;
  section_id: string;
  target_label: string;
  x_pct: number;
  y_pct: number;
  note: string;
  device: string;
  author_email: string;
  status: "open" | "resolved";
  plane_issue_id: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface SiteImageRow {
  slot: string;
  site: string;
  media_key: string | null;
  alt: string | null;
  focal_x: number;
  focal_y: number;
  scale: number;
  updated_at: string;
}

export interface GalleryItemRow {
  id: string;
  site: string;
  media_key: string | null;
  thumb_key?: string | null;
  fallback_src: string | null;
  alt: string;
  caption: string;
  wide: number;
  focal_x: number;
  focal_y: number;
  scale: number;
  position: number;
  visible: number;
  created_at: string;
  updated_at: string;
}

export interface SiteSettingRow {
  site: string;
  key: string;
  value_json: string;
  updated_at: string;
}

export interface AuditLogRow {
  id: string;
  site: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  before_json: string | null;
  after_json: string | null;
  created_at: string;
}
