import { useEffect, useRef, useState, type ReactNode } from "react";
import { Drawer } from "vaul";
import { X } from "lucide-react";
import { registerOverlayBackHandler } from "@/native/overlayBackStack";
import { cn } from "@/utils/cn";
import { triggerLightTick } from "./haptics";

export const MOBILE_SHEET_SNAP_POINTS = [0.25, 0.55, 1] as const;

export type SheetSnapPoint = number | string;

export interface TactileBottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  snapPoints?: readonly SheetSnapPoint[];
  initialSnapPoint?: SheetSnapPoint;
  dismissible?: boolean;
  className?: string;
}

function useIsDesktopViewport(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(min-width: 768px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia("(min-width: 768px)");
    const handleChange = () => setIsDesktop(query.matches);
    handleChange();

    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", handleChange);
      return () => query.removeEventListener("change", handleChange);
    }
    return undefined;
  }, []);

  return isDesktop;
}

export function TactileBottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  snapPoints = MOBILE_SHEET_SNAP_POINTS,
  initialSnapPoint,
  dismissible = true,
  className,
}: TactileBottomSheetProps) {
  const isDesktop = useIsDesktopViewport();
  const mutableSnaps = [...snapPoints];
  const defaultSnap =
    initialSnapPoint ?? mutableSnaps[1] ?? mutableSnaps[0] ?? 0.55;
  const [activeSnap, setActiveSnap] = useState<SheetSnapPoint | null>(
    defaultSnap
  );

  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  useEffect(() => {
    if (!open || !dismissible) {
      return;
    }
    return registerOverlayBackHandler(() => {
      onOpenChangeRef.current(false);
    });
  }, [open, dismissible]);

  useEffect(() => {
    if (open) {
      setActiveSnap(defaultSnap);
    }
  }, [open, defaultSnap]);

  const handleSnapChange = (nextSnap: SheetSnapPoint | null) => {
    setActiveSnap(nextSnap);
    if (nextSnap !== null) {
      void triggerLightTick();
    }
  };

  const handleClose = () => {
    void triggerLightTick();
    onOpenChange(false);
  };

  const sheetInner = (
    <>
      {!isDesktop ? (
        <div className="flex shrink-0 justify-center pt-3 pb-1.5" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-[#132625]/20" />
        </div>
      ) : null}

      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#132625]/12 px-5 py-3.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <Drawer.Title className="font-serif text-lg font-semibold text-[#132625] leading-snug">
            {title}
          </Drawer.Title>
          {description ? (
            <Drawer.Description className="text-xs sm:text-sm text-[#3B5250] leading-relaxed">
              {description}
            </Drawer.Description>
          ) : (
            <Drawer.Description className="sr-only">
              {title}
            </Drawer.Description>
          )}
        </div>

        {dismissible ? (
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close panel"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

      {footer ? (
        <div className="shrink-0 border-t border-[#132625]/12 bg-[#FBF9F4] px-5 py-3 safe-pb">
          {footer}
        </div>
      ) : (
        <div className="shrink-0 safe-pb" aria-hidden="true" />
      )}
    </>
  );

  if (isDesktop) {
    return (
      <Drawer.Root
        open={open}
        onOpenChange={onOpenChange}
        direction="right"
        dismissible={dismissible}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-40 bg-[#132625]/35 backdrop-blur-[1px]" />
          <Drawer.Content
            data-testid="tactile-sheet-content"
            data-sheet-layout="desktop-drawer"
            className={cn(
              "fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l border-[#132625]/15 bg-[#FBF9F4] text-[#132625] outline-none",
              className
            )}
          >
            {sheetInner}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      direction="bottom"
      dismissible={dismissible}
      snapPoints={mutableSnaps}
      activeSnapPoint={activeSnap}
      setActiveSnapPoint={handleSnapChange}
      fadeFromIndex={Math.max(0, mutableSnaps.length - 1)}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-[#132625]/35" />
        <Drawer.Content
          data-testid="tactile-sheet-content"
          data-sheet-layout="mobile-sheet"
          className={cn(
            "fixed right-0 bottom-0 left-0 z-50 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-2xl border-t border-[#132625]/15 bg-[#FBF9F4] text-[#132625] outline-none",
            className
          )}
        >
          {sheetInner}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
