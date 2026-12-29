import { useRef, useState, type FormEvent, type PointerEvent } from "react";
import { CheckSquare, Plus, ShieldCheck, Square } from "lucide-react";
import type { RoomChecklistItem } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { useShouldDisableMotion } from "@/design-system/motion";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";

const SWIPE_CHECK_THRESHOLD_PX = 56;
const SWIPE_MAX_DRAG_PX = 88;

export const REGIONAL_ESSENTIAL_ITEMS: readonly Omit<
  RoomChecklistItem,
  "checked"
>[] = [
  {
    id: "sikkim-voter-id",
    category: "Permits & IDs",
    label: "Original Voter ID or Passport (Non-Aadhaar for Sikkim PAP)",
    priority: "Mandatory",
  },
  {
    id: "passport-photos",
    category: "Permits & IDs",
    label: "2 Passport-Size Photos per traveler",
    priority: "Mandatory",
  },
  {
    id: "cash-buffer-rangpo",
    category: "Money & Transit",
    label: "Cash INR buffer before Rangpo / Mangan",
    priority: "Mandatory",
  },
  {
    id: "hill-fleece-shell",
    category: "Clothing & Health",
    label: "Layered fleece, rain shell & motion-sickness kit",
    priority: "Recommended",
  },
] as const;

export interface CrewChecklistPanelProps {
  items: readonly RoomChecklistItem[];
  checklistState: Record<string, boolean>;
  onToggleItem: (item: RoomChecklistItem, nextChecked: boolean) => void;
  onAddItem: (item: RoomChecklistItem) => void;
  onLoadRegionalEssentials: () => void;
}

function slugifyChecklistId(label: string): string {
  const base = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base.length > 0 ? base : `item-${Date.now().toString(36)}`;
}

function prettifyKeyLabel(key: string): string {
  return key
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

interface SwipeChecklistRowProps {
  item: RoomChecklistItem;
  disableMotion: boolean;
  onToggleItem: (item: RoomChecklistItem, nextChecked: boolean) => void;
}

function SwipeChecklistRow({
  item,
  disableMotion,
  onToggleItem,
}: SwipeChecklistRowProps) {
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const dragDxRef = useRef<number>(0);
  const swipingRef = useRef<boolean>(false);
  const suppressClickRef = useRef<boolean>(false);

  const [dragDx, setDragDx] = useState(0);

  const resetGesture = (): void => {
    startXRef.current = null;
    startYRef.current = null;
    dragDxRef.current = 0;
    swipingRef.current = false;
    setDragDx(0);
  };

  const handlePointerDown = (event: PointerEvent<HTMLLIElement>): void => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    suppressClickRef.current = false;
    startXRef.current = event.clientX;
    startYRef.current = event.clientY;
    dragDxRef.current = 0;
    swipingRef.current = false;
  };

  const handlePointerMove = (event: PointerEvent<HTMLLIElement>): void => {
    if (startXRef.current === null) {
      return;
    }
    const rawDx = event.clientX - startXRef.current;
    const rawDy =
      startYRef.current !== null ? event.clientY - startYRef.current : 0;

    if (
      !swipingRef.current &&
      Math.abs(rawDy) > 16 &&
      Math.abs(rawDy) > Math.abs(rawDx)
    ) {
      resetGesture();
      return;
    }

    const nextDx = Math.min(SWIPE_MAX_DRAG_PX, Math.max(0, rawDx));
    dragDxRef.current = nextDx;
    if (nextDx > 6) {
      swipingRef.current = true;
    }
    if (!disableMotion) {
      setDragDx(nextDx);
    }
  };

  const handlePointerUp = (): void => {
    if (startXRef.current === null) {
      return;
    }
    const finalDx = dragDxRef.current;
    resetGesture();

    if (finalDx >= SWIPE_CHECK_THRESHOLD_PX) {
      suppressClickRef.current = true;
      void triggerLightTick();
      onToggleItem(item, !item.checked);
    }
  };

  const handleButtonClick = (): void => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    void triggerLightTick();
    onToggleItem(item, !item.checked);
  };

  const showReveal = !disableMotion && dragDx > 0;

  return (
    <li
      data-testid={`checklist-swipe-row-${item.id}`}
      data-swipe-static={disableMotion ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={resetGesture}
      className="relative overflow-hidden rounded-xl touch-pan-y"
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center bg-[#1B5E3F] px-3.5 text-xs font-semibold text-[#FBF9F4] transition-opacity duration-150",
          showReveal ? "opacity-100" : "opacity-0"
        )}
      >
        Toggle Check
      </div>

      <button
        type="button"
        role="checkbox"
        aria-checked={item.checked}
        onClick={handleButtonClick}
        style={
          showReveal ? { transform: `translateX(${dragDx}px)` } : undefined
        }
        className={cn(
          "relative flex min-h-[56px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
          item.checked
            ? "border-[#1B5E3F]/35 bg-[#1B5E3F]/[0.04]"
            : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] hover:border-[color:var(--pothik-hairline-strong)]"
        )}
      >
        {item.checked ? (
          <CheckSquare
            className="h-5 w-5 shrink-0 text-[#1B5E3F]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        ) : (
          <Square
            className="h-5 w-5 shrink-0 text-[#3B5250]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
        <span className="min-w-0 flex-1 space-y-0.5">
          <span
            className={cn(
              "block text-sm leading-snug",
              item.checked
                ? "text-[#3B5250] line-through"
                : "font-medium text-[#132625]"
            )}
          >
            {item.label}
          </span>
          {item.category ? (
            <span className="block text-xs text-[#3B5250]">
              {item.category}
            </span>
          ) : null}
        </span>
        {item.priority === "Mandatory" ? (
          <StatusBadge
            tone={item.checked ? "verified" : "advisory"}
            size="sm"
            className="shrink-0"
          >
            Mandatory
          </StatusBadge>
        ) : null}
      </button>
    </li>
  );
}

