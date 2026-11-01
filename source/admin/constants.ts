import type { WebPluginData } from "./hooks/config";

export * from "./constants_pure";

/**
 * Mirrors Rwprm_Settings::defaults() in PHP (docs/DESIGN.md, Settings table).
 */
export const DEFAULT_CONFIG: WebPluginData = {
  ui_profile: "simple",
  has_onboard: false,
  upload_naming: "clean",
  max_length: 80,
  update_references: true,
  update_title: false,
  redirect_old_urls: true,
  bulk_pattern: "{title}",
  delete_data_on_uninstall: false,
};

/** Characters before the extension (max_length). */
export const MAX_LENGTH_MIN = 20;
export const MAX_LENGTH_MAX = 200;

/** Tokens the server understands in a bulk rename pattern, with a plain explanation. */
export const PATTERN_TOKENS: Array<[string, string]> = [
  ["{title}", "The file's title"],
  ["{alt}", "The ALT text"],
  ["{post_title}", "Title of the post it was uploaded to"],
  ["{name}", "The current file name"],
  ["{date}", "Upload date, like 2024-05-31"],
  ["{year}", "Upload year"],
  ["{month}", "Upload month"],
  ["{counter}", "1, 2, 3… in the order shown"],
  ["{site}", "Your site name"],
  ["{id}", "The file's ID"],
];
