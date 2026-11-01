import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Box, Button, Chip, CircularProgress, IconButton, InputAdornment, Link, TextField, Tooltip, Typography } from "@mui/material";
import type { MediaItem } from "@/api/types";
import { SUGGESTION_SOURCE_LABEL, baseName, formatBytes } from "@/helper/format";
import MediaThumb from "@/UI/WPAdmin/components/MediaThumb";
import CheckboxTooltip from "@/UI/WPAdmin/components/CheckboxTooltip";

interface RenameRowProps {
    item: MediaItem;
    /** Current text in the new-name field. */
    draft: string;
    selected: boolean;
    /** This row is being renamed or locked right now. */
    busy: boolean;
    /** Another action blocks renaming (e.g. a bulk rename is running). */
    disabled: boolean;
    /** Renamed during this page view. */
    renamed: boolean;
    /** Opened from a Media Library link. */
    highlight?: boolean;
    onToggle: (item: MediaItem) => void;
    onDraft: (id: number, value: string) => void;
    onRename: (item: MediaItem) => void;
    onLock: (item: MediaItem) => void;
}

/**
 * One file: current name, why it's bad, an editable new name, Rename and Lock.
 */
export default function RenameRow({ item, draft, selected, busy, disabled, renamed, highlight = false, onToggle, onDraft, onRename, onLock }: RenameRowProps) {
    const current = baseName(item.file, item.ext);
    const value = draft.trim();
    const unchanged = value === "" || value === current;
    const usingSuggestion = !!item.suggestion && value === item.suggestion;
    const sourceHint = usingSuggestion ? SUGGESTION_SOURCE_LABEL[item.suggestion_source] : "";
    const canRename = !item.locked && !unchanged && !busy && !disabled;

    return (
        <Box
            id={`rwprm-row-${item.id}`}
            sx={{
                display: "flex",
                gap: 2,
                alignItems: { xs: "flex-start", md: "center" },
                boxShadow: highlight ? (theme) => `inset 4px 0 0 ${theme.palette.primary.main}` : "none",
                flexWrap: { xs: "wrap", md: "nowrap" },
                px: 2,
                py: 1.5,
                borderBottom: "1px solid",
                borderColor: "divider",
                backgroundColor: selected ? "action.selected" : "transparent",
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
                <CheckboxTooltip checked={selected} onChange={() => onToggle(item)} inputProps={{ "aria-label": `Select ${item.file}` }} />
                <MediaThumb src={item.thumb} mime={item.mime} />
            </Box>

            <Box sx={{ flex: "1 1 260px", minWidth: 0 }}>
                <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                    <Typography sx={{ fontWeight: 600, wordBreak: "break-all" }}>{item.file}</Typography>
                    {renamed && <Chip size="small" color="success" variant="outlined" icon={<CheckCircleIcon />} label="Renamed" />}
                    {!renamed && item.needs_name && (
                        <Tooltip title={item.reason || "This name doesn't describe the file."} arrow>
                            <Chip size="small" color="warning" variant="outlined" label={item.reason || "Needs a better name"} />
                        </Tooltip>
                    )}
                    {item.locked && <Chip size="small" icon={<LockOutlinedIcon />} label="Locked" />}
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-word" }}>
                    {item.title ? `“${item.title}” · ` : ""}
                    {formatBytes(item.bytes)}
                    {item.files > 1 ? ` · ${item.files} files with sizes` : ""}
                    {item.parent ? ` · in “${item.parent.title}”` : ""}
                    {item.edit_url && (
                        <>
                            {" · "}
                            <Link href={item.edit_url} target="_blank" rel="noopener">
                                Edit
                                <OpenInNewIcon sx={{ fontSize: 12, ml: 0.25, verticalAlign: "middle" }} />
                            </Link>
                        </>
                    )}
                </Typography>
            </Box>

            <Box sx={{ flex: "1 1 300px", minWidth: 0, width: { xs: "100%", md: "auto" } }}>
                <TextField
                    size="small"
                    fullWidth
                    value={draft}
                    placeholder={current}
                    disabled={item.locked || busy}
                    onChange={(e) => onDraft(item.id, e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && canRename) onRename(item);
                    }}
                    helperText={item.locked ? "Unlock to rename" : sourceHint ? `Suggested ${sourceHint}` : " "}
                    slotProps={{
                        htmlInput: { "aria-label": `New name for ${item.file}`, spellCheck: false },
                        input: {
                            endAdornment: item.ext ? <InputAdornment position="end">.{item.ext}</InputAdornment> : undefined,
                        },
                        formHelperText: { sx: { mx: 0 } },
                    }}
                />
            </Box>

            <Box sx={{ display: "flex", gap: 0.5, alignItems: "center", flexShrink: 0, mb: { md: 2.5 } }}>
                <Button
                    variant="contained"
                    size="small"
                    disabled={!canRename}
                    onClick={() => onRename(item)}
                    startIcon={busy ? <CircularProgress size={14} color="inherit" /> : undefined}
                >
                    Rename
                </Button>
                <Tooltip title={item.locked ? "Unlock: allow renaming again" : "Lock: renames never touch this file"} arrow>
                    <span>
                        <IconButton
                            size="small"
                            onClick={() => onLock(item)}
                            disabled={busy}
                            aria-label={item.locked ? `Unlock ${item.file}` : `Lock ${item.file}`}
                            color={item.locked ? "primary" : "default"}
                        >
                            {item.locked ? <LockOutlinedIcon fontSize="small" /> : <LockOpenOutlinedIcon fontSize="small" />}
                        </IconButton>
                    </span>
                </Tooltip>
            </Box>
        </Box>
    );
}
