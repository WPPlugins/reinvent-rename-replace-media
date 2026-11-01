import { endpoints } from "@/endpoints";
import { FEEDBACK_LINK, PLUGIN_NAME } from "@/constants_pure";
import { axiosWpAdmin } from "@/lib/axios";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import CardTitle from "@/UI/WPAdmin/components/CardTitle";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";
import BugReportIcon from "@mui/icons-material/BugReport";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
    Box,
    Button,
    Card,
    CardContent,
    CircularProgress,
    Grid,
    Link,
    Paper,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TablePagination,
    TableRow,
    Tabs,
    Typography,
} from "@mui/material";
import React, { useEffect, useMemo, useState } from "react";

import { useSnackbar } from "notistack";
import type { ErrorLogItem } from "./ErrorLogRow";
import ErrorLogRow, { getSourceFromPlugin } from "./ErrorLogRow";
import SearchTextField from "@/UI/WPAdmin/components/SearchTextField";
import IconButtonTooltip from "@/UI/WPAdmin/components/IconButtonTooltip";
import SearchIcon from "@mui/icons-material/Search";
import { openSettingsSearch } from "@/UI/WPAdmin/components/search/SettingsSearch";

const FILTER_MAP = {
    Public: "Error that your users face",
    Admin: "Error that happen in this plugin setting page",
    All: "All error both admin and public side",
};

type FilterType = "All" | "Admin" | "Public";
type ViewType = "Summary" | "Table";

interface ErrorLogSummaryItem {
    count: number;
    latestLog: ErrorLogItem;
    messagePattern: string;
    normalizedMessage: string;
    plugins: string[];
}

function normalizeMessageForGrouping(message = "") {
    return message
        .toLowerCase()
        .replace(/\d+(\.\d+)?/g, "")
        .replace(/[^a-z\s]+/gi, " ")
        .replace(/\s+/g, " ")
        .trim() || "empty message";
}

function formatMessagePattern(message = "") {
    return message
        .replace(/\d+(\.\d+)?/g, "{number}")
        .replace(/\s+/g, " ")
        .trim() || "Empty message";
}

function uniqueValues<T>(values: T[]) {
    return Array.from(
        new Set(values.filter((value) => value !== null && value !== undefined)),
    );
}

