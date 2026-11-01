/**
 * Plugin constants.
 */

/**
 * e.g. v1.0.0
 */
export const PLUGIN_VERSION = process.env.PLUGIN_VERSION;

export const PLUGIN_NAME = "Reinvent Rename & Replace Media";
export const PLUGIN_SLUG = "reinvent-rename-replace-media";
export const PLUGIN_ID = "";
export const PLUGIN_PREFIX = "rwprm";
export const PLUGIN_SERVER_VARIABLE = PLUGIN_PREFIX + "_data";

/** Marker used by lib/quality.ts to forward only our own console errors. */
export const PLUGIN_ERROR_KEYWORD = "rwprm";

export const WEBSITE_LINK =
  "https://reinventwp.com/rename-replace-media?utm_source=wp_admin&utm_medium=plugin_ui&utm_campaign=rename_media_admin";

export const PRIVACY_LINK =
  "https://reinventwp.com/privacy?utm_source=wp_admin&utm_medium=plugin_ui&utm_campaign=rename_media_admin";

export const FEEDBACK_LINK =
  "https://reinventwp.com/feedback?utm_source=wp_admin&utm_medium=plugin_ui&utm_campaign=rename_media_admin";

export const REVIEW_LINK =
  "https://wordpress.org/support/plugin/reinvent-rename-replace-media/reviews/#new-post";

export const SUPPORT_LINK = "https://wordpress.org/support/plugin/reinvent-rename-replace-media/";

export const KEY_STORAGE = {
  local: {
    serverVariable: "reinventwp:rm:admin:server-variable",
    privacyNoticeAgreed: "reinventwp:rm:admin:privacy-notice-agreed",
  },

  session: {
    uiProfileOverride: "reinventwp:rm:admin:ui-profile-override",
    privacyNoticeDismissed: "reinventwp:rm:admin:privacy-notice-dismissed-session",
  },
};

export const VALUE = {
  email: "reinventwp@gmail.com",
};
