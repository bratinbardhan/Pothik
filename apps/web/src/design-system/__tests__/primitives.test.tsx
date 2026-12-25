import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ActionButton,
  EditorialCard,
  EmptyState,
  ErrorNotice,
  FeatureErrorBoundary,
  MonoMetric,
  SectionHeader,
  ShimmerSkeleton,
  StatusBadge,
} from "@/design-system";

interface ThrowingChildProps {
  shouldThrow: boolean;
  label?: string;
}

function ThrowingChild({
  shouldThrow,
  label = "Section restored",
}: ThrowingChildProps) {
  if (shouldThrow) {
    throw new Error("internal-stack-boom");
  }
  return <p>{label}</p>;
}

describe("Editorial design system primitives", () => {
  it("renders EditorialCard with semantic tag, tone surface, and overflow-x-clip", () => {
    render(
      <EditorialCard as="article" tone="parchment" data-testid="editorial-card">
        <p>Darjeeling ridge brief</p>
      </EditorialCard>
    );

    const card = screen.getByTestId("editorial-card");
    expect(card.tagName).toBe("ARTICLE");
    expect(card).toHaveClass("bg-[#F1ECE1]", "overflow-x-clip");
    expect(screen.getByText("Darjeeling ridge brief")).toBeInTheDocument();
  });

  it("renders SectionHeader with eyebrow, h1 heading, subtitle, and action slot", () => {
    render(
      <SectionHeader
        eyebrow="North Bengal"
        title="Trip Studio"
        subtitle="Plan honest-budget hill corridors."
        as="h1"
        action={<button type="button">Edit</button>}
      />
    );

    expect(screen.getByText("North Bengal")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Trip Studio" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Plan honest-budget hill corridors.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("renders StatusBadge across all four tones with mono tabular styling", () => {
    render(
      <div>
        <StatusBadge tone="neutral">Neutral</StatusBadge>
        <StatusBadge tone="verified">Verified</StatusBadge>
        <StatusBadge tone="advisory">Advisory</StatusBadge>
        <StatusBadge tone="alert" mono>
          Alert 01
        </StatusBadge>
      </div>
    );

    expect(screen.getByText("Neutral").parentElement).toHaveClass("bg-[#F1ECE1]");
    expect(screen.getByText("Verified").parentElement).toHaveClass(
      "text-[#1B5E3F]"
    );
    expect(screen.getByText("Advisory").parentElement).toHaveClass(
      "text-[#9A5B10]"
    );
    expect(screen.getByText("Alert 01").parentElement).toHaveClass(
      "text-[#B83227]",
      "font-mono-num"
    );
  });

  it("renders MonoMetric with label, value, INR unit, hint, and font-mono-num", () => {
    render(
      <MonoMetric
        label="Total Budget"
        value={14500}
        unit="INR"
        hint="Includes shared cab"
        tone="verified"
      />
    );

    const valueNode = screen.getByText("14500");
    expect(screen.getByText("Total Budget")).toBeInTheDocument();
    expect(valueNode).toHaveClass("font-mono-num", "text-[#1B5E3F]");
    expect(screen.getByText("INR")).toHaveClass("font-mono-num");
    expect(screen.getByText("Includes shared cab")).toBeInTheDocument();
  });

  it("enforces ActionButton min-h-[44px], click handling, and loading state", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <ActionButton onClick={onClick}>Save Route</ActionButton>
    );

    const button = screen.getByRole("button", { name: "Save Route" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("min-h-[44px]");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <ActionButton onClick={onClick} loading loadingLabel="Saving...">
        Save Route
      </ActionButton>
    );

    const loadingButton = screen.getByRole("button", { name: "Saving..." });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute("aria-busy", "true");
    fireEvent.click(loadingButton);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders ShimmerSkeleton with status role, aria-busy, and four lines", () => {
    render(<ShimmerSkeleton variant="line" lines={4} label="Loading route" />);

    const status = screen.getByRole("status", { name: "Loading route" });
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByTestId("shimmer-line")).toHaveLength(4);
  });

  it("renders EmptyState with contour svg, title, description, and action", () => {
    const { container } = render(
      <EmptyState
        title="No corridors saved"
        description="Save a corridor before leaving Siliguri."
        action={<ActionButton>Save Corridor</ActionButton>}
      />
    );

    const svg = container.querySelector("svg[aria-hidden='true']");
    expect(svg).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "No corridors saved" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Save a corridor before leaving Siliguri.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save Corridor" })
    ).toBeInTheDocument();
  });

  it("renders ErrorNotice for alert and advisory tones with retry and dismiss actions", () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();

    const { unmount } = render(
      <ErrorNotice
        title="Route paused"
        message="Please retry loading the hill corridor."
        onRetry={onRetry}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notice" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);

    unmount();

    render(
      <ErrorNotice
        tone="advisory"
        title="Weather check delayed"
        message="Showing your last saved forecast."
      />
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("Weather check delayed")).toBeInTheDocument();
  });

  it("recovers cleanly in FeatureErrorBoundary after Try Again without leaking raw errors", () => {
    const onRetry = vi.fn();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const { rerender } = render(
        <FeatureErrorBoundary featureName="Live Map" onRetry={onRetry}>
          <ThrowingChild shouldThrow={true} />
        </FeatureErrorBoundary>
      );

      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByText("Live Map paused")).toBeInTheDocument();
      expect(
        screen.queryByText(/internal-stack-boom/i)
      ).not.toBeInTheDocument();

      rerender(
        <FeatureErrorBoundary featureName="Live Map" onRetry={onRetry}>
          <ThrowingChild shouldThrow={false} label="Corridor recovered" />
        </FeatureErrorBoundary>
      );

      fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Corridor recovered")).toBeInTheDocument();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("renders map and storage fallback actions in FeatureErrorBoundary", () => {
    const onSwitchTo2DMap = vi.fn();
    const onResetLocalCache = vi.fn();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const { unmount } = render(
        <FeatureErrorBoundary
          featureName="3D Terrain"
          fallbackMode="map"
          onSwitchTo2DMap={onSwitchTo2DMap}
        >
          <ThrowingChild shouldThrow={true} />
        </FeatureErrorBoundary>
      );

      fireEvent.click(screen.getByRole("button", { name: "Switch to 2D Map" }));
      expect(onSwitchTo2DMap).toHaveBeenCalledTimes(1);

      unmount();

      render(
        <FeatureErrorBoundary
          featureName="Saved Trips"
          fallbackMode="storage"
          onResetLocalCache={onResetLocalCache}
        >
          <ThrowingChild shouldThrow={true} />
        </FeatureErrorBoundary>
      );

      fireEvent.click(
        screen.getByRole("button", { name: "Recover Local Cache" })
      );
      expect(onResetLocalCache).toHaveBeenCalledTimes(1);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
