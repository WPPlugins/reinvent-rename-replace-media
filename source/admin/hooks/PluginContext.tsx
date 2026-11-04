import { sendConfigReport } from "@lib/configReport";
import { initQuality } from "@lib/quality";
import { devLog } from "@lib/log";
import { createContext, useEffect, useState } from "react";
import type { StandardApiResponse } from "../api/types";
import { DEFAULT_CONFIG } from "../constants";
import { endpoints } from "../endpoints";
import { diffPluginConfig, getServerVariable } from "../helper/utils";
import { axiosWpAdmin } from "../lib/axios";
import type { ConfigKey, WebPluginData } from "./config";
import type { APIReport, Plan, PluginContextType, PluginProviderProps } from "./context.d";
import { deepMerge, parseErrorMessage } from "./utils";

export type { APIReport, PluginContextType };

const PluginContext = createContext<PluginContextType | undefined>(undefined);

/**
 * Loads and saves plugin settings through the WordPress REST API.
 *
 * @example
 * <PluginProvider onReport={(report) => enqueueSnackbar(report.message)}>
 *   <App />
 * </PluginProvider>
 */
export const PluginProvider = ({ children, onReport }: PluginProviderProps) => {
  const [initialPluginConfig, setInitialPluginConfig] = useState<WebPluginData>(DEFAULT_CONFIG);
  const [pluginConfig, setPluginConfig] = useState<WebPluginData>(DEFAULT_CONFIG);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [plan, setPlan] = useState<Plan>("uninitialized");
  const [initialized, setInitialized] = useState<boolean>(false);
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [report, setReport] = useState<APIReport | null>(null);

  useEffect(() => {
    initQuality();
  }, []);

  const fail = (error: any, fallback: string) => {
    const reportLocal: APIReport = {
      code: "unknown",
      variant: "error",
      message: parseErrorMessage(error, fallback),
    };
    setReport(reportLocal);
    onReport?.(reportLocal);
  };

  const initialize = async () => {
    setLoading(true);
    setLoadingProgress(20);
    try {
      if (!getServerVariable()?.rest_root) {
        throw new Error("Missing rwprm_data. Refresh the page.");
      }
      const resp = await axiosWpAdmin.get<StandardApiResponse<WebPluginData>>(endpoints.selfHost.config.get);
      setLoadingProgress(80);
      const merged = deepMerge(resp.data.data || {}, DEFAULT_CONFIG) as WebPluginData;
      setInitialPluginConfig(merged);
      setPluginConfig(merged);
      setAuthenticated(true);
      setPlan("free");
      sendConfigReport(merged);
      setReport(null);
    } catch (error: any) {
      devLog.error(error);
      setPlan("error_initialize");
      fail(error, "Couldn't load the settings. Refresh the page.");
    } finally {
      setLoading(false);
      setLoadingProgress(0);
      setInitialized(true);
    }
  };

  useEffect(() => {
    void initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateKeyValue = (key: ConfigKey, value: any): void => {
    setPluginConfig((prev) => ({ ...prev, [key]: value }));
  };

  const savePluginConfig = async (
    onlyKeys?: Array<keyof WebPluginData>,
    customConfig: Partial<WebPluginData> = {},
    options: { replaceExisting?: boolean } = {},
  ): Promise<boolean> => {
    setLoading(true);
    try {
      let payload: Partial<WebPluginData> = options.replaceExisting
        ? customConfig
        : { ...pluginConfig, ...customConfig };

      if (onlyKeys) {
        const filtered: Record<string, any> = {};
        onlyKeys.forEach((key) => {
          if (key in payload) {
            filtered[key] = payload[key];
          }
        });
        payload = filtered;
      }

      const resp = await axiosWpAdmin.post<StandardApiResponse<WebPluginData>>(endpoints.selfHost.config.set, {
        settings: payload,
        replace_existing: options.replaceExisting === true,
      });
      if (!resp.data.status) {
        throw new Error(resp.data.message);
      }
      const saved = deepMerge(resp.data.data || {}, DEFAULT_CONFIG) as WebPluginData;
      setInitialPluginConfig(saved);
      setPluginConfig((prev) => (onlyKeys ? { ...prev, ...payload } : saved));
      setReport(null);
      sendConfigReport(saved);
      return true;
    } catch (error: any) {
      devLog.error(error);
      fail(error, "Couldn't save the settings.");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const checkUnsaved = (): boolean => {
    const res = diffPluginConfig(initialPluginConfig, pluginConfig);
    if (!res.different) {
      return true;
    }
    if (confirm(res.message + ". Discard unsaved changes?")) {
      setPluginConfig(initialPluginConfig);
      return true;
    }
    return false;
  };

  const diffPluginConfigScoped = (scope?: string[]) => diffPluginConfig(initialPluginConfig, pluginConfig, scope);

  return (
    <PluginContext.Provider
      value={{
        pluginConfig,
        setPluginConfig,
        initialize,
        initialized,
        authenticated,
        plan,
        loading,
        loadingProgress,
        report,
        updateKeyValue,
        savePluginConfig,
        checkUnsaved,
        diffPluginConfigScoped,
      }}
    >
      {children}
    </PluginContext.Provider>
  );
};

export default PluginContext;
