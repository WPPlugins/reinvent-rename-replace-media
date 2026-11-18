import { type ErrorLogItem, getSourceFromPlugin } from "@/UI/WPAdmin/layouts/Menus/Advanced/ErrorLog/ErrorLogRow";
import { summarizeErrors } from "@/UI/WPAdmin/layouts/Menus/Advanced/ErrorLog/errorSummary";

/**
 * The plugin's error log as the Reinvent WP Assistant (bot.js) gets it from the get-error-log-summary tool: the
 * last 30 days grouped into problems (the same grouping as the error log's Summary View), most frequent
 * first. Nothing about visitors is sent (no browser, no IP, no stack), page addresses lose their query strings,
 * and anything in a message that looks like an email, a key or a token is replaced with ••••.
 *
 * The log has two sources: this admin page ("admin") and the server, e.g. a bulk rename job ("server").
 */

export const ERROR_LOG_DAYS = 30;
/** The most common problems sent; Services takes at most 8,000 characters per tool result. */
const MAX_PROBLEMS = 10;
const MAX_MESSAGE = 300;
const MASK = "••••";

/** A message with emails, keys, tokens, IP addresses and query strings masked. */
export function maskText(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, MASK)
    .replace(/\b(sk|pk|rk|key|token|secret)[_-][A-Za-z0-9_-]{6,}/gi, MASK)
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${MASK}`)
    .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, MASK)
    .replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/gi, "$1")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, MASK);
}

/** A page address without its query string or fragment (they can carry tokens), and masked. */
function pageOf(url: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url, typeof window === "undefined" ? "http://localhost" : window.location.origin);
    return maskText(`${parsed.origin}${parsed.pathname}`);
  } catch {
    return maskText(url.split(/[?#]/)[0]);
  }
}

/**
 * The problems in the log: the last 30 days, grouped and masked.
 *
 * @param items The error log as `GET …/errors` returns it.
 * @param now Unix time in seconds (for tests).
 */
export function summarizeErrorLog(items: ErrorLogItem[], now = Date.now() / 1000) {
  const since = now - ERROR_LOG_DAYS * 24 * 60 * 60;
  const recent = items.filter((item) => item && typeof item.message === "string" && (item.timestamp ?? 0) >= since);
  const problems = summarizeErrors(recent);
  return {
    days: ERROR_LOG_DAYS,
    total: recent.length,
    problems: problems.slice(0, MAX_PROBLEMS).map((problem) => {
      const latest = problem.latestLog;
      const message = maskText(latest.message ?? "").trim();
      return {
        count: problem.count,
        message: message.length > MAX_MESSAGE ? `${message.slice(0, MAX_MESSAGE - 1)}…` : message,
        source: getSourceFromPlugin(latest.plugin) === "Admin" ? "admin" : "server",
        last_seen: latest.timestamp ? new Date(latest.timestamp * 1000).toISOString() : null,
        ...(latest.url && { page: pageOf(latest.url) }),
        ...(latest.status !== undefined && latest.status !== "" && { status: latest.status }),
        ...(latest.location && { where: maskText(String(latest.location)).slice(0, 120) }),
      };
    }),
    ...(problems.length > MAX_PROBLEMS && { more_problems: problems.length - MAX_PROBLEMS }),
  };
}
