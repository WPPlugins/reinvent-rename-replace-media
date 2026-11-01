import { Alert, Box, ButtonBase, CircularProgress, MenuItem, Pagination, TextField, Typography } from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/api/client";
import type { MediaItem, MediaPage, MediaType } from "@/api/types";
import { plural } from "@/helper/format";
import { shortErrorMessage } from "@/hooks/utils";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import CardTitle from "@/UI/WPAdmin/components/CardTitle";
import MediaThumb from "@/UI/WPAdmin/components/MediaThumb";
import SearchTextField from "@/UI/WPAdmin/components/SearchTextField";
import { delayExecution } from "@lib/log";

const PER_PAGE = 24;

/**
 * Search the Media Library and pick the file to replace.
 */
export default function MediaPicker({ onPick }: { onPick: (item: MediaItem) => void }) {
    const [query, setQuery] = useState({ search: "", type: "all" as MediaType, page: 1 });
    const [searchInput, setSearchInput] = useState("");
    const [data, setData] = useState<MediaPage | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setData(await api.media({ ...query, filter: "all", per_page: PER_PAGE }));
        } catch (e: any) {
            setError(shortErrorMessage(e));
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void load();
    }, [load]);

    const items = data?.items ?? [];

    return (
        <CardSection>
            <CardTitle
                title="Which file do you want to replace?"
                description="Pick the file to swap. You can also open this screen from the Media Library: hover a file and click Replace file."
            />
            <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap", alignItems: "center" }}>
                <SearchTextField
                    autoFocus
                    value={searchInput}
                    onChange={(e) => {
                        const value = e.target.value;
                        setSearchInput(value);
                        delayExecution(() => setQuery((q) => ({ ...q, search: value, page: 1 })), 400, "replace-search");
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
                    <MenuItem value="image">Images</MenuItem>
                    <MenuItem value="document">Documents</MenuItem>
                    <MenuItem value="all">All files</MenuItem>
                </TextField>
                <Typography variant="body2" color="text.secondary">
                    {data ? plural(data.total, "file") : ""}
                </Typography>
            </Box>

            {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>
            )}
            {loading && !data && (
                <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
                    <CircularProgress size={28} />
                </Box>
            )}
            {data && items.length === 0 && !loading && (
                <Typography color="text.secondary" sx={{ textAlign: "center", py: 6 }}>
                    {query.search ? "No files match your search." : "No files of this type yet."}
                </Typography>
            )}

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                    gap: 1.5,
                    opacity: loading && data ? 0.6 : 1,
                    transition: "opacity 150ms",
                }}
            >
                {items.map((item) => (
                    <ButtonBase
                        key={item.id}
                        onClick={() => onPick(item)}
                        aria-label={`Replace ${item.file}`}
                        sx={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "stretch",
                            textAlign: "left",
                            border: "1px solid",
                            borderColor: "divider",
                            borderRadius: "8px",
                            p: 1,
                            gap: 0.75,
                            "&:hover, &:focus-visible": { borderColor: "primary.main", backgroundColor: "action.hover" },
                        }}
                    >
                        <Box sx={{ "& > div": { width: "100%", height: 110 } }}>
                            <MediaThumb src={item.thumb} mime={item.mime} size={110} />
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={item.file}>
                            {item.file}
                        </Typography>
                    </ButtonBase>
                ))}
            </Box>

            {data && data.total > PER_PAGE && (
                <Box sx={{ display: "flex", justifyContent: "center", pt: 2 }}>
                    <Pagination count={Math.ceil(data.total / PER_PAGE)} page={data.page || query.page} onChange={(_, page) => setQuery((q) => ({ ...q, page }))} color="primary" />
                </Box>
            )}
        </CardSection>
    );
}