const ErrorLog: React.FC = () => {
    const [logs, setLogs] = useState<ErrorLogItem[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [search, setSearch] = useState<string>("");
    const [sourceFilter, setSourceFilter] = useState<FilterType>("Public");
    const [view, setView] = useState<ViewType>("Summary");
    const [page, setPage] = useState<number>(0);
    const [rowsPerPage, setRowsPerPage] = useState<number>(10);
    const { enqueueSnackbar } = useSnackbar();

    const fetchLogs = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await axiosWpAdmin.get(endpoints.selfHost.errorReport);
            setLogs(res.data?.data || res.data || []);
        } catch (err: any) {
            setError(err.message || "Failed to fetch error logs");
        } finally {
            setLoading(false);
        }
    };

    const cleanLogs = async () => {
        if (
            confirm(
                "Clear the whole Rename & Replace Media error log?"
            )
        ) {
            setLoading(true);
            setError("");
            try {
                const res = await axiosWpAdmin.post(endpoints.selfHost.cleanErrorReport, {});

                if (res.data?.status || res.data?.success) {
                    await fetchLogs();

                    enqueueSnackbar("Success", {
                        variant: "success",
                    });
                }
            } catch (err: any) {
                setError(err.message || "Failed to fetch error logs");
            } finally {
                setLoading(false);
            }
        }
    };

    useEffect(() => {
        fetchLogs();
    }, []);

    // Filter logs based on search and source
    const filteredLogs = logs.filter((log) => {
        const matchesSearch =
            (log.message ?? "").toLowerCase().includes(search.toLowerCase()) ||
            (log.plugin ?? "").toLowerCase().includes(search.toLowerCase()) ||
            (log.status ?? "")
                .toString()
                .toLowerCase()
                .includes(search.toLowerCase());

        const source = getSourceFromPlugin(log.plugin);
        const matchesSource = sourceFilter === "All" || source === sourceFilter;

        return matchesSearch && matchesSource;
    });

    const summaryLogs = useMemo<ErrorLogSummaryItem[]>(() => {
        const grouped = new Map<string, ErrorLogItem[]>();

        filteredLogs.forEach((log) => {
            const key = normalizeMessageForGrouping(log.message);
            grouped.set(key, [...(grouped.get(key) ?? []), log]);
        });

        return Array.from(grouped.entries())
            .map(([normalizedMessage, items]) => {
                const sortedItems = [...items].sort(
                    (a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0),
                );
                const latestLog = sortedItems[0];

                return {
                    count: items.length,
                    latestLog,
                    messagePattern: formatMessagePattern(latestLog.message),
                    normalizedMessage,
                    plugins: uniqueValues(items.map((item) => item.plugin)),
                };
            })
            .sort(
                (a, b) =>
                    b.count - a.count ||
                    (b.latestLog.timestamp ?? 0) - (a.latestLog.timestamp ?? 0),
            );
    }, [filteredLogs]);

    // Total count of filtered errors
    const totalFilteredErrors = filteredLogs.length;
    const totalSummaryErrors = summaryLogs.length;

    const handleChangePage = (_: unknown, newPage: number) => setPage(newPage);

    const handleChangeRowsPerPage = (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    const handleChange = (event: React.SyntheticEvent, newValue: string) => {
        setSourceFilter(newValue as FilterType);
        setPage(0);
    };

    const handleViewChange = (event: React.SyntheticEvent, newValue: string) => {
        setView(newValue as ViewType);
        setPage(0);
    };

    const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(event.target.value);
        setPage(0);
    };

    return (
        <SectionWrap
            id="error_log"
            name="Error Log"
            description="Errors from jobs, the admin page and the server, to help you or our support fix problems."
        >
            <CardSection
                sx={{
                    minHeight: "80vh",
                }}
            >
                <CardTitle
                    title="Error Log"
                    description={
                        <>
                            This page lists all errors captured from our plugin system,
                            including issues detected via HTTP requests and{" "}
                            <code>console.error</code> logs.
                            <br />
                            <br />
                            Review these logs to identify potential problems with your plugin
                            settings or your website configuration.
                            <br />
                            If you need help troubleshooting, you can contact our support
                            team.
                            <br />
                            <br />
                            If you believe the issue is caused by our plugin system, please
                            fill out a bug report form so we can investigate:
                            <br />
                            <br />
                            <Button
                                component={Link}
                                target="_blank"
                                href={FEEDBACK_LINK}
                                variant="outlined"
                                size="small"
                                startIcon={<BugReportIcon />}
                            >
                                Report a Bug
                            </Button>

                        </>
                    }
                />

                <Grid container spacing={2}>
                    <Grid size={10}>
                        <Box
                            sx={{
                                backgroundColor: "white",
                                borderBottom: 1,
                                borderColor: "divider",
                                mb: 2,
                            }}
                        >
                            <Tabs
                                textColor="inherit"
                                indicatorColor="secondary"
                                value={sourceFilter}
                                onChange={handleChange}
                                aria-label="basic tabs example"
                            >
                                <Tab value="Public" label="Public" />
                                <Tab value="Admin" label="Admin" />
                                <Tab value="All" label="All" />
                            </Tabs>
                        </Box>
                    </Grid>

                    <Grid size={2} container justifyContent="flex-end">
                        <div>
                            <Button onClick={cleanLogs} color="error" variant="outlined">
                                Clean all logs
                            </Button>
                        </div>
                    </Grid>
                </Grid>

                <Typography
                    sx={{ mb: 3 }}
                    variant="body1"
                    color="textSecondary"
                    gutterBottom
                >
                    {FILTER_MAP[sourceFilter]}
                </Typography>

                <Box
                    sx={{
                        backgroundColor: "white",
                        borderBottom: 1,
                        borderColor: "divider",
                        mb: 2,
                    }}
                >
                    <Tabs
                        textColor="inherit"
                        indicatorColor="secondary"
                        value={view}
                        onChange={handleViewChange}
                        aria-label="error log view"
                    >
                        <Tab value="Summary" label="Summary View" />
                        <Tab value="Table" label="Table View" />
                    </Tabs>
                </Box>

                <Typography
                    sx={{ mb: 2 }}
                    variant="body2"
                    color="textSecondary"
                >
                    {view === "Summary"
                        ? "Summary View groups repeated errors by message pattern, so changing numbers or symbols do not hide that they are the same issue."
                        : "Table View shows every raw log entry exactly as it was captured."}
                </Typography>

                {/* Top bar */}
                <Box
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    mb={2}
                >
                    <Box display="flex" gap={2} alignItems="center">
                        <Typography variant="body1" gutterBottom>
                            Last 3 Months - Total: {totalFilteredErrors}
                            {view === "Summary" && ` (${totalSummaryErrors} grouped)`}
                        </Typography>
                    </Box>

                    <Box display="flex" gap={2} alignItems="center">
                        {/* Search */}
                        <SearchTextField
                            label="Search logs..."
                            placeholder="Search message, plugin, or status"
                            value={search}
                            fullWidth
                            onChange={handleSearchChange}
                        />

                        {/* Refresh */}
                        <IconButtonTooltip tooltipTitle="Refresh Logs" onClick={fetchLogs}>
                            {loading ? <CircularProgress size={20} /> : <RefreshIcon />}
                        </IconButtonTooltip>
                    </Box>
                </Box>

                {/* Main content */}
                {loading ? (
                    <Box display="flex" justifyContent="center" p={4}>
                        <CircularProgress />
                    </Box>
                ) : error ? (
                    <Typography color="error">{error}</Typography>
                ) : view === "Summary" ? (
                    summaryLogs.length === 0 ? (
                        <Paper sx={{ p: 3 }}>
                            <Typography color="textSecondary">
                                No grouped errors found for this filter.
                            </Typography>
                        </Paper>
                    ) : (
                        <Grid container spacing={2}>
                            {summaryLogs.map((summary) => (
                                <Grid
                                    key={summary.normalizedMessage}
                                    size={{ xs: 12, md: 4 }}
                                >
                                    <Card
                                        variant="outlined"
                                        sx={{
                                            height: "100%",
                                            borderColor: "rgba(3, 169, 244, 0.22)",
                                            boxShadow: "0 10px 28px rgba(15, 23, 42, 0.05)",
                                        }}
                                    >
                                        <CardContent>
                                            <Box
                                                sx={{
                                                    display: "grid",
                                                    gap: 1.5,
                                                }}
                                            >
                                                <Box>
                                                    <Typography
                                                        variant="body1"
                                                        gutterBottom
                                                    >
                                                        {summary.messagePattern}
                                                    </Typography>
                                                </Box>

                                                <Box
                                                    sx={{
                                                        display: "grid",
                                                        gridTemplateColumns:
                                                            "repeat(auto-fit, minmax(160px, 1fr))",
                                                        gap: 1.5,
                                                    }}
                                                >
                                                    <Box>
                                                        <Typography
                                                            variant="caption"
                                                            color="textSecondary"
                                                            sx={{
                                                                display: "block",
                                                                mb: 0.5,
                                                                textTransform: "uppercase",
                                                                letterSpacing: 0.6,
                                                            }}
                                                        >
                                                            Count
                                                        </Typography>
                                                        <Typography
                                                            variant="h6"
                                                            sx={{ fontWeight: 700 }}
                                                        >
                                                            {summary.count}
                                                        </Typography>
                                                    </Box>

                                                    <Box>
                                                        <Typography
                                                            variant="caption"
                                                            color="textSecondary"
                                                            sx={{
                                                                display: "block",
                                                                mb: 0.5,
                                                                textTransform: "uppercase",
                                                                letterSpacing: 0.6,
                                                            }}
                                                        >
                                                            Plugin
                                                        </Typography>
                                                        <Typography variant="body2">
                                                            {summary.plugins
                                                                .map((plugin) =>
                                                                    (plugin ?? "-").replace(
                                                                        PLUGIN_NAME,
                                                                        "",
                                                                    ),
                                                                )
                                                                .join(", ")}
                                                        </Typography>
                                                    </Box>
                                                </Box>

                                                <Box>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        startIcon={<SearchIcon />}
                                                        onClick={() =>
                                                            openSettingsSearch(
                                                                summary.messagePattern,
                                                            )
                                                        }
                                                    >
                                                        Ask Our AI
                                                    </Button>
                                                </Box>
                                            </Box>
                                        </CardContent>
                                    </Card>
                                </Grid>
                            ))}
                        </Grid>
                    )
                ) : (
                    <Paper>
                        <TableContainer>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Timestamp</TableCell>
                                        <TableCell>Plugin</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>Message</TableCell>
                                        <TableCell>Location</TableCell>
                                        <TableCell align="right">Actions</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {filteredLogs
                                        .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                        .map((log, idx) => (
                                            <ErrorLogRow key={idx} log={log} />
                                        ))}
                                </TableBody>
                            </Table>
                        </TableContainer>

                        {/* Pagination */}
                        <TablePagination
                            component="div"
                            count={filteredLogs.length}
                            page={page}
                            onPageChange={handleChangePage}
                            rowsPerPage={rowsPerPage}
                            onRowsPerPageChange={handleChangeRowsPerPage}
                            rowsPerPageOptions={[5, 10, 20, 50]}
                        />
                    </Paper>
                )}
            </CardSection>
        </SectionWrap>
    );
};

export default ErrorLog;
