import { Tab, Tooltip, type TabProps, Box } from "@mui/material";

interface CustomTabProps extends TabProps {
    tooltip: string;
}

export default function TabTooltip({
    tooltip,
    icon,
    label,
    ...tabProps
}: CustomTabProps) {
    return (
        <Tab
            {...tabProps}
            icon={icon}
            iconPosition="start"
            label={
                <Tooltip title={tooltip} arrow placement="bottom-start">
                    <Box component="span" display="flex" alignItems="center" gap={0.5}>
                        {label}
                    </Box>
                </Tooltip>
            }
        />
    );
}
