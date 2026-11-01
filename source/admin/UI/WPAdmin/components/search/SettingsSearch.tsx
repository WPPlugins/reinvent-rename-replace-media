import { axiosReinventPublic } from "@lib/axios";
import { delayExecution, devLog } from "@lib/log";
import SearchIcon from "@mui/icons-material/Search";
import {
    Box,
    Chip,
    Divider,
    IconButton,
    Link,
    List,
    ListItem,
    ListItemButton,
    ListItemText,
    Typography,
} from "@mui/material";
import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { PLUGIN_PREFIX, PLUGIN_VERSION } from "@constants";
import { endpoints } from "../../../../endpoints";
import ButtonDialog from "../ButtonDialog";

import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import IconButtonTooltip from "../IconButtonTooltip";
import LinkLocal from "../LinkLocal";
import SearchTextField from "../SearchTextField";
import { localSearch } from "./localSearch";

interface SettingItem {
    id: string;
    name: string;
    description: string;
    path: string[];
}

interface TreeNode extends SettingItem {
    children: TreeNode[];
}

interface SearchApiResponse {
    results?: SettingItem[];
    suggestion?: string;
}

export const OPEN_SETTINGS_SEARCH_EVENT = "rwprm-open-settings-search";

const SEARCH_SUGGESTIONS = [
    "Rename images for SEO",
    "Replace an image",
    "Undo a rename",
    "Keep old links working",
    "Clean names on upload",
    "Rename many files at once",
];

export function openSettingsSearch(query: string) {
    window.dispatchEvent(
        new CustomEvent(OPEN_SETTINGS_SEARCH_EVENT, {
            detail: { query },
        }),
    );
}

