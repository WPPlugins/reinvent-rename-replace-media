import {
    Typography,
    Tooltip,
    IconButton,
    type TypographyProps,
} from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import useAdminExperience from "@/hooks/useAdminExperience";
import React from "react";

export interface TypographyTooltipProps extends TypographyProps {
    tooltipTitle?: string | React.ReactNode;
}

export default function TypographyTooltip({
    tooltipTitle,
    children,
    variant,
    sx = {},
    ...typographyProps
}: TypographyTooltipProps) {
    const { profile } = useAdminExperience();
    const isSimple = profile.effective === "simple";

    return (
        <Typography
            variant={variant ?? (isSimple ? "subtitle2" : "body1")}
            sx={{
                fontWeight: isSimple ? undefined : "bold",
                mb: isSimple ? 0 : 1,
                ...sx,
            }}
            {...typographyProps}
        >
            {children}{" "}
            {tooltipTitle && (
                <Tooltip title={tooltipTitle} arrow placement="bottom-start">
                    <span>
                        <IconButton
                            aria-label="help"
                            size="small"
                            sx={
                                isSimple
                                    ? { p: 0.25, ml: 0.25, color: "inherit" }
                                    : undefined
                            }
                        >
                            <HelpOutlineIcon
                                fontSize={isSimple ? "inherit" : "small"}
                                sx={isSimple ? { fontSize: 16 } : undefined}
                            />
                        </IconButton>
                    </span>
                </Tooltip>
            )}
        </Typography>
    );
}
