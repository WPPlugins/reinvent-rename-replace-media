import { IconButton, Tooltip } from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import type { FC } from "react";

interface HelpDescriptionProps {
  tooltip: string;
  placement?:
    | "top"
    | "bottom"
    | "left"
    | "right"
    | "top-start"
    | "top-end"
    | "bottom-start"
    | "bottom-end";
}

const HelpDescription: FC<HelpDescriptionProps> = ({
  tooltip,
  placement = "top",
}) => (
  <Tooltip title={tooltip} placement={placement} arrow>
    <IconButton
      size="small"
      sx={{ p: 0.5, ml: 1 }}
      tabIndex={-1}
      aria-hidden="true"
    >
      <HelpOutlineIcon fontSize="small" color="action" />
    </IconButton>
  </Tooltip>
);

export default HelpDescription;
