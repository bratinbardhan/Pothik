import { useMemo } from "react";
import {
  AlertCircle,
  BatteryCharging,
  CheckCircle2,
  Contrast,
  PauseCircle,
  Smartphone,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { DisplayCurrency } from "@/api/types";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { inspectMobileReadiness } from "@/native/mobileReadiness";
import {
  CAPSULE_TOTAL_STEPS,
  useConnectivityStore,
} from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import { SUPPORTED_DISPLAY_CURRENCIES } from "@/utils/money";

export interface DisplaySettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ComfortSwitchItem {
  id: string;
  testId: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  icon: LucideIcon;
}

export default function DisplaySettingsSheet({
  open,
  onOpenChange,
}: DisplaySettingsSheetProps) {
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const setDisplayCurrency = usePreferencesStore(
    (state) => state.setDisplayCurrency
  );
  const elderlyMode = usePreferencesStore((state) => state.elderlyMode);
  const toggleElderlyMode = usePreferencesStore(
    (state) => state.toggleElderlyMode
  );
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const toggleHighContrast = usePreferencesStore(
    (state) => state.toggleHighContrast
  );
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const toggleTrailMode = usePreferencesStore((state) => state.toggleTrailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const toggleReduceMotion = usePreferencesStore(
    (state) => state.toggleReduceMotion
  );

  const isOnline = useConnectivityStore((state) => state.isOnline);
  const capsuleReadySteps = useConnectivityStore(
    (state) => state.capsuleReadySteps
  );

  const readiness = useMemo(
    () => inspectMobileReadiness({ isOnline }),
    [isOnline]
  );

  const handleCurrencySelect = (currency: DisplayCurrency): void => {
    void triggerLightTick();
    setDisplayCurrency(currency);
  };

  const comfortSwitches: ComfortSwitchItem[] = [
    {
      id: "elderly-mode",
      testId: "switch-elderly-mode",
      label: "Elderly / Large-Text Mode",
      description:
        "Larger text and roomier layout for seniors and bumpy hill rides.",
      checked: elderlyMode,
      onToggle: () => {
        void triggerLightTick();
        toggleElderlyMode();
      },
      icon: Type,
    },
    {
      id: "high-contrast",
      testId: "switch-high-contrast",
      label: "High-Contrast Sunlight Mode",
      description:
        "Crisp glare-resistant ink and stronger borders outdoors.",
      checked: highContrast,
      onToggle: () => {
        void triggerLightTick();
        toggleHighContrast();
      },
      icon: Contrast,
    },
    {
      id: "trail-mode",
      testId: "switch-trail-mode",
      label: "Battery-Saver Trail Mode",
      description:
        "Pauses 3D terrain, animations, and non-urgent haptics while keeping SOS alerts active.",
      checked: trailMode,
      onToggle: () => {
        void triggerLightTick();
        toggleTrailMode();
      },
      icon: BatteryCharging,
    },
    {
      id: "reduce-motion",
      testId: "switch-reduce-motion",
      label: "Reduce Motion",
      description: "Disables page glides and chart transitions across all screens.",
      checked: reduceMotion,
      onToggle: () => {
        void triggerLightTick();
        toggleReduceMotion();
      },
      icon: PauseCircle,
    },
  ];

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Field Display & Accessibility"
      description="Adjust legibility, battery conservation, motion comfort, and viewing currency across all screens."
    >
      <div className="flex flex-col gap-5">
        <section className="space-y-2.5" aria-labelledby="display-currency-heading">
          <div className="space-y-0.5">
            <h3
              id="display-currency-heading"
              className="font-serif text-base font-semibold text-[#132625]"
            >
              Viewing Currency
            </h3>
            <p className="text-xs leading-relaxed text-[#3B5250]">
              INR remains the settlement currency for regional fares, budgets,
              and UPI.
            </p>
          </div>

          <div
            data-testid="currency-selector-group"
            role="group"
            aria-label="Viewing currency"
            className="grid grid-cols-3 gap-2"
          >
            {SUPPORTED_DISPLAY_CURRENCIES.map((code) => {
              const selected = displayCurrency === code;
              return (
                <button
                  key={code}
                  type="button"
                  data-testid={`currency-chip-${code}`}
                  aria-pressed={selected}
                  onClick={() => handleCurrencySelect(code)}
                  className={cn(
                    "font-mono-num inline-flex min-h-[44px] items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    selected
                      ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                      : "border-[#132625]/15 bg-[#FBF9F4] text-[#132625] hover:border-[#132625]/30 hover:bg-[#F1ECE1]"
                  )}
                >
                  {code}
                </button>
              );
            })}
          </div>
        </section>

        <section
          className="space-y-2.5 border-t border-[#132625]/12 pt-4"
          aria-labelledby="field-comfort-heading"
        >
          <h3
            id="field-comfort-heading"
            className="font-serif text-base font-semibold text-[#132625]"
          >
            Field Comfort & Legibility
          </h3>

          <div className="space-y-2">
            {comfortSwitches.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  data-testid={item.testId}
                  onClick={item.onToggle}
                  className={cn(
                    "flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    item.checked
                      ? "border-[#1B5E3F]/40 bg-[#1B5E3F]/10"
                      : "border-[#132625]/12 bg-[#F1ECE1]/60 hover:border-[#132625]/25"
                  )}
                >
                  <span className="flex min-w-0 flex-1 items-start gap-2.5">
                    <Icon
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        item.checked ? "text-[#1B5E3F]" : "text-[#3B5250]"
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span className="block text-sm font-semibold leading-snug text-[#132625]">
                        {item.label}
                      </span>
                      <span className="block text-xs leading-relaxed text-[#3B5250]">
                        {item.description}
                      </span>
                    </span>
                  </span>

                  <span
                    aria-hidden="true"
                    className={cn(
                      "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150",
                      item.checked
                        ? "border-[#1B5E3F] bg-[#1B5E3F]"
                        : "border-[#132625]/25 bg-[#FBF9F4]"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-4 w-4 rounded-full transition-transform duration-150",
                        item.checked
                          ? "translate-x-5 bg-[#FBF9F4]"
                          : "translate-x-0.5 bg-[#3B5250]"
                      )}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <EditorialCard
          tone="parchment"
          padding="sm"
          data-testid="mobile-readiness-summary"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone
                className="h-4 w-4 shrink-0 text-[#1B5E3F]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h3 className="font-serif text-base font-semibold text-[#132625]">
                Device & Offline Readiness
              </h3>
            </div>
            <StatusBadge tone="verified" size="sm">
              {readiness.platformLabel}
            </StatusBadge>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#132625]/12 pb-2 text-xs text-[#3B5250]">
            <span className="font-mono-num">
              {`Dead-Zone Capsule ${capsuleReadySteps}/${CAPSULE_TOTAL_STEPS}`}
            </span>
            <span className="font-mono-num">
              {`${readiness.readyChecksCount}/${readiness.totalChecks} checks ready`}
            </span>
          </div>

          <ul className="space-y-2">
            {readiness.checks.map((check) => (
              <li
                key={check.id}
                className="flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <span className="block font-semibold text-[#132625]">
                    {check.label}
                  </span>
                  <span className="block text-[#3B5250]">{check.detail}</span>
                </div>
                <StatusBadge
                  tone={check.status === "ready" ? "verified" : "advisory"}
                  size="sm"
                  className="shrink-0"
                  icon={
                    check.status === "ready" ? (
                      <CheckCircle2
                        className="h-3 w-3"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <AlertCircle
                        className="h-3 w-3"
                        strokeWidth={1.75}
                      />
                    )
                  }
                >
                  {check.status === "ready" ? "Ready" : "Limited"}
                </StatusBadge>
              </li>
            ))}
          </ul>
        </EditorialCard>
      </div>
    </TactileBottomSheet>
  );
}
