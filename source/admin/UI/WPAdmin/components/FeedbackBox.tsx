import SendRoundedIcon from "@mui/icons-material/SendRounded";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Link,
  type SxProps,
  TextField,
  Typography,
} from "@mui/material";
import axios from "axios";
import { useSnackbar } from "notistack";
import type { FormEvent } from "react";
import { useMemo, useState } from "react";

import { endpoints } from "@/endpoints";
import { getServerVariable, getWPDomain } from "@/helper/utils";
import { axiosReinventNoErrorHandling } from "@/lib/axios";

const MAX_MESSAGE_LENGTH = 2000;

interface FeedbackResponse {
  status: boolean;
  message: string;
}

interface FeedbackBoxProps {
  sx?: SxProps;
}

export default function FeedbackBox({ sx }: FeedbackBoxProps) {
  const { enqueueSnackbar } = useSnackbar();
  const [email, setEmail] = useState(
    () => getServerVariable()?.email?.trim() ?? "",
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const origin = useMemo(() => {
    let siteOrigin = window.location.hostname;

    try {
      siteOrigin = new URL(getWPDomain()).hostname;
    } catch {
      // Use the current hostname when WordPress does not provide a site URL.
    }

    return siteOrigin;
  }, []);
  const trimmedMessage = message.trim();
  const canSubmit =
    Boolean(email.trim() && origin && trimmedMessage) && !submitting;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSubmit) {
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      await axiosReinventNoErrorHandling.post<FeedbackResponse>(
        endpoints.reinvent.feedback,
        {
          email: email.trim(),
          origin,
          message: trimmedMessage,
        },
      );
      setMessage("");
      enqueueSnackbar("Feedback sent.", { variant: "success" });
    } catch (requestError: unknown) {
      setError(
        axios.isAxiosError<FeedbackResponse>(requestError)
          ? requestError.response?.data?.message ||
          "We could not send your feedback. Please try again."
          : "We could not send your feedback. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography component="h2" variant="h6" sx={sx}>
          What do you need?
        </Typography>
        <Typography variant="body2" color="text.secondary">
          I read every message. Tell me what is missing, and I’ll work to add it
          in the next update.
        </Typography>
      </Box>

      {(!email.trim() || !origin) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Your site details are unavailable. Refresh the settings page before
          sending feedback.
        </Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmit} aria-busy={submitting}>
        <TextField
          fullWidth
          required
          type="email"
          label="Your email"
          size="small"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={submitting}
          sx={{ mb: 1 }}
        />

        <TextField
          fullWidth
          required
          multiline
          minRows={2}
          label="Your feedback"
          placeholder="e.g. I need an easier way to..."
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          slotProps={{
            htmlInput: {
              maxLength: MAX_MESSAGE_LENGTH,
            },
          }}
          helperText={`${message.length}/${MAX_MESSAGE_LENGTH} characters`}
          disabled={submitting}
          sx={{ mb: 1 }}
        />

        <Button
          type="submit"
          size="small"
          variant="contained"
          startIcon={
            submitting ? (
              <CircularProgress color="inherit" size={18} />
            ) : (
              <SendRoundedIcon />
            )
          }
          disabled={!canSubmit}
        >
          {submitting ? "Sending…" : "Send Feedback"}
        </Button>

        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 1 }}
        >
          By sending, you agree to share your email, website address, and
          message with Reinvent WP.{" "}
          <Link
            href="https://reinventwp.com/privacy?utm_source=wp_admin&utm_medium=plugin_ui&utm_campaign=rename_media_admin"
            target="_blank"
            rel="noopener noreferrer"
            underline="hover"
          >
            Privacy Policy
          </Link>
        </Typography>
      </Box>
    </Box>
  );
}
