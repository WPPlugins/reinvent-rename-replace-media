import type { SxProps } from "@mui/material";
import { Box } from "@mui/material";
import { sectionSurface } from "../template/theme";

/**
 * Sharp section panel used on every screen (design system: white, thin neutral border, square corners).
 *
 * @example
 * <CardSection>
 *   <Typography>Content goes here</Typography>
 * </CardSection>
 */
export default function CardSection({
    children,
    sx = {},
}: {
    children: any;
    sx?: SxProps;
}) {
    return (
        <Box
            sx={{
                mb: 3,
                ...sectionSurface,
                // wp-admin doesn't reset box-sizing; without this, height: 100% plus padding overflows grid rows.
                boxSizing: "border-box",
                p: { xs: 2, md: 3 },
                ...sx,
            }}
        >
            {children}
        </Box>
    );
}
