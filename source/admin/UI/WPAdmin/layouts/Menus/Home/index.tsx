import AltRouteIcon from "@mui/icons-material/AltRoute";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import DriveFileRenameOutlineOutlinedIcon from "@mui/icons-material/DriveFileRenameOutlineOutlined";
import FindReplaceOutlinedIcon from "@mui/icons-material/FindReplaceOutlined";
import HistoryIcon from "@mui/icons-material/History";
import ImageSearchOutlinedIcon from "@mui/icons-material/ImageSearchOutlined";
import LinkIcon from "@mui/icons-material/Link";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import UndoIcon from "@mui/icons-material/Undo";
import { Alert, Box, Button, Chip, CircularProgress, Container, Link, Typography } from "@mui/material";
import { useState, type ReactNode } from "react";
import { UPLOAD_NAMING_LABEL, formatNumber, plural, timeAgo } from "@/helper/format";
import useGoTo from "@/hooks/useGoTo";
import useJob from "@/hooks/JobContext";
import usePlugin from "@/hooks/usePlugin";
import useUndo from "@/hooks/useUndo";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import JobProgressCard, { LastJobResult } from "@/UI/WPAdmin/components/JobProgressCard";
import LinkLocal from "@/UI/WPAdmin/components/LinkLocal";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";

/**
 * Home: how many names could be better, and the state of history, redirects and upload naming.
 */
export default function HomePage() {
    const { status, error } = useJob();
    const { pluginConfig } = usePlugin();
    const goTo = useGoTo();

    if (!status) {
        return (
            <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                {error ? <Alert severity="error">{error}</Alert> : <CircularProgress size={28} />}
            </Box>
        );
    }

    return (
        <Container maxWidth={false} disableGutters>
            {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>
            )}

            <LastJobResult onHistory={() => goTo("tabs_main>tab_history")} />
            <JobProgressCard />

            {pluginConfig.has_onboard ? <Overview /> : <Welcome />}

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", xl: "repeat(4, 1fr)" }, gap: 3, mt: 3 }}>
                <HistoryCard />
                <RedirectsCard />
                <UploadNamingCard />
                <LockedCard />
            </Box>
        </Container>
    );
}

/**
 * First visit: explain in three points and offer one button.
 */
function Welcome() {
    const { status } = useJob();
    const { savePluginConfig } = usePlugin();
    const goTo = useGoTo();
    const [saving, setSaving] = useState(false);
    const files = status?.library.files ?? 0;

    const points: Array<[ReactNode, string, string]> = [
        [
            <ImageSearchOutlinedIcon key="a" color="primary" />,
            "Finds names that don't help",
            "Camera names like IMG_1234, screenshots, WhatsApp images and random letters. Each one gets a suggested name from its title, ALT text or post.",
        ],
        [
            <LinkIcon key="b" color="primary" />,
            "Nothing breaks",
            "Every size of the file is renamed, and every link on your site is updated, including page builders. Old links redirect to the new name.",
        ],
        [
            <UndoIcon key="c" color="primary" />,
            "Undo anything",
            "Every rename and replacement is kept in History, so you can put the old name or file back in one click.",
        ],
    ];

    const start = async () => {
        setSaving(true);
        await savePluginConfig(["has_onboard"], { has_onboard: true });
        setSaving(false);
        goTo("tabs_main>tab_rename", { filter: "needs_name" });
    };

    return (
        <SectionWrap id="find_bad_names" name="Find Bad File Names" description="Find files with names that don't help SEO, like IMG_1234 or screenshots, and get suggested names.">
            <CardSection sx={{ p: { xs: 3, md: 5 }, textAlign: "center" }}>
                <Typography variant="h4" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
                    Give your files names Google understands
                </Typography>
                <Typography color="text.secondary" sx={{ mb: 4 }}>
                    Your Media Library has {plural(files, "file")}
                    {status && status.library.needs_name > 0 ? `, and ${formatNumber(status.library.needs_name)} of them could use a better name` : ""}.
                    Nothing changes until you click Rename.
                </Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: 3, mb: 4, textAlign: "left" }}>
                    {points.map(([icon, title, text]) => (
                        <Box key={title} sx={{ display: "flex", gap: 1.5 }}>
                            {icon}
                            <Box>
                                <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {text}
                                </Typography>
                            </Box>
                        </Box>
                    ))}
                </Box>
                <Button
                    size="large"
                    variant="contained"
                    onClick={() => void start()}
                    disabled={saving}
                    startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <ImageSearchOutlinedIcon />}
                    sx={{ px: 4, py: 1.5, fontSize: "1.05rem" }}
                >
                    Find bad names
                </Button>
            </CardSection>
        </SectionWrap>
    );
}

