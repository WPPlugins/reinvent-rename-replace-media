import type { ErrorLogItem } from "./ErrorLogRow";

export interface ErrorLogSummaryItem {
    count: number;
    latestLog: ErrorLogItem;
    messagePattern: string;
    normalizedMessage: string;
    plugins: string[];
}

/**
 * The key that groups one error with its repeats: lower case, without numbers or symbols, so "Rename job: 12 files"
 * and "Rename job: 3 files" are the same issue.
 *
 * @example normalizeMessageForGrouping("Rename job: 12 files") // "rename job files"
 */
export function normalizeMessageForGrouping(message = "") {
    return message
        .toLowerCase()
        .replace(/\d+(\.\d+)?/g, "")
        .replace(/[^a-z\s]+/gi, " ")
        .replace(/\s+/g, " ")
        .trim() || "empty message";
}

/**
 * A message as its pattern, numbers shown as {number}.
 *
 * @example formatMessagePattern("Needs 120 characters") // "Needs {number} characters"
 */
export function formatMessagePattern(message = "") {
    return message
        .replace(/\d+(\.\d+)?/g, "{number}")
        .replace(/\s+/g, " ")
        .trim() || "Empty message";
}

function uniqueValues<T>(values: T[]) {
    return Array.from(
        new Set(values.filter((value) => value !== null && value !== undefined)),
    );
}

/**
 * Errors grouped by message pattern (the error log's Summary View): most frequent first, ties by the newest.
 */
export function summarizeErrors(logs: ErrorLogItem[]): ErrorLogSummaryItem[] {
    const grouped = new Map<string, ErrorLogItem[]>();

    logs.forEach((log) => {
        const key = normalizeMessageForGrouping(log.message);
        grouped.set(key, [...(grouped.get(key) ?? []), log]);
    });

    return Array.from(grouped.entries())
        .map(([normalizedMessage, items]) => {
            const sortedItems = [...items].sort(
                (a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0),
            );
            const latestLog = sortedItems[0];

            return {
                count: items.length,
                latestLog,
                messagePattern: formatMessagePattern(latestLog.message),
                normalizedMessage,
                plugins: uniqueValues(items.map((item) => item.plugin)),
            };
        })
        .sort(
            (a, b) =>
                b.count - a.count ||
                (b.latestLog.timestamp ?? 0) - (a.latestLog.timestamp ?? 0),
        );
}
