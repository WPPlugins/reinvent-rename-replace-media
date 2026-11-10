import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import FindReplaceOutlinedIcon from "@mui/icons-material/FindReplaceOutlined";
import HistoryIcon from "@mui/icons-material/History";
import {
    Alert,
    Box,
    Button,
    FormControlLabel,
    IconButton,
    LinearProgress,
    Radio,
    RadioGroup,
    Typography,
} from "@mui/material";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { api } from "@/api/client";
import type { RenameResult, ReplaceMode } from "@/api/types";
import { fileExt, formatBytes, plural } from "@/helper/format";
import { getServerVariable } from "@/helper/utils";
import useGoTo from "@/hooks/useGoTo";
import useJob from "@/hooks/JobContext";
import usePlugin from "@/hooks/usePlugin";
import { shortErrorMessage } from "@/hooks/utils";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import { MimeIcon } from "@/UI/WPAdmin/components/MediaThumb";
import type { ReplaceTarget } from "./CurrentFileCard";

const KIND_LABEL: Record<string, string> = { image: "an image", video: "a video", audio: "an audio file" };

/**
 * File input "accept" for the same general type: any image for an image, otherwise the same type.
 */
function acceptFor(mime: string, ext: string): string {
    const top = mime.split("/")[0];
    if (["image", "video", "audio"].includes(top)) return `${top}/*`;
    return [mime, ext ? `.${ext}` : ""].filter(Boolean).join(",");
}

/**
 * Whether the new file is the same general type as the current one.
 */
function sameKind(file: File, mime: string, ext: string): boolean {
    const top = mime.split("/")[0];
    if (["image", "video", "audio"].includes(top)) return file.type.startsWith(`${top}/`);
    return (!!file.type && file.type === mime) || fileExt(file.name) === ext;
}

/**
 * Upload zone, mode choice and the Replace button with progress and result.
 */