/**
 * How many names could be better, and the next action.
 */
function Overview() {
    const { status } = useJob();
    const goTo = useGoTo();
    if (!status) return null;
    const { needs_name: needsName, files } = status.library;

    return (
        <SectionWrap id="names_overview" name="File Names Overview" description="How many files have names that don't help SEO, and where to fix them.">
            <CardSection sx={{ p: { xs: 2, md: 3 } }}>
                <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap", alignItems: "center" }}>
                    <Box sx={{ flex: "1 1 320px" }}>
                        {needsName > 0 ? (
                            <>
                                <Typography variant="h4" component="h2" sx={{ fontWeight: 700 }}>
                                    {plural(needsName, "file")} {needsName === 1 ? "has a name" : "have names"} that don't help SEO
                                </Typography>
                                <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                                    Names like IMG_1234 or Screenshot tell Google nothing about the picture. Each one has a suggested
                                    name ready; check it and click Rename.
                                </Typography>
                            </>
                        ) : (
                            <>
                                <Typography variant="h4" component="h2" sx={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 1 }}>
                                    <TaskAltIcon color="success" fontSize="large" /> All file names look good
                                </Typography>
                                <Typography color="text.secondary">
                                    {files === 0
                                        ? "Your Media Library is empty. New uploads get clean names automatically."
                                        : `None of your ${plural(files, "file")} has a camera, screenshot or random name.`}
                                </Typography>
                            </>
                        )}
                    </Box>
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                        <Button
                            variant={needsName > 0 ? "contained" : "outlined"}
                            size="large"
                            startIcon={<DriveFileRenameOutlineOutlinedIcon />}
                            onClick={() => goTo("tabs_main>tab_rename", { filter: needsName > 0 ? "needs_name" : "all" })}
                        >
                            {needsName > 0 ? "Review names" : "See all files"}
                        </Button>
                        <Button variant="outlined" size="large" startIcon={<FindReplaceOutlinedIcon />} onClick={() => goTo("tabs_main>tab_replace")}>
                            Replace a file
                        </Button>
                    </Box>
                </Box>
            </CardSection>
        </SectionWrap>
    );
}

/**
 * Card shell with an icon and a title.
 */
function HomeCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
    return (
        <CardSection sx={{ height: "100%", mb: 0, display: "flex", flexDirection: "column" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                {icon}
                <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, flex: 1 }}>
                    {title}
                </Typography>
            </Box>
            {children}
        </CardSection>
    );
}

/**
 * The last change, with Undo.
 */
function HistoryCard() {
    const { status } = useJob();
    const goTo = useGoTo();
    const { undo, busyId } = useUndo();
    const history = status?.history;
    const last = history?.last ?? null;

    return (
        <SectionWrap id="history_card" name="Last Change" description="Your last rename or replacement, with an Undo button.">
            <HomeCard icon={<HistoryIcon color="action" />} title="History">
                {!last ? (
                    <Typography variant="body2" color="text.secondary">
                        No changes yet. Every rename and replacement shows up here so you can undo it.
                    </Typography>
                ) : (
                    <>
                        <Typography variant="body2" sx={{ mb: 0.5 }}>
                            Last change: <strong>{last.action === "replace" ? "replaced" : "renamed"}</strong> {timeAgo(last.created_at)}
                            {last.undone_at && <Chip size="small" label="Undone" sx={{ ml: 1 }} />}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-all", mb: 1.5 }}>
                            {last.from} → {last.to}
                        </Typography>
                        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: "auto" }}>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={busyId === last.id ? <CircularProgress size={14} /> : <UndoIcon />}
                                disabled={!last.can_undo || !!last.undone_at || busyId !== null}
                                onClick={() => void undo(last)}
                            >
                                Undo
                            </Button>
                            <Button size="small" onClick={() => goTo("tabs_main>tab_history")}>
                                All changes ({formatNumber(history?.count ?? 0)})
                            </Button>
                        </Box>
                    </>
                )}
            </HomeCard>
        </SectionWrap>
    );
}

