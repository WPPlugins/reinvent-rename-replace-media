import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { KEY_STORAGE } from "@/constants";
import type { UiProfile } from "./config";
import usePlugin from "./usePlugin";

interface AdminExperienceContextType {
  profile: {
    /** What is shown right now (may be a temporary switch from a search result). */
    effective: UiProfile;
    /** What the user chose. */
    saved: UiProfile;
  };
  /** Change and save the profile. */
  setProfile: (profile: UiProfile) => Promise<void>;
  /** Show another profile for this browser session only (deep links from search). */
  switchTemporarily: (profile: UiProfile) => void;
  /** Drop a temporary switch. */
  restoreSaved: () => void;
}

const AdminExperienceContext = createContext<AdminExperienceContextType | undefined>(undefined);

/**
 * Read a temporary profile override from session storage.
 */
function readOverride(): UiProfile | null {
  try {
    const value = sessionStorage.getItem(KEY_STORAGE.session.uiProfileOverride);
    return value === "simple" || value === "advanced" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Simple vs advanced admin screens.
 */
export function AdminExperienceProvider({ children }: { children: ReactNode }) {
  const { pluginConfig, savePluginConfig } = usePlugin();
  const [override, setOverride] = useState<UiProfile | null>(readOverride);

  const saved = pluginConfig.ui_profile;
  const effective = override ?? saved;

  const setProfile = useCallback(
    async (profile: UiProfile) => {
      try {
        sessionStorage.removeItem(KEY_STORAGE.session.uiProfileOverride);
      } catch {
        // Storage can be blocked; the saved profile still applies.
      }
      setOverride(null);
      await savePluginConfig(["ui_profile"], { ui_profile: profile });
    },
    [savePluginConfig],
  );

  const switchTemporarily = useCallback((profile: UiProfile) => {
    try {
      sessionStorage.setItem(KEY_STORAGE.session.uiProfileOverride, profile);
    } catch {
      // Ignore: the switch still works for this page view.
    }
    setOverride(profile);
  }, []);

  const restoreSaved = useCallback(() => {
    try {
      sessionStorage.removeItem(KEY_STORAGE.session.uiProfileOverride);
    } catch {
      // Ignore.
    }
    setOverride(null);
  }, []);

  const value = useMemo(
    () => ({ profile: { effective, saved }, setProfile, switchTemporarily, restoreSaved }),
    [effective, saved, setProfile, switchTemporarily, restoreSaved],
  );

  return <AdminExperienceContext.Provider value={value}>{children}</AdminExperienceContext.Provider>;
}

/**
 * Access the admin profile.
 */
export default function useAdminExperience(): AdminExperienceContextType {
  const ctx = useContext(AdminExperienceContext);
  if (!ctx) {
    throw new Error("useAdminExperience must be used inside AdminExperienceProvider");
  }
  return ctx;
}
