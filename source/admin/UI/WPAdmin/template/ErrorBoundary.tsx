import React from "react";
import { reportClientError } from "@lib/quality";
import {
    Alert,
    Box,
    Button,
    Link,
    Typography,
    Collapse,
    IconButton,
    Tooltip,
    Paper,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { VALUE } from "@/constants_pure";

interface ErrorBoundaryProps {
    children: React.ReactNode;
    /**
     * If true, automatically show full error details.
     * Default: false (recommended). In production keep false.
     */
    showDetails?: boolean;
    /**
     * Optional label to show in the UI (plugin name/page).
     */
    contextLabel?: string;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
    componentStack?: string | null;
    detailsOpen: boolean;
}

const isDev = (() => {
    try {
        // show details automatically on localhost or when explicit prop given
        return (
            typeof window !== "undefined" &&
            (window.location.hostname === "localhost" ||
                window.location.hostname === "127.0.0.1")
        );
    } catch {
        return false;
    }
})();

/**
 * DEV_ERROR_BOUNDARY
 */
class ErrorBoundary extends React.Component<
    ErrorBoundaryProps,
    ErrorBoundaryState
> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = {
            hasError: false,
            error: null,
            componentStack: null,
            detailsOpen: !!props.showDetails || isDev,
        };
    }

    static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        // Save component stack into state so we can display it
        this.setState({
            componentStack: errorInfo?.componentStack ?? null,
        });

        // Report to your server
        void reportClientError({
            url: window.location.href,
            message: error.toString(),
            stack: error.stack ?? errorInfo.componentStack ?? "",
        });
    }

    copyDetails = async () => {
        const details = this.buildDetailsString();
        try {
            await navigator.clipboard.writeText(details);
            // optionally give user feedback
            // e.g. toast/snackbar (not included here)
        } catch {
            // fall back: create a temporary textarea and execCommand
            const ta = document.createElement("textarea");
            ta.value = details;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
        }
    };

    downloadDetails = () => {
        const details = this.buildDetailsString();
        const blob = new Blob([details], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `error-${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    buildDetailsString = (): string => {
        const { error, componentStack } = this.state;
        const lines: string[] = [];
        lines.push(`URL: ${window.location.href}`);
        lines.push(`Time: ${new Date().toISOString()}`);
        if (error) {
            lines.push(`Error: ${error.name}: ${error.message}`);
            if (error.stack) {
                lines.push("");
                lines.push("JavaScript Stack:");
                lines.push(error.stack);
            }
        }
        if (componentStack) {
            lines.push("");
            lines.push("React Component Stack:");
            lines.push(componentStack);
        }
        return lines.join("\n");
    };

    render() {
        if (this.state.hasError && this.state.error) {
            const { contextLabel } = this.props;
            const shortMessage = this.state.error.message || "Unknown error";

            const canShowDetails = !!(
                this.state.error?.stack ||
                this.state.componentStack
            );

            return (
                <Box
                    sx={{
                        maxWidth: "900px",
                        margin: "2rem auto",
                        padding: "1.25rem",
                        backgroundColor: "#fff",
                        border: "1px solid #ccd0d4",
                        borderRadius: 2,
                        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                    }}
                    role="alert"
                    aria-live="assertive"
                >
                    <Alert
                        severity="error"
                        sx={{ mb: 2 }}
                        action={
                            <Button
                                color="error"
                                variant="outlined"
                                onClick={() => window.location.reload()}
                                aria-label="Reload page"
                            >
                                Reload
                            </Button>
                        }
                    >
                        <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>
                            {contextLabel ? `${contextLabel} — ` : ""}
                            Something went wrong.
                        </Typography>
                        <Typography variant="body2" sx={{ mt: 1 }}>
                            {shortMessage}
                        </Typography>
                        <Typography variant="caption" sx={{ display: "block", mt: 1 }}>
                            You can reload the page or copy the error details for support.
                        </Typography>
                    </Alert>

                    <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                        {canShowDetails && (
                            <Button
                                startIcon={this.state.detailsOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                                onClick={() =>
                                    this.setState((s) => ({ detailsOpen: !s.detailsOpen }))
                                }
                                aria-expanded={this.state.detailsOpen}
                                aria-controls="error-details"
                                sx={{ mr: 1 }}
                                color="inherit"
                                size="small"
                            >
                                {this.state.detailsOpen ? "Hide details" : "Show details"}
                            </Button>
                        )}

                        <Tooltip title="Copy error details">
                            <IconButton onClick={this.copyDetails} size="small" aria-label="Copy error details">
                                <ContentCopyIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>

                        <Tooltip title="Download error details">
                            <IconButton onClick={this.downloadDetails} size="small" aria-label="Download error details">
                                <DownloadIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>

                        <Box sx={{ flex: 1 }} />

                        <Typography variant="body2" sx={{ ml: 1 }}>
                            <Link href={`mailto:${VALUE.email}`}>{VALUE.email}</Link>
                        </Typography>
                    </Box>

                    {canShowDetails && (
                        <Collapse in={this.state.detailsOpen}>
                            <Paper
                                id="error-details"
                                elevation={0}
                                sx={{
                                    p: 1,
                                    mt: 1,
                                    backgroundColor: "#0f1720",
                                    color: "#e6eef6",
                                    fontFamily: "monospace",
                                    fontSize: "12px",
                                    whiteSpace: "pre-wrap",
                                    overflowX: "auto",
                                }}
                            >
                                {this.buildDetailsString()}
                            </Paper>
                        </Collapse>
                    )}
                </Box>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
