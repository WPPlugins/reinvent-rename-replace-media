import RefreshIcon from "@mui/icons-material/Refresh";
import { Alert, Box, Button, CircularProgress, Typography } from "@mui/material";
import { useSnackbar } from "notistack";
import { AdminExperienceProvider } from "@/hooks/AdminExperienceContext";
import type { APIReport } from "@/hooks/PluginContext";
import { PluginProvider } from "@/hooks/PluginContext";
import { JobProvider } from "@/hooks/JobContext";
import usePlugin from "@/hooks/usePlugin";
import useAssistantTools from "./assistant/useAssistantTools";
import PrivacyNotice from "./components/PrivacyNotice";
import Header from "./layouts/Header";
import MainTabs from "./layouts/MainTabs";

/**
 * Providers plus global notifications.
 */
export default function App() {
  const { enqueueSnackbar } = useSnackbar();

  const onReport = (report: APIReport) => {
    if (report.variant !== "info") {
      enqueueSnackbar(report.message, { variant: report.variant });
    }
  };

  return (
    <PluginProvider onReport={onReport}>
      <AdminExperienceProvider>
        <JobProvider>
          <AdminRoot />
        </JobProvider>
      </AdminExperienceProvider>
    </PluginProvider>
  );
}

/**
 * Loading state, then the header and tabs.
 */
function AdminRoot() {
  const { initialized, authenticated, report } = usePlugin();
  // While this page is open the Reinvent WP Assistant can read and change its settings (with the admin's approval).
  useAssistantTools(initialized && authenticated);

  if (!initialized) {
    return (
      <Box aria-busy sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1.5, minHeight: "60vh" }}>
        <CircularProgress size={24} />
        <Typography role="status">Loading Rename & Replace Media…</Typography>
      </Box>
    );
  }

  return (
    // Centred like the TTS admin, so wide monitors don't leave an empty right side.
    <Box component="main" sx={{ py: 2, pr: { xs: 1, sm: 2 } }}>
      <Box sx={{ width: "100%", maxWidth: 1600, mx: "auto" }}>
        <Header />
        {report && (
          <Alert severity={report.variant} sx={{ mb: 2 }}>
            {report.message}
          </Alert>
        )}
        {authenticated ? (
          <MainTabs />
        ) : (
          <Button variant="contained" startIcon={<RefreshIcon />} onClick={() => window.location.reload()}>
            Refresh page
          </Button>
        )}
        <PrivacyNotice />
      </Box>
    </Box>
  );
}