export function CrewChecklistPanel({
  items,
  checklistState,
  onToggleItem,
  onAddItem,
  onLoadRegionalEssentials,
}: CrewChecklistPanelProps) {
  const shouldDisableMotion = useShouldDisableMotion();
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const swipeStatic = shouldDisableMotion || reduceMotion;
  const [draftLabel, setDraftLabel] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const mergedItems: RoomChecklistItem[] = [];
  const seenKeys = new Set<string>();

  for (const item of items) {
    const key = item.id.trim() || item.label.trim();
    if (!key || seenKeys.has(key.toLowerCase())) {
      continue;
    }
    seenKeys.add(key.toLowerCase());
    const resolvedChecked =
      key in checklistState ? Boolean(checklistState[key]) : Boolean(item.checked);
    mergedItems.push({
      ...item,
      id: key,
      checked: resolvedChecked,
    });
  }

  for (const [key, checked] of Object.entries(checklistState)) {
    if (!key.trim() || seenKeys.has(key.toLowerCase())) {
      continue;
    }
    seenKeys.add(key.toLowerCase());
    mergedItems.push({
      id: key,
      label: prettifyKeyLabel(key),
      category: "Crew Checklist",
      checked: Boolean(checked),
    });
  }

  const packedCount = mergedItems.filter((item) => item.checked).length;

  const handleAddSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = draftLabel.trim().replace(/\s+/g, " ");
    if (trimmed.length === 0) {
      setDraftError("Enter a permit document or packing item to add.");
      return;
    }
    setDraftError(null);
    const baseId = slugifyChecklistId(trimmed);
    const uniqueId = seenKeys.has(baseId.toLowerCase())
      ? `${baseId}-${mergedItems.length + 1}`
      : baseId;

    void triggerLightTick();
    onAddItem({
      id: uniqueId,
      label: trimmed.slice(0, 120),
      category: "Crew Checklist",
      priority: "Recommended",
      checked: false,
    });
    setDraftLabel("");
  };

  return (
    <EditorialCard
      as="section"
      tone="canvas"
      padding="md"
      aria-label="Crew permit and packing checklist"
      className="min-w-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[color:var(--pothik-hairline)] pb-3.5">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-[#132625]">
            Permit &amp; Packing Checklist
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-[#3B5250]">
            Track shared documents, warm layers, and road essentials offline. Swipe right or tap to check.
          </p>
        </div>

        <StatusBadge
          tone={
            mergedItems.length > 0 && packedCount === mergedItems.length
              ? "verified"
              : "neutral"
          }
          mono
          size="sm"
        >
          {`${packedCount} / ${mergedItems.length} packed`}
        </StatusBadge>
      </div>

      {mergedItems.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="font-display text-base font-semibold text-[#132625]">
                Start with field-checked hill essentials
              </p>
              <p className="text-xs leading-relaxed text-[#3B5250]">
                Adds non-Aadhaar Sikkim permit IDs, passport photos, cash buffer, and mountain layers.
              </p>
            </div>
            <ActionButton
              variant="primary"
              leftIcon={<ShieldCheck className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => {
                void triggerLightTick();
                onLoadRegionalEssentials();
              }}
              className="rounded-xl"
            >
              Load Sikkim &amp; Hill Essentials
            </ActionButton>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleAddSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <div className="min-w-0 flex-1">
          <label
            htmlFor="crew-checklist-add-input"
            className="mb-1.5 block text-xs font-medium text-[#3B5250]"
          >
            Add permit or packing item
          </label>
          <input
            id="crew-checklist-add-input"
            type="text"
            value={draftLabel}
            onChange={(event) => {
              setDraftLabel(event.target.value);
              if (draftError) {
                setDraftError(null);
              }
            }}
            placeholder="e.g., Original Voter ID"
            maxLength={120}
            className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
          />
        </div>
        <div className="sm:self-end">
          <ActionButton
            type="submit"
            variant="secondary"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            className="w-full rounded-xl border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] sm:w-auto"
          >
            Add Item
          </ActionButton>
        </div>
      </form>

      {draftError ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#B83227]">
          {draftError}
        </p>
      ) : null}

      {mergedItems.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2">
          {mergedItems.map((item) => (
            <SwipeChecklistRow
              key={item.id}
              item={item}
              disableMotion={swipeStatic}
              onToggleItem={onToggleItem}
            />
          ))}
        </ul>
      ) : null}
    </EditorialCard>
  );
}
