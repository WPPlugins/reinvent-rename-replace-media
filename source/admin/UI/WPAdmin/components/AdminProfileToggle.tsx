import { ToggleButton, ToggleButtonGroup, Tooltip } from "@mui/material";
import useAdminExperience from "@/hooks/useAdminExperience";
import usePlugin from "@/hooks/usePlugin";
import type { UiProfile } from "@/hooks/config";

const TOOLTIPS: Record<UiProfile, string> = {
    simple: "Rename and replace files. Only the essentials.",
    advanced: "Everything: name length, uninstall options, error log, backups and support.",
};

/**
 * Switch between Simple and Advanced screens. The choice is saved.
 */
export default function AdminProfileToggle() {
    const { profile, setProfile } = useAdminExperience();
    const { checkUnsaved } = usePlugin();

    const select = (_: unknown, next: UiProfile | null) => {
        if (!next || next === profile.effective) return;
        if (!checkUnsaved()) return;
        void setProfile(next);
    };

    return (
        <ToggleButtonGroup
            exclusive
            size="small"
            value={profile.effective}
            onChange={select}
            aria-label="Screen mode"
            sx={{
                backgroundColor: "rgba(255,255,255,0.7)",
                "& .MuiToggleButton-root": { px: 1.5, py: 0.5, fontWeight: 600, textTransform: "none" },
                "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": {
                    backgroundColor: "primary.main",
                    color: "primary.contrastText",
                },
            }}
        >
            {(["simple", "advanced"] as const).map((mode) => (
                <Tooltip key={mode} title={TOOLTIPS[mode]} arrow>
                    <ToggleButton value={mode} aria-label={`${mode} mode`}>
                        {mode === "simple" ? "Simple" : "Advanced"}
                    </ToggleButton>
                </Tooltip>
            ))}
        </ToggleButtonGroup>
    );
}
