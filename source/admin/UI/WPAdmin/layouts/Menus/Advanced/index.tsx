import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { Alert, Button, Container, Grid } from "@mui/material";
import { useSnackbar } from "notistack";
import { api } from "@/api/client";
import useJob from "@/hooks/JobContext";
import { shortErrorMessage } from "@/hooks/utils";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import CardTitle from "@/UI/WPAdmin/components/CardTitle";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";
import SupportPage from "../SupportPage";
import BackupRestoreSection from "./BackupRestoreSection";
import ErrorLog from "./ErrorLog";
import PrivacySection from "./PrivacySection";

/**
 * Error log, backups, privacy, support and data reset.
 */
export default function AdvancedPage() {
    return (
        <Container maxWidth={false} disableGutters>
            <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                    <PrivacySection />
                    <SectionWrap id="support" name="Support" description="Get help with a file that won't rename or a link that broke, or request a feature.">
                        <CardSection>
                            <CardTitle title="Support" />
                            <SupportPage />
                        </CardSection>
                    </SectionWrap>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                    <BackupRestoreSection />
                    <ResetSection />
                </Grid>
            </Grid>
            <ErrorLog />
        </Container>
    );
}

/**
 * Clear history, undo data and redirects. Files keep their current names.
 */
function ResetSection() {
    const { enqueueSnackbar } = useSnackbar();
    const { refresh, bumpResults } = useJob();
    const reset = async () => {
        if (
            !confirm(
                "Clear the history? Your files keep their current names and links stay as they are now, but you can no longer undo past changes, and old file URLs stop redirecting.",
            )
        )
            return;
        try {
            await api.reset();
            enqueueSnackbar("History cleared", { variant: "success" });
            bumpResults();
            await refresh();
        } catch (e: any) {
            enqueueSnackbar(shortErrorMessage(e), { variant: "error" });
        }
    };
    return (
        <SectionWrap id="reset_data" name="Clear History" description="Delete the history of renames and replacements, their undo data and the redirects from old file URLs. Files stay renamed.">
            <CardSection>
                <CardTitle
                    title="Clear History"
                    description="Removes the list of past renames and replacements, the copies kept for undo, and the redirects from old file URLs. Your files keep their current names, and links on your site stay as they are now."
                />
                <Alert severity="warning" sx={{ mb: 2 }}>
                    After clearing, old links that point to a previous file name (for example in emails or on other sites) stop working.
                </Alert>
                <Button variant="outlined" color="warning" startIcon={<RestartAltIcon />} onClick={() => void reset()}>
                    Clear history
                </Button>
            </CardSection>
        </SectionWrap>
    );
}
