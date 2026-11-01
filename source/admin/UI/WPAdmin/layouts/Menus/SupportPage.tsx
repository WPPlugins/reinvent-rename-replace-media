import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import { Box, Button, Typography } from "@mui/material";
import { PLUGIN_VERSION, SUPPORT_LINK, VALUE } from "@constants";

/**
 * Where to get help.
 */
export default function SupportPage() {
    const subject = encodeURIComponent(`Rename & Replace Media ${PLUGIN_VERSION}: `);
    return (
        <Box>
            <Typography variant="body2" sx={{ mb: 2, maxWidth: 700 }}>
                A file that won't rename, a link that broke, or an idea for the next version?
                Tell us. We read every message.
            </Typography>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Button variant="contained" startIcon={<ForumOutlinedIcon />} href={SUPPORT_LINK} target="_blank" rel="noopener">
                    Support forum
                </Button>
                <Button variant="outlined" startIcon={<MailOutlineIcon />} href={`mailto:${VALUE.email}?subject=${subject}`}>
                    Email us
                </Button>
            </Box>
        </Box>
    );
}
