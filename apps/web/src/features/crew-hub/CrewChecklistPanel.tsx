import { useState, type FormEvent } from "react";
import { CheckSquare, Plus, ShieldCheck, Square } from "lucide-react";
import type { RoomChecklistItem } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
import { cn } from "@/utils/cn";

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

export function CrewChecklistPanel({
  items,
  checklistState,
  onToggleItem,
  onAddItem,
  onLoadRegionalEssentials,
}: CrewChecklistPanelProps) {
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
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#132625]/12 pb-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#132625]">
            Permit &amp; Packing Checklist
          </h2>
          <p className="mt-0.5 text-xs text-[#3B5250]">
            Track shared documents, warm layers, and road essentials offline with conflict-safe syncing.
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
        <div className="mt-4 rounded-xl border border-[#1B5E3F]/20 bg-[#1B5E3F]/[0.06] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#132625]">
                Start with field-checked hill essentials
              </p>
              <p className="text-xs text-[#3B5250]">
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
            >
              Load Sikkim &amp; Hill Essentials
            </ActionButton>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleAddSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label
            htmlFor="crew-checklist-add-input"
            className="mb-1 block text-xs font-medium text-[#3B5250]"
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
            className="min-h-[44px] w-full rounded-lg border border-[#132625]/20 bg-[#FBF9F4] px-3 text-sm text-[#132625] placeholder:text-[#3B5250]/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          />
        </div>
        <div className="sm:self-end">
          <ActionButton
            type="submit"
            variant="secondary"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            className="w-full sm:w-auto"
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
          {mergedItems.map((item) => {
            const nextChecked = !item.checked;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={item.checked}
                  onClick={() => {
                    void triggerLightTick();
                    onToggleItem(item, nextChecked);
                  }}
                  className={cn(
                    "flex min-h-[44px] w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    item.checked
                      ? "border-[#1B5E3F]/25 bg-[#1B5E3F]/[0.06]"
                      : "border-[#132625]/12 bg-[#F1ECE1]/45 hover:border-[#132625]/25"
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
                  <span
                    className={cn(
                      "min-w-0 flex-1 text-sm leading-snug",
                      item.checked
                        ? "text-[#3B5250] line-through"
                        : "font-medium text-[#132625]"
                    )}
                  >
                    {item.label}
                  </span>
                  {item.priority === "Mandatory" ? (
                    <StatusBadge
                      tone={item.checked ? "verified" : "advisory"}
                      size="sm"
                    >
                      Mandatory
                    </StatusBadge>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </EditorialCard>
  );
}
