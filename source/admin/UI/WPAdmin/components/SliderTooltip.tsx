import {
    Box,
    Slider,
    Tooltip,
    Typography,
    IconButton,
    type SliderProps,
    type TooltipProps
} from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";

export interface SliderTooltipProps extends SliderProps {
    label: string;
    tooltipTitle?: TooltipProps["title"];
}

export default function SliderTooltip({
    label,
    tooltipTitle,
    ...sliderProps
}: SliderTooltipProps) {
    const labelId = `${label?.replace(/\s+/g, '-')}-label`;  // make ID safe

    return (
        <Box>
            <Box display="flex" alignItems="center" gap={0.5}>
                <Typography id={labelId}>
                    {label}: {sliderProps.value}
                </Typography>
                {tooltipTitle && (
                    <Tooltip title={tooltipTitle} arrow placement="bottom-start">
                        <span>
                            <IconButton size="small" aria-label={`${label} help`}>
                                <HelpOutlineIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>
                )}
            </Box>
            <Slider {...sliderProps} aria-labelledby={labelId} />
        </Box>
    );
}

