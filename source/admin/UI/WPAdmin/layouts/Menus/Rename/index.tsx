import AutoFixHighOutlinedIcon from "@mui/icons-material/AutoFixHighOutlined";
import DriveFileRenameOutlineOutlinedIcon from "@mui/icons-material/DriveFileRenameOutlineOutlined";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Container,
    MenuItem,
    Pagination,
    Tab,
    Tabs,
    TextField,
    Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/api/client";
import type { MediaFilter, MediaItem, MediaPage, MediaType, RenameItem } from "@/api/types";
import { baseName, formatNumber, plural } from "@/helper/format";
import useGoTo from "@/hooks/useGoTo";
import useJob from "@/hooks/JobContext";
import { shortErrorMessage } from "@/hooks/utils";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import JobProgressCard, { LastJobResult } from "@/UI/WPAdmin/components/JobProgressCard";
import SearchTextField from "@/UI/WPAdmin/components/SearchTextField";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";
import { delayExecution } from "@lib/log";
import BulkRenameDialog, { type BulkMode } from "./BulkRenameDialog";
import RenameRow from "./RenameRow";
import CheckboxTooltip from "@/UI/WPAdmin/components/CheckboxTooltip";

const PER_PAGE = 20;

const FILTERS: MediaFilter[] = ["needs_name", "all", "locked"];
const TYPES: Array<[MediaType, string]> = [
    ["image", "Images"],
    ["document", "Documents"],
    ["all", "All files"],
];

function filterFromParams(params: URLSearchParams): MediaFilter | null {
    const value = params.get("filter");
    return FILTERS.includes(value as MediaFilter) ? (value as MediaFilter) : null;
}

/**
 * Rename: list files with their suggested names; rename one by one or in bulk.
 */
