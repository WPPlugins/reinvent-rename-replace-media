import type { TypographyProps } from "@mui/material";
import { Box, Typography } from "@mui/material";
import type { JSX } from "react";

/**
 * Card header component that displays a title and optional description.
 * Provides consistent styling for section headings.
 * 
 * @param {object} props - Component props
 * @param {string} props.title - Main heading text
 * @param {string | JSX.Element} [props.description] - Optional description text or element
 * @returns {JSX.Element} Formatted card title with optional description
 * 
 * @example
 * <CardTitle
 *   title="Audio Settings"
 *   description="Configure text-to-speech audio parameters"
 * />
 * 
 * @example
 * <CardTitle
 *   title="Advanced Options"
 *   description={<>Custom <strong>HTML</strong> description</>}
 * />
 */
export default function CardTitle({
    title,
    description,
    right,
    belowDescription,
    iconBeforeTitle,
    color = "text.primary",
    variant = "h5",
    mb = 1,
}: {
    title: string;
    description?: string | JSX.Element;
    right?: JSX.Element;
    belowDescription?: JSX.Element;
    iconBeforeTitle?: JSX.Element;
    color?: TypographyProps["color"]
    variant?: TypographyProps["variant"],
    mb?: number
}) {
    return (
        <Box sx={{ mb, display: "flex", justifyContent: "space-between" }}>
            <div>
                <Typography variant={variant} component="h2" color={color} gutterBottom>
                    {iconBeforeTitle && (
                        <Box
                            component="span"
                            sx={{
                                display: "inline-flex",
                                alignItems: "center",
                                verticalAlign: "middle",
                                mr: 1,
                            }}
                        >
                            {iconBeforeTitle}
                        </Box>
                    )}
                    {title}
                </Typography>

                {description && (
                    <Typography sx={{ maxWidth: "700px" }} variant="body1" gutterBottom>
                        {description}
                    </Typography>
                )}

                {belowDescription && belowDescription}
            </div>

            {right && right}
        </Box>
    );
}
