import PrivacyTipIcon from "@mui/icons-material/PrivacyTip";
import { Link, List, ListItem, ListItemText } from "@mui/material";
import { PRIVACY_LINK } from "@/constants_pure";
import CardSection from "@/UI/WPAdmin/components/CardSection";
import CardTitle from "@/UI/WPAdmin/components/CardTitle";
import TypographyTooltip from "@/UI/WPAdmin/components/TypographyTooltip";
import { SectionWrap } from "@/UI/WPAdmin/components/search/SectionWrap";

/**
 * What stays on the site and what is sent to Reinvent WP.
 */
export default function PrivacySection() {
    return (
        <SectionWrap id="privacy_data" name="Privacy and Data" description="What stays on your server and what is sent to Reinvent WP.">
            <CardSection sx={{ backgroundColor: "#f9f6ef" }}>
                <CardTitle iconBeforeTitle={<PrivacyTipIcon />} title="Privacy and Data" description="Rename & Replace Media works on your server. Your files never leave it." />
                <TypographyTooltip>Stays on your site</TypographyTooltip>
                <List dense sx={{ mb: 1 }}>
                    <ListItem disableGutters>
                        <ListItemText primary="Your files, their names, the history of changes, the redirects and all settings." />
                    </ListItem>
                    <ListItem disableGutters>
                        <ListItemText primary="Renaming, replacing and updating links all happen on your own server. Files are never uploaded anywhere else." />
                    </ListItem>
                    <ListItem disableGutters>
                        <ListItemText primary="Files you replace are kept in a private folder in wp-content that visitors can't open, so you can undo." />
                    </ListItem>
                </List>
                <TypographyTooltip>Sent to Reinvent WP</TypographyTooltip>
                <List dense sx={{ mb: 1 }}>
                    <ListItem disableGutters>
                        <ListItemText primary="Your admin email, site address, plugin version and settings (no passwords or keys), when this page loads and when you save, to improve the plugin and help debug errors you report." />
                    </ListItem>
                    <ListItem disableGutters>
                        <ListItemText primary="What you type in the settings search, with the plugin version, to find the right setting." />
                    </ListItem>
                    <ListItem disableGutters>
                        <ListItemText primary="Error reports from this admin page (message, page URL, browser), only after you click I Agree on the privacy notice." />
                    </ListItem>
                </List>
                <Link href={PRIVACY_LINK} target="_blank" rel="noopener" variant="body2">
                    Reinvent WP privacy policy
                </Link>
            </CardSection>
        </SectionWrap>
    );
}
