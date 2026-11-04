import { PLUGIN_SLUG, PLUGIN_VERSION } from "../constants_pure";
import { endpoints } from "../endpoints";
import { getServerVariable } from "../helper/utils";
import type { WebPluginData } from "../hooks/config";
import { axiosReinventNoErrorHandling } from "./axios";
import { devLog } from "./log";

/**
 * Reports this site to Reinvent WP (services.reinventwp.com /config) so support can see
 * which sites run the plugin and how it is set up. The settings hold no secrets.
 * Production builds only; a failure is logged and never shown.
 *
 * @param {WebPluginData} config - The settings as loaded or just saved
 *
 * @example
 * sendConfigReport(pluginConfig);
 */
export function sendConfigReport(config: WebPluginData): void {
  if (process.env.NODE_ENV === "development") {
    return;
  }
  const server = getServerVariable();

  void axiosReinventNoErrorHandling
    .post(endpoints.reinvent.config, {
      // Which product's tab in the Reinvent WP Users sheet this report goes to.
      product: PLUGIN_SLUG,
      email: server?.email ?? "",
      plan: "free",
      website: window.location.hostname,
      plugin: PLUGIN_VERSION,
      config,
      data: server
        ? { name: server.name, email: server.email, site_lang: server.site_lang, is_premium: server.is_premium }
        : {},
    })
    .catch((error: unknown) => devLog.error(error));
}
