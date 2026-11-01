import React from "react";
import {
  Box,
  Checkbox,
  type CheckboxProps,
  FormControlLabel,
  IconButton,
  type SxProps,
  Tooltip,
  Typography,
} from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";

interface CheckboxTooltipProps extends CheckboxProps {
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  label?: string;
  tooltip?: any;
  sx?: SxProps;
  /** Styles for the checkbox itself (sx styles the label text). */
  controlSx?: SxProps;
}

/**
 * Checkbox component with integrated tooltip help icon.
 * Supports both inline tooltips and dialog-based tooltips.
 *
 * @param {object} props - Component props
 * @param {boolean} props.checked - Checkbox checked state
 * @param {Function} props.onChange - Change event handler
 * @param {boolean} [props.disabled=false] - Whether checkbox is disabled
 * @param {string} [props.label] - Label text for checkbox
 * @param {React.ReactNode} [props.tooltip] - Tooltip content/help text
 * @param {SxProps} [props.sx] - Custom styling for label typography
 * @returns {JSX.Element} Checkbox with optional label and tooltip
 *
 * @example
 * <CheckboxTooltip
 *   checked={enabled}
 *   onChange={(e) => setEnabled(e.target.checked)}
 *   label="Enable Feature"
 *   tooltip="This feature improves performance"
 * />
 */
const CheckboxTooltip: React.FC<CheckboxTooltipProps> = ({
  checked,
  onChange,
  label,
  tooltip,
  controlSx,

  disabled = false,
  sx = {
    fontWeight: "bold",
  },
  ...rest
}) => {
  const renderLabelWithTooltip = () => (
    <Box sx={{ display: "flex", alignItems: "center" }}>
      {label && (
        <Typography variant="body1" sx={{ mr: 0.5, ...sx }}>
          {label}
        </Typography>
      )}

      {tooltip && (
        <Tooltip title={tooltip} arrow placement="bottom-start">
          <IconButton size="small" aria-label={tooltip}>
            <HelpOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );

  return (
    <FormControlLabel
      control={
        <Checkbox
          {...rest}
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          sx={controlSx}
        />
      }
      label={label ? renderLabelWithTooltip() : undefined}
      sx={{
        mr: label ? 1 : 0,
        // Without a label, drop FormControlLabel's -11px offset so the box lines up like a bare Checkbox.
        ...(label ? {} : { ml: 0 }),
      }}
    />
  );
};

export default CheckboxTooltip;