/**
 * Redirects from old file URLs.
 */
function RedirectsCard() {
    const { status } = useJob();
    const redirects = status?.redirects;
    const enabled = !!redirects?.enabled;
    return (
        <SectionWrap id="redirects_card" name="Old Links Redirect" description="How many old file URLs redirect to the new names, and whether redirects are on.">
            <HomeCard icon={<AltRouteIcon color="action" />} title="Redirects">
                <Box sx={{ mb: 1 }}>
                    <Chip size="small" color={enabled ? "success" : "default"} variant={enabled ? "filled" : "outlined"} label={enabled ? "On" : "Off"} />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {enabled
                        ? redirects && redirects.count > 0
                            ? `${plural(redirects.count, "old file URL")} ${redirects.count === 1 ? "sends" : "send"} visitors and Google to the new name.`
                            : "When you rename a file, its old URL keeps working and sends visitors to the new name."
                        : "Old file URLs show a “not found” page after a rename. Turn redirects on so old links keep working."}
                </Typography>
                <Box sx={{ mt: "auto" }}>
                    <LinkLocal component={Link} to="tabs_main>tab_settings>redirects" underline="always" variant="body2">
                        Redirect settings
                    </LinkLocal>
                </Box>
            </HomeCard>
        </SectionWrap>
    );
}

/**
 * What happens to the names of new uploads.
 */
function UploadNamingCard() {
    const { status } = useJob();
    const { pluginConfig } = usePlugin();
    const mode = status?.upload_naming ?? pluginConfig.upload_naming;
    const text: Record<typeof mode, string> = {
        keep: "New uploads keep the name they had on your computer.",
        clean: "New uploads get lowercase names without accents or spaces, like my-photo.jpg.",
        post_title: "New uploads are named after the post you upload them to.",
    };
    return (
        <SectionWrap id="upload_naming_card" name="Upload Naming Summary" description="How new uploads are named right now.">
            <HomeCard icon={<CloudUploadOutlinedIcon color="action" />} title="Upload naming">
                <Box sx={{ mb: 1 }}>
                    <Chip size="small" color={mode === "keep" ? "default" : "primary"} variant={mode === "keep" ? "outlined" : "filled"} label={UPLOAD_NAMING_LABEL[mode]} />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {text[mode]}
                </Typography>
                <Box sx={{ mt: "auto" }}>
                    <LinkLocal component={Link} to="tabs_main>tab_settings>upload_naming" underline="always" variant="body2">
                        Upload settings
                    </LinkLocal>
                </Box>
            </HomeCard>
        </SectionWrap>
    );
}

/**
 * Files that bulk renames never touch.
 */
function LockedCard() {
    const { status } = useJob();
    const goTo = useGoTo();
    const locked = status?.library.locked ?? 0;
    return (
        <SectionWrap id="locked_card" name="Locked Files" description="Files you locked so a rename never changes them.">
            <HomeCard icon={<LockOutlinedIcon color="action" />} title="Locked">
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {locked > 0
                        ? `${plural(locked, "file")} ${locked === 1 ? "is" : "are"} locked. Renames never touch ${locked === 1 ? "it" : "them"}.`
                        : "No files are locked. Lock a file in Rename to keep its name exactly as it is."}
                </Typography>
                {locked > 0 && (
                    <Box sx={{ mt: "auto" }}>
                        <Button size="small" variant="outlined" onClick={() => goTo("tabs_main>tab_rename", { filter: "locked" })}>
                            See locked files
                        </Button>
                    </Box>
                )}
            </HomeCard>
        </SectionWrap>
    );
}
