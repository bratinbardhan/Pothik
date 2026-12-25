import { FeatureErrorBoundary } from "@/design-system/FeatureErrorBoundary";
import { LiveCockpitPage } from "@/features/live-cockpit/LiveCockpitPage";

export default function LiveCockpitRoute() {
  return (
    <FeatureErrorBoundary featureName="Live Corridor Map">
      <LiveCockpitPage />
    </FeatureErrorBoundary>
  );
}
