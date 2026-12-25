import { useState, type FormEvent } from "react";
import { Check, Link2, UserPlus, Users } from "lucide-react";
import type { RoomMember } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { StatusBadge } from "@/design-system/StatusBadge";
import { buildCrewRoutePath } from "@/utils/urlSync";

export interface CrewRosterPanelProps {
  roomCode: string;
  members: readonly RoomMember[];
  guestName: string;
  onJoinAsGuest: (displayName: string) => void;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) {
    return "G";
  }
  const first = parts[0]?.charAt(0) ?? "G";
  const second = parts.length > 1 ? (parts[1]?.charAt(0) ?? "") : "";
  return `${first}${second}`.toUpperCase();
}

export function CrewRosterPanel({
  roomCode,
  members,
  guestName,
  onJoinAsGuest,
}: CrewRosterPanelProps) {
  const [nameInput, setNameInput] = useState(guestName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "copied" | "fallback">(
    "idle"
  );

  const guestLinkPath = buildCrewRoutePath(roomCode, { guest: true });
  const guestShareUrl =
    typeof window !== "undefined" && window.location.origin
      ? `${window.location.origin}${guestLinkPath}`
      : guestLinkPath;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = nameInput.trim().replace(/\s+/g, " ");
    if (trimmed.length === 0) {
      setNameError("Enter a short display name so your crew recognizes you.");
      return;
    }
    setNameError(null);
    onJoinAsGuest(trimmed.slice(0, 60));
    void triggerSuccessPulse();
  };

  const handleCopyInvite = async (): Promise<void> => {
    void triggerLightTick();
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await navigator.clipboard.writeText(guestShareUrl);
        setCopyFeedback("copied");
        return;
      }
      setCopyFeedback("fallback");
    } catch {
      setCopyFeedback("fallback");
    }
  };

  return (
    <EditorialCard as="section" tone="canvas" padding="md" aria-label="Crew roster">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#132625]/12 pb-3">
        <div className="flex items-center gap-2">
          <Users
            className="h-4 w-4 shrink-0 text-[#1B5E3F]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <h2 className="font-serif text-lg font-semibold text-[#132625]">
            Crew Roster
          </h2>
          <StatusBadge tone="neutral" mono size="sm">
            {members.length}
          </StatusBadge>
        </div>

        <ActionButton
          variant="secondary"
          leftIcon={
            copyFeedback === "copied" ? (
              <Check className="h-4 w-4 text-[#1B5E3F]" strokeWidth={1.75} />
            ) : (
              <Link2 className="h-4 w-4" strokeWidth={1.75} />
            )
          }
          onClick={() => {
            void handleCopyInvite();
          }}
        >
          {copyFeedback === "copied" ? "Guest link copied" : "Copy Guest Link"}
        </ActionButton>
      </div>

      {copyFeedback === "fallback" ? (
        <div className="mt-3 rounded-lg border border-[#132625]/15 bg-[#F1ECE1] px-3 py-2">
          <p className="text-xs font-medium text-[#3B5250]">
            Share this guest link directly:
          </p>
          <p className="mt-0.5 break-all font-mono text-xs text-[#132625]">
            {guestShareUrl}
          </p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label
            htmlFor="crew-guest-name-input"
            className="mb-1 block text-xs font-medium text-[#3B5250]"
          >
            Your name for this crew
          </label>
          <input
            id="crew-guest-name-input"
            type="text"
            value={nameInput}
            onChange={(event) => {
              setNameInput(event.target.value);
              if (nameError) {
                setNameError(null);
              }
            }}
            placeholder="e.g., Bratin"
            maxLength={60}
            className="min-h-[44px] w-full rounded-lg border border-[#132625]/20 bg-[#FBF9F4] px-3 text-sm text-[#132625] placeholder:text-[#3B5250]/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
          />
        </div>
        <div className="sm:self-end">
          <ActionButton
            type="submit"
            variant="primary"
            leftIcon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}
            className="w-full sm:w-auto"
          >
            Join Crew
          </ActionButton>
        </div>
      </form>

      {nameError ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#B83227]">
          {nameError}
        </p>
      ) : null}

      {members.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Travelers in room">
          {members.map((member) => {
            const isSelf =
              guestName.trim().length > 0 &&
              member.name.trim().toLowerCase() === guestName.trim().toLowerCase();
            return (
              <li
                key={member.name.trim().toLowerCase()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#132625]/12 bg-[#F1ECE1]/70 px-3 py-1.5"
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1B5E3F]/12 font-mono text-xs font-semibold text-[#1B5E3F]"
                >
                  {getInitials(member.name)}
                </span>
                <span className="text-sm font-medium text-[#132625]">
                  {member.name}
                </span>
                {member.origin ? (
                  <span className="hidden text-xs text-[#3B5250] sm:inline">
                    {member.origin}
                  </span>
                ) : null}
                {isSelf ? (
                  <StatusBadge tone="verified" size="sm">
                    You
                  </StatusBadge>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-xs leading-relaxed text-[#3B5250]">
          No travelers added yet. Enter your display name above to join right away — no account required.
        </p>
      )}
    </EditorialCard>
  );
}
