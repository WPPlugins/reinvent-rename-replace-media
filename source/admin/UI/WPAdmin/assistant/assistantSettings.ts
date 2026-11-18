import type { ConfigKey, WebPluginData } from "@/hooks/config";
import allowlist from "./assistant-settings.json";

/**
 * The settings the Reinvent WP Assistant (bot.js) may read and change from this page.
 *
 * The same list is read by the plugin's WordPress abilities (includes/class-rwprm-abilities.php), so the assistant
 * sees the same settings with or without AI Agent. An allowlist on purpose: anything not listed here (screen mode,
 * the last bulk pattern, data removal on uninstall…) is never sent to the assistant and can't be changed by it,
 * whatever it asks. Each entry says what the value means and which values are allowed, so a change is checked
 * before it's applied.
 */
interface SettingBase {
  key: ConfigKey;
  label: string;
  /** What the setting does, sent to the assistant with the setting. */
  about: string;
  /** Its value on a new install, as people read it. */
  default: string;
  where?: string;
  /** What each option means (choices). */
  option_info?: Record<string, string>;
}

export type AssistantSetting =
  | (SettingBase & { type: "boolean" })
  | (SettingBase & { type: "number"; min: number; max: number })
  | (SettingBase & { type: "choice"; options: readonly string[] });

/** The allowlist itself lives in assistant-settings.json, shared with the plugin's WordPress abilities (PHP). */
export const ASSISTANT_SETTINGS = allowlist.settings as AssistantSetting[];

/** What `get-settings` returns: each allowed setting (only `keys` when given) with its value and what it may be changed to. */
export function describeSettings(config: Partial<WebPluginData>, keys?: unknown) {
  const only = Array.isArray(keys) ? keys.filter((key): key is string => typeof key === "string") : [];
  return ASSISTANT_SETTINGS.filter((setting) => !only.length || only.includes(setting.key)).map((setting) => ({
    key: setting.key,
    label: setting.label,
    about: setting.about,
    ...(setting.where && { where: setting.where }),
    type: setting.type,
    value: config[setting.key] ?? null,
    ...(setting.type === "choice" && { options: [...setting.options] }),
    ...(setting.option_info && { option_info: setting.option_info }),
    ...(setting.type === "number" && { min: setting.min, max: setting.max }),
  }));
}

/**
 * Checks one change the assistant asks for and returns the value to store, or throws a short reason
 * (the assistant is told it and can try again).
 */
export function checkChange(key: unknown, value: unknown): { setting: AssistantSetting; value: unknown } {
  const setting = ASSISTANT_SETTINGS.find((item) => item.key === key);
  if (!setting) throw new Error(`"${String(key)}" isn't a setting the assistant can change.`);
  switch (setting.type) {
    case "boolean":
      if (typeof value !== "boolean") throw new Error(`${setting.key} needs true or false.`);
      return { setting, value };
    case "number":
      if (typeof value !== "number" || !Number.isInteger(value) || value < setting.min || value > setting.max) throw new Error(`${setting.key} needs a whole number from ${setting.min} to ${setting.max}.`);
      return { setting, value };
    case "choice":
      if (typeof value !== "string" || !setting.options.includes(value)) throw new Error(`${setting.key} must be one of: ${setting.options.join(", ")}.`);
      return { setting, value };
    default:
      throw new Error("Unknown setting type.");
  }
}

/** A value as people read it: "on"/"off", or the value. */
export function showValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "on" : "off";
  if (value === null || value === undefined || value === "") return "not set";
  return String(value);
}
