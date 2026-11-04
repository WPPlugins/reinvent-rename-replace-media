import { PLUGIN_ERROR_KEYWORD, PLUGIN_SLUG, PLUGIN_VERSION } from "../constants";
import { KEY_STORAGE } from "../constants_pure";
import { endpoints } from "../endpoints";
import {
  axiosReinventNoErrorHandling,
  axiosReinventPublic,
  axiosWpAdmin,
  axiosWpNoErrorHandling,
} from "./axios";
import { queueExecution } from "./log";

/**
 * Initialize error and quality monitoring for the plugin.
 *
 * - Sets a log prefix for `devLog`.
 * - Adds Axios interceptors to capture and report HTTP or network errors.
 * - Overrides `console.error` to report plugin-related console errors.
 */
let qualityInitialized = false;

export function initQuality() {
  if (qualityInitialized) {
    return;
  }
  qualityInitialized = true;

  // A. Make prefix so the error can be send to error logging server

  // B. Intercept error report
  // DEV_ERROR_REQ_INTERCEPTOR
  [axiosReinventPublic, axiosWpAdmin].forEach(
    (instance) => {
      instance.interceptors.response.use(
        (response) => response,
        async (error) => {
          const status = error?.response?.status;
          const config = error?.config;

          const baseURL = config?.baseURL;
          const urlPath = config?.url;

          let fullURL: string;

          try {
            if (baseURL && urlPath) {
              fullURL = new URL(urlPath, baseURL).toString();
            } else if (urlPath?.startsWith("http")) {
              fullURL = urlPath;
            } else {
              fullURL = urlPath || "unknown";
            }
            // eslint-disable-next-line
          } catch (_e) {
            fullURL = "invalid-url";
          }

          // --- NEW: collect request params ---
          const queryParams = config?.params ? config.params : null;

          // --- NEW: collect request body (safe copy) ---
          let requestBody: any = null;
          try {
            if (typeof FormData !== "undefined" && config?.data instanceof FormData) {
              // File uploads: never send the file itself, only what was asked.
              requestBody = { multipart: true, id: config.data.get("id"), mode: config.data.get("mode") };
            } else if (config?.data) {
              requestBody = JSON.parse(config.data);
            }
          } catch {
            requestBody = config?.data || null;
          }

          // --- NEW: response data ---
          let responseBody: any = null;
          try {
            responseBody = error?.response?.data;
          } catch {
            responseBody = String(error?.response?.data);
          }

          // --- combine message safely ---
          const safeMessage = `${error.message}${
            status ? ` (status ${status})` : ""
          }`;

          // --- send to error collector ---
          void reportClientError({
            url: fullURL,
            method: config?.method,
            status,
            message: safeMessage,
            stack: error?.stack ?? null,
            // NEW extra fields
            requestParams: queryParams,
            requestBody,
            responseBody,
          });

          return Promise.reject(error);
        },
      );
    },
  );

  // C. intercept error console
  // DEV_ERROR_CONSOLE_LOG
  const originalConsoleError = console.error;

  console.error = (...args: any[]) => {
    // Keep original behavior
    originalConsoleError.apply(console, args);

    try {
      const errorMessage = args
        .map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg)))
        .join(" ");

      // Only our own errors (case-insensitive keyword).
      if (
        errorMessage.toLowerCase().includes(PLUGIN_ERROR_KEYWORD) &&
        !errorMessage.toLowerCase().includes("axios")
      ) {
        void reportClientError({
          message: errorMessage,
          url: window.location.href,
          method: "console.error",
          status: "client-log",
        });
      }
    } catch (e) {
      // Prevent infinite loops if something goes wrong
      originalConsoleError("Failed to send console.error to server:", e);
    }
  };
}

export interface ErrorReport {
  /** The full URL where the error occurred (e.g., API endpoint or page URL). */
  url: string;

  /** The error message or serialized error data. */
  message: string;

  /**
   * The page location or context (usually `window.location.href`).
   * Useful to know where in the app the error happened.
   */
  location?: string;

  /**
   * The product's WordPress.org slug, so the error lands in that product's tab of Reinvent WP Errors Log.
   * Example: `"natural-text-to-speech"`.
   */
  product?: string;

  /**
   * Plugin identifier, typically including name and version.
   * Example: `"reinvent-rename-replace-media v1.0.0 JS Admin"`.
   */
  plugin?: string;

  /**
   * HTTP method or error source.
   * Examples: `"GET"`, `"POST"`, `"console.error"`.
   */
  method?: string;

  /**
   * HTTP status code or custom status string.
   * Examples: `500`, `"client-log"`.
   */
  status?: string | number;

  /**
   * JavaScript stack trace, if available.
   * Can be `null` if the error has no stack information.
   */
  stack?: string | null;

  /** NEW — for debugging failed requests */
  requestParams?: string | null;
  requestBody?: string | null;
  responseBody?: string | null;

  /**
   * Optional user agent string.
   */
  ua?: string;
}

/**
 * Whether this admin agreed to the privacy notice (needed before anything goes to Reinvent WP).
 */
function hasRemoteReportingConsent(): boolean {
  try {
    return localStorage.getItem(KEY_STORAGE.local.privacyNoticeAgreed) === "true";
  } catch {
    return false;
  }
}

/**
 * Sends error report to your backend proxy
 *
 * Always saved to the site's own error log; sent to Reinvent WP only after the admin agreed
 * to the privacy notice.
 *
 * Map code: ERROR_HANDLING_CLIENT_JS_ADMIN
 */
export const reportClientError = async (errors: ErrorReport) => {
  try {
    const ua = navigator.userAgent || "";

    // Regex to detect bots
    const botRegex =
      /(bot|crawl|spider|Ahrefs|Semrush|DuckDuckBot|BingPreview)/i;

    // Skip if UA matches bot pattern
    if (botRegex.test(ua)) {
      console.warn("Skipping error report - Bot detected:", ua);
      return;
    }

    // Maybe it will bombard the server so throthle it
    queueExecution(
      async () => {
        const payload: ErrorReport = {
          product: PLUGIN_SLUG,
          plugin: `${PLUGIN_SLUG} ${PLUGIN_VERSION} JS Admin`,
          location: window.location.href,
          ua,
          ...errors,
          message: errors.message,
        };

        if (process.env.NODE_ENV != "development" && hasRemoteReportingConsent()) {
          // Send only if it's a real user
          await axiosReinventNoErrorHandling.post(
            endpoints.reinvent.errorReport,
            payload,
          );
        }

        await axiosWpNoErrorHandling.post(
          endpoints.selfHost.errorReport,
          payload,
        );
      },
      500,
      "error-report",
    );
  } catch (err) {
    console.warn("Failed to report error to backend", err);
  }
};
