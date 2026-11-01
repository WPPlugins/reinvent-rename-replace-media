import App from "./App";
import { ClientProvider } from "./template/ClientProvider";
import ErrorBoundary from "./template/ErrorBoundary";

/**
 * Root of the Rename & Replace Media admin page.
 */
export default function MainPage() {
  return (
    <ErrorBoundary>
      <ClientProvider>
        <App />
      </ClientProvider>
    </ErrorBoundary>
  );
}
