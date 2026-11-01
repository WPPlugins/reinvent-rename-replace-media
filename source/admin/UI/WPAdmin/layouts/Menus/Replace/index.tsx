import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Alert, Box, Button, CircularProgress, Container, Grid } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/api/client";
import type { MediaItem } from "@/api/types";
import { getServerVariable } from "@/helper/utils";
import { shortErrorMessage } from "@/hooks/utils";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";
import CurrentFileCard, { type ReplaceTarget } from "./CurrentFileCard";
import MediaPicker from "./MediaPicker";
import ReplacePanel from "./ReplacePanel";

/**
 * "?id=123" → 123.
 */
function idFromParams(params: URLSearchParams): number {
    const id = Number(params.get("id"));
    return Number.isInteger(id) && id > 0 ? id : 0;
}

/**
 * Replace: pick a file (or open one by ?id=), upload the new version, choose how links behave.
 */
export default function ReplacePage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const id = idFromParams(searchParams);
    const picked = useRef(new Map<number, MediaItem>());
    const [target, setTarget] = useState<ReplaceTarget | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    /** Bumped after a replacement so the card shows the new file (and skips the browser cache). */
    const [version, setVersion] = useState(0);

    const setId = (next: number) => {
        const params = new URLSearchParams(searchParams.toString());
        if (next) params.set("id", String(next));
        else params.delete("id");
        params.set("path", "tabs_main>tab_replace");
        params.delete("spotlight");
        setSearchParams(params);
    };

    const load = useCallback(async () => {
        if (!id) {
            setTarget(null);
            setError("");
            return;
        }
        setLoading(true);
        setError("");
        const item = picked.current.get(id);
        const adminUrl = getServerVariable()?.admin_url ?? "";
        const base: ReplaceTarget | null = item
            ? {
                id,
                title: item.title,
                file: item.file,
                mime: item.mime,
                bytes: item.bytes,
                thumb: item.thumb,
                url: item.url,
                edit_url: item.edit_url,
                locked: item.locked,
            }
            : null;
        if (base) setTarget(base);
        try {
            const core = await api.coreMedia(id);
            const details = core.media_details ?? {};
            const sizes = details.sizes ?? {};
            const thumb = sizes.medium?.source_url || sizes.thumbnail?.source_url || (core.mime_type?.startsWith("image/") ? core.source_url : "");
            const file = (details.file || core.source_url || "").split("/").pop() || `File #${id}`;
            setTarget({
                id,
                title: core.title?.raw ?? core.title?.rendered ?? base?.title ?? "",
                file: version > 0 ? file : (base?.file ?? file),
                mime: core.mime_type || base?.mime || "",
                bytes: details.filesize ?? base?.bytes ?? 0,
                thumb: thumb || base?.thumb || "",
                url: core.source_url || base?.url || "",
                edit_url: base?.edit_url || `${adminUrl}post.php?post=${id}&action=edit`,
                width: details.width,
                height: details.height,
                locked: base?.locked,
            });
        } catch (e: any) {
            if (!base) {
                setTarget(null);
                setError(e?.response?.status === 404 ? `There's no file with ID ${id}. It may have been deleted.` : shortErrorMessage(e));
            }
        } finally {
            setLoading(false);
        }
    }, [id, version]);

    useEffect(() => {
        void load();
    }, [load]);

    if (!id) {
        return (
            <Container maxWidth={false} disableGutters>
                <SectionWrap id="pick_file" name="Pick a File to Replace" description="Search your Media Library and choose the image or file you want to swap for a new version.">
                    <MediaPicker
                        onPick={(item) => {
                            picked.current.set(item.id, item);
                            setVersion(0);
                            setId(item.id);
                        }}
                    />
                </SectionWrap>
            </Container>
        );
    }

    return (
        <Container maxWidth={false} disableGutters>
            <Button startIcon={<ArrowBackIcon />} onClick={() => setId(0)} sx={{ mb: 2 }}>
                Choose another file
            </Button>

            {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>
            )}
            {loading && !target && (
                <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
                    <CircularProgress size={28} />
                </Box>
            )}

            {target && (
                <SectionWrap id="replace_file" name="Replace a File" description="Upload a new version of a file. Keep the same URL, or use the new file's name and update links everywhere.">
                    <Grid container spacing={3}>
                        <Grid size={{ xs: 12, md: 5, lg: 4 }}>
                            <CurrentFileCard target={target} version={version} />
                        </Grid>
                        <Grid size={{ xs: 12, md: 7, lg: 8 }}>
                            <ReplacePanel key={target.id} target={target} onReplaced={() => setVersion((v) => v + 1)} />
                        </Grid>
                    </Grid>
                </SectionWrap>
            )}
        </Container>
    );
}
