import { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  ClipboardPlus,
  Layers,
  Sun,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  formatDisplayMoney,
  SUPPORTED_DISPLAY_CURRENCIES,
} from "@/utils/money";
import { cn } from "@/utils/cn";
import {
  celsiusToFahrenheit,
  computeHillLayeringPlan,
  fahrenheitToCelsius,
  feetToMeters,
  metersToFeet,
} from "./hillUtilitiesMath";
import {
  calculateSolarWindow,
  clampMonthDay,
  REGIONAL_SOLAR_VIEWPOINTS,
  resolveDefaultViewpoint,
} from "./solarCalculator";

const MONTH_LABELS: readonly string[] = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const CONVERTER_CURRENCIES = SUPPORTED_DISPLAY_CURRENCIES.filter(
  (currency) => currency !== "INR"
);

function parseFiniteInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed === "-" || trimmed === ".") {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function HillUtilitiesPanel() {
  const destination = useTripStore((state) => state.destination);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const profile = useTripStore((state) => state.profile);
  const roomCode = useRoomStore((state) => state.roomCode);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const plateClass = highContrast
    ? "rounded-xl border border-[#132625] bg-[#FFFFFF]"
    : "rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/65";

  const dividerClass = highContrast
    ? "border-[#132625]"
    : "border-[color:var(--pothik-hairline)]";

  const fieldClass = highContrast
    ? "min-h-[44px] w-full rounded-xl border border-[#132625] bg-[#FFFFFF] px-3 text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
    : "min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-3 text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm";

  const layeringPlan = useMemo(
    () =>
      computeHillLayeringPlan({
        destination,
        travelMonth,
        profile,
      }),
    [destination, travelMonth, profile]
  );

  const [inrInput, setInrInput] = useState<string>("1000");
  const [metersInput, setMetersInput] = useState<string>(() =>
    String(layeringPlan.elevationM)
  );
  const [feetInput, setFeetInput] = useState<string>(() =>
    String(metersToFeet(layeringPlan.elevationM))
  );
  const [celsiusInput, setCelsiusInput] = useState<string>(() =>
    String(layeringPlan.nightTempC)
  );
  const [fahrenheitInput, setFahrenheitInput] = useState<string>(() =>
    String(celsiusToFahrenheit(layeringPlan.nightTempC))
  );
  const [isPushingGear, setIsPushingGear] = useState<boolean>(false);
  const [gearStatus, setGearStatus] = useState<string | null>(null);
  const [solarViewpointId, setSolarViewpointId] = useState<string>(
    () => resolveDefaultViewpoint(destination).id
  );
  const [solarMonth, setSolarMonth] = useState<number>(
    () => clampMonthDay(travelMonth, 15).month
  );
  const [solarDay, setSolarDay] = useState<number>(15);

  useEffect(() => {
    setSolarViewpointId(resolveDefaultViewpoint(destination).id);
  }, [destination]);

  useEffect(() => {
    const safe = clampMonthDay(travelMonth, 15);
    setSolarMonth(safe.month);
    setSolarDay((prev) => clampMonthDay(safe.month, prev).day);
  }, [travelMonth]);

  const activeSolarViewpoint = useMemo(
    () =>
      REGIONAL_SOLAR_VIEWPOINTS.find((vp) => vp.id === solarViewpointId) ??
      REGIONAL_SOLAR_VIEWPOINTS[0] ??
      resolveDefaultViewpoint(destination),
    [solarViewpointId, destination]
  );

  const solarWindow = useMemo(
    () => calculateSolarWindow(activeSolarViewpoint, solarMonth, solarDay),
    [activeSolarViewpoint, solarMonth, solarDay]
  );

  const solarMonthLabel =
    MONTH_LABELS[Math.min(11, Math.max(0, solarWindow.month - 1))] ??
    "November";

  const handleSelectSolarViewpoint = (id: string): void => {
    void triggerLightTick();
    setSolarViewpointId(id);
  };

  const handleSolarMonthChange = (raw: string): void => {
    const parsed = Number(raw);
    const next = clampMonthDay(parsed, solarDay);
    setSolarMonth(next.month);
    setSolarDay(next.day);
  };

  const handleSolarDayChange = (raw: string): void => {
    const parsed = parseFiniteInput(raw);
    if (parsed !== null) {
      setSolarDay(clampMonthDay(solarMonth, parsed).day);
    }
  };

  useEffect(() => {
    setMetersInput(String(layeringPlan.elevationM));
    setFeetInput(String(metersToFeet(layeringPlan.elevationM)));
    setCelsiusInput(String(layeringPlan.nightTempC));
    setFahrenheitInput(String(celsiusToFahrenheit(layeringPlan.nightTempC)));
  }, [layeringPlan.elevationM, layeringPlan.nightTempC]);

  const normalizedRoomCode =
    typeof roomCode === "string" && roomCode.trim().length > 0
      ? roomCode.trim().toUpperCase()
      : null;

  const parsedInr = useMemo(() => {
    const val = parseFiniteInput(inrInput);
    return val !== null && val >= 0 ? val : 0;
  }, [inrInput]);

  const monthLabel =
    MONTH_LABELS[Math.min(11, Math.max(0, layeringPlan.travelMonth - 1))] ??
    "November";

  const handleMetersChange = (raw: string): void => {
    setMetersInput(raw);
    const parsed = parseFiniteInput(raw);
    if (parsed !== null) {
      setFeetInput(String(metersToFeet(parsed)));
    }
  };

  const handleFeetChange = (raw: string): void => {
    setFeetInput(raw);
    const parsed = parseFiniteInput(raw);
    if (parsed !== null) {
      setMetersInput(String(feetToMeters(parsed)));
    }
  };

  const handleCelsiusChange = (raw: string): void => {
    setCelsiusInput(raw);
    const parsed = parseFiniteInput(raw);
    if (parsed !== null) {
      setFahrenheitInput(String(celsiusToFahrenheit(parsed)));
    }
  };

  const handleFahrenheitChange = (raw: string): void => {
    setFahrenheitInput(raw);
    const parsed = parseFiniteInput(raw);
    if (parsed !== null) {
      setCelsiusInput(String(fahrenheitToCelsius(parsed)));
    }
  };

  const handlePushGearToCrew = async (): Promise<void> => {
    if (!normalizedRoomCode || isPushingGear) {
      return;
    }
    void triggerLightTick();
    setIsPushingGear(true);
    setGearStatus(null);
    try {
      const { enqueueRoomOp } = await import("@/sync/syncEngine");
      const currentChecklist = useRoomStore.getState().checklist;
      const nextChecklist: Record<string, boolean> = { ...currentChecklist };

      for (const item of layeringPlan.essentials) {
        const slug = item
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 48);
        const itemId = `gear_${slug}`;
        if (!(itemId in currentChecklist)) {
          await enqueueRoomOp({
            roomCode: normalizedRoomCode,
            opType: "CHECKLIST_ADD",
            payload: {
              item_id: itemId,
              id: itemId,
              label: item,
              category: "Gear & Layering",
              priority:
                layeringPlan.coldTier === "freezing"
                  ? "Mandatory"
                  : "Recommended",
              checked: false,
            },
          });
          nextChecklist[itemId] = false;
        }
      }

      useRoomStore.getState().applyRoomSnapshot({
        room_code: normalizedRoomCode,
        checklist_state: nextChecklist,
      });
      void triggerSuccessPulse();
      setGearStatus("Gear items added to Crew Checklist");
    } catch {
      setGearStatus("Could not add gear items right now.");
    } finally {
      setIsPushingGear(false);
    }
  };

  const seasonTone =
    layeringPlan.coldTier === "freezing"
      ? "alert"
      : layeringPlan.seasonTag === "Monsoon Rain" ||
          layeringPlan.coldTier === "chilly"
        ? "advisory"
        : "verified";

  return (
    <div
      data-testid="hill-utilities-panel"
      className="flex flex-col gap-4"
    >
      <EditorialCard
        as="section"
        tone="canvas"
        padding="md"
        aria-label="Altitude and season layering guide"
        className="space-y-4"
      >
        <SectionHeader
          as="h2"
          eyebrow="Packing & Climate"
          title="Altitude & Season Layering Guide"
          subtitle={`Estimated hill conditions for ${layeringPlan.destination} in ${monthLabel} (${profile} pace).`}
          action={
            <StatusBadge
              tone={seasonTone}
              size="sm"
              icon={<Layers className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              {layeringPlan.seasonTag}
            </StatusBadge>
          }
        />

        <div className={cn("grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-3", plateClass)}>
          <MonoMetric
            label="Approx. Elevation"
            value={layeringPlan.elevationM.toLocaleString("en-IN")}
            unit="m"
            hint={`${metersToFeet(layeringPlan.elevationM).toLocaleString("en-IN")} ft`}
            size="md"
          />
          <MonoMetric
            label="Est. Day / Night"
            value={`${layeringPlan.dayTempC} C / ${layeringPlan.nightTempC} C`}
            hint={`${celsiusToFahrenheit(layeringPlan.dayTempC)} F / ${celsiusToFahrenheit(layeringPlan.nightTempC)} F`}
            tone={
              layeringPlan.coldTier === "freezing"
                ? "alert"
                : layeringPlan.coldTier === "chilly"
                  ? "advisory"
                  : "default"
            }
            size="md"
          />
          <MonoMetric
            label="Clothing Tier"
            value={
              layeringPlan.coldTier === "freezing"
                ? "Sub-Zero Layers"
                : layeringPlan.coldTier === "chilly"
                  ? "Warm Layers"
                  : "Light Layers"
            }
            hint={monthLabel}
            size="sm"
          />
        </div>

        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {layeringPlan.essentials.map((item) => (
            <li
              key={item}
              className={cn(
                "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed text-[#132625]",
                highContrast
                  ? "border-[#132625] bg-[#FFFFFF]"
                  : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/55"
              )}
            >
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {normalizedRoomCode ? (
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2.5 border-t pt-3",
              dividerClass
            )}
          >
            <ActionButton
              variant="secondary"
              data-testid="push-gear-to-crew-btn"
              loading={isPushingGear}
              loadingLabel="Adding gear..."
              onClick={() => {
                void handlePushGearToCrew();
              }}
              leftIcon={
                <ClipboardPlus className="h-4 w-4" strokeWidth={1.75} />
              }
            >
              Push Gear to Crew Checklist
            </ActionButton>
            {gearStatus ? (
              <p
                role="status"
                className="text-xs font-medium text-[#1B5E3F]"
              >
                {gearStatus}
              </p>
            ) : (
              <p className="font-mono text-xs text-[#3B5250]">
                {`Room ${normalizedRoomCode}`}
              </p>
            )}
          </div>
        ) : null}
      </EditorialCard>

      <EditorialCard
        as="section"
        tone="canvas"
        padding="md"
        data-testid="solar-calculator-card"
        aria-label="Astronomical sunrise and golden-window calculator"
        className="space-y-4"
      >
        <SectionHeader
          as="h2"
          eyebrow="First Light & Dusk · Offline"
          title="Sunrise & Golden-Window Calculator"
          subtitle={`Calculated offline for ${activeSolarViewpoint.name} (${activeSolarViewpoint.region}) on ${solarMonthLabel} ${solarWindow.day}.`}
          action={
            solarWindow.isWinterEarlyDusk ? (
              <span data-testid="solar-dusk-badge" className="inline-flex">
                <StatusBadge
                  tone="advisory"
                  size="sm"
                  icon={<Sun className="h-3.5 w-3.5" strokeWidth={1.75} />}
                >
                  {"Early Winter Dusk <= 17:15 IST"}
                </StatusBadge>
              </span>
            ) : (
              <span data-testid="solar-dusk-badge" className="inline-flex">
                <StatusBadge
                  tone="verified"
                  size="sm"
                  icon={<Sun className="h-3.5 w-3.5" strokeWidth={1.75} />}
                >
                  Extended Daylight Window
                </StatusBadge>
              </span>
            )
          }
        />

        <div className="flex min-w-0 flex-col gap-3">
          <div
            role="group"
            aria-label="Sunrise viewpoint"
            className="flex min-w-0 max-w-full flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {REGIONAL_SOLAR_VIEWPOINTS.map((vp) => {
              const selected = vp.id === activeSolarViewpoint.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  data-testid={`solar-viewpoint-${vp.id}`}
                  aria-pressed={selected}
                  onClick={() => handleSelectSolarViewpoint(vp.id)}
                  className={cn(
                    "inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    selected
                      ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                      : highContrast
                        ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                        : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] text-[#3B5250] hover:border-[color:var(--pothik-hairline-strong)] hover:text-[#132625]"
                  )}
                >
                  {vp.name}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:max-w-md sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="solar-month-select"
                className="font-mono text-xs uppercase tracking-wider text-[#3B5250]"
              >
                Month
              </label>
              <select
                id="solar-month-select"
                data-testid="solar-month-select"
                value={solarWindow.month}
                onChange={(event) => handleSolarMonthChange(event.target.value)}
                className={fieldClass}
              >
                {MONTH_LABELS.map((label, index) => (
                  <option key={label} value={index + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="solar-day-input"
                className="font-mono text-xs uppercase tracking-wider text-[#3B5250]"
              >
                Day of Month
              </label>
              <input
                id="solar-day-input"
                data-testid="solar-day-input"
                type="number"
                min={1}
                max={31}
                inputMode="numeric"
                value={solarWindow.day}
                onChange={(event) => handleSolarDayChange(event.target.value)}
                className={cn(fieldClass, "font-mono-num")}
              />
            </div>
          </div>
        </div>

        <div className={cn("grid grid-cols-2 gap-3 p-3.5 sm:grid-cols-3", plateClass)}>
          <MonoMetric
            label="First Light Dawn"
            value={solarWindow.dawnIst}
            unit="IST"
            size="md"
          />
          <MonoMetric
            label="Sunrise"
            value={solarWindow.sunriseIst}
            unit="IST"
            tone="verified"
            size="md"
          />
          <MonoMetric
            label="Morning Golden Window"
            value={`${solarWindow.sunriseIst} - ${solarWindow.morningGoldenEndIst}`}
            unit="IST"
            size="sm"
          />
          <MonoMetric
            label="Sunset"
            value={solarWindow.sunsetIst}
            unit="IST"
            tone={solarWindow.isWinterEarlyDusk ? "advisory" : "default"}
            size="md"
          />
          <MonoMetric
            label="Civil Dusk"
            value={solarWindow.duskIst}
            unit="IST"
            tone={solarWindow.isWinterEarlyDusk ? "advisory" : "default"}
            size="md"
          />
          <MonoMetric
            label="Suggested Departure"
            value={solarWindow.recommendedLeaveTimeIst}
            unit="IST"
            hint="35 min before dawn"
            size="md"
          />
        </div>

        {solarWindow.isWinterEarlyDusk ? (
          <div
            className={cn(
              plateClass,
              "border-l-[3px] px-3.5 py-2.5 text-xs leading-relaxed text-[#9A5B10]",
              highContrast ? "border-l-[#132625]" : "border-l-[#C97A1B]"
            )}
          >
            Short winter daylight window: plan ridge returns well before{" "}
            <span className="font-mono-num font-semibold">
              {`${solarWindow.sunsetIst} IST`}
            </span>{" "}
            to avoid fog and unlit hairpin descents after civil dusk.
          </div>
        ) : null}

        <div
          className={cn(
            "flex flex-col gap-1 border-t pt-3 text-xs text-[#3B5250]",
            dividerClass
          )}
        >
          <p className="leading-relaxed text-[#132625]">
            {activeSolarViewpoint.bestViewingNote}
          </p>
          <p className="font-mono-num">
            {`${activeSolarViewpoint.elevationM.toLocaleString("en-IN")} m · ${activeSolarViewpoint.lat.toFixed(4)} N, ${activeSolarViewpoint.lng.toFixed(4)} E · ${Math.floor(solarWindow.daylightMinutes / 60)}h ${solarWindow.daylightMinutes % 60}m daylight`}
          </p>
        </div>
      </EditorialCard>

      <EditorialCard
        as="section"
        tone="canvas"
        padding="md"
        aria-label="Offline INR and hill unit quick calculator"
        className="space-y-4"
      >
        <SectionHeader
          as="h2"
          eyebrow="Offline Quick-Calc"
          title="INR Reference & Hill Unit Converter"
          subtitle="Instant currency viewing reference, elevation conversion, and temperature checks with zero mobile signal."
          action={
            <StatusBadge
              tone="neutral"
              size="sm"
              icon={<Calculator className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              Instant Offline
            </StatusBadge>
          }
        />

        <div className="space-y-3">
          <div className="flex flex-col gap-1.5 sm:max-w-xs">
            <label
              htmlFor="inr-converter-input"
              className="font-mono text-xs uppercase tracking-wider text-[#3B5250]"
            >
              Amount in INR
            </label>
            <input
              id="inr-converter-input"
              data-testid="inr-converter-input"
              type="number"
              min={0}
              step={100}
              inputMode="decimal"
              value={inrInput}
              onChange={(event) => setInrInput(event.target.value)}
              className={cn(fieldClass, "font-mono-num")}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {CONVERTER_CURRENCIES.map((currency) => (
              <div
                key={currency}
                data-testid={`inr-converted-${currency}`}
                className={cn(plateClass, "px-3 py-2.5")}
              >
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#3B5250]">
                  {currency}
                </p>
                <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#132625]">
                  {formatDisplayMoney(parsedInr, currency)}
                </p>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#3B5250]">
            Approximate offline viewing rates · Regional fares settle in INR.
          </p>
        </div>

        <div
          className={cn(
            "grid grid-cols-1 gap-4 border-t pt-4 md:grid-cols-2",
            dividerClass
          )}
        >
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-wider text-[#3B5250]">
              Elevation (Meters and Feet)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="meters-converter-input"
                  className="text-xs text-[#3B5250]"
                >
                  Meters (m)
                </label>
                <input
                  id="meters-converter-input"
                  data-testid="meters-converter-input"
                  type="number"
                  inputMode="decimal"
                  value={metersInput}
                  onChange={(event) => handleMetersChange(event.target.value)}
                  className={cn(fieldClass, "font-mono-num")}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="feet-converter-input"
                  className="text-xs text-[#3B5250]"
                >
                  Feet (ft)
                </label>
                <input
                  id="feet-converter-input"
                  data-testid="feet-converter-input"
                  type="number"
                  inputMode="decimal"
                  value={feetInput}
                  onChange={(event) => handleFeetChange(event.target.value)}
                  className={cn(fieldClass, "font-mono-num")}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-wider text-[#3B5250]">
              Temperature (Celsius and Fahrenheit)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="celsius-converter-input"
                  className="text-xs text-[#3B5250]"
                >
                  Celsius (C)
                </label>
                <input
                  id="celsius-converter-input"
                  data-testid="celsius-converter-input"
                  type="number"
                  inputMode="decimal"
                  value={celsiusInput}
                  onChange={(event) => handleCelsiusChange(event.target.value)}
                  className={cn(fieldClass, "font-mono-num")}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="fahrenheit-converter-input"
                  className="text-xs text-[#3B5250]"
                >
                  Fahrenheit (F)
                </label>
                <input
                  id="fahrenheit-converter-input"
                  data-testid="fahrenheit-converter-input"
                  type="number"
                  inputMode="decimal"
                  value={fahrenheitInput}
                  onChange={(event) => handleFahrenheitChange(event.target.value)}
                  className={cn(fieldClass, "font-mono-num")}
                />
              </div>
            </div>
          </div>
        </div>
      </EditorialCard>
    </div>
  );
}
