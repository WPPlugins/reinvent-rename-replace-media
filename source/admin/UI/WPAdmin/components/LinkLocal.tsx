import React from "react";
import { Button } from "@mui/material";
import MuiLink from "@mui/material/Link"; // import real MUI Link
import { useSearchParams } from "react-router-dom";
import useAdminExperience from "@/hooks/useAdminExperience";
import type { UiProfile } from "@/hooks/config";
import { requiresAdvanced } from "@/UI/WPAdmin/layouts/data/data-tabs";

type Without<T, K extends keyof any> = Omit<T, K>;

type LinkLocalProps<T extends React.ElementType = typeof Button> = {
    to: string;
    children?: React.ReactNode;
    component?: T;
    stepDelay?: number;
    spotlight?: string;
    uiProfile?: UiProfile;
    onNavigate?: () => void;
    onAfterClick?: () => void;
} & Without<React.ComponentPropsWithoutRef<T>, "children" | "onClick">;

/**
 * Local navigation link component with progressive path animation and spotlight effect.
 * Handles internal navigation using URL search parameters with animated transitions.
 *
 * @template T - Component type (defaults to Button)
 * @param {object} props - Component props
 * @param {string} props.to - Target path (supports nested paths with '>' separator)
 * @param {React.ReactNode} [props.children] - Link content
 * @param {T} [props.component] - Component to render (Button or Link)
 * @param {number} [props.stepDelay=1500] - Delay between progressive path steps in ms
 * @param {string} [props.spotlight="1"] - Spotlight highlight state
 * @param {UiProfile} [props.uiProfile] - Optional admin profile override; otherwise inferred from the path
 * @param {() => void} [props.onNavigate] - Called immediately after navigation starts
 * @returns {JSX.Element} Rendered link/button component
 *
 * @example
 * <LinkLocal to="integrations>openai">
 *   Go to OpenAI Settings
 * </LinkLocal>
 *
 * @example
 * <LinkLocal
 *   to="audio>exporter"
 *   component={Link}
 *   stepDelay={1000}
 * >
 *   Audio Export
 * </LinkLocal>
 */
const LinkLocal = <T extends React.ElementType = typeof Button>({
    to,
    children,
    component,
    stepDelay = 1500,
    spotlight = "1",
    uiProfile,
    onNavigate,
    onAfterClick,
    ...rest
}: LinkLocalProps<T>) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const { profile, switchTemporarily, restoreSaved } = useAdminExperience();
    const targetProfile: UiProfile | undefined =
        uiProfile ?? (requiresAdvanced(to) ? "advanced" : undefined);

    const openProfile = () => {
        if (!targetProfile || targetProfile === profile.effective) return;

        if (targetProfile === profile.saved) {
            restoreSaved();
            return;
        }

        switchTemporarily(targetProfile);
    };

    const handleClick = async (e: React.MouseEvent) => {
        e.preventDefault();

        const currentPath = searchParams.get("path");
        const params = new URLSearchParams(searchParams.toString());

        if (currentPath === to) {
            const steps = to.split(">");
            let progressivePath = "";

            params.set("spotlight", spotlight);
            setSearchParams(params);
            openProfile();
            onNavigate?.();

            for (let i = 0; i < steps.length; i++) {
                progressivePath = i === 0 ? steps[i] : `${progressivePath}>${steps[i]}`;
                params.set("path", progressivePath);
                setSearchParams(params);

                if (i < steps.length - 1) {
                    await new Promise((resolve) => setTimeout(resolve, stepDelay));
                }
            }

            setTimeout(() => {
                params.set("spotlight", "0");
                setSearchParams(params);

                onAfterClick?.();
            }, 3000);
        } else {
            params.set("path", to);
            params.set("spotlight", spotlight);
            setSearchParams(params);
            openProfile();
            onNavigate?.();

            setTimeout(() => {
                params.set("spotlight", "0");
                setSearchParams(params);

                onAfterClick?.();
            }, 3000);
        }
    };

    const Component = (component ?? Button) as React.ElementType;

    // detect MUI Link: either exact reference match or muiName (via `as any` to silence TS)
    const isMuiLink =
        Component === MuiLink ||
        ((Component as any) && (Component as any).muiName === "Link");

    // Build props: if MUI Link, set `href` (and default underline if not provided).
    // Otherwise forward `to` so router Link or custom components receive it.
    const restAny = rest as any;
    const navProps = isMuiLink
        ? {
            // href: to,
            // inject default underline only if caller didn't define it
            ...(typeof restAny.underline === "undefined"
                ? { underline: "always" }
                : {}),
        }
        : {
            // to,
        };

    const finalProps = {
        ...(rest as object),
        ...navProps,
        onClick: handleClick,
        className:
            typeof restAny?.className === "string"
                ? `${restAny.className} pointer`
                : "pointer",
    } as unknown as React.ComponentPropsWithoutRef<T>;

    return React.createElement(Component, finalProps, children);
};

export default LinkLocal;