export const SettingsSearch: React.FC = () => {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<SettingItem[]>([]);
    const [suggestion, setSuggestion] = useState("");
    const [loading, setLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [offline, setOffline] = useState(false);
    const openDialogRef = useRef<(() => void) | null>(null);

    const buildTree = (flatList: SettingItem[]): TreeNode[] => {
        const nodeMap: Record<string, TreeNode> = {};
        const roots: TreeNode[] = [];

        // Create node map
        for (const item of flatList) {
            const key = item.path.join(">");
            nodeMap[key] = { ...item, children: [] };
        }

        // Attach children or promote to root if parent missing
        for (const node of Object.values(nodeMap)) {
            if (node.path.length === 1) {
                // Top-level node
                roots.push(node);
            } else {
                const parentKey = node.path.slice(0, -1).join(">");
                const parent = nodeMap[parentKey];
                if (parent) {
                    parent.children.push(node);
                } else {
                    // Parent missing, treat as root
                    roots.push(node);
                }
            }
        }

        return roots;
    };

    const filteredTree = useMemo(() => buildTree(results), [results]);

    const getSearchResults = async (queryText: string) => {
        if (!queryText.trim()) {
            setResults([]);
            setSuggestion("");
            setHasSearched(false);
            return;
        }
        // Instant keyword results; the AI results replace them when they arrive.
        const local = localSearch(queryText);
        setResults(local);
        setOffline(false);
        setLoading(true);
        setHasSearched(false);
        try {
            const response = await axiosReinventPublic.post(
                endpoints.reinvent.search,
                {
                    query: queryText,
                    plugin: PLUGIN_PREFIX,
                    version: PLUGIN_VERSION,
                },
            );
            devLog.log("Search response:", response.data);
            const data = response.data as SearchApiResponse;
            setResults(data.results && data.results.length > 0 ? data.results : local);
            setSuggestion(data.suggestion || "");
        } catch (error) {
            devLog.warn("AI search unavailable, using keyword search", error);
            setResults(local);
            setSuggestion("");
            setOffline(true);
        } finally {
            setLoading(false);
            setHasSearched(true);
        }
    };

    // Debounce effect for server search
    useEffect(() => {
        if (!query.trim()) {
            setResults([]);
            setSuggestion("");
            setHasSearched(false);
            return;
        }

        delayExecution(
            () => {
                void getSearchResults(query);
            },
            800,
            "search-settings",
        );

        // return () => { clearTimeout(timeout) };
    }, [query]);

    useEffect(() => {
        const handleOpenSearch = (event: Event) => {
            const { query: nextQuery = "" } =
                (event as CustomEvent<{ query?: string }>).detail ?? {};

            setQuery(nextQuery);
            setResults([]);
            setSuggestion("");
            setHasSearched(false);
            openDialogRef.current?.();
        };

        window.addEventListener(OPEN_SETTINGS_SEARCH_EVENT, handleOpenSearch);

        return () => {
            window.removeEventListener(OPEN_SETTINGS_SEARCH_EVENT, handleOpenSearch);
        };
    }, []);

    const closeAfterSelection = (handleClose: () => void) => {
        handleClose();
        setQuery("");
        setSuggestion("");
        setHasSearched(false);
    };

    const selectSearchSuggestion = (nextQuery: string) => {
        setQuery(nextQuery);
        setResults([]);
        setSuggestion("");
        setHasSearched(false);
    };

    const renderTree = (
        nodes: TreeNode[],
        depth: number,
        handleClose: () => void,
    ): React.ReactNode =>
        nodes.map((node) => (
            <React.Fragment key={node.id}>
                <ListItem disablePadding>
                    <LinkLocal
                        component={ListItemButton}
                        to={node.path.join(">")}
                        onNavigate={() => closeAfterSelection(handleClose)}
                        sx={{ pl: 2 + depth * 2 }}
                    >
                        <ListItemText
                            primary={
                                <Box
                                    sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 1,
                                    }}
                                >
                                    <Typography
                                        variant="body1"
                                        color="info"
                                        gutterBottom
                                    >
                                        {node.name}
                                    </Typography>
                                </Box>
                            }
                            secondary={
                                node.description && (
                                    <Typography
                                        variant="body2"
                                        color="text.secondary"
                                        component="span"
                                    >
                                        {node.description}
                                    </Typography>
                                )
                            }
                        />
                    </LinkLocal>
                </ListItem>
                {node.children.length > 0 &&
                    renderTree(node.children, depth + 1, handleClose)}
            </React.Fragment>
        ));

    return (
        <ButtonDialog
            title={
                <>
                    Search everything{" "}
                    <IconButtonTooltip
                        color="primary"
                        tooltipTitle="AI search for every setting"
                    >
                        <AutoAwesomeIcon />
                    </IconButtonTooltip>
                </>
            }
            customButton={(handleOpen) => {
                openDialogRef.current = handleOpen;

                return (
                    <IconButton
                        color="warning"
                        aria-label="Search settings"
                        sx={{
                            mx: 1,
                            width: 44,
                            height: 44,
                            backgroundColor: "transparent",
                            transition: "color 160ms ease, background-color 160ms ease",
                            "&:hover": {
                                color: "warning.dark",
                                backgroundColor: "action.hover",
                            },
                        }}
                        size="small"
                        onClick={handleOpen}
                        title="Search setting"
                    >
                        <SearchIcon />
                    </IconButton>
                );
            }}
        >
            {(handleClose) => (
                <>
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                        Describe what you want to do in your own words. We'll take you to the
                        right setting.
                    </Typography>

                    <SearchTextField
                        autoFocus
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setResults([]);
                            setSuggestion("");
                            setHasSearched(false);
                        }}
                        loading={loading}
                        sx={{
                            mb: 1,
                        }}
                        multiline
                    />

                    {!loading &&
                        !suggestion &&
                        filteredTree.length === 0 &&
                        (!query.trim() || hasSearched) && (
                            <Box sx={{ mt: 1.5, mb: 1 }}>
                                <Typography variant="caption" color="text.secondary">
                                    {query.trim() && hasSearched
                                        ? "No results found. Try searching for:"
                                        : "Try searching for:"}
                                </Typography>

                                <Box
                                    sx={{
                                        display: "flex",
                                        flexWrap: "wrap",
                                        gap: 0.75,
                                        mt: 0.75,
                                    }}
                                >
                                    {SEARCH_SUGGESTIONS.map((item) => (
                                        <Chip
                                            key={item}
                                            label={item}
                                            onClick={() => selectSearchSuggestion(item)}
                                            size="small"
                                            variant="outlined"
                                            sx={{
                                                color: "text.secondary",
                                                cursor: "pointer",
                                                "&:hover": {
                                                    color: "text.primary",
                                                    backgroundColor: "action.hover",
                                                },
                                            }}
                                        />
                                    ))}
                                </Box>
                            </Box>
                        )}

                    <List>
                        {loading && (
                            <Typography variant="body2" color="text.secondary" align="center">
                                Searching...
                            </Typography>
                        )}

                        {!loading && suggestion && (
                            <Box
                                sx={{
                                    display: "flex",
                                    gap: 1.5,
                                    p: 2,
                                    mb: 1.5,
                                    borderRadius: 1,
                                    border: "1px solid rgba(2, 136, 209, 0.24)",
                                    backgroundColor: "rgba(227, 242, 253, 0.85)",
                                    color: "#0f3f56",
                                }}
                            >
                                <AutoAwesomeIcon color="info" sx={{ mt: 0.25 }} />
                                <Box
                                    sx={{
                                        flex: 1,
                                        "& p": {
                                            m: 0,
                                            lineHeight: 1.6,
                                        },
                                        "& p + p": {
                                            mt: 1,
                                        },
                                        "& ul, & ol": {
                                            mt: 0.75,
                                            mb: 0,
                                            pl: 2.5,
                                        },
                                        "& li": {
                                            mb: 0.5,
                                            lineHeight: 1.55,
                                        },
                                        "& strong": {
                                            fontWeight: 700,
                                        },
                                        "& code": {
                                            px: 0.5,
                                            py: 0.15,
                                            borderRadius: 0.5,
                                            backgroundColor: "rgba(2, 136, 209, 0.1)",
                                            fontSize: "0.92em",
                                        },
                                    }}
                                >
                                    <Typography variant="body2" component="div">
                                        <ReactMarkdown>{suggestion}</ReactMarkdown>
                                    </Typography>
                                </Box>
                            </Box>
                        )}

                        {query.length > 0 && !loading && filteredTree.length > 0 && (
                            <>
                                <Typography
                                    sx={{ my: 1 }}
                                    component="div"
                                    variant="body1"
                                    gutterBottom
                                >
                                    Not found?{" "}
                                    <LinkLocal
                                        to="tabs_main>tab_advanced>support"
                                        onNavigate={() => closeAfterSelection(handleClose)}
                                        component={Link}
                                        underline="always"
                                    >
                                        Ask us or report a problem
                                    </LinkLocal>
                                </Typography>
                                <Divider sx={{ my: 1 }} />
                            </>
                        )}

                        {offline && filteredTree.length > 0 && (
                            <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>
                                Showing keyword matches. AI search is unavailable right now.
                            </Typography>
                        )}
                        {renderTree(filteredTree, 0, handleClose)}
                    </List>
                </>
            )}
        </ButtonDialog>
    );
};
