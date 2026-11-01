import { Box, CircularProgress, Tabs } from "@mui/material";
import { Suspense, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import useAdminExperience from "@/hooks/useAdminExperience";
import usePlugin from "@/hooks/usePlugin";
import useJob from "@/hooks/JobContext";
import TabTooltip from "../components/TabTooltip";
import { SectionWrap } from "../components/search/SectionWrap";
import { dataMainTabs } from "./data/data-tabs";

/**
 * Tab bar plus the active tab. The active tab comes from ?path=tabs_main>tab_x.
 */
export default function MainTabs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAdminExperience();
  const { checkUnsaved } = usePlugin();
  const { status } = useJob();

  const tabs = useMemo(
    () => dataMainTabs.filter((tab) => !tab.advancedOnly || profile.effective === "advanced"),
    [profile.effective],
  );

  const pathTab = (searchParams.get("path") || "").split(">")[1];
  const current = tabs.find((tab) => tab.value === pathTab) ?? tabs[0];

  const onChange = (_: unknown, value: string) => {
    if (value === current.value || !checkUnsaved()) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("path", `tabs_main>${value}`);
    params.set("highlight", "0");
    params.delete("spotlight");
    setSearchParams(params);
  };

  const badge = (value: string): number => {
    if (value === "tab_rename") return status?.library?.needs_name ?? 0;
    return 0;
  };

  const Content = current.content;

  return (
    <SectionWrap id="tabs_main" name="Rename & Replace Media" description="All screens of Rename & Replace Media.">
      <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 3 }}>
        <Tabs value={current.value} onChange={onChange} variant="scrollable" scrollButtons="auto" aria-label="Rename & Replace Media screens">
          {tabs.map((tab) => {
            const count = badge(tab.value);
            return (
              <TabTooltip
                key={tab.value}
                value={tab.value}
                tooltip={tab.description}
                iconPosition="start"
                icon={tab.icon}
                label={
                  <>
                    {tab.name}
                    {count > 0 && <CountPill count={count} tone="primary" />}
                  </>
                }
                sx={{ minHeight: 52 }}
              />
            );
          })}
        </Tabs>
      </Box>

      <SectionWrap id={current.value} name={current.name} description={current.description}>
        <Suspense
          fallback={
            <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
              <CircularProgress size={28} />
            </Box>
          }
        >
          <Content />
        </Suspense>
      </SectionWrap>
    </SectionWrap>
  );
}

/**
 * Item count next to a tab label, inside the tab so it is never clipped.
 */
function CountPill({ count, tone }: { count: number; tone: "primary" | "warning" }) {
  return (
    <Box
      component="span"
      aria-label={`${count} items`}
      sx={{
        ml: 0.75,
        px: 0.75,
        minWidth: 20,
        height: 20,
        borderRadius: "10px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 12,
        fontWeight: 700,
        lineHeight: 1,
        color: `${tone}.contrastText`,
        backgroundColor: `${tone}.main`,
      }}
    >
      {count > 9999 ? "9999+" : count.toLocaleString()}
    </Box>
  );
}
