import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api/client";
import type { PreviewItem, RenameItem, RenamePlan } from "@/api/types";
import { PATTERN_TOKENS } from "@/constants";
import { plural } from "@/helper/format";
import useJob from "@/hooks/JobContext";
import usePlugin from "@/hooks/usePlugin";
import { shortErrorMessage } from "@/hooks/utils";
import { delayExecution } from "@lib/log";

export type BulkMode = { kind: "pattern"; ids: number[] } | { kind: "suggestions"; items: RenameItem[] };

interface BulkRenameDialogProps {
    mode: BulkMode | null;
    onClose: () => void;
    /** Called after the job was accepted. */
    onStarted: () => void;
}

/**
 * Bulk rename: with a pattern (live preview) or with the suggested names. Apply starts a job.
 */
export default function BulkRenameDialog({ mode, onClose, onStarted }: BulkRenameDialogProps) {
    const { start } = useJob();
    const { pluginConfig, savePluginConfig } = usePlugin();
    const [pattern, setPattern] = useState(pluginConfig.bulk_pattern || "{title}");
    const [preview, setPreview] = useState<PreviewItem[] | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [starting, setStarting] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const request = useRef(0);

    const open = mode !== null;
    const isPattern = mode?.kind === "pattern";

    const plan = (): RenamePlan | null => {
        if (!mode) return null;
        if (mode.kind === "pattern") return { ids: mode.ids, pattern: pattern.trim() };
        return { items: mode.items };
    };

    // Reset when the dialog opens.
    useEffect(() => {
        if (!open) return;
        setPattern(pluginConfig.bulk_pattern || "{title}");
        setPreview(null);
        setError("");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    // Live preview (debounced for the pattern).
    useEffect(() => {
        const body = plan();
        if (!body) return;
        if ("pattern" in body && !body.pattern) {
            setPreview(null);
            setError("");
            return;
        }
        const id = ++request.current;
        setLoading(true);
        delayExecution(
            () => {
                void (async () => {
                    try {
                        const res = await api.preview(body);
                        if (id !== request.current) return;
                        setPreview(res.items ?? []);
                        setError("");
                    } catch (e: any) {
                        if (id !== request.current) return;
                        setError(shortErrorMessage(e));
                        setPreview(null);
                    } finally {
                        if (id === request.current) setLoading(false);
                    }
                })();
            },
            isPattern ? 500 : 0,
            "rename-preview",
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, pattern]);

    const insertToken = (token: string) => {
        const el = inputRef.current;
        const from = el?.selectionStart ?? pattern.length;
        const to = el?.selectionEnd ?? pattern.length;
        const next = pattern.slice(0, from) + token + pattern.slice(to);
        setPattern(next);
        requestAnimationFrame(() => {
            el?.focus();
            el?.setSelectionRange(from + token.length, from + token.length);
        });
    };

    const okCount = preview?.filter((p) => p.ok && p.from !== p.to).length ?? 0;
    const problemCount = preview?.filter((p) => !p.ok).length ?? 0;
    const sameCount = preview?.filter((p) => p.ok && p.from === p.to).length ?? 0;
    const total = mode ? (mode.kind === "pattern" ? mode.ids.length : mode.items.length) : 0;
    /** The server previews up to 200 files; the rest are renamed the same way. */
    const notPreviewed = preview ? Math.max(0, total - preview.length) : 0;
    const applyCount = okCount + notPreviewed;

    const apply = async () => {
        const body = plan();
        if (!body) return;
        setStarting(true);
        const ok = await start(body);
        setStarting(false);
        if (!ok) {
            setError("Couldn't start the rename. Check the message above the list and try again.");
            return;
        }
        if ("pattern" in body && body.pattern !== pluginConfig.bulk_pattern) {
            void savePluginConfig(["bulk_pattern"], { bulk_pattern: body.pattern });
        }
        onStarted();
        onClose();
    };

    return (
        <Dialog open={open} onClose={() => !starting && onClose()} maxWidth="md" fullWidth>
            <DialogTitle>{isPattern ? `Rename ${plural(total, "file")} with a pattern` : `Use suggested names for ${plural(total, "file")}`}</DialogTitle>
            <DialogContent>
                {isPattern ? (
                    <>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Build the new names from the details of each file. Click a token to add it. Words are joined with
                            hyphens and made lowercase, and each file keeps its extension.
                        </Typography>
                        <TextField
                            fullWidth
                            label="Pattern"
                            value={pattern}
                            onChange={(e) => setPattern(e.target.value)}
                            inputRef={inputRef}
                            placeholder="{post_title}-{counter}"
                            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: "monospace" } } }}
                            sx={{ mb: 1.5 }}
                        />
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mb: 2 }}>
                            {PATTERN_TOKENS.map(([token, help]) => (
                                <Tooltip key={token} title={help} arrow>
                                    <Chip
                                        label={token}
                                        size="small"
                                        variant="outlined"
                                        color="primary"
                                        onClick={() => insertToken(token)}
                                        sx={{ fontFamily: "monospace" }}
                                    />
                                </Tooltip>
                            ))}
                        </Box>
                    </>
                ) : (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Each file gets the name shown in its row (the suggestion, or what you typed). Check the list, then apply.
                    </Typography>
                )}

                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}

                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, minHeight: 24 }}>
                    <Typography variant="subtitle2" sx={{ flex: 1 }}>
                        Preview
                    </Typography>
                    {loading && <CircularProgress size={16} />}
                    {preview && !loading && (
                        <Typography variant="body2" color="text.secondary">
                            {plural(okCount, "file")} will be renamed
                            {problemCount > 0 ? ` · ${plural(problemCount, "file")} skipped` : ""}
                            {sameCount > 0 ? ` · ${plural(sameCount, "file")} already named like that` : ""}
                        </Typography>
                    )}
                </Box>

                <TableContainer sx={{ border: "1px solid", borderColor: "divider", borderRadius: "8px", maxHeight: 360 }}>
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                <TableCell>Now</TableCell>
                                <TableCell>New name</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {!preview && (
                                <TableRow>
                                    <TableCell colSpan={2} sx={{ color: "text.secondary", textAlign: "center", py: 3 }}>
                                        {isPattern && !pattern.trim() ? "Type a pattern to see the new names." : "Loading…"}
                                    </TableCell>
                                </TableRow>
                            )}
                            {preview?.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell sx={{ wordBreak: "break-all", width: "45%" }}>{row.from}</TableCell>
                                    <TableCell sx={{ wordBreak: "break-all" }}>
                                        {row.ok ? (
                                            <>
                                                <Typography variant="body2" sx={{ fontWeight: row.from === row.to ? 400 : 600, color: row.from === row.to ? "text.secondary" : "text.primary" }}>
                                                    {row.to}
                                                </Typography>
                                                {row.problem && (
                                                    <Typography variant="caption" sx={{ color: "warning.dark" }}>
                                                        {row.problem}
                                                    </Typography>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                {row.to && (
                                                    <Typography variant="body2" sx={{ textDecoration: "line-through", color: "text.secondary" }}>
                                                        {row.to}
                                                    </Typography>
                                                )}
                                                <Typography variant="body2" color="error">
                                                    {row.problem || "Can't rename this file."}
                                                </Typography>
                                            </>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
                {notPreviewed > 0 && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        Showing the first {preview?.length} files. The other {plural(notPreviewed, "file")} are renamed the same way.
                    </Typography>
                )}

                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
                    {pluginConfig.update_references ? "Links on your site are updated to the new names. " : "Links on your site are not updated (see Settings). "}
                    {pluginConfig.redirect_old_urls ? "Old URLs redirect to the new names. " : ""}
                    You can undo each rename in History.
                </Typography>
            </DialogContent>
            <DialogActions>
                <Button color="inherit" onClick={onClose} disabled={starting}>
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    onClick={() => void apply()}
                    disabled={starting || loading || !preview || applyCount === 0}
                    startIcon={starting ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
                >
                    Apply to {plural(applyCount, "file")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
