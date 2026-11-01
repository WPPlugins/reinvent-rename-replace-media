import DriveFileRenameOutlineOutlinedIcon from "@mui/icons-material/DriveFileRenameOutlineOutlined";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import { Alert, Box, Button, CircularProgress, LinearProgress, Typography } from "@mui/material";
import { formatNumber, plural } from "@/helper/format";
import useJob from "@/hooks/JobContext";
import CardSection from "./CardSection";

/** Stat key → label, in display order. */
export const JOB_STAT_LABELS: Array<[string, string]> = [
    ["renamed", "renamed"],
    ["refs_updated", "links updated"],
    ["skipped", "skipped"],
    ["failed", "couldn't be renamed"],
];

/**
 * Live progress of the bulk rename.
 */
export default function JobProgressCard() {
    const { progress, running, retrying, cancel } = useJob();
    if (!progress || !running) return null;
    const stats = progress.stats || {};

    return (
        <CardSection sx={{ p: { xs: 2, md: 3 } }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2, flexWrap: "wrap" }}>
                <CircularProgress size={28} />
                <Box sx={{ flex: 1, minWidth: 200 }}>
                    <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                        Renaming files… {Math.round(progress.percent || 0)}%
                    </Typography>
                    <Typography variant="body2" color="text.secondary" role="status" aria-live="polite">
                        {progress.label}
                        {progress.total > 0 && (
                            <>
                                {progress.label ? " · " : ""}
                                {formatNumber(progress.done)} of {plural(progress.total, "file")}
                            </>
                        )}
                    </Typography>
                </Box>
                <Button color="inherit" startIcon={<StopCircleOutlinedIcon />} onClick={() => void cancel()}>
                    Stop
                </Button>
            </Box>

            <LinearProgress variant="determinate" value={Math.min(100, Math.max(0, progress.percent || 0))} sx={{ height: 8, borderRadius: 4, mb: 2 }} />

            {retrying > 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Your server is taking a while to answer. Retrying (attempt {retrying})…
                </Alert>
            )}

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
                <Box>
                    {progress.current ? (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <DriveFileRenameOutlineOutlinedIcon fontSize="small" color="action" />
                            <Typography variant="body2" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                Now: <strong>{progress.current.title || `File #${progress.current.id}`}</strong>
                            </Typography>
                        </Box>
                    ) : (
                        <Typography variant="body2" color="text.secondary">
                            Getting ready…
                        </Typography>
                    )}
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                        Each file is renamed with all its sizes, and links on your site are updated. Keep this page open; if
                        you close it, the rename picks up where it stopped when you come back.
                    </Typography>
                </Box>
                <Box>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                        So far
                    </Typography>
                    {JOB_STAT_LABELS.filter(([key]) => (stats[key] ?? 0) > 0).map(([key, label]) => (
                        <Typography key={key} variant="body2" sx={{ py: 0.25 }}>
                            <strong>{formatNumber(stats[key])}</strong> {label}
                        </Typography>
                    ))}
                    {JOB_STAT_LABELS.every(([key]) => !(stats[key] > 0)) && (
                        <Typography variant="body2" color="text.secondary">
                            Nothing yet.
                        </Typography>
                    )}
                </Box>
            </Box>
        </CardSection>
    );
}

/**
 * Result of the bulk rename that just finished on this page.
 */
export function LastJobResult({ onHistory }: { onHistory?: () => void }) {
    const { lastJob, clearLastJob, running } = useJob();
    if (!lastJob || running) return null;
    const stats = lastJob.stats || {};
    const failed = stats.failed ?? 0;
    const parts = JOB_STAT_LABELS.filter(([key]) => (stats[key] ?? 0) > 0).map(([key, label]) => `${formatNumber(stats[key])} ${label}`);
    const lastError = lastJob.errors?.[lastJob.errors.length - 1]?.message;
    return (
        <Alert
            severity={lastJob.status === "failed" ? "error" : failed > 0 ? "warning" : "success"}
            onClose={clearLastJob}
            sx={{ mb: 2 }}
            action={
                onHistory ? (
                    <Button color="inherit" size="small" onClick={onHistory}>
                        See history
                    </Button>
                ) : undefined
            }
        >
            <strong>Bulk rename {lastJob.status === "failed" ? "stopped" : "done"}.</strong>{" "}
            {parts.length > 0 ? parts.join(" · ") + "." : "Nothing needed to change."}
            {failed > 0 && lastError ? ` Last problem: ${lastError}` : ""} You can undo any of these in History.
        </Alert>
    );
}
