import DownloadIcon from "@mui/icons-material/Download";
import SettingsBackupRestoreIcon from "@mui/icons-material/SettingsBackupRestore";
import { Alert, Box, Button, TextField } from "@mui/material";
import { useMemo, useState } from "react";
import { DEFAULT_CONFIG } from "@/constants";
import type { WebPluginData } from "@/hooks/config";
import usePlugin from "@/hooks/usePlugin";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import CardTitle from "@/UI/WPAdmin/components/CardTitle";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";

/**
 * Export settings as JSON, paste JSON to restore, or reset to defaults.
 */
export default function BackupRestoreSection() {
    const { pluginConfig, savePluginConfig, loading } = usePlugin();
    const json = useMemo(() => JSON.stringify(pluginConfig, null, 2), [pluginConfig]);
    const [text, setText] = useState(json);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const download = () => {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `rename-replace-media-settings-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const restore = async () => {
        setMessage(null);
        let parsed: Record<string, unknown>;
        try {
            parsed = JSON.parse(text);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
        } catch {
            setMessage({ type: "error", text: "That isn't valid JSON. Paste a file you exported here." });
            return;
        }
        const known = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in DEFAULT_CONFIG)) as Partial<WebPluginData>;
        const ok = await savePluginConfig(undefined, known);
        setMessage(ok ? { type: "success", text: `Restored ${Object.keys(known).length} settings.` } : { type: "error", text: "Couldn't restore the settings." });
    };

    const reset = async () => {
        if (!confirm("Reset all settings to their defaults?")) return;
        const ok = await savePluginConfig(undefined, DEFAULT_CONFIG, { replaceExisting: true });
        setText(JSON.stringify(DEFAULT_CONFIG, null, 2));
        setMessage(ok ? { type: "success", text: "Settings reset to defaults." } : { type: "error", text: "Couldn't reset the settings." });
    };

    return (
        <SectionWrap id="backup_restore" name="Backup and Restore Settings" description="Download your settings as a file, restore them on another site, or reset to defaults.">
            <CardSection>
                <CardTitle
                    iconBeforeTitle={<SettingsBackupRestoreIcon />}
                    title="Backup and Restore Settings"
                    description="Copy your setup to another site, or start over."
                />
                <TextField
                    multiline
                    minRows={6}
                    maxRows={14}
                    fullWidth
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    inputProps={{ "aria-label": "Settings JSON", style: { fontFamily: "monospace", fontSize: 12 } }}
                />
                {message && (
                    <Alert severity={message.type} sx={{ mt: 1.5 }}>
                        {message.text}
                    </Alert>
                )}
                <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>
                    <Button variant="outlined" startIcon={<DownloadIcon />} onClick={download}>
                        Download
                    </Button>
                    <Button variant="contained" onClick={() => void restore()} disabled={loading}>
                        Restore from text
                    </Button>
                    <Button color="inherit" onClick={() => void reset()} disabled={loading}>
                        Reset to defaults
                    </Button>
                </Box>
            </CardSection>
        </SectionWrap>
    );
}
