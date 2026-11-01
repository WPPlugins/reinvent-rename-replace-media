import AltRouteIcon from "@mui/icons-material/AltRoute";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import DeleteForeverOutlinedIcon from "@mui/icons-material/DeleteForeverOutlined";
import DriveFileRenameOutlineOutlinedIcon from "@mui/icons-material/DriveFileRenameOutlineOutlined";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import { Alert, Box, Container, FormControlLabel, Grid, InputAdornment, Radio, RadioGroup, TextField, Typography } from "@mui/material";
import { MAX_LENGTH_MAX, MAX_LENGTH_MIN } from "@/constants";
import type { UploadNaming } from "@/hooks/config";
import useJob from "@/hooks/JobContext";
import usePlugin from "@/hooks/usePlugin";
import ButtonSave from "@/UI/WPAdmin/components/ButtonSave";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import CardTitle from "@/UI/WPAdmin/components/CardTitle";
import SettingSwitch from "@/UI/WPAdmin/components/SettingSwitch";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";

const NAMING_OPTIONS: Array<[UploadNaming, string, string]> = [
    ["clean", "Clean up the name (recommended)", "“My Photo Été.JPG” becomes “my-photo-ete.jpg”: lowercase, no accents, hyphens instead of spaces."],
    ["post_title", "Name it after the post", "A file uploaded to the post “Summer in Bali” becomes “summer-in-bali.jpg”. Files uploaded outside a post are cleaned up instead."],
    ["keep", "Keep the name as it is", "WordPress keeps the name the file had on your computer."],
];

/**
 * All settings. Simple mode hides name length and uninstall.
 */
