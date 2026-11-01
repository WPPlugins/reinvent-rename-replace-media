import type {
  ThemeOptions
} from "@mui/material/styles";
import {
  createTheme as createMuiTheme,
  responsiveFontSizes
} from "@mui/material/styles";
import merge from "lodash/merge";
import { createWpMuiPalette } from "./wpTheme";

const THEMES = { LIGHT: "LIGHT" } as const;

// Extend the background type to include "blur"
declare module "@mui/material/styles" {
  interface TypeBackground {
    blur?: string;
  }
}

// Base theme options common to all themes
const baseOptions: ThemeOptions = {
  direction: "ltr",
  components: {
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: "rgba(0, 0, 0, 0.87)",  // Or theme.palette.text.primary
        },
      },
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: {
          color: "rgba(0, 0, 0, 0.6)",  // Or theme.palette.text.secondary
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          fontSize: "0.95rem",
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          fontSize: '1rem', // Adjust as needed (e.g., '12px', '0.75rem', etc.)
        },
      },
    },
  },
};

// Specific theme options for different themes
const themesOptions: Record<string, ThemeOptions> = {
  [THEMES.LIGHT]: {
    palette: {
      mode: "light",
      action: {
        active: "#6b778c",
      },
      background: {
        default: "#f4f5f7",
        paper: "#ffffff",
        blur: "rgba(255,255,255,0.6)",
      },
      primary: {
        main: "#004984",
        contrastText: "#ffffff",
      },
      divider: "rgba(7, 21, 34, 0.1)",
      secondary: {
        main: "#f50057",
        contrastText: "#ffffff",
      },
      error: {
        main: "#f44336",
        contrastText: "#ffffff",
      },
      success: {
        main: "#4caf50",
        contrastText: "#ffffff",
      },
      warning: {
        main: "#ff9800",
        contrastText: "#ffffff",
      },
      text: {
        primary: "#333333",
        secondary: "#4a5568",
      },
    },
    components: {
      MuiInputBase: {
        styleOverrides: {
          input: {
            "&::placeholder": {
              opacity: 0.86,
              color: "#42526e",
            },
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            fontSize: "1rem",
          },
          popper: {
            zIndex: 9992, // higher than dialog (1300)
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          root: {
            zIndex: 9991
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          root: {
            zIndex: 10000, // make popovers (like Select dropdowns) higher
          },
        },
      },
      MuiPopper: {
        styleOverrides: {
          root: {
            zIndex: 10000, // covers Autocomplete, Select, Tooltips, etc.
          },
        },
      },
      MuiAutocomplete: {
        styleOverrides: {
          popper: {
            zIndex: 10000, // covers Autocomplete, Select, Tooltips, etc. 
          }
        }
      }
    },
  },
};

interface ThemeConfig {
  theme?: string;
  roundedCorners?: boolean;
  direction?: "ltr" | "rtl";
  responsiveFontSizes?: boolean;
  /** Follow the user's WP admin color scheme instead of Reinvent WP blue. */
  wpColors?: boolean;
}


/**
 * The shared sharp section panel (reinventwp-next sectionSurface.ts).
 * Design rules: reinventwp-next/docs/design/design-system.md.
 */
export const sectionSurface = {
  backgroundColor: "#FFFFFF",
  border: "1px solid rgba(7, 21, 34, 0.1)",
  borderRadius: 0,
  boxShadow: "none",
} as const;

/** Thin neutral border used inside a panel. */
export const NEUTRAL_BORDER = "1px solid rgba(7, 21, 34, 0.1)";

export const createTheme = (config: ThemeConfig) => {
  let themeOptions = themesOptions[config.theme ?? THEMES.LIGHT];

  // Reinvent WP blue on every site (design system), not the WP admin color scheme.
  if (config.wpColors) {
    themeOptions = merge({}, themeOptions, { palette: createWpMuiPalette() });
  }

  if (!themeOptions) {
    console.warn(new Error(`The theme ${config.theme} is not valid`));
    themeOptions = themesOptions[THEMES.LIGHT];
  }

  let theme = createMuiTheme(
    merge(
      {},
      baseOptions,
      themeOptions,
      config.roundedCorners && { shape: { borderRadius: 16 } },
      { direction: config.direction },
    )
  );

  if (config.responsiveFontSizes) {
    theme = responsiveFontSizes(theme);
  }

  return theme;
};
