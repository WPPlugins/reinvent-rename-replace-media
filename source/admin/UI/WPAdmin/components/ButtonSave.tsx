import SaveIcon from "@mui/icons-material/Save";
import { CircularProgress, IconButton } from "@mui/material";
import { useSnackbar } from "notistack";
import { useState } from "react";
import ButtonTooltip, { type ButtonTooltipProps } from "./ButtonTooltip";

interface ButtonSaveProps extends ButtonTooltipProps {
    loading: boolean;
    savePluginConfig: () => Promise<boolean>;
    label?: string;
    disabled?: boolean;
    icon?: boolean;
}

/**
 * Save button component with loading state and success notification.
 * Integrates with plugin context to save configuration changes.
 * Hidden when in shortcode editor mode.
 *
 * @param {object} props - Component props
 * @param {string} [props.label="Save"] - Button label text
 * @param {boolean} props.loading - External loading state (disables button)
 * @param {Function} props.savePluginConfig - Async function that saves config and returns success status
 * @param {boolean} [props.disabled=false] - Additional disabled state
 * @returns {JSX.Element | null} Save button with loading indicator or null if in shortcode editor
 *
 * @example
 * <ButtonSave
 *   loading={isLoading}
 *   savePluginConfig={savePluginConfig}
 *   label="Save Settings"
 * />
 */
export default function ButtonSave({
    label = "Save",
    loading,
    savePluginConfig,
    disabled = false,
    sx = {
        mt: 3,
    },
    icon = false,
    ...rest
}: ButtonSaveProps) {
    const { enqueueSnackbar } = useSnackbar();
    const [isSaving, setIsSaving] = useState(false);

    const handleSave = async () => {
        setIsSaving(true);
        const status = await savePluginConfig();
        // console.log("status", status);
        if (status) {
            enqueueSnackbar("Settings saved", {
                variant: "success",
            });
        }
        setIsSaving(false);
    };

    if (icon) {
        return (
            <div>
                <IconButton
                    disabled={loading || isSaving || disabled}
                    variant="contained"
                    color="default"
                    onClick={handleSave}

                    title={label}
                    sx={{ ...sx }}
                    {...rest}
                >
                    {isSaving ? (
                        <CircularProgress color="inherit" size={15} />
                    ) : (
                        <SaveIcon />
                    )}
                </IconButton>
            </div>
        )
    }

    return (
        <div>
            <ButtonTooltip
                disabled={loading || isSaving || disabled}
                variant="contained"
                color="inherit"
                onClick={handleSave}
                startIcon={
                    isSaving ? (
                        <CircularProgress color="inherit" size={15} />
                    ) : (
                        <SaveIcon />
                    )
                }
                title={label}
                sx={{ ...sx }}
                {...rest}
            >
                {label}
            </ButtonTooltip>
        </div>
    );
}
