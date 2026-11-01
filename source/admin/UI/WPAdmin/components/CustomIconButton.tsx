// CustomIconButton.tsx
import { IconButton, type IconButtonProps } from "@mui/material";
import React from "react";

const CustomIconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
    ({ sx = {}, style = {}, ...props }, ref) => (
        <IconButton
            component="div"
            ref={ref}
            sx={{
                ...sx,
                width: 36,
                height: 36,
                p: 1,
                "& svg": {
                    fontSize: "1.5rem",
                    width: 24,
                    height: 24,
                },
            }}
            color="inherit"
            style={{
                ...style,
            }}
            {...props}
        />
    )
);

export default CustomIconButton;
