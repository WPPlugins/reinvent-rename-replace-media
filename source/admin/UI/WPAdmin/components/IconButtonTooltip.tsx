import { IconButton, Tooltip, type IconButtonProps, type TooltipProps } from "@mui/material";

export interface IconButtonTooltipProps extends IconButtonProps {
  inverted?: boolean
  tooltipTitle?: TooltipProps["title"];
}

const invertedStyle = {
  backgroundColor: "common.white",
  color: "common.black",
  border: "1px solid",
  borderColor: "divider",
  boxShadow: 1,
  transition: "background-color 180ms ease, color 180ms ease, box-shadow 180ms ease",
  "&:hover": {
    backgroundColor: "grey.100",
  },
}

export default function IconButtonTooltip({ inverted = false, tooltipTitle, sx = {}, ...iconButtonProps }: IconButtonTooltipProps) {
  if (!tooltipTitle) {
    return <IconButton component="div" {...iconButtonProps} sx={{ ...sx, ...(inverted ? invertedStyle : {}) }} />;
  }

  return (
    <Tooltip title={tooltipTitle} arrow placement="bottom-start">
      <span> {/* Ensures Tooltip works if IconButton is disabled */}
        <IconButton component="div" aria-label={tooltipTitle} {...iconButtonProps} sx={{ ...sx, ...(inverted ? invertedStyle : {}) }} />
      </span>
    </Tooltip>
  );
}


