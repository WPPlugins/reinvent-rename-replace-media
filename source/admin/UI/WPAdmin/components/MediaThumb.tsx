import AudioFileOutlinedIcon from "@mui/icons-material/AudioFileOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import VideoFileOutlinedIcon from "@mui/icons-material/VideoFileOutlined";
import { Box } from "@mui/material";
import { useState } from "react";

/**
 * Icon for a file type without a preview.
 */
export function MimeIcon({ mime, fontSize = "medium" }: { mime: string; fontSize?: "small" | "medium" | "large" }) {
    const Icon = mime.startsWith("image/")
        ? ImageOutlinedIcon
        : mime.startsWith("video/")
            ? VideoFileOutlinedIcon
            : mime.startsWith("audio/")
                ? AudioFileOutlinedIcon
                : mime === "application/pdf"
                    ? PictureAsPdfOutlinedIcon
                    : mime.startsWith("application/") || mime.startsWith("text/")
                        ? DescriptionOutlinedIcon
                        : InsertDriveFileOutlinedIcon;
    return <Icon fontSize={fontSize} />;
}

/**
 * Square thumbnail, or an icon for files without a preview (or a broken one).
 */
export default function MediaThumb({ src, mime, size = 56 }: { src?: string; mime: string; size?: number }) {
    const [failed, setFailed] = useState(false);
    return (
        <Box
            sx={{
                width: size,
                height: size,
                borderRadius: "6px",
                flexShrink: 0,
                display: "grid",
                placeItems: "center",
                backgroundColor: "action.hover",
                color: "text.secondary",
                overflow: "hidden",
            }}
        >
            {src && !failed ? (
                <Box
                    component="img"
                    src={src}
                    alt=""
                    loading="lazy"
                    onError={() => setFailed(true)}
                    sx={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
            ) : (
                <MimeIcon mime={mime} fontSize={size >= 96 ? "large" : "medium"} />
            )}
        </Box>
    );
}
