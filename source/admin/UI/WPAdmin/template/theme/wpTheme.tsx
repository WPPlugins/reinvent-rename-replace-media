import { alpha } from "@mui/material/styles";
import { getWpAdminColorScheme } from "./utils";

/** Convert hex → RGB */
function hexToRgb(hex: string) {
    hex = hex.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return { r, g, b };
}

/** Return contrast text (#000 or #fff) */
function getContrastColor(hex: string): string {
    const { r, g, b } = hexToRgb(hex);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 128 ? "#000" : "#fff";
}

/** Determine if text color is "too light" */
function isTooLight(hex: string): boolean {
    const { r, g, b } = hexToRgb(hex);
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 210; // ≈ light gray or lighter
}

/** Darken hex by percentage */
function darkenColor(hex: string, amount = 0.15): string {
    const { r, g, b } = hexToRgb(hex);
    const newR = Math.max(0, Math.floor(r * (1 - amount)));
    const newG = Math.max(0, Math.floor(g * (1 - amount)));
    const newB = Math.max(0, Math.floor(b * (1 - amount)));
    return (
        "#" +
        newR.toString(16).padStart(2, "0") +
        newG.toString(16).padStart(2, "0") +
        newB.toString(16).padStart(2, "0")
    );
}

/** Make text readable if WP gave a too-light text color */
function normalizeTextColor(hex: string): string {
    let color = hex;
    let attempts = 0;

    while (isTooLight(color) && attempts < 5) {
        color = darkenColor(color, 0.50); // darken ~18% each pass
        attempts++;
    }

    return color;
}

export function createWpMuiPalette() {
    const wp = getWpAdminColorScheme();
    if (!wp) return undefined;

    const { primary, secondary, highlight, text } = wp.colors;

    // Ensure readable text color
    const safeTextPrimary = normalizeTextColor(text);
    const safeTextSecondary = alpha(safeTextPrimary, 0.75);

    return {
        primary: {
            main: primary,
            contrastText: getContrastColor(primary),
        },

        secondary: {
            main: secondary,
            contrastText: getContrastColor(secondary),
        },

        info: {
            main: normalizeTextColor(highlight),
            contrastText: normalizeTextColor(getContrastColor(highlight)),
        },

        text: {
            primary: safeTextPrimary,
            secondary: safeTextSecondary,
            disabled: alpha(safeTextPrimary, 0.45),
        },

        background: {
            default: "#f4f5f7",
            paper: "#ffffff",
            blur: "rgba(255,255,255,0.6)",
        },

        action: {
            active: secondary,
            hover: alpha(secondary, 0.08),
            selected: alpha(secondary, 0.14),
            disabled: alpha(safeTextPrimary, 0.4),
            disabledBackground: alpha(safeTextPrimary, 0.06),
            focus: alpha(secondary, 0.12),
        },

        divider: alpha(safeTextPrimary, 0.12),
    };
}
