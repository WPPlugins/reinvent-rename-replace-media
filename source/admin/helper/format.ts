import type { SuggestionSource } from "@/api/types";
import type { UploadNaming } from "@/hooks/config";

/**
 * 1536 → "1.5 KB".
 */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

/**
 * 12345 → "12,345".
 */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat().format(n || 0);
}

/**
 * Unix seconds, ISO 8601 ("2026-01-02T03:04:05+00:00") or MySQL GMT datetime → "3 hours ago".
 */
export function timeAgo(value: number | string | null | undefined): string {
  if (!value) return "";
  let ms: number;
  if (typeof value === "number") {
    ms = value * 1000;
  } else {
    const text = String(value).trim().replace(" ", "T");
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(text);
    ms = Date.parse(hasZone ? text : `${text}Z`);
  }
  if (Number.isNaN(ms)) return "";
  const seconds = Math.round((Date.now() - ms) / 1000);
  const table: Array<[number, string]> = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [30, "day"],
    [12, "month"],
    [Number.POSITIVE_INFINITY, "year"],
  ];
  let amount = seconds;
  for (const [size, unit] of table) {
    if (Math.abs(amount) < size) {
      const rounded = Math.max(1, Math.round(amount));
      return amount < 5 && unit === "second" ? "just now" : `${rounded} ${unit}${rounded === 1 ? "" : "s"} ago`;
    }
    amount /= size;
  }
  return "";
}

/**
 * Seconds → "2 min 5 s".
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return s ? `${m} min ${s} s` : `${m} min`;
}

export const SUGGESTION_SOURCE_LABEL: Record<SuggestionSource, string> = {
  title: "from the title",
  alt: "from the ALT text",
  post_title: "from the post it's in",
  "": "",
};

export const UPLOAD_NAMING_LABEL: Record<UploadNaming, string> = {
  keep: "Kept as uploaded",
  clean: "Cleaned up",
  post_title: "Named after the post",
};

/**
 * "IMG_1234.jpg" → "IMG_1234" (the extension is kept by the server).
 */
export function baseName(file: string, ext: string): string {
  if (ext && file.toLowerCase().endsWith(`.${ext.toLowerCase()}`)) {
    return file.slice(0, -(ext.length + 1));
  }
  const dot = file.lastIndexOf(".");
  return dot > 0 ? file.slice(0, dot) : file;
}

/**
 * Extension of a file name, lowercase, with jpeg treated as jpg.
 *
 * @example
 * fileExt("Photo.JPEG"); // "jpg"
 */
export function fileExt(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  return ext === "jpeg" ? "jpg" : ext;
}

/**
 * "1 image" / "2 images".
 */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}
