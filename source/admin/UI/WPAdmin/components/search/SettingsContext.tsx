/**
 * A searchable section, as produced by scripts/search-dataset.mjs.
 */
export interface SectionEntry {
  id: string;
  name: string;
  description: string;
  hiddenDescription?: string;
  path: string[];
}
