import { Box, Typography } from "@mui/material";
import type { ConfigKey } from "@/hooks/config";
import usePlugin from "@/hooks/usePlugin";
import TypographyTooltip from "./TypographyTooltip";
import WpAdminSwitch from "./WpAdminSwitch";

interface SettingSwitchProps {
    configKey: ConfigKey;
    title: string;
    description: string;
    tooltip?: string;
    disabled?: boolean;
}

/**
 * A boolean setting: switch, title and one-line description.
 */
export default function SettingSwitch({ configKey, title, description, tooltip, disabled }: SettingSwitchProps) {
    const { pluginConfig, updateKeyValue } = usePlugin();
    const id = `rwprm-${configKey}`;
    return (
        <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", py: 1.25 }}>
            <WpAdminSwitch
                id={id}
                checked={Boolean(pluginConfig[configKey])}
                onChange={(e) => updateKeyValue(configKey, e.target.checked)}
                disabled={disabled}
                sx={{ mt: 0.25 }}
            />
            <Box sx={{ minWidth: 0 }}>
                <TypographyTooltip component="label" {...({ htmlFor: id } as object)} tooltipTitle={tooltip} sx={{ mb: 0, cursor: "pointer" }}>
                    {title}
                </TypographyTooltip>
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 700 }}>
                    {description}
                </Typography>
            </Box>
        </Box>
    );
}
