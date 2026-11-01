import type { AxiosError } from "axios";

/**
 * Fill missing keys of `a` from `b`, recursively. Values already in `a` win.
 *
 * @example
 * deepMerge({ user: { name: "John" } }, { user: { name: "X", city: "NYC" } });
 * // { user: { name: "John", city: "NYC" } }
 */
export function deepMerge(a: any, b: any): any {
  const result: any = { ...a };

  for (const key in b) {
    if (b[key] === undefined || b[key] === null || b[key] === "") {
      continue;
    }

    if (
      typeof b[key] === "object" &&
      !Array.isArray(b[key]) &&
      typeof a[key] === "object" &&
      !Array.isArray(a[key])
    ) {
      result[key] = deepMerge(a[key], b[key]);
    } else if (
      result[key] === undefined ||
      result[key] === null ||
      result[key] === ""
    ) {
      result[key] = b[key];
    }
  }

  return result;
}

/**
 * Human-readable message for a failed request, with method and URL for context.
 *
 * @example
 * parseErrorMessage(error); // "POST /wp-json/rwprm/v1/job/step - Wait for the job to finish…"
 */
export function parseErrorMessage(error: AxiosError<any>, defaultMessage = "") {
  let errMsg = "";

  if (!error.response || error.code === "ERR_NETWORK") {
    errMsg = error.message && !error.response
      ? `Network error: ${error.message}. Check your connection and try again.`
      : "Network error: check your connection and try again.";
  } else {
    const serverMessage = error.response?.data?.message;
    const errorMessage = error.message;

    errMsg =
      (serverMessage && String(serverMessage).trim()) ||
      (errorMessage && errorMessage.trim()) ||
      defaultMessage ||
      "An unknown error occurred.";
  }

  if (error.config) {
    const method = (error.config.method ?? "").toUpperCase();
    const url = error.config.url ?? "";
    errMsg = `${method} ${url} - ${errMsg}`;
  }

  return errMsg;
}

/**
 * Message from a failed request without the method/URL prefix, for snackbars.
 */
export function shortErrorMessage(error: any, fallback = "Something went wrong. Please try again."): string {
  const server = error?.response?.data?.message;
  if (server && String(server).trim()) {
    return String(server);
  }
  if (error?.code === "ERR_NETWORK" || (error?.isAxiosError && !error?.response)) {
    return "Can't reach your site. Check your connection and try again.";
  }
  return error?.message || fallback;
}
