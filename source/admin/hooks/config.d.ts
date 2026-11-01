/**
 * Settings stored in the rwprm_settings option.
 * Keep in sync with Rwprm_Settings::defaults() in PHP (docs/DESIGN.md, Settings table).
 */
export interface WebPluginData {
  /** Simple or advanced admin screens. */
  ui_profile: UiProfile;

  /** The first-run welcome has been seen. */
  has_onboard: boolean;

  /** What happens to the file name of new uploads. */
  upload_naming: UploadNaming;

  /** Characters before the extension, 20-200. */
  max_length: number;

  /** Update links on the site when renaming. */
  update_references: boolean;

  /** Set the attachment title from the new name. */
  update_title: boolean;

  /** 301 from old file URLs to the new ones. */
  redirect_old_urls: boolean;

  /** Last pattern used for a bulk rename. */
  bulk_pattern: string;

  /** Remove tables and settings when the plugin is deleted. */
  delete_data_on_uninstall: boolean;
}

export type UploadNaming = "keep" | "clean" | "post_title";

export type UiProfile = "simple" | "advanced";

export type ConfigKey = keyof WebPluginData;
