import type { AlertProps } from "@mui/material";
import { Alert, Box } from "@mui/material";

/**
 * Conditional blur overlay component that blurs content and displays an alert/element.
 * Useful for disabling sections until certain conditions are met (e.g., credentials valid).
 * 
 * @param {object} props - Component props
 * @param {boolean} props.blur - Whether to apply blur effect and show overlay
 * @param {React.ReactNode} props.children - Content to be blurred when condition is true
 * @param {React.ReactNode} [props.title] - Optional alert message to display on overlay
 * @param {React.ReactNode} [props.element] - Optional custom element to display on overlay
 * @param {AlertProps["severity"]} [props.severity="info"] - Alert severity level
 * @returns {JSX.Element} Container with conditional blur and overlay
 * 
 * @example
 * <BlurLayer
 *   blur={!credentialsValid}
 *   title="Please enter valid credentials first"
 *   severity="warning"
 * >
 *   <Form />
 * </BlurLayer>
 */
export default function BlurLayer({
    blur,
    children,
    title,
    element,
    severity = "info",
    blurAmount = 0,
}: {
    blur: boolean;
    children: any;
    title?: any;
    element?: any;
    severity?: AlertProps["severity"]
    blurAmount?: number;
}) {

    return (
        <Box sx={{ position: "relative" }}>
            <Box
                sx={{
                    filter: blur ? `blur(${blurAmount}px)` : "none",
                    pointerEvents: blur ? "none" : "auto",
                    transition: "filter 0.3s ease",
                    borderRadius: "5px",
                }}
            >
                {children}
            </Box>

            {blur && (
                <Box
                    sx={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: "rgba(0,0,0,0.2)",
                        transition: "background-color 0.2s ease",

                        "&:hover": {
                            backgroundColor: "rgba(0,0,0,0.05)",
                            "& .hover-alert": {
                                transform: "scale(1.08)",
                                animation: "pulseGlow 1.6s infinite ease-in-out",
                            },
                        },

                        // keyframes inside sx
                        "@keyframes pulseGlow": {
                            "0%": { boxShadow: "0 0 10px var(--glow-color)" },
                            "50%": { boxShadow: "0 0 22px var(--glow-color)" },
                            "100%": { boxShadow: "0 0 10px var(--glow-color)" },
                        },
                    }}
                >
                    {title && (
                        <Alert
                            className="hover-alert"
                            severity={severity}
                            sx={(theme) => {
                                const glowColor =
                                    severity === "error" ? theme.palette.error.main :
                                        severity === "warning" ? theme.palette.warning.main :
                                            severity === "success" ? theme.palette.success.main :
                                                theme.palette.info.main;

                                return {
                                    mb: 1,
                                    fontStyle: "italic",
                                    transition: "transform 0.2s ease, box-shadow 0.2s ease",

                                    // your original box shadow
                                    boxShadow: `0 0 20px ${glowColor}`,

                                    // CSS variable for animation
                                    "--glow-color": glowColor,
                                };
                            }}
                        >
                            {title}
                        </Alert>
                    )}

                    {element}
                </Box>
            )}

        </Box>
    );
}
