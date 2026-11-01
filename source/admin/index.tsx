import ReactDOM from "react-dom/client";
import { devLog } from "@lib/log";
import MainPage from "@wpAdmin/MainPage";

const MOUNT_ID = "rwprm-admin";

document.addEventListener("DOMContentLoaded", () => {
  devLog.setPrefix("rwprm admin");

  const container = document.getElementById(MOUNT_ID);
  if (!container) {
    devLog.error(`#${MOUNT_ID} not found`);
    return;
  }

  // Admin notices from other plugins would push our UI down; WordPress shows them on its own screens.
  const wpContent = document.getElementById("wpbody-content");
  if (wpContent) {
    Array.from(wpContent.children).forEach((child) => {
      const keep =
        child.id === MOUNT_ID ||
        child.id === "screen-meta" ||
        child.classList.contains("clear") ||
        child.tagName === "STYLE" ||
        child.tagName === "SCRIPT";
      if (!keep && (child.classList.contains("notice") || child.classList.contains("update-nag") || child.classList.contains("updated") || child.classList.contains("error"))) {
        child.remove();
      }
    });
  }

  ReactDOM.createRoot(container).render(<MainPage />);
});
