import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Box, Chip, Link, Typography } from "@mui/material";
import { formatBytes } from "@/helper/format";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import MediaThumb from "@/UI/WPAdmin/components/MediaThumb";

/** The file being replaced. */
export interface ReplaceTarget {
    id: number;
    title: string;
    /** File name with extension. */
    file: string;
    mime: string;
    bytes: number;
    thumb: string;
    url: string;
    edit_url: string;
    width?: number;
    height?: number;
    locked?: boolean;
}

/** Unique per page view, so a second replacement never hits an older cached copy. */
const PAGE_VIEW = Date.now();

/**
 * Add ?v= so the browser loads the new file after a replacement that kept the URL.
 */
export function bustCache(url: string, version: number): string {
    if (!url || version === 0) return url;
    return `${url}${url.includes("?") ? "&" : "?"}v=${PAGE_VIEW}-${version}`;
}

/**
 * Thumbnail and details of the current file.
 */
export default function CurrentFileCard({ target, version }: { target: ReplaceTarget; version: number }) {
    const details = [
        target.mime ? target.mime.split("/").pop()?.toUpperCase() : "",
        target.bytes ? formatBytes(target.bytes) : "",
        target.width && target.height ? `${target.width} × ${target.height} px` : "",
    ].filter(Boolean);

    return (
        <CardSection sx={{ mb: 0 }}>
            <Typography variant="overline" color="text.secondary">
                {version > 0 ? "File now" : "Current file"}
            </Typography>
            <Box sx={{ "& > div": { width: "100%", height: 220 }, mb: 1.5, "& img": { objectFit: "contain !important" } }}>
                <MediaThumb key={version} src={bustCache(target.thumb, version)} mime={target.mime} size={220} />
            </Box>
            <Typography sx={{ fontWeight: 700, wordBreak: "break-all" }}>{target.file}</Typography>
            {target.title && (
                <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-word" }}>
                    “{target.title}”
                </Typography>
            )}
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 1 }}>
                {details.map((d) => (
                    <Chip key={d} size="small" label={d} variant="outlined" />
                ))}
                {target.locked && <Chip size="small" label="Locked" />}
            </Box>
            <Box sx={{ display: "flex", gap: 2, mt: 1.5, flexWrap: "wrap" }}>
                {target.url && (
                    <Link href={bustCache(target.url, version)} target="_blank" rel="noopener" variant="body2" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                        View file <OpenInNewIcon sx={{ fontSize: 14 }} />
                    </Link>
                )}
                {target.edit_url && (
                    <Link href={target.edit_url} target="_blank" rel="noopener" variant="body2" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                        Edit details <OpenInNewIcon sx={{ fontSize: 14 }} />
                    </Link>
                )}
            </Box>
        </CardSection>
    );
}
