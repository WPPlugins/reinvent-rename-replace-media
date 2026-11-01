import { ThemeProvider } from "@mui/material";
import { SnackbarProvider, type SnackbarKey } from "notistack";
import React, { useMemo, useRef, type ReactNode } from "react";
import { BrowserRouter, MemoryRouter } from "react-router-dom";
import ButtonTooltip from "../components/ButtonTooltip";
import "./style.css";
import { createTheme } from "./theme";

/**
 * Snackbars with a Dismiss action.
 */
const Notifications: React.FC<{ children: ReactNode }> = ({ children }) => {
  const notistackRef = useRef<SnackbarProvider>(null);

  const onClickDismiss = (key: SnackbarKey) => () => {
    notistackRef.current?.closeSnackbar(key);
  };

  return (
    <SnackbarProvider
      ref={notistackRef}
      maxSnack={3}
      autoHideDuration={8000}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      style={{ maxWidth: "500px" }}
      action={(key) => (
        <ButtonTooltip color="inherit" onClick={onClickDismiss(key)}>
          Dismiss
        </ButtonTooltip>
      )}
    >
      {children}
    </SnackbarProvider>
  );
};

interface ClientProviderProps {
  children: ReactNode;
  router?: "browser" | "memory";
}

/**
 * Theme, router and notifications.
 */
export const ClientProvider: React.FC<ClientProviderProps> = ({ children, router = "browser" }) => {
  const theme = useMemo(() => createTheme({ theme: "LIGHT" }), []);
  const RouterComponent = router === "memory" ? MemoryRouter : BrowserRouter;

  return (
    <Notifications>
      <ThemeProvider theme={theme}>
        <RouterComponent>{children}</RouterComponent>
      </ThemeProvider>
    </Notifications>
  );
};
