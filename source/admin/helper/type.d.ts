import type { AdminColorScheme } from "@/UI/WPAdmin/template/theme/utils";

interface Credential {
  license_id: string;
  plugin_id: string;
  user_id: string;
  website_url: string;
  version: string;
  email: string;
}

/**
 * Data PHP passes in window.rwprm_data (see Rwprm_Admin::enqueue).
 */
export interface ServerPassVariable {
  /** REST base, e.g. https://site.com/wp-json/rwprm/v1 */
  rest_root: string;

  /** wp_rest nonce sent as X-WP-Nonce. */
  nonce_rest: string;

  site_url: string;
  admin_url: string;

  /** This admin page. */
  page_url: string;

  /** Media Library. */
  media_url: string;

  uploads_url: string;

  /** wp_max_upload_size() in bytes (optional; Replace warns before uploading a bigger file). */
  max_upload_bytes?: number;
  assets_url: string;
  site_lang: string;
  version: string;
  email: string;
  name: string;
  /** Filled in by the theme from the body class (admin-color-*). */
  wpAdminColor?: AdminColorScheme;
  is_premium: boolean;
  credential: Credential;
}