export default function RenamePage() {
    const { enqueueSnackbar } = useSnackbar();
    const [searchParams] = useSearchParams();
    const { running, resultsVersion, refresh, error: jobError } = useJob();
    const goTo = useGoTo();

    const [query, setQuery] = useState(() => ({
        filter: filterFromParams(searchParams) ?? ("needs_name" as MediaFilter),
        type: "all" as MediaType,
        search: searchParams.get("search") ?? "",
        page: 1,
    }));
    const [searchInput, setSearchInput] = useState(query.search);
    const [data, setData] = useState<MediaPage | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    /** Selected files in the order they were picked (also the {counter} order). */
    const [selected, setSelected] = useState<Map<number, MediaItem>>(new Map());
    const [drafts, setDrafts] = useState<Map<number, string>>(new Map());
    const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
    const [renamedIds, setRenamedIds] = useState<Set<number>>(new Set());
    const [bulk, setBulk] = useState<BulkMode | null>(null);

    // Follow deep links (?filter=… &search=…) while the tab is open.
    useEffect(() => {
        const filter = filterFromParams(searchParams);
        const search = searchParams.get("search");
        if (filter || search !== null) {
            setQuery((q) => {
                const next = { ...q, filter: filter ?? q.filter, search: search ?? q.search };
                return next.filter === q.filter && next.search === q.search ? q : { ...next, page: 1 };
            });
            if (search !== null) setSearchInput(search);
        }
    }, [searchParams]);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const page = await api.media({ ...query, per_page: PER_PAGE });
            setData(page);
            setRenamedIds(new Set());
        } catch (e: any) {
            setError(shortErrorMessage(e));
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void load();
    }, [load, resultsVersion]);

    // ?id=123 (Media Library "Rename" link): find that file by its name and point at it.
    const linkedId = Number(searchParams.get("id")) || 0;
    const [focusId, setFocusId] = useState(0);
    useEffect(() => {
        let cancelled = !linkedId;
        void (async () => {
            try {
                if (cancelled) return;
                const core = await api.coreMedia(linkedId);
                const name = (core.media_details?.file || core.source_url || "").split("/").pop() || "";
                if (cancelled || !name) return;
                setSearchInput(name);
                setQuery((q) => ({ ...q, filter: "all", type: "all", search: name, page: 1 }));
                setFocusId(linkedId);
            } catch {
                // The list still works without the shortcut.
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [linkedId]);

    useEffect(() => {
        if (!focusId || !data?.items.some((i) => i.id === focusId)) return;
        document.getElementById(`rwprm-row-${focusId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, [focusId, data]);

    // A finished bulk rename changes names: start from a clean selection.
    useEffect(() => {
        setSelected(new Map());
        setDrafts(new Map());
    }, [resultsVersion]);

    const items = useMemo(() => data?.items ?? [], [data]);
    const counts = data?.counts;

    const draftOf = (item: MediaItem): string => drafts.get(item.id) ?? (item.suggestion || baseName(item.file, item.ext));

    const setBusy = (id: number, on: boolean) =>
        setBusyIds((prev) => {
            const next = new Set(prev);
            if (on) next.add(id);
            else next.delete(id);
            return next;
        });

    const patchItem = (id: number, patch: Partial<MediaItem>) =>
        setData((prev) => (prev ? { ...prev, items: prev.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) } : prev));

    const renameOne = async (item: MediaItem) => {
        const name = draftOf(item).trim();
        if (!name) return;
        setBusy(item.id, true);
        try {
            const res = await api.rename(item.id, name);
            const links = res.refs_updated > 0 ? ` Updated ${plural(res.refs_updated, "link")}.` : "";
            const skipped = res.refs_skipped > 0 ? ` ${plural(res.refs_skipped, "place")} couldn't be updated.` : "";
            enqueueSnackbar(`Renamed to ${res.to}.${links}${skipped}`, { variant: res.refs_skipped > 0 ? "warning" : "success" });
            const newBase = baseName(res.to, item.ext);
            patchItem(item.id, { file: res.to, rel: item.rel.replace(/[^/]*$/, res.to), needs_name: false, reason: "", suggestion: "" });
            setDrafts((prev) => new Map(prev).set(item.id, newBase));
            setRenamedIds((prev) => new Set(prev).add(item.id));
            void refresh();
        } catch (e: any) {
            enqueueSnackbar(shortErrorMessage(e), { variant: "error" });
        } finally {
            setBusy(item.id, false);
        }
    };

    const lock = async (list: MediaItem[], locked: boolean) => {
        list.forEach((i) => setBusy(i.id, true));
        try {
            const res = await api.lock(
                list.map((i) => i.id),
                locked,
            );
            list.forEach((i) => patchItem(i.id, { locked }));
            if (list.length > 1) {
                enqueueSnackbar(`${locked ? "Locked" : "Unlocked"} ${plural(res?.updated ?? list.length, "file")}.`, { variant: "success" });
            }
            void refresh();
        } catch (e: any) {
            enqueueSnackbar(shortErrorMessage(e), { variant: "error" });
        } finally {
            list.forEach((i) => setBusy(i.id, false));
        }
    };

    const toggle = (item: MediaItem) =>
        setSelected((prev) => {
            const next = new Map(prev);
            if (next.has(item.id)) next.delete(item.id);
            else next.set(item.id, item);
            return next;
        });

    const allOnPage = items.length > 0 && items.every((i) => selected.has(i.id));
    const someOnPage = items.some((i) => selected.has(i.id));
    const togglePage = () =>
        setSelected((prev) => {
            const next = new Map(prev);
            if (allOnPage) items.forEach((i) => next.delete(i.id));
            else items.forEach((i) => next.set(i.id, i));
            return next;
        });

    const selectedList = [...selected.values()];

    const applySuggestions = () => {
        const list: RenameItem[] = selectedList
            .map((i) => ({ id: i.id, name: (drafts.get(i.id) ?? i.suggestion ?? "").trim() }))
            .filter((i) => i.name !== "");
        if (list.length === 0) {
            enqueueSnackbar("None of the selected files has a suggested name. Try a pattern instead.", { variant: "info" });
            return;
        }
        setBulk({ kind: "suggestions", items: list });
    };

    const setFilter = (filter: MediaFilter) => {
        setQuery((q) => ({ ...q, filter, page: 1 }));
    };

    const filterLabel = (filter: MediaFilter): string => {
        const n = counts?.[filter];
        const base = filter === "needs_name" ? "Needs a better name" : filter === "locked" ? "Locked" : "All";
        return typeof n === "number" ? `${base} (${formatNumber(n)})` : base;
    };

    return (
        <Container maxWidth={false} disableGutters>
            {jobError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {jobError}
                </Alert>
            )}
            <LastJobResult onHistory={() => goTo("tabs_main>tab_history")} />
            <JobProgressCard />

            <SectionWrap id="rename_list" name="Rename Files" description="See files with names that don't help SEO, edit the suggested name and rename. Lock files you never want renamed.">
                <CardSection sx={{ p: 0, overflow: "hidden" }}>
                    <Box sx={{ px: 2, pt: 1 }}>
                        <Tabs value={query.filter} onChange={(_, value: MediaFilter) => setFilter(value)} variant="scrollable" scrollButtons="auto" aria-label="Which files">
                            {FILTERS.map((filter) => (
                                <Tab key={filter} value={filter} label={filterLabel(filter)} sx={{ minHeight: 44 }} />
                            ))}
                        </Tabs>
                    </Box>

                    <Box sx={{ display: "flex", gap: 2, px: 2, py: 1.5, alignItems: "center", flexWrap: "wrap", borderTop: "1px solid", borderColor: "divider" }}>
                        <SearchTextField
                            value={searchInput}
                            onChange={(e) => {
                                const value = e.target.value;
                                setSearchInput(value);
                                delayExecution(() => setQuery((q) => ({ ...q, search: value, page: 1 })), 400, "rename-search");
                            }}
                            loading={loading && !!searchInput}
                            placeholder="Search by name or title"
                            sx={{ flex: "1 1 240px", maxWidth: 360 }}
                        />
                        <TextField
                            select
                            size="small"
                            label="Type"
                            value={query.type}
                            onChange={(e) => setQuery((q) => ({ ...q, type: e.target.value as MediaType, page: 1 }))}
                            sx={{ width: 160 }}
                        >
                            {TYPES.map(([value, label]) => (
                                <MenuItem key={value} value={value}>
                                    {label}
                                </MenuItem>
                            ))}
                        </TextField>
                        <Typography variant="body2" color="text.secondary" sx={{ flex: 1, textAlign: "right", minWidth: 120 }}>
                            {data ? plural(data.total, "file") : ""}
                        </Typography>
                    </Box>

                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1,
                            px: 2,
                            py: 1,
                            flexWrap: "wrap",
                            backgroundColor: "background.default",
                            borderTop: "1px solid",
                            borderBottom: "1px solid",
                            borderColor: "divider",
                        }}
                    >
                        <CheckboxTooltip
                            checked={allOnPage}
                            indeterminate={!allOnPage && someOnPage}
                            onChange={togglePage}
                            disabled={items.length === 0}
                            inputProps={{ "aria-label": "Select this page" }}
                        />
                        <Typography variant="body2" sx={{ flex: 1, minWidth: 120 }}>
                            {selected.size > 0 ? (
                                <>
                                    {formatNumber(selected.size)} selected{" "}
                                    <Button size="small" onClick={() => setSelected(new Map())}>
                                        Clear
                                    </Button>
                                </>
                            ) : (
                                "Select files to rename them together"
                            )}
                        </Typography>
                        {selected.size > 0 && (
                            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                                <Button
                                    size="small"
                                    variant="contained"
                                    startIcon={<DriveFileRenameOutlineOutlinedIcon />}
                                    disabled={running}
                                    onClick={() => setBulk({ kind: "pattern", ids: selectedList.map((i) => i.id) })}
                                >
                                    Rename selected…
                                </Button>
                                <Button size="small" variant="outlined" startIcon={<AutoFixHighOutlinedIcon />} disabled={running} onClick={applySuggestions}>
                                    Use suggestions for selected
                                </Button>
                                <Button size="small" color="inherit" startIcon={<LockOutlinedIcon />} onClick={() => void lock(selectedList, true)}>
                                    Lock
                                </Button>
                                <Button size="small" color="inherit" startIcon={<LockOpenOutlinedIcon />} onClick={() => void lock(selectedList, false)}>
                                    Unlock
                                </Button>
                            </Box>
                        )}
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
                        <Box sx={{ textAlign: "center", py: 6, px: 2 }}>
                            <Typography color="text.secondary">
                                {query.search
                                    ? "No files match your search."
                                    : query.filter === "needs_name"
                                        ? "Every file has a good name. Nice work."
                                        : query.filter === "locked"
                                            ? "No locked files. Lock a file to keep its name exactly as it is."
                                            : "No files of this type yet."}
                            </Typography>
                            {query.filter !== "all" && !query.search && (
                                <Button sx={{ mt: 1 }} onClick={() => setFilter("all")}>
                                    Show all files
                                </Button>
                            )}
                        </Box>
                    )}

                    <Box sx={{ opacity: loading && data ? 0.6 : 1, transition: "opacity 150ms" }}>
                        {items.map((item) => (
                            <RenameRow
                                key={item.id}
                                item={item}
                                draft={draftOf(item)}
                                selected={selected.has(item.id)}
                                busy={busyIds.has(item.id)}
                                disabled={running}
                                renamed={renamedIds.has(item.id)}
                                highlight={focusId === item.id}
                                onToggle={toggle}
                                onDraft={(id, value) => setDrafts((prev) => new Map(prev).set(id, value))}
                                onRename={(i) => void renameOne(i)}
                                onLock={(i) => void lock([i], !i.locked)}
                            />
                        ))}
                    </Box>

                    {data && data.total > PER_PAGE && (
                        <Box sx={{ display: "flex", justifyContent: "center", p: 2 }}>
                            <Pagination
                                count={Math.ceil(data.total / PER_PAGE)}
                                page={data.page || query.page}
                                onChange={(_, page) => setQuery((q) => ({ ...q, page }))}
                                color="primary"
                            />
                        </Box>
                    )}
                </CardSection>
            </SectionWrap>

            <BulkRenameDialog mode={bulk} onClose={() => setBulk(null)} onStarted={() => setSelected(new Map())} />
        </Container>
    );
}