export default function SettingsPage() {
    const { pluginConfig, updateKeyValue, savePluginConfig, loading, diffPluginConfigScoped } = usePlugin();
    const { refresh } = useJob();
    const unsaved = diffPluginConfigScoped().different;
    const maxLength = Number(pluginConfig.max_length);
    const maxLengthValid = Number.isInteger(maxLength) && maxLength >= MAX_LENGTH_MIN && maxLength <= MAX_LENGTH_MAX;

    const save = async () => {
        const ok = await savePluginConfig();
        if (ok) void refresh();
        return ok;
    };

    return (
        <Container maxWidth={false} disableGutters>
            <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                    <SectionWrap id="upload_naming" name="Upload Naming" description="Clean up the names of new uploads automatically: lowercase, no accents or spaces, or name them after the post.">
                        <CardSection>
                            <CardTitle
                                iconBeforeTitle={<CloudUploadOutlinedIcon />}
                                title="Upload Naming"
                                description="What happens to the file name when you upload something new. Files already in your library are not changed."
                            />
                            <RadioGroup
                                value={pluginConfig.upload_naming}
                                onChange={(e) => updateKeyValue("upload_naming", e.target.value as UploadNaming)}
                                aria-label="Upload naming"
                            >
                                {NAMING_OPTIONS.map(([value, label, help]) => (
                                    <FormControlLabel
                                        key={value}
                                        value={value}
                                        control={<Radio size="small" />}
                                        sx={{ alignItems: "flex-start", mb: 1, "& .MuiRadio-root": { pt: 0.5 } }}
                                        label={
                                            <Box>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    {label}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {help}
                                                </Typography>
                                            </Box>
                                        }
                                    />
                                ))}
                            </RadioGroup>
                        </CardSection>
                    </SectionWrap>

                    <SectionWrap id="file_names" name="File Name Length" description="The longest a new file name can be, in characters before the extension." advancedOnly>
                        <CardSection>
                            <CardTitle
                                iconBeforeTitle={<TextFieldsIcon />}
                                title="File Name Length"
                                description="Longer names are shortened. Short, clear names work best for search engines."
                            />
                            <TextField
                                type="number"
                                size="small"
                                label="Longest name"
                                value={Number.isFinite(maxLength) ? pluginConfig.max_length : ""}
                                onChange={(e) => updateKeyValue("max_length", e.target.value === "" ? NaN : Number(e.target.value))}
                                error={!maxLengthValid}
                                helperText={maxLengthValid ? `Between ${MAX_LENGTH_MIN} and ${MAX_LENGTH_MAX}. 80 fits most titles.` : `Use a number from ${MAX_LENGTH_MIN} to ${MAX_LENGTH_MAX}.`}
                                slotProps={{
                                    htmlInput: { min: MAX_LENGTH_MIN, max: MAX_LENGTH_MAX, step: 1 },
                                    input: { endAdornment: <InputAdornment position="end">characters</InputAdornment> },
                                }}
                                sx={{ maxWidth: 260 }}
                            />
                        </CardSection>
                    </SectionWrap>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <SectionWrap id="when_renaming" name="When Renaming" description="Update links in posts, page builders and settings when a file is renamed, and set the title from the new name.">
                        <CardSection>
                            <CardTitle
                                iconBeforeTitle={<DriveFileRenameOutlineOutlinedIcon />}
                                title="When Renaming"
                                description="What else changes when a file gets a new name."
                            />
                            <SettingSwitch
                                configKey="update_references"
                                title="Update links on my site"
                                description="Find the old file name in your posts, pages, page builders (Elementor, Divi, ACF…), widgets and settings, and change it to the new one."
                                tooltip="Recommended. Without it, pages keep pointing to the old name and rely on the redirect."
                            />
                            {!pluginConfig.update_references && (
                                <Alert severity="warning" sx={{ mb: 1 }}>
                                    Pages will keep using the old file names. Images still show only while “Old links keep working” is on.
                                </Alert>
                            )}
                            <SettingSwitch
                                configKey="update_title"
                                title="Use the new name as the title"
                                description="After a rename, the file's title in the Media Library becomes the new name, with spaces instead of hyphens."
                            />
                        </CardSection>
                    </SectionWrap>

                    <SectionWrap id="redirects" name="Redirect Old URLs" description="Old links keep working: visitors, Google Images and old emails asking for an old file name are sent to the new one.">
                        <CardSection>
                            <CardTitle iconBeforeTitle={<AltRouteIcon />} title="Redirects" description="For links you can't change, like other websites, emails and Google Images." />
                            <SettingSwitch
                                configKey="redirect_old_urls"
                                title="Old links keep working"
                                description="When someone asks for a file by its old name, send them to the new name (a permanent 301 redirect, which also tells Google about the change)."
                            />
                        </CardSection>
                    </SectionWrap>

                    <SectionWrap id="uninstall" name="When Deleting the Plugin" description="Remove the history, redirects and settings when the plugin is deleted. Renamed files keep their new names." advancedOnly>
                        <CardSection>
                            <CardTitle iconBeforeTitle={<DeleteForeverOutlinedIcon />} title="When Deleting the Plugin" />
                            <SettingSwitch
                                configKey="delete_data_on_uninstall"
                                title="Remove all Rename & Replace Media data"
                                description="Deletes the history, the redirects, the copies kept for undo and the settings. Your files keep their current names, but old URLs stop redirecting."
                            />
                        </CardSection>
                    </SectionWrap>
                </Grid>
            </Grid>

            <Box
                sx={{
                    position: "sticky",
                    bottom: 16,
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: 2,
                    zIndex: 3,
                    pointerEvents: "none",
                    "& > *": { pointerEvents: "auto" },
                }}
            >
                {unsaved && (
                    <Typography variant="body2" sx={{ backgroundColor: "background.paper", px: 1.5, py: 0.5, borderRadius: 1, boxShadow: 1 }}>
                        You have unsaved changes
                    </Typography>
                )}
                <ButtonSave loading={loading} disabled={!maxLengthValid} savePluginConfig={save} label="Save settings" sx={{ mt: 0, mr: 9 }} color="primary" />
            </Box>
        </Container>
    );
}
