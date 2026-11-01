/**
 * Routes on the user's WordPress (relative to rest_root = /wp-json/rwprm/v1).
 */
export const selfHostEndpoints = {
  config: {
    get: "/settings",
    set: "/settings",
  },
  status: "/status",
  media: "/media",
  preview: "/preview",
  rename: "/rename",
  lock: "/lock",
  replace: "/replace",
  job: {
    start: "/job/start",
    step: "/job/step",
    cancel: "/job/cancel",
  },
  history: {
    list: "/history",
    undo: "/history/undo",
  },
  errorReport: "/errors",
  cleanErrorReport: "/errors/clear",
  reset: "/reset",
};
