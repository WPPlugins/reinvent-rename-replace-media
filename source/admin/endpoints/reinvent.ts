/**
 * Routes on services.reinventwp.com (process.env.REINVENT_BACKEND).
 */
export const reinventEndpoints = {
  /** Plugin feedback form. */
  feedback: "/feedback",

  /** Error reporting. */
  errorReport: "/error",

  /** Site and settings report for the Reinvent WP Users sheet. Body: { product, email, plan, website, plugin, config, data }. */
  config: "/config",

  /** Semantic settings search. Body: { query, plugin, version }. */
  search: "/search",
};
