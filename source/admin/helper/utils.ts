import {
  KEY_STORAGE,
  PLUGIN_ID,
  PLUGIN_SERVER_VARIABLE,
} from "../constants_pure";
import type { ServerPassVariable } from "./type";

/**
 * Retrieves WordPress server variables injected by PHP into the window object.
 * In localhost development, caches data in localStorage for convenience.
 *
 * @param {Partial<ServerPassVariable>} [append] - Optional data to merge with server variables
 * @returns {ServerPassVariable | null} Server variables object or null if not available
 *
 * @example
 * const serverData = getServerVariable();
 * if (serverData) {
 *   console.log(serverData.site_url);
 * }
 */
export function getServerVariable(
  append?: Partial<ServerPassVariable>,
): ServerPassVariable | null {
  if (typeof window === "undefined") {
    return null;
  }

  const isLocalhost = window.location.origin.includes("localhost");

  if ((window as any)[PLUGIN_SERVER_VARIABLE]) {
    const data = (window as any)[PLUGIN_SERVER_VARIABLE] as ServerPassVariable;

    if (append) {
      Object.assign(data, append);
    }

    if (isLocalhost) {
      localStorage.setItem(
        KEY_STORAGE.local.serverVariable,
        JSON.stringify(data),
      );
    }

    if (data.credential && data.credential.plugin_id == "") {
      data.credential.plugin_id = PLUGIN_ID;
    }

    return data;
  } else {
    if (isLocalhost) {
      const before = localStorage.getItem(KEY_STORAGE.local.serverVariable);
      if (before) {
        const data = JSON.parse(before);

        if (data.credential?.plugin_id == "") {
          data.credential.plugin_id = PLUGIN_ID;
        }

        return data;
      } else {
        localStorage.setItem(
          KEY_STORAGE.local.serverVariable,
          JSON.stringify({}),
        );
      }
    }
  }
  return null;
}

/**
 * Constructs a full URL to plugin assets directory.
 *
 * @param {string} path - Relative path to the asset (e.g., "/audio/file.mp3")
 * @returns {string} Full URL to the asset or empty string if server variable not available
 *
 * @example
 * const audioUrl = routeToAssetDir("/audio/demo.mp3");
 * // Returns: "https://example.com/wp-content/plugins/reinvent-rename-replace-media/public/audio/demo.mp3"
 */
export function routeToAssetDir(path: string): string {
  const data = getServerVariable();
  if (!data) return "";

  const assetUrl = data.assets_url + path;

  try {
    const parsedAssetUrl = new URL(assetUrl);
    const isAdminDevServer =
      ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
      window.location.port === "3004";
    const isLocalWordPress =
      ["localhost", "127.0.0.1", "0.0.0.0"].includes(
        parsedAssetUrl.hostname,
      ) && parsedAssetUrl.port === "8000";

    if (isAdminDevServer && isLocalWordPress) {
      return `${window.location.origin}${parsedAssetUrl.pathname}${parsedAssetUrl.search}`;
    }
  } catch {
    return assetUrl;
  }

  return assetUrl;
}

/**
 * Retrieves the WordPress site URL for constructing API endpoints.
 *
 * @returns {string} WordPress site URL or empty string if not available
 *
 * @example
 * const domain = getWPDomain();
 * const apiUrl = `${domain}/wp-json/rwprm/v1/endpoint`;
 */
export function getWPDomain(): string {
  const data = getServerVariable();
  if (!data) {
    return "";
  }
  return data.site_url || "";
}

/**
 * Compares two plugin config objects and detects any unsaved changes.
 *
 * @param {Record<string, any>} original - The last saved config object.
 * @param {Record<string, any>} current - The current in-memory config object.
 * @param {string[]} [onlyCheckKeys] - Optional array of top-level keys to compare.
 * @returns {{ different: boolean, message: string }} An object indicating whether differences exist and a human-readable message.
 *
 * @example
 * const result = diffPluginConfig(savedConfig, currentConfig, ['player_style', 'voice']);
 * if (result.different) {
 *   console.log(result.message);
 * }
 */
export function diffPluginConfig(
  original: Record<string, any> | null,
  current: Record<string, any> | null,
  onlyCheckKeys?: string[],
): { different: boolean; message: string } {
  if (!original || !current) {
    return {
      different: true,
      message: `original or current is null`,
    };
  }

  const changedPaths: string[] = [];

  /**
   * Recursively compares two values and tracks differing paths.
   *
   * @param {any} o1 - The original value.
   * @param {any} o2 - The current value.
   * @param {string[]} path - The current object path.
   */
  function compareObjects(o1: any, o2: any, path: string[] = []) {
    if (typeof o1 !== typeof o2) {
      changedPaths.push(path.join("."));
      return;
    }

    if (typeof o1 === "object" && o1 !== null && o2 !== null) {
      const keys = new Set([...Object.keys(o1), ...Object.keys(o2)]);
      keys.forEach((key) => {
        compareObjects(o1[key], o2[key], [...path, key]);
      });
    } else if (o1 !== o2) {
      changedPaths.push(path.join("."));
    }
  }

  // --- Determine which keys to compare ---
  const keysToCompare = onlyCheckKeys?.length
    ? onlyCheckKeys
    : Array.from(new Set([...Object.keys(original), ...Object.keys(current)]));

  // --- Compare only those keys ---
  keysToCompare.forEach((key) => {
    compareObjects(original[key], current[key], [key]);
  });

  return {
    different: changedPaths.length > 0,
    message:
      changedPaths.length > 0
        ? `You have unsaved changes in: ${changedPaths.join(", ")}`
        : "No unsaved changes.",
  };
}
