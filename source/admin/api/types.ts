/**
 * Shapes returned by the rwprm/v1 REST API (docs/DESIGN.md, "REST API").
 */

import type { UploadNaming } from "@/hooks/config";

/**
 * Every route answers { status: true, message, data } (rwprm_ok) or
 * { status: false, code, message, data: null } (rwprm_fail / WP_Error).
 */
export interface StandardApiResponse<T> {
  status: boolean;
  /** Accepted as an alias of `status`. */
  success?: boolean;
  message: string;
  code?: string;
  data: T;
}

export interface Progress {
  status: "idle" | "running" | "done" | "failed";
  /** 0-100 */
  percent: number;
  done: number;
  total: number;
  /** e.g. "Renaming files…" */
  label: string;
  current?: { id: number; title: string } | null;
  /** renamed, skipped, failed, refs_updated */
  stats: Record<string, number>;
  errors: { message: string; time: number }[];
  /** Another request is working on the job right now. */
  busy?: boolean;
}

export interface Status {
  library: { files: number; images: number; needs_name: number; locked: number };
  history: { count: number; last?: HistoryItem | null };
  redirects: { count: number; enabled: boolean };
  job: Progress;
  upload_naming: UploadNaming;
}

export type SuggestionSource = "title" | "alt" | "post_title" | "";

export interface MediaItem {
  id: number;
  title: string;
  alt: string;
  /** File name with extension, e.g. "IMG_1234.jpg". */
  file: string;
  /** Extension without the dot, e.g. "jpg". */
  ext: string;
  /** Path relative to uploads, e.g. "2024/05/IMG_1234.jpg". */
  rel: string;
  url: string;
  thumb: string;
  mime: string;
  bytes: number;
  /** Original + sizes + copies. */
  files: number;
  parent: { id: number; title: string } | null;
  locked: boolean;
  needs_name: boolean;
  /** Why the name is bad, in plain words. */
  reason: string;
  /** Suggested base name without extension. */
  suggestion: string;
  suggestion_source: SuggestionSource;
  uploaded_at: string;
  edit_url: string;
}

export type MediaFilter = "all" | "needs_name" | "locked";
export type MediaType = "image" | "document" | "all";

export interface MediaQuery {
  page?: number;
  /** <= 100 */
  per_page?: number;
  search?: string;
  filter?: MediaFilter;
  type?: MediaType;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
}

export type MediaPage = Paged<MediaItem> & { counts: { all: number; needs_name: number; locked: number } };

/** `name` is the new base name without extension; the server sanitizes it and keeps the extension. */
export interface RenameItem {
  id: number;
  name: string;
}

/** Body of POST /preview and POST /job/start. */
export type RenamePlan = { items: RenameItem[] } | { ids: number[]; pattern: string };

export interface PreviewItem {
  id: number;
  from: string;
  /** Final base name including the extension (and "-2" when needed). */
  to: string;
  ok: boolean;
  problem: string;
}

export interface RenameResult {
  history_id: number;
  id: number;
  from: string;
  to: string;
  files: number;
  refs_updated: number;
  refs_skipped: number;
  message: string;
}

export type ReplaceMode = "keep_name" | "new_name";

export interface HistoryItem {
  id: number;
  attachment_id: number;
  title: string;
  action: "rename" | "replace";
  from: string;
  to: string;
  files: number;
  refs_updated: number;
  refs_skipped: number;
  /** MySQL GMT datetime */
  created_at: string;
  undone_at: string | null;
  can_undo: boolean;
  edit_url: string;
}

export interface ErrorLogEntry {
  message: string;
  plugin?: string;
  timestamp: number;
  url?: string;
  location?: string;
  stack?: string;
  status?: string;
  method?: string;
}