export default function ReplacePanel({ target, onReplaced }: { target: ReplaceTarget; onReplaced: () => void }) {
    const { refresh, bumpResults } = useJob();
    const { pluginConfig } = usePlugin();
    const goTo = useGoTo();
    const inputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [dragOver, setDragOver] = useState(false);
    const [mode, setMode] = useState<ReplaceMode>("keep_name");
    const [uploading, setUploading] = useState(false);
    const [percent, setPercent] = useState(0);
    const [error, setError] = useState("");
    const [result, setResult] = useState<{ res: RenameResult; mode: ReplaceMode } | null>(null);

    const currentExt = fileExt(target.file);
    const newExt = file ? fileExt(file.name) : "";
    // The server keeps the URL only when the new file has the same type.
    const extDiffers = !!file && (file.type && target.mime ? file.type !== target.mime : !!currentExt && newExt !== currentExt);
    const kind = KIND_LABEL[target.mime.split("/")[0]] ?? `a .${currentExt || "file"} file`;
    const maxBytes = getServerVariable()?.max_upload_bytes ?? 0;

    const previewUrl = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : ""), [file]);
    useEffect(
        () => () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        },
        [previewUrl],
    );

    // Keeping the URL needs the same extension; switch to "new name" otherwise.
    useEffect(() => {
        if (extDiffers) setMode("new_name");
    }, [extDiffers]);

    const choose = (next: File | undefined | null) => {
        setError("");
        setResult(null);
        if (!next) return;
        if (!sameKind(next, target.mime, currentExt)) {
            setError(`Pick ${kind}. "${next.name}" is a different kind of file.`);
            return;
        }
        if (maxBytes > 0 && next.size > maxBytes) {
            setError(`"${next.name}" is ${formatBytes(next.size)}. Your site accepts uploads up to ${formatBytes(maxBytes)}.`);
            return;
        }
        setFile(next);
    };

    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        if (uploading) return;
        choose(e.dataTransfer.files?.[0]);
    };

    const replace = async () => {
        if (!file) return;
        setUploading(true);
        setPercent(0);
        setError("");
        try {
            const res = await api.replace(target.id, file, mode, setPercent);
            setResult({ res, mode });
            setFile(null);
            if (inputRef.current) inputRef.current.value = "";
            onReplaced();
            bumpResults();
            void refresh();
        } catch (e: any) {
            setError(shortErrorMessage(e, "The file couldn't be replaced. Nothing was changed."));
        } finally {
            setUploading(false);
        }
    };

    return (
        <CardSection sx={{ mb: 0 }}>
            <Typography variant="h6" component="h2" color="info" sx={{ fontWeight: 700, mb: 0.5 }}>
                Upload the new version
            </Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>
                The file keeps its ID, so every page, gallery and featured image that uses it shows the new version.
                {target.mime.startsWith("image/") ? " All sizes are made again." : ""} The old file is kept privately so you can undo.
            </Typography>

            {result && (
                <Alert
                    severity={result.res.refs_skipped > 0 ? "warning" : "success"}
                    icon={<CheckCircleOutlineIcon />}
                    sx={{ mb: 2 }}
                    action={
                        <Button color="inherit" size="small" startIcon={<HistoryIcon />} onClick={() => goTo("tabs_main>tab_history")}>
                            Undo in History
                        </Button>
                    }
                >
                    <strong>{result.res.message || "File replaced."}</strong>
                    {/* Long file names may break anywhere; the words around them ("8 files made.") must not. */}
                    <Box component="span" sx={{ display: "block", overflowWrap: "anywhere" }}>
                        {result.mode === "keep_name" || result.res.from === result.res.to
                            ? `Same name and URL: ${result.res.to}.`
                            : `${result.res.from} → ${result.res.to}.`}
                        {result.res.files > 0 ? ` ${plural(result.res.files, "file")} made.` : ""}
                        {result.res.refs_updated > 0 ? ` Updated ${plural(result.res.refs_updated, "link")}.` : ""}
                        {result.res.refs_skipped > 0 ? ` ${plural(result.res.refs_skipped, "place")} couldn't be updated.` : ""}
                    </Box>
                    {result.mode === "keep_name" && (
                        <Box component="span" sx={{ display: "block", mt: 0.5 }}>
                            Still seeing the old image? Your browser or CDN kept a copy. Reload with Ctrl+F5 (Cmd+Shift+R on Mac), or clear your CDN cache.
                        </Box>
                    )}
                </Alert>
            )}

            <Box
                onDragOver={(e) => {
                    e.preventDefault();
                    if (!uploading) setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                sx={{
                    border: "2px dashed",
                    borderColor: dragOver ? "primary.main" : "divider",
                    backgroundColor: dragOver ? "action.hover" : "background.default",
                    borderRadius: "10px",
                    p: 3,
                    mb: 2,
                    textAlign: "center",
                    transition: "border-color 150ms, background-color 150ms",
                }}
            >
                <input
                    ref={inputRef}
                    type="file"
                    hidden
                    accept={acceptFor(target.mime, currentExt)}
                    onChange={(e) => choose(e.target.files?.[0])}
                    aria-label="New file"
                />
                {file ? (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 2, textAlign: "left" }}>
                        <Box
                            sx={{
                                width: 72,
                                height: 72,
                                borderRadius: "6px",
                                overflow: "hidden",
                                display: "grid",
                                placeItems: "center",
                                backgroundColor: "action.hover",
                                color: "text.secondary",
                                flexShrink: 0,
                            }}
                        >
                            {previewUrl ? (
                                <Box component="img" src={previewUrl} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                                <MimeIcon mime={file.type || target.mime} />
                            )}
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 600, wordBreak: "break-all" }}>{file.name}</Typography>
                            <Typography variant="body2" color="text.secondary">
                                {formatBytes(file.size)}
                            </Typography>
                        </Box>
                        <IconButton aria-label="Remove the chosen file" onClick={() => setFile(null)} disabled={uploading}>
                            <CloseIcon />
                        </IconButton>
                    </Box>
                ) : (
                    <>
                        <CloudUploadOutlinedIcon color="action" sx={{ fontSize: 40, mb: 1 }} />
                        <Typography sx={{ mb: 1 }}>Drag the new file here</Typography>
                        <Button variant="outlined" onClick={() => inputRef.current?.click()} disabled={uploading}>
                            Choose a file
                        </Button>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                            Pick {kind}
                            {maxBytes > 0 ? `, up to ${formatBytes(maxBytes)}` : ""}.
                        </Typography>
                    </>
                )}
            </Box>

            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                File name and links
            </Typography>
            <RadioGroup value={mode} onChange={(e) => setMode(e.target.value as ReplaceMode)} aria-label="File name and links" sx={{ mb: 1 }}>
                <FormControlLabel
                    value="keep_name"
                    disabled={extDiffers || uploading}
                    control={<Radio size="small" />}
                    sx={{ alignItems: "flex-start", mb: 1, "& .MuiRadio-root": { pt: 0.5 } }}
                    label={
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                Keep the file name and URL (recommended)
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                {extDiffers
                                    ? `Not possible here: the new file is .${newExt} and the current one is .${currentExt}. A URL can't change its file type.`
                                    : `The new file is saved as ${target.file}, so every link stays exactly the same.`}
                            </Typography>
                        </Box>
                    }
                />
                <FormControlLabel
                    value="new_name"
                    disabled={uploading}
                    control={<Radio size="small" />}
                    sx={{ alignItems: "flex-start", "& .MuiRadio-root": { pt: 0.5 } }}
                    label={
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                Use the new file's name and update links
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                {file ? `The file is saved as ${file.name}` : "The file keeps the name it has on your computer"}
                                {pluginConfig.update_references ? ", and links on your site are updated to it." : ". Links on your site are not updated (see Settings)."}
                                {pluginConfig.redirect_old_urls ? " The old URL redirects to the new one." : ""}
                            </Typography>
                        </Box>
                    }
                />
            </RadioGroup>

            {mode === "keep_name" && target.mime.startsWith("image/") && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    Because the URL stays the same, browsers and CDNs may show the old image for a while. A hard reload or
                    clearing your CDN cache shows the new one right away.
                </Alert>
            )}

            {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>
            )}

            {uploading && (
                <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" color="text.secondary" role="status" aria-live="polite" sx={{ mb: 0.5 }}>
                        {percent < 100 ? `Uploading… ${percent}%` : "Uploaded. Making sizes and updating links…"}
                    </Typography>
                    <LinearProgress variant={percent < 100 ? "determinate" : "indeterminate"} value={percent} sx={{ height: 8, borderRadius: 4 }} />
                </Box>
            )}

            <Button
                variant="contained"
                size="large"
                disabled={!file || uploading}
                onClick={() => void replace()}
                startIcon={<FindReplaceOutlinedIcon />}
            >
                {uploading ? "Replacing…" : "Replace"}
            </Button>
        </CardSection>
    );
}
