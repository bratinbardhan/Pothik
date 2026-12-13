import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { PreferencesProvider } from "./context/PreferencesContext";
import AppErrorBoundary from "./components/AppErrorBoundary";
import { initPwaSupport } from "./utils/pwa";

initPwaSupport();

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <PreferencesProvider>
      <AppErrorBoundary>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AppErrorBoundary>
    </PreferencesProvider>
  </React.StrictMode>
);
