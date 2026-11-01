import type { ReactNode } from "react";
import type { ConfigKey, WebPluginData } from "./config";

interface SavePluginConfigOptions {
  replaceExisting?: boolean;
}

/**
 * The plugin is free. "free" is kept as a type so a paid plan can be added later.
 */
type Plan = "uninitialized" | "free" | "error_initialize";

interface ConfigManage {
  /** Change one setting locally. Call savePluginConfig to persist. */
  updateKeyValue: (key: ConfigKey, value: any) => void;

  /** Persist settings. Pass onlyKey to save a subset. */
  savePluginConfig: (
    onlyKey?: Array<keyof WebPluginData>,
    customConfig?: Partial<WebPluginData>,
    options?: SavePluginConfigOptions,
  ) => Promise<boolean>;

  /** Ask before leaving with unsaved changes. Returns true when it's OK to continue. */
  checkUnsaved: () => boolean;
}

export interface PluginContextType extends ConfigManage {
  pluginConfig: WebPluginData;
  setPluginConfig: React.Dispatch<React.SetStateAction<WebPluginData>>;
  initialize: () => Promise<void>;
  initialized: boolean;
  /** Settings were loaded from WordPress. */
  authenticated: boolean;
  plan: Plan;
  loading: boolean;
  loadingProgress: number;
  report: APIReport | null;
  diffPluginConfigScoped: (scope?: string[]) => {
    different: boolean;
    message: string;
  };
}

type Variant = "info" | "success" | "warning" | "error";

export interface APIReport {
  code: string;
  message: string;
  variant: Variant;
}

interface PluginProviderProps {
  children: ReactNode;
  onReport?: (report: APIReport) => void;
}
