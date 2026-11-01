import DriveFileRenameOutlineOutlinedIcon from "@mui/icons-material/DriveFileRenameOutlineOutlined";
import FindReplaceOutlinedIcon from "@mui/icons-material/FindReplaceOutlined";
import HistoryIcon from "@mui/icons-material/History";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import TuneIcon from "@mui/icons-material/Tune";
import { lazy, type ComponentType, type LazyExoticComponent, type ReactElement } from "react";

export interface MainTab {
  name: string;
  value: string;
  icon: ReactElement;
  description: string;
  content: LazyExoticComponent<ComponentType>;
  /** Hidden in Simple mode. */
  advancedOnly?: boolean;
}

/**
 * Main tabs. Deep links use ?path=tabs_main>{value}>{section id}.
 *
 * Extra deep-link parameters:
 * - tab_rename: &filter=needs_name|all|locked, &search=text
 * - tab_replace: &id=<attachment id>
 *
 * The settings search dataset is generated from this list and the <SectionWrap>
 * components inside each tab (scripts/search-dataset.mjs).
 */
export const dataMainTabs: MainTab[] = [
  {
    name: "Home",
    value: "tab_home",
    icon: <HomeOutlinedIcon />,
    description: "How many file names could be better for SEO, your last change, redirects and upload naming.",
    content: lazy(() => import("../Menus/Home")),
  },
  {
    name: "Rename",
    value: "tab_rename",
    icon: <DriveFileRenameOutlineOutlinedIcon />,
    description: "Give files clear, SEO-friendly names one by one or many at once. Links on your site are updated.",
    content: lazy(() => import("../Menus/Rename")),
  },
  {
    name: "Replace",
    value: "tab_replace",
    icon: <FindReplaceOutlinedIcon />,
    description: "Upload a new version of a file and keep the same ID, and the same URL if you want.",
    content: lazy(() => import("../Menus/Replace")),
  },
  {
    name: "History",
    value: "tab_history",
    icon: <HistoryIcon />,
    description: "Every rename and replacement, how many links were updated, and Undo.",
    content: lazy(() => import("../Menus/History")),
  },
  {
    name: "Settings",
    value: "tab_settings",
    icon: <SettingsOutlinedIcon />,
    description: "Upload naming, name length, link updates and redirects from old file URLs.",
    content: lazy(() => import("../Menus/Settings")),
  },
  {
    name: "Advanced",
    value: "tab_advanced",
    icon: <TuneIcon />,
    description: "Error log, settings backup, clear history, privacy and support.",
    content: lazy(() => import("../Menus/Advanced")),
    advancedOnly: true,
  },
];

/**
 * Section ids inside shared tabs that only show in Advanced mode.
 * Keep in sync with <SectionWrap advancedOnly>.
 */
export const ADVANCED_ONLY_SECTIONS = new Set<string>(["file_names", "uninstall"]);

/**
 * Whether a deep link needs Advanced mode to be visible.
 */
export function requiresAdvanced(path: string): boolean {
  const parts = path.split(">");
  return parts.some(
    (part) =>
      ADVANCED_ONLY_SECTIONS.has(part) ||
      dataMainTabs.some((tab) => tab.value === part && tab.advancedOnly),
  );
}
