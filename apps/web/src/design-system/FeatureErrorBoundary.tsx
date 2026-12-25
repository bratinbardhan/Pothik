import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Map, RefreshCw, RotateCcw } from "lucide-react";
import { ActionButton } from "./ActionButton";
import { EditorialCard } from "./EditorialCard";

export type FeatureFallbackMode = "generic" | "map" | "storage";

export interface FeatureErrorBoundaryProps {
  featureName: string;
  fallbackMode?: FeatureFallbackMode;
  onRetry?: () => void;
  onSwitchTo2DMap?: () => void;
  onResetLocalCache?: () => void;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  children: ReactNode;
}

interface FeatureErrorBoundaryState {
  hasError: boolean;
}

const FALLBACK_COPY: Record<FeatureFallbackMode, string> = {
  generic:
    "This section encountered an unexpected pause. Your saved trip details remain safe.",
  map: "The 3D mountain view paused on this device. Switch to the 2D corridor map to keep navigating.",
  storage:
    "Local trip data could not be read cleanly. Recover your local copy or try reloading this section.",
};

export class FeatureErrorBoundary extends Component<
  FeatureErrorBoundaryProps,
  FeatureErrorBoundaryState
> {
  constructor(props: FeatureErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): FeatureErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.props.onError?.(error, errorInfo);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
    this.props.onRetry?.();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const mode = this.props.fallbackMode ?? "generic";
    const show2DMapAction =
      mode === "map" || Boolean(this.props.onSwitchTo2DMap);
    const showCacheRecoveryAction =
      mode === "storage" || Boolean(this.props.onResetLocalCache);

    return (
      <EditorialCard
        tone="vermilion"
        padding="lg"
        role="alert"
        aria-live="assertive"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 shrink-0 text-[#B83227]"
              aria-hidden="true"
            >
              <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="space-y-1">
              <h2 className="font-serif text-lg font-semibold text-[#132625]">
                {this.props.featureName} paused
              </h2>
              <p className="text-sm leading-relaxed text-[#3B5250]">
                {FALLBACK_COPY[mode]}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ActionButton
              variant="primary"
              onClick={this.handleRetry}
              leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
            >
              Try Again
            </ActionButton>

            {show2DMapAction && this.props.onSwitchTo2DMap ? (
              <ActionButton
                variant="secondary"
                onClick={this.props.onSwitchTo2DMap}
                leftIcon={<Map className="h-4 w-4" strokeWidth={1.75} />}
              >
                Switch to 2D Map
              </ActionButton>
            ) : null}

            {showCacheRecoveryAction && this.props.onResetLocalCache ? (
              <ActionButton
                variant="secondary"
                onClick={this.props.onResetLocalCache}
                leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
              >
                Recover Local Cache
              </ActionButton>
            ) : null}
          </div>
        </div>
      </EditorialCard>
    );
  }
}
