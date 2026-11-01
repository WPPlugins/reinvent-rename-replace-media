import searchIndex from "@/UI/WPAdmin/layouts/data/searchIndex.json";

interface SettingItem {
  id: string;
  name: string;
  description: string;
  path: string[];
}

const STOP_WORDS = new Set(["a", "an", "the", "to", "i", "my", "how", "do", "can", "is", "of", "for", "in", "on", "and", "or", "it", "what", "where", "why", "when", "me", "want"]);

/**
 * Keyword search over the same index the AI search uses, for when the service is unreachable.
 * Scores name matches higher than description matches.
 *
 * @example
 * localSearch("skip folder"); // [{ id: "uploads_folder", ... }]
 */
export function localSearch(query: string, limit = 8): SettingItem[] {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
  if (words.length === 0) return [];

  const scored = (searchIndex as SettingItem[]).map((item) => {
    const name = item.name.toLowerCase();
    const text = `${item.description} ${item.path.join(" ")}`.toLowerCase();
    let score = 0;
    words.forEach((word) => {
      const stem = word.length > 4 ? word.slice(0, -1) : word;
      if (name.includes(stem)) score += 3;
      if (text.includes(stem)) score += 1;
    });
    return { item, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}
