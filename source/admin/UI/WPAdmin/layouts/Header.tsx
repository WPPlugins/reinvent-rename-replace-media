import StarOutlineIcon from "@mui/icons-material/StarOutline";
import { Box, Button, Chip, Link, Typography } from "@mui/material";
import { PLUGIN_VERSION, REVIEW_LINK, WEBSITE_LINK } from "@constants";
import { routeToAssetDir } from "@/helper/utils";
import AdminProfileToggle from "../components/AdminProfileToggle";
import { SettingsSearch } from "../components/search/SettingsSearch";
import { NEUTRAL_BORDER, sectionSurface } from "../template/theme";

/**
 * Top bar: name, mode switch, settings search and review link.
 */
export default function Header() {
  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 2,
        px: { xs: 2, md: 3 },
        py: 2,
        mb: 2,
        ...sectionSurface,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flex: "1 1 280px", minWidth: 0 }}>
        <Box
          component="img"
          src={routeToAssetDir("images/icon-128x128.png")}
          alt=""
          width={44}
          height={44}
          sx={{ display: "block", borderRadius: "8px", border: NEUTRAL_BORDER, flexShrink: 0 }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            Rename & Replace Media{" "}
            <Chip label={PLUGIN_VERSION} size="small" variant="outlined" sx={{ ml: 0.5, verticalAlign: "middle" }} />
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Give images SEO-friendly names and swap files without breaking links. By{" "}
            <Link href={WEBSITE_LINK} target="_blank" rel="noopener" color="inherit" underline="always">
              Reinvent WP
            </Link>
            .
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <AdminProfileToggle />
        <SettingsSearch />
        <Button
          href={REVIEW_LINK}
          target="_blank"
          rel="noopener"
          size="small"
          color="inherit"
          startIcon={<StarOutlineIcon />}
          sx={{ display: { xs: "none", md: "inline-flex" } }}
        >
          Rate us
        </Button>
      </Box>
    </Box>
  );
}
