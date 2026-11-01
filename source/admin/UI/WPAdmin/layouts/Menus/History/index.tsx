import DriveFileRenameOutlineOutlinedIcon from "@mui/icons-material/DriveFileRenameOutlineOutlined";
import FindReplaceOutlinedIcon from "@mui/icons-material/FindReplaceOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import UndoIcon from "@mui/icons-material/Undo";
import { Alert, Box, Button, Chip, CircularProgress, Container, Link, Pagination, Tooltip, Typography } from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/api/client";
import type { HistoryItem, Paged } from "@/api/types";
import { formatNumber, plural, timeAgo } from "@/helper/format";
import useJob from "@/hooks/JobContext";
import useUndo from "@/hooks/useUndo";
import { shortErrorMessage } from "@/hooks/utils";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import SearchTextField from "@/UI/WPAdmin/components/SearchTextField";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";
import { delayExecution } from "@lib/log";

const PER_PAGE = 20;

/**
 * History: every rename and replacement, with Undo.
 */
export default function HistoryPage() {
    const { resultsVersion } = useJob();
    const { undo, busyId } = useUndo();
    const [query, setQuery] = useState({ search: "", page: 1 });
    const [searchInput, setSearchInput] = useState("");
    const [data, setData] = useState<Paged<HistoryItem> | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setData(await api.history.list({ ...query, per_page: PER_PAGE }));
        } catch (e: any) {
            setError(shortErrorMessage(e));
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void load();
    }, [load, resultsVersion]);

    const items = data?.items ?? [];

    return (
        <Container maxWidth={false} disableGutters>
            <SectionWrap id="history_list" name="History of Changes" description="Every rename and replacement with the old and new name and how many links were updated. Undo any of them.">
                <CardSection sx={{ p: 0, overflow: "hidden" }}>
                    <Box sx={{ display: "flex", gap: 2, p: 2, alignItems: "center", flexWrap: "wrap" }}>
                        <Box sx={{ flex: "1 1 280px" }}>
                            <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                                {plural(data?.total ?? 0, "change")}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                Undo puts back the old name or file, its sizes and the links that were changed. Old URLs redirect
                                to the new names while a change is here.
                            </Typography>
                        </Box>
                        <SearchTextField
                            value={searchInput}
                            onChange={(e) => {
                                const value = e.target.value;
                                setSearchInput(value);
                                delayExecution(() => setQuery({ search: value, page: 1 }), 400, "history-search");
                            }}
                            loading={loading && !!searchInput}
                            placeholder="Search by name or title"
                            sx={{ width: 260 }}
                        />
                    </Box>

                    {error && (
                        <Alert severity="error" sx={{ m: 2 }}>
                            {error}
                        </Alert>
                    )}
                    {loading && !data && (
                        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
                            <CircularProgress size={28} />
                        </Box>
                    )}
                    {data && items.length === 0 && !loading && (
                        <Typography color="text.secondary" sx={{ textAlign: "center", py: 6, borderTop: "1px solid", borderColor: "divider" }}>
                            {query.search ? "No changes match your search." : "No changes yet. Renames and replacements show up here."}
                        </Typography>
                    )}

                    <Box sx={{ opacity: loading && data ? 0.6 : 1, transition: "opacity 150ms" }}>
                        {items.map((item) => (
                            <HistoryRow key={item.id} item={item} busy={busyId === item.id} disabled={busyId !== null} onUndo={() => void undo(item)} />
                        ))}
                    </Box>

                    {data && data.total > PER_PAGE && (
                        <Box sx={{ display: "flex", justifyContent: "center", p: 2 }}>
                            <Pagination count={Math.ceil(data.total / PER_PAGE)} page={data.page || query.page} onChange={(_, page) => setQuery((q) => ({ ...q, page }))} color="primary" />
                        </Box>
                    )}
                </CardSection>
            </SectionWrap>
        </Container>
    );
}

/**
 * One change: what happened, from → to, links updated, Undo.
 */
function HistoryRow({ item, busy, disabled, onUndo }: { item: HistoryItem; busy: boolean; disabled: boolean; onUndo: () => void }) {
    const isReplace = item.action === "replace";
    const undone = !!item.undone_at;
    return (
        <Box
            sx={{
                display: "flex",
                gap: 2,
                alignItems: "center",
                px: 2,
                py: 1.5,
                borderTop: "1px solid",
                borderColor: "divider",
                opacity: undone ? 0.7 : 1,
            }}
        >
            <Box
                sx={{
                    width: 40,
                    height: 40,
                    borderRadius: "8px",
                    display: "grid",
                    placeItems: "center",
                    backgroundColor: isReplace ? "rgba(124,58,237,0.1)" : "rgba(37,99,235,0.1)",
                    color: isReplace ? "#7c3aed" : "primary.main",
                    flexShrink: 0,
                }}
            >
                {isReplace ? <FindReplaceOutlinedIcon fontSize="small" /> : <DriveFileRenameOutlineOutlinedIcon fontSize="small" />}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                    <Typography sx={{ fontWeight: 600, wordBreak: "break-word" }}>
                        {item.edit_url ? (
                            <Link href={item.edit_url} target="_blank" rel="noopener" color="inherit" underline="hover">
                                {item.title || `File #${item.attachment_id}`}
                                <OpenInNewIcon sx={{ fontSize: 12, ml: 0.25, verticalAlign: "middle" }} />
                            </Link>
                        ) : (
                            item.title || `File #${item.attachment_id}`
                        )}
                    </Typography>
                    <Chip size="small" variant="outlined" color={isReplace ? "secondary" : "primary"} label={isReplace ? "Replace" : "Rename"} />
                    {undone && <Chip size="small" label="Undone" />}
                </Box>
                <Typography variant="body2" sx={{ wordBreak: "break-all", fontFamily: "monospace", fontSize: 13, my: 0.25 }}>
                    {item.from} <Box component="span" sx={{ color: "text.secondary" }}>→</Box> {item.to}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    {item.refs_updated > 0 ? `${plural(item.refs_updated, "link")} updated` : "No links needed updating"}
                    {item.files > 1 ? ` · ${formatNumber(item.files)} files` : ""}
                    {" · "}
                    {timeAgo(item.created_at)}
                    {undone ? ` · undone ${timeAgo(item.undone_at)}` : ""}
                    {item.refs_skipped > 0 && (
                        <Tooltip title="Some saved data contained objects that can't be edited safely, so those links still use the old name. The old URL redirects if redirects are on." arrow>
                            <Box component="span" sx={{ color: "warning.dark", ml: 0.5 }}>
                                · {plural(item.refs_skipped, "place")} couldn't be updated
                            </Box>
                        </Tooltip>
                    )}
                </Typography>
            </Box>
            <Tooltip title={undone ? "Already undone" : !item.can_undo ? "This change can't be undone anymore, for example because the file changed again since." : ""} arrow>
                <span>
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={busy ? <CircularProgress size={14} /> : <UndoIcon />}
                        disabled={!item.can_undo || undone || disabled}
                        onClick={onUndo}
                    >
                        Undo
                    </Button>
                </span>
            </Tooltip>
        </Box>
    );
}
