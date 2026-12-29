import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { FeatureErrorBoundary } from "@/design-system/FeatureErrorBoundary";
import { AboutPage, HelpPage } from "@/features/info/AboutHelpPages";
import {
  CookiesPage,
  DisclaimerPage,
  PrivacyPage,
  TermsPage,
} from "@/features/info/LegalPages";
import { StatusPage } from "@/features/info/StatusPages";

function renderInfoPage(normalizedPath: string) {
  switch (normalizedPath) {
    case "/help":
      return <HelpPage />;
    case "/privacy":
      return <PrivacyPage />;
    case "/terms":
      return <TermsPage />;
    case "/disclaimer":
      return <DisclaimerPage />;
    case "/cookies":
      return <CookiesPage />;
    case "/status":
      return <StatusPage />;
    case "/about":
    default:
      return <AboutPage />;
  }
}

export function InfoPagesRoute() {
  const { pathname } = useLocation();
  const normalizedPath = pathname.toLowerCase().replace(/\/+$/, "") || "/";

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      typeof window.scrollTo === "function"
    ) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [normalizedPath]);

  return (
    <FeatureErrorBoundary featureName="Pothik Information">
      {renderInfoPage(normalizedPath)}
    </FeatureErrorBoundary>
  );
}

export default InfoPagesRoute;
