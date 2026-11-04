import { KEY_STORAGE } from "@/constants_pure";
import LinkLocal from "@/UI/WPAdmin/components/LinkLocal";
import CloseIcon from "@mui/icons-material/Close";
import PrivacyTipIcon from "@mui/icons-material/PrivacyTip";
import { Box, Button, IconButton, Paper, Typography } from "@mui/material";
import { useMemo, useState } from "react";

const AGREEMENT_KEY = KEY_STORAGE.local.privacyNoticeAgreed;
const DISMISS_KEY = KEY_STORAGE.session.privacyNoticeDismissed;

export default function PrivacyNotice() {
    const [agreed, setAgreed] = useState<boolean>(() => {
        if (typeof window === "undefined") return false;
        return localStorage.getItem(AGREEMENT_KEY) === "true";
    });
    const [dismissed, setDismissed] = useState<boolean>(() => {
        if (typeof window === "undefined") return false;
        return sessionStorage.getItem(DISMISS_KEY) === "true";
    });

    const isVisible = useMemo(() => !agreed && !dismissed, [agreed, dismissed]);

    const handleAgree = () => {
        localStorage.setItem(AGREEMENT_KEY, "true");
        setAgreed(true);
    };

    const handleDismiss = () => {
        sessionStorage.setItem(DISMISS_KEY, "true");
        setDismissed(true);
    };

    if (!isVisible) return null;

    return (
        <Paper
            elevation={8}
            sx={{
                position: "fixed",
                left: { xs: 16, md: 188 },
                bottom: 20,
                width: { xs: "calc(100vw - 32px)", sm: 360 },
                maxWidth: "calc(100vw - 32px)",
                p: 2,
                zIndex: 1400,
                borderRadius: 2,
                border: "1px solid",
                borderColor: "divider",
                backgroundColor: "background.paper",
            }}
        >
            <Box
                sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 1,
                    mb: 1,
                }}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <PrivacyTipIcon color="primary" fontSize="small" />
                    <Typography variant="subtitle2" fontWeight={700}>
                        Privacy Notice
                    </Typography>
                </Box>

                <IconButton
                    aria-label="Close privacy notice"
                    onClick={handleDismiss}
                    size="small"
                    sx={{ mt: -0.5, mr: -0.5 }}
                >
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Box>

            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Your files never leave your server. To improve the plugin and help
                debug errors you report, Reinvent WP receives your admin email, site
                address, plugin version and settings (no passwords or keys). Plugin
                errors are also reported once you click I Agree. Details are in Advanced.
            </Typography>

            <Box
                sx={{
                    display: "flex",
                    justifyContent: "flex-start",
                    gap: 1,
                    flexWrap: "wrap",
                }}
            >
                <LinkLocal
                    component={Button}
                    to="tabs_main>tab_advanced>privacy_data"
                    size="small"
                    variant="outlined"
                >
                    Review Privacy & Data
                </LinkLocal>
                <Button size="small" variant="contained" onClick={handleAgree}>
                    I Agree
                </Button>
            </Box>
        </Paper>
    );
}
