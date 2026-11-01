/**
 * Routes on services.reinventwp.com (process.env.REINVENT_BACKEND).
 */
export const reinventEndpoints = {
  /** Plugin feedback form. */
  feedback: "/feedback",

  /** Error reporting. */
  errorReport: "/error",

  /** Semantic settings search. Body: { query, plugin, version }. */
  search: "/search",
};
