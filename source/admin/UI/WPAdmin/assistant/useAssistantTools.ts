import { useEffect, useRef } from "react";
import usePlugin from "@/hooks/usePlugin";
import type { ConfigKey, WebPluginData } from "@/hooks/config";
import { axiosWpAdmin, endpoints } from "@/lib/axios";
import type { ErrorLogItem } from "@/UI/WPAdmin/layouts/Menus/Advanced/ErrorLog/ErrorLogRow";
import { summarizeErrorLog } from "./assistantErrorLog";
import { checkChange, describeSettings, showValue } from "./assistantSettings";

/** The plugin's slug: the assistant only takes tools named "<slug>/<action>" from this page. */
const APP = "reinvent-rename-replace-media";
const READY_EVENT = "reinventwp-bot:ready";

type Input = Record<string, unknown> | null;

/** The part of bot.js's embed API this page uses (plugins/dashboard/src/bot/embed.ts). */
interface PageTool {
  name: string;
  label: string;
  description: string;
  input_schema: Record<string, unknown> | null;
  readonly: boolean;
  destructive: boolean;
  run: (input: Input) => unknown;
  approval?: (input: Input) => string;
}

interface BotPageApi {
  registerPage?: (page: { app: string; tools: PageTool[] }) => () => void;
}

/** The changes the assistant asks for, as a list (it may send one change on its own). */
function changesOf(input: Input): Array<{ key: unknown; value: unknown }> {
  const raw = input?.changes;
  const list = Array.isArray(raw) ? raw : input && "key" in input ? [input] : [];
  return list.filter((item): item is { key: unknown; value: unknown } => typeof item === "object" && item !== null && "key" in item);
}

/**
 * Gives the Reinvent WP Assistant (bot.js) three tools while this admin page is open. The plugin registers the
 * same three as WordPress abilities (includes/class-rwprm-abilities.php), which AI Agent offers on every other
 * wp-admin page; on this page these page tools win (bot.js prefers them), because they work on the page's live
 * state and save:
 *
 * - get-settings (read-only): the settings in assistant-settings.json with their values and allowed values.
 *   Nothing else in the config is ever sent.
 * - set-settings: checks each change, saves only those keys through the page's own save (the same REST route and
 *   nonce as the Save button), then shows them on the page. The admin approves it first in the chat.
 * - get-error-log-summary (read-only): the last 30 days of the error log, grouped into problems, with emails,
 *   keys and tokens masked (assistantErrorLog.ts).
 *
 * @param enabled Signed in and the settings are loaded.
 */
export default function useAssistantTools(enabled: boolean): void {
  const plugin = usePlugin();
  // The tools run later, from the chat: they read the newest config and functions through this ref.
  const latest = useRef(plugin);
  latest.current = plugin;

  useEffect(() => {
    if (!enabled) return undefined;
    const config = () => (latest.current.pluginConfig ?? {}) as Partial<WebPluginData>;

    const tools: PageTool[] = [
      {
        name: `${APP}/get-settings`,
        label: "Get Rename & Replace Media settings",
        description:
          "Rename & Replace Media settings on this site that you can change: each with its key, label, what it does (about), where it is in the plugin, current value, allowed values and what each option means. Call this before set-settings; once you know the keys, pass `keys` to get only those (smaller).",
        input_schema: {
          type: "object",
          properties: { keys: { type: "array", items: { type: "string" }, description: "Only these settings (keys from an earlier get-settings). Leave out for all." } },
        },
        readonly: true,
        destructive: false,
        run: (input) => ({ settings: describeSettings(config(), input?.keys) }),
      },
      {
        name: `${APP}/get-error-log-summary`,
        label: "Get Rename & Replace Media error log summary",
        description:
          "Rename & Replace Media's error log for the last 30 days, grouped into problems (most frequent first): how many times, the latest message, where it happened (admin = this plugin's page, server = e.g. a bulk rename job), when it was last seen and on which page. Use it when the admin asks why renaming or replacing a file isn't working.",
        input_schema: { type: "object", properties: {} },
        readonly: true,
        destructive: false,
        run: async () => {
          const response = await axiosWpAdmin.get(endpoints.selfHost.errorReport);
          const items: unknown = response.data?.data ?? response.data;
          return summarizeErrorLog(Array.isArray(items) ? (items as ErrorLogItem[]) : []);
        },
      },
      {
        name: `${APP}/set-settings`,
        label: "Set Rename & Replace Media settings",
        description:
          "Change Rename & Replace Media settings and save them. Send every change in `changes`: a key from get-settings and its new value (true/false, a whole number in range, or one of the options). The admin approves first; the plugin's page shows the change at once.",
        input_schema: {
          type: "object",
          properties: {
            changes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  key: { type: "string", description: "A key from get-settings." },
                  value: { type: ["boolean", "number", "string"], description: "The new value." },
                },
                required: ["key", "value"],
              },
            },
          },
          required: ["changes"],
        },
        readonly: false,
        destructive: false,
        // The Approve card: each setting, from its value now to the new one.
        approval: (input) => {
          const lines = changesOf(input).map(({ key, value }) => {
            try {
              const { setting, value: next } = checkChange(key, value);
              return `• ${setting.label}: ${showValue(config()[setting.key])} → ${showValue(next)}`;
            } catch {
              return `• ${String(key)}: ${showValue(value)}`;
            }
          });
          return ["Change and save these Rename & Replace Media settings:", ...lines].join("\n");
        },
        run: async (input) => {
          const asked = changesOf(input);
          if (!asked.length) throw new Error("No changes were given.");
          const before = config();
          const checked = asked.map(({ key, value }) => checkChange(key, value));
          const changes = Object.fromEntries(checked.map(({ setting, value }) => [setting.key, value])) as Partial<WebPluginData>;
          const keys = Object.keys(changes) as ConfigKey[];
          // Saves only these keys, so other edits the admin hasn't saved yet stay as they are.
          const saved = await latest.current.savePluginConfig(keys, changes);
          if (!saved) throw new Error("Saving the settings failed.");
          keys.forEach((key) => latest.current.updateKeyValue(key, changes[key]));
          return { saved: true, changed: checked.map(({ setting, value }) => ({ key: setting.key, from: before[setting.key] ?? null, to: value })) };
        },
      },
    ];

    // bot.js may load before or after this page.
    let unregister: (() => void) | undefined;
    const register = () => {
      const api = (window as unknown as { reinventwpBotApi?: BotPageApi }).reinventwpBotApi;
      if (unregister || !api?.registerPage) return;
      unregister = api.registerPage({ app: APP, tools });
    };
    register();
    window.addEventListener(READY_EVENT, register);
    return () => {
      window.removeEventListener(READY_EVENT, register);
      unregister?.();
    };
  }, [enabled]);
}
