import { getServerVariable } from "@/helper/utils";
import { devLog } from "@lib/log";

interface AdminColorSet {
  primary: string;
  secondary: string;
  highlight: string;
  text: string;
}

export interface AdminColorScheme {
  scheme: WPAdminColorKey;
  name: string;
  colors: AdminColorSet;
}

type WPAdminColorKey =
  | "default"
  | "fresh"
  | "light"
  | "modern"
  | "blue"
  | "coffee"
  | "ectoplasm"
  | "midnight"
  | "ocean"
  | "sunrise";

const WP_ADMIN_PALETTES: Record<
  WPAdminColorKey,
  { name: string; colors: AdminColorSet }
> = {
  default: {
    name: "Default",
    colors: {
      primary: "#007cba",
      secondary: "#006ba1",
      highlight: "#229fd8",
      text: "#32373c",
    },
  },
  fresh: {
    name: "Fresh",
    colors: {
      primary: "#00a0d2",
      secondary: "#0085ba",
      highlight: "#229fd8",
      text: "#101517",
    },
  },
  light: {
    name: "Light",
    colors: {
      primary: "#00769aff",
      secondary: "#00719eff",
      highlight: "#229fd8",
      text: "#101517",
    },
  },
  modern: {
    name: "Modern",
    colors: {
      primary: "#3858e9",
      secondary: "#2f4acb",
      highlight: "#7e8ff3",
      text: "#1d1f22",
    },
  },
  blue: {
    name: "Blue",
    colors: {
      primary: "#007cba",
      secondary: "#005d8c",
      highlight: "#229fd8",
      text: "#101517",
    },
  },
  coffee: {
    name: "Coffee",
    colors: {
      primary: "#c7a589",
      secondary: "#857468",
      highlight: "#9ea476",
      text: "#37322d",
    },
  },
  ectoplasm: {
    name: "Ectoplasm",
    colors: {
      primary: "#523f6d",
      secondary: "#946fbb",
      highlight: "#a3b745",
      text: "#232635",
    },
  },
  midnight: {
    name: "Midnight",
    colors: {
      primary: "#363b3f",
      secondary: "#25282b",
      highlight: "#69a8bb",
      text: "#f1f2f3",
    },
  },
  ocean: {
    name: "Ocean",
    colors: {
      primary: "#627c83",
      secondary: "#738e96",
      highlight: "#9ebaa0",
      text: "#101517",
    },
  },
  sunrise: {
    name: "Sunrise",
    colors: {
      primary: "#dd823b",
      secondary: "#d46f15",
      highlight: "#ccaf0b",
      text: "#332e2b",
    },
  },
};

export function getWpAdminColorScheme(): AdminColorScheme | null {
  const cache = getServerVariable();

  if (cache) {
    if (cache.wpAdminColor && typeof cache.wpAdminColor === "object" && cache.wpAdminColor.colors) {
      return cache.wpAdminColor;
    }
  }

  const bodyClasses = Array.from(document.body.classList);

  // Detect class: admin-color-default, admin-color-modern, etc.
  const colorClass = bodyClasses.find((c) => c.startsWith("admin-color-"));
  if (!colorClass) return null;

  try {
    const scheme = colorClass.replace("admin-color-", "") as WPAdminColorKey;

    const data = {
      scheme,
      name: WP_ADMIN_PALETTES[scheme].name,
      colors: WP_ADMIN_PALETTES[scheme].colors,
    };

    getServerVariable({
      wpAdminColor: data,
    });

    return data;
  } catch (error) {
    devLog.log("error ", error);
    devLog.log("colorClass ", colorClass);
    devLog.log(Object.keys(WP_ADMIN_PALETTES));
  }

  return null;
}
