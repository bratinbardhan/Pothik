import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { CheckSquare, Receipt, ThumbsUp, Users } from "lucide-react";
import { EditorialCard } from "@/design-system/EditorialCard";
import { EmptyState } from "@/design-system/EmptyState";
import { MonoMetric } from "@/design-system/MonoMetric";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { useRoomStore } from "@/store/useRoomStore";

export default function CrewHubRoute() {
  const { roomCode: routeRoomCode } = useParams<{ roomCode?: string }>();
  const [searchParams] = useSearchParams();
  const isGuestQuery = searchParams.get("guest") === "1";

  const activeRoomCode = useRoomStore((state) => state.roomCode);
  const isGuestMode = useRoomStore((state) => state.isGuestMode);
  const guestName = useRoomStore((state) => state.guestName);
  const members = useRoomStore((state) => state.members);
  const expenses = useRoomStore((state) => state.expenses);
  const hydrateFromRouteParam = useRoomStore(
    (state) => state.hydrateFromRouteParam
  );

  useEffect(() => {
    if (routeRoomCode) {
      hydrateFromRouteParam(routeRoomCode, isGuestQuery);
    }
  }, [routeRoomCode, isGuestQuery, hydrateFromRouteParam]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <SectionHeader
        as="h1"
        eyebrow="03 · Crew Hub"
        title="Shared Trip Room & Ledger"
        subtitle="Coordinate your traveling group, offline packing checklist, stop votes, and private INR expense splits without mandatory guest logins."
        action={
          isGuestMode && activeRoomCode ? (
            <StatusBadge tone="advisory" size="md">
              Guest Access
            </StatusBadge>
          ) : null
        }
      />

      {activeRoomCode ? (
        <EditorialCard
          tone="emerald"
          padding="md"
          aria-label="Active crew room summary"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1B5E3F]/20 pb-3">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-[#3B5250]">
                Active Room Code
              </p>
              <p
                data-testid="active-room-code"
                className="font-mono-num text-2xl font-semibold tracking-tight text-[#132625]"
              >
                {activeRoomCode}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="verified" size="sm">
                Connected
              </StatusBadge>
              {isGuestMode && guestName ? (
                <StatusBadge tone="advisory" size="sm">
                  {`Guest · ${guestName}`}
                </StatusBadge>
              ) : null}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <MonoMetric
              label="Members"
              value={members.length}
              hint="Roster synced"
              size="md"
            />
            <MonoMetric
              label="Expenses"
              value={expenses.length}
              hint="INR ledger entries"
              size="md"
            />
            <MonoMetric
              label="Access Mode"
              value={isGuestMode ? "Guest" : "Member"}
              hint={
                isGuestMode
                  ? "No account required"
                  : "Full room coordination"
              }
              size="md"
            />
          </div>
        </EditorialCard>
      ) : (
        <EmptyState
          title="No active crew room selected"
          description="Open a shared invite link like /crew/GTK-5501 to join directly, or start a room once collaborative controls arrive in Crew Hub."
          icon={<Users className="h-5 w-5" strokeWidth={1.75} />}
        />
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <CheckSquare className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Shared Checklist
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Track permits, warm layers, cash reserves, and medicine offline with conflict-safe syncing on reconnect.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <ThumbsUp className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Stop Voting
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Let everyone vote In or Skip on cafes, viewpoints, and hill detours without losing track in long chat threads.
          </p>
        </EditorialCard>

        <EditorialCard as="article" tone="parchment" padding="md">
          <div className="flex items-center gap-2 text-[#1B5E3F]">
            <Receipt className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-serif text-base font-semibold text-[#132625]">
              Private Settlement
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#3B5250]">
            Calculate exact INR balances and create temporary device-only UPI settlement QRs without storing receiver IDs.
          </p>
        </EditorialCard>
      </div>
    </div>
  );
}
