import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Navigate to a tab/section without the spotlight effect.
 *
 * @example
 * const goTo = useGoTo();
 * goTo("tabs_main>tab_rename", { filter: "needs_name" });
 */
export default function useGoTo() {
  const [searchParams, setSearchParams] = useSearchParams();

  return useCallback(
    (path: string, extra: Record<string, string> = {}) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("path", path);
      params.set("highlight", "0");
      params.delete("spotlight");
      ["filter", "id", "search", "sub"].forEach((key) => params.delete(key));
      Object.entries(extra).forEach(([key, value]) => params.set(key, value));
      setSearchParams(params);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [searchParams, setSearchParams],
  );
}
