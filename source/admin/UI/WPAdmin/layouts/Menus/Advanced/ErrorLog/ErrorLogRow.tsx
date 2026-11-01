import { PLUGIN_NAME } from "@/constants_pure";
import ButtonDialog from "@/UI/WPAdmin/components/ButtonDialog";
import { Box, IconButton, TableCell, TableRow, Tooltip, Typography } from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import React from "react";
import ButtonCopy from "@/UI/WPAdmin/components/ButtonCopy";
import { timeAgo } from "@/helper/format";

const pad = (n: number) => String(n).padStart(2, "0");
const formatDate = (ts: number, utc = false) => {
    const d = new Date(ts * 1000);
    const get = (local: number, u: number) => pad(utc ? u : local);
    return `${utc ? d.getUTCFullYear() : d.getFullYear()}-${get(d.getMonth() + 1, d.getUTCMonth() + 1)}-${get(d.getDate(), d.getUTCDate())} ${get(d.getHours(), d.getUTCHours())}:${get(d.getMinutes(), d.getUTCMinutes())}:${get(d.getSeconds(), d.getUTCSeconds())}`;
};

export interface ErrorLogItem {
    plugin: string;
    location: string;
    ua: string;
    message: string;
    url: string;
    method: string;
    status?: string | number;
    timestamp: number;
}

interface ErrorLogRowProps {
    log: ErrorLogItem;
}

// Helper: Determine error source based on plugin name
export const getSourceFromPlugin = (plugin: string): "Admin" | "Public" =>
    (plugin ?? "-").includes("JS Admin") ? "Admin" : "Public";

const ErrorLogRow: React.FC<ErrorLogRowProps> = ({ log }) => (
    <TableRow hover>
        {/* Timestamp with UTC and Relative tooltip */}
        <TableCell>
            <Tooltip
                title={
                    <>
                        <div>
                            UTC:{" "}
                            {formatDate(log.timestamp, true)}
                        </div>
                        <div>Relative: {timeAgo(log.timestamp)}</div>
                    </>
                }
            >
                <Typography>
                    {formatDate(log.timestamp)}
                </Typography>
            </Tooltip>

            <Typography variant="caption" color="text.secondary">
                {timeAgo(log.timestamp)}
            </Typography>
        </TableCell>

        {/* Plugin name with source description */}
        <TableCell>
            <Typography variant="body2">
                {(log.plugin ?? "-").replace(PLUGIN_NAME, "")}
            </Typography>
        </TableCell>

        {/* Status */}
        <TableCell>{log.status}</TableCell>

        {/* Message with tooltip */}
        <TableCell>
            <Tooltip title={log.message}>
                <Typography sx={{ maxWidth: 500 }}>
                    {log.message}
                </Typography>
            </Tooltip>
        </TableCell>

        {/* Location with tooltip */}
        <TableCell>
            <SmartUrlDisplay url={log.location} />
        </TableCell>

        {/* Actions */}
        <TableCell align="right">
            <ButtonDialog
                title="Show detail"
                titleLong="Error data"
                maxWidth="md"
                variant="outlined"
                customButton={(handleOpen) => (
                    <Tooltip title="Show detail">
                        <IconButton aria-label="Show error details" onClick={handleOpen}>
                            <VisibilityIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )}
            >
                {(handleClose) => (
                    <>
                        <ButtonCopy text={JSON.stringify(log, null, 2)} />
                        <Box
                            sx={{
                                overflow: "auto",
                                mt: 1,
                                mb: 2,
                                border: "1px solid #ccc",
                                borderRadius: 1,
                                maxWidth: "100%",
                                maxHeight: "100vh",
                                overflowY: "auto",
                                p: 1,
                                backgroundColor: "#f9f9f9",
                            }}
                        >
                            <pre style={{ margin: 0 }}>{JSON.stringify(log, null, 2)}</pre>
                        </Box>
                    </>
                )}
            </ButtonDialog>
        </TableCell>
    </TableRow>
);

export default ErrorLogRow;

function SmartUrlDisplay({
    url,
    maxWidth = 200,
}: {
    url: string;
    maxWidth?: number;
}) {
    let displayUrl = url;

    try {
        const parsed = new URL(url);
        const currentOrigin =
            typeof window !== "undefined" ? window.location.origin : null;

        if (currentOrigin && parsed.origin === currentOrigin) {
            // same domain → show only path + search + hash
            displayUrl = `${parsed.pathname}${parsed.search}${parsed.hash}`;
            if (displayUrl === "") displayUrl = "/"; // fallback
        }
    } catch {
        // if URL parsing fails, just show original
    }

    return (
        <Tooltip title={url}>
            <Typography noWrap sx={{ maxWidth }}>
                {displayUrl}
            </Typography>
        </Tooltip>
    );
}
