import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckSquare,
  Cloud,
  Compass,
  LogOut,
  PlusCircle,
  Receipt,
  RefreshCw,
  Share2,
  ThumbsUp,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import * as m from "motion/react-m";
import { pothikApi } from "@/api/client";
import type {
  RoomChecklistItem,
  RoomExpense,
  RoomMember,
  StopVoteEntry,
  TripRoomSnapshot,
} from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { useShouldDisableMotion } from "@/design-system/motion";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  getPendingOps,
  loadCachedRoom,
  saveCachedRoom,
} from "@/sync/offlineStore";
import {
  enqueueRoomOp,
  flushAllPendingOps,
  flushRoomOps,
  mergeRoomSnapshotWithPendingOps,
} from "@/sync/syncEngine";
import { cn } from "@/utils/cn";
import { buildCrewRoutePath, normalizeRoomCode } from "@/utils/urlSync";
import {
  CrewChecklistPanel,
  REGIONAL_ESSENTIAL_ITEMS,
} from "./CrewChecklistPanel";
import { CrewRosterPanel } from "./CrewRosterPanel";
import type { SettlementTransfer } from "./expenseMath";
import {
  ExpenseLedgerPanel,
  type AddExpenseFormInput,
} from "./ExpenseLedgerPanel";
import { FairMeetupPanel } from "./FairMeetupPanel";
import { connectRoomSocket } from "./roomSocket";
import { StopVotingPanel, type CandidateStopItem } from "./StopVotingPanel";

const LazyUpiSettleSheet = lazy(() => import("./UpiSettleSheet"));
const LazySharePreviewModal = lazy(
  () => import("@/components/sharing/SharePreviewModal")
);

type CrewHubTab = "crew_votes" | "checklist" | "expenses" | "meetup";

const DEFAULT_CANDIDATE_STOPS: readonly CandidateStopItem[] = [
  {
    id: "tiger-hill-sunrise",
    label: "Tiger Hill Sunrise",
    subtitle: "Early dawn ridge viewpoint",
  },
  {
    id: "rangpo-tea-halt",
    label: "Rangpo Tea Halt",
    subtitle: "WB-SK border handoff break",
  },
  {
    id: "mg-marg-evening",
    label: "MG Marg Evening Walk",
    subtitle: "Pedestrian town promenade",
  },
] as const;

interface RoomMetadataState {
  origin: string;
  destination: string;
  days: number;
}

function slugifyStopId(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug.length > 0 ? slug : `stop-${Date.now().toString(36)}`;
}

function makeOfflineRoomCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `PTH-${digits}`;
}

function makeClientUuid(prefix: string): string {
  try {
    if (
      typeof globalThis.crypto !== "undefined" &&
      typeof globalThis.crypto.randomUUID === "function"
    ) {
      return `${prefix}-${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Fall back to timestamp + random entropy.
  }
  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${timePart}-${randPart}`;
}

function buildSnapshotFromCurrentState(
  roomCode: string,
  meta: RoomMetadataState,
  checklistItems: readonly RoomChecklistItem[],
  overrides?: {
    members?: RoomMember[];
    expenses?: RoomExpense[];
    checklist?: RoomChecklistItem[];
    checklist_state?: Record<string, boolean>;
    stop_votes?: Record<string, StopVoteEntry>;
  }
): TripRoomSnapshot {
  const roomState = useRoomStore.getState();
  return {
    room_code: roomCode,
    origin: meta.origin,
    destination: meta.destination,
    days: meta.days,
    members: overrides?.members ?? [...roomState.members],
    expenses: overrides?.expenses ?? [...roomState.expenses],
    checklist: overrides?.checklist ? [...overrides.checklist] : [...checklistItems],
    checklist_state: overrides?.checklist_state ?? { ...roomState.checklist },
    stop_votes: overrides?.stop_votes ?? { ...roomState.stopVotes },
  };
}

function deriveChecklistItemsFromSnapshot(
  snapshot: Partial<TripRoomSnapshot>,
  existingItems: readonly RoomChecklistItem[]
): RoomChecklistItem[] {
  if (Array.isArray(snapshot.checklist) && snapshot.checklist.length > 0) {
    return snapshot.checklist.map((item) => ({ ...item }));
  }
  return [...existingItems];
}

export function CrewHubPage() {
  const navigate = useNavigate();

  const tripOrigin = useTripStore((state) => state.origin);
  const tripDestination = useTripStore((state) => state.destination);
  const tripDays = useTripStore((state) => state.days);
  const tripProfile = useTripStore((state) => state.profile);

  const activeRoomCode = useRoomStore((state) => state.roomCode);
  const isGuestMode = useRoomStore((state) => state.isGuestMode);
  const guestName = useRoomStore((state) => state.guestName);
  const members = useRoomStore((state) => state.members);
  const expenses = useRoomStore((state) => state.expenses);
  const checklistState = useRoomStore((state) => state.checklist);
  const stopVotes = useRoomStore((state) => state.stopVotes);
  const wsConnected = useRoomStore((state) => state.wsConnected);
  const hydrateFromRouteParam = useRoomStore(
    (state) => state.hydrateFromRouteParam
  );
  const setGuestName = useRoomStore((state) => state.setGuestName);
  const applyRoomSnapshot = useRoomStore((state) => state.applyRoomSnapshot);
  const setWsConnected = useRoomStore((state) => state.setWsConnected);
  const clearRoom = useRoomStore((state) => state.clearRoom);

  const isOnline = useConnectivityStore((state) => state.isOnline);
  const pendingOpsCount = useConnectivityStore((state) => state.pendingOpsCount);
  const isSyncing = useConnectivityStore((state) => state.isSyncing);
  const lastSyncError = useConnectivityStore((state) => state.lastSyncError);
  const displayCurrency = usePreferencesStore((state) => state.displayCurrency);
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const shouldDisableMotion = useShouldDisableMotion();
  const disableTabMotion =
    shouldDisableMotion || trailMode || reduceMotion || highContrast;

  const [activeTab, setActiveTab] = useState<CrewHubTab>("crew_votes");
  const [checklistItems, setChecklistItems] = useState<RoomChecklistItem[]>([]);
  const [upiSheetMounted, setUpiSheetMounted] = useState(false);
  const [upiSheetOpen, setUpiSheetOpen] = useState(false);
  const [activeTransfer, setActiveTransfer] = useState<SettlementTransfer | null>(
    null
  );
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [roomMeta, setRoomMeta] = useState<RoomMetadataState>({
    origin: tripOrigin,
    destination: tripDestination,
    days: tripDays,
  });

  // Lobby create/join state
  const [createName, setCreateName] = useState(guestName);
  const [createLabel, setCreateLabel] = useState(
    `${tripOrigin} to ${tripDestination}`
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [joinName, setJoinName] = useState(guestName);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isRefreshingCrew, setIsRefreshingCrew] = useState(false);

  const pullStartYRef = useRef<number | null>(null);

  const checklistItemsRef = useRef<RoomChecklistItem[]>(checklistItems);
  checklistItemsRef.current = checklistItems;
  const roomMetaRef = useRef<RoomMetadataState>(roomMeta);
  roomMetaRef.current = roomMeta;
  const userMutatedRoomRef = useRef(false);
  const prevRoomCodeRef = useRef<string | null>(activeRoomCode);

  useEffect(() => {
    const previous = prevRoomCodeRef.current;
    prevRoomCodeRef.current = activeRoomCode;
    if (previous !== null && previous !== activeRoomCode) {
      userMutatedRoomRef.current = false;
      setChecklistItems([]);
      setActiveTab("crew_votes");
      setUpiSheetOpen(false);
      setActiveTransfer(null);
      setShareModalOpen(false);
      setRoomMeta({
        origin: tripOrigin,
        destination: tripDestination,
        days: tripDays,
      });
    }
  }, [activeRoomCode, tripDays, tripDestination, tripOrigin]);

  useEffect(() => {
    if (!activeRoomCode) {
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const applyMergedSnapshot = async (
      rawSnapshot: TripRoomSnapshot
    ): Promise<void> => {
      try {
        const pending = await getPendingOps({
          roomCode: activeRoomCode,
          status: "pending",
        });
        if (cancelled) {
          return;
        }
        const merged = mergeRoomSnapshotWithPendingOps(rawSnapshot, pending);
        await saveCachedRoom(activeRoomCode, merged);
        if (cancelled) {
          return;
        }
        if (merged.origin || merged.destination || merged.days) {
          setRoomMeta((prev) => ({
            origin: merged.origin ?? prev.origin,
            destination: merged.destination ?? prev.destination,
            days: merged.days ?? prev.days,
          }));
        }
        setChecklistItems((prev) =>
          deriveChecklistItemsFromSnapshot(merged, prev)
        );
        applyRoomSnapshot(merged);
      } catch {
        // Keep active session state intact if local storage or merge fails.
      }
    };

    const hydrateRoom = async (): Promise<void> => {
      try {
        const cached = await loadCachedRoom(activeRoomCode);
        if (!cancelled && cached && !userMutatedRoomRef.current) {
          await applyMergedSnapshot(cached.snapshot);
        }
      } catch {
        // Silent fallback when offline cache is empty or unavailable.
      }

      if (cancelled || !isOnline) {
        return;
      }

      try {
        const remote = await pothikApi.getRoom(activeRoomCode, {
          signal: controller.signal,
        });
        if (!cancelled && remote) {
          await applyMergedSnapshot(remote);
        }
      } catch {
        // Offline or unreachable rooms rely silently on cached or local state.
      }
    };

    void hydrateRoom();

    let socketHandle: { close: () => void } | null = null;
    if (isOnline) {
      socketHandle = connectRoomSocket({
        roomCode: activeRoomCode,
        onStatusChange: (connected) => {
          if (!cancelled) {
            setWsConnected(connected);
          }
        },
        onRemoteSnapshot: (partial) => {
          if (cancelled) {
            return;
          }
          const base = buildSnapshotFromCurrentState(
            activeRoomCode,
            roomMetaRef.current,
            checklistItemsRef.current
          );
          const combined: TripRoomSnapshot = {
            ...base,
            ...(partial.room_code ? { room_code: partial.room_code } : {}),
            ...(partial.origin ? { origin: partial.origin } : {}),
            ...(partial.destination
              ? { destination: partial.destination }
              : {}),
            ...(typeof partial.days === "number" ? { days: partial.days } : {}),
            ...(Array.isArray(partial.members)
              ? { members: partial.members }
              : {}),
            ...(Array.isArray(partial.expenses)
              ? { expenses: partial.expenses }
              : {}),
            ...(Array.isArray(partial.checklist)
              ? { checklist: partial.checklist }
              : {}),
            ...(partial.checklist_state
              ? { checklist_state: partial.checklist_state }
              : {}),
            ...(partial.stop_votes ? { stop_votes: partial.stop_votes } : {}),
          };
          void applyMergedSnapshot(combined);
        },
      });
    } else {
      setWsConnected(false);
    }

    return () => {
      cancelled = true;
      controller.abort();
      socketHandle?.close();
      setWsConnected(false);
    };
  }, [activeRoomCode, applyRoomSnapshot, isOnline, setWsConnected]);

  const persistAndQueueOp = useCallback(
    async (
      nextSnapshot: TripRoomSnapshot,
      opType:
        | "MEMBER_JOIN"
        | "EXPENSE_ADD"
        | "EXPENSE_DELETE"
        | "STOP_VOTE"
        | "CHECKLIST_ADD"
        | "CHECKLIST_TOGGLE",
      payload: Record<string, unknown>,
      clientUuid?: string
    ): Promise<void> => {
      if (!activeRoomCode) {
        return;
      }
      userMutatedRoomRef.current = true;
      applyRoomSnapshot(nextSnapshot);
      if (Array.isArray(nextSnapshot.checklist)) {
        setChecklistItems(nextSnapshot.checklist.map((item) => ({ ...item })));
      }
      await saveCachedRoom(activeRoomCode, nextSnapshot);
      await enqueueRoomOp({
        roomCode: activeRoomCode,
        opType,
        payload,
        ...(clientUuid ? { clientUuid } : {}),
      });
      if (useConnectivityStore.getState().isOnline) {
        void flushRoomOps(activeRoomCode);
      }
    },
    [activeRoomCode, applyRoomSnapshot]
  );

  const handleAddExpense = (input: AddExpenseFormInput): void => {
    if (!activeRoomCode) {
      return;
    }
    const clientUuid = makeClientUuid("exp");
    const newExpense: RoomExpense = {
      room_code: activeRoomCode,
      paid_by: input.paidBy,
      category: input.category,
      amount: input.amountInr,
      note: input.title,
      client_uuid: clientUuid,
      created_at: new Date().toISOString(),
    };
    const nextExpenses: RoomExpense[] = [newExpense, ...expenses];
    const nextSnapshot = buildSnapshotFromCurrentState(
      activeRoomCode,
      roomMeta,
      checklistItems,
      { expenses: nextExpenses }
    );

    void persistAndQueueOp(
      nextSnapshot,
      "EXPENSE_ADD",
      {
        client_uuid: clientUuid,
        paid_by: input.paidBy,
        category: input.category,
        amount: input.amountInr,
        note: input.title,
        ...(input.splitBetween.length > 0
          ? { split_between: input.splitBetween }
          : {}),
      },
      clientUuid
    );
  };

  const handleDeleteExpense = (targetExpense: RoomExpense): void => {
    if (!activeRoomCode) {
      return;
    }
    const targetUuid =
      typeof targetExpense.client_uuid === "string" &&
      targetExpense.client_uuid.trim().length > 0
        ? targetExpense.client_uuid.trim()
        : undefined;
    const targetId =
      typeof targetExpense.id === "number" ? targetExpense.id : undefined;

    const nextExpenses = expenses.filter((entry) => {
      if (targetUuid && entry.client_uuid === targetUuid) {
        return false;
      }
      if (targetId !== undefined && entry.id === targetId) {
        return false;
      }
      if (!targetUuid && targetId === undefined && entry === targetExpense) {
        return false;
      }
      return true;
    });

    const nextSnapshot = buildSnapshotFromCurrentState(
      activeRoomCode,
      roomMeta,
      checklistItems,
      { expenses: nextExpenses }
    );

    void persistAndQueueOp(
      nextSnapshot,
      "EXPENSE_DELETE",
      {
        ...(targetUuid ? { client_uuid: targetUuid } : {}),
        ...(targetId !== undefined ? { expense_id: targetId } : {}),
      },
      targetUuid
    );
  };

  const handleOpenUpiSettle = (transfer: SettlementTransfer): void => {
    setActiveTransfer(transfer);
    setUpiSheetMounted(true);
    setUpiSheetOpen(true);
  };

  const handleJoinAsGuest = (displayName: string): void => {
    if (!activeRoomCode) {
      return;
    }
    const cleanName = displayName.trim().slice(0, 60);
    if (!cleanName) {
      return;
    }
    setGuestName(cleanName);

    const existing = members.some(
      (member) => member.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    const nextMembers: RoomMember[] = existing
      ? [...members]
      : [...members, { name: cleanName, origin: roomMeta.origin }];

    const nextSnapshot = buildSnapshotFromCurrentState(
      activeRoomCode,
      roomMeta,
      checklistItems,
      { members: nextMembers }
    );

    void persistAndQueueOp(nextSnapshot, "MEMBER_JOIN", {
      member_name: cleanName,
      origin: roomMeta.origin,
    });
  };

  const handleCastVote = (
    stopId: string,
    stopLabel: string,
    vote: "in" | "skip"
  ): void => {
    if (!activeRoomCode) {
      return;
    }
    const voter = guestName.trim() || "Guest";
    const voteKey = `${stopId}::${voter.toLowerCase()}`;

    const nextVotes: Record<string, StopVoteEntry> = {};
    for (const [key, entry] of Object.entries(stopVotes)) {
      if (
        entry.stop_id.trim().toLowerCase() === stopId.toLowerCase() &&
        entry.voter.trim().toLowerCase() === voter.toLowerCase()
      ) {
        continue;
      }
      nextVotes[key] = entry;
    }
    nextVotes[voteKey] = {
      stop_id: stopId,
      label: stopLabel,
      voter,
      vote,
      updated_at: new Date().toISOString(),
    };

    const nextSnapshot = buildSnapshotFromCurrentState(
      activeRoomCode,
      roomMeta,
      checklistItems,
      { stop_votes: nextVotes }
    );

    void persistAndQueueOp(nextSnapshot, "STOP_VOTE", {
      stop_id: stopId,
      label: stopLabel,
      voter,
      vote,
    });
  };

  const handleProposeStop = (stopLabel: string): void => {
    const cleanLabel = stopLabel.trim().slice(0, 80);
    if (!cleanLabel) {
      return;
    }
    const stopId = slugifyStopId(cleanLabel);
    handleCastVote(stopId, cleanLabel, "in");
  };

  const handleToggleChecklistItem = (
    item: RoomChecklistItem,
    nextChecked: boolean
  ): void => {
    if (!activeRoomCode) {
      return;
    }
    const itemKey = item.id.trim();
    const nextChecklistState: Record<string, boolean> = {
      ...checklistState,
      [itemKey]: nextChecked,
    };
    const found = checklistItems.some((entry) => entry.id === itemKey);
    const nextItems: RoomChecklistItem[] = found
      ? checklistItems.map((entry) =>
          entry.id === itemKey ? { ...entry, checked: nextChecked } : entry
        )
      : [...checklistItems, { ...item, checked: nextChecked }];

    const nextSnapshot = buildSnapshotFromCurrentState(
      activeRoomCode,
      roomMeta,
      checklistItems,
      { checklist: nextItems, checklist_state: nextChecklistState }
    );

    void persistAndQueueOp(nextSnapshot, "CHECKLIST_TOGGLE", {
      item_id: itemKey,
      label: item.label,
      checked: nextChecked,
    });
  };

  const handleAddChecklistItem = (item: RoomChecklistItem): void => {
    if (!activeRoomCode) {
      return;
    }
    const nextItems: RoomChecklistItem[] = [...checklistItems, { ...item }];
    const nextChecklistState: Record<string, boolean> = {
      ...checklistState,
      [item.id]: Boolean(item.checked),
    };
    const nextSnapshot = buildSnapshotFromCurrentState(
      activeRoomCode,
      roomMeta,
      checklistItems,
      { checklist: nextItems, checklist_state: nextChecklistState }
    );

    void persistAndQueueOp(nextSnapshot, "CHECKLIST_ADD", {
      item_id: item.id,
      label: item.label,
      category: item.category ?? "Crew Checklist",
      priority: item.priority ?? "Recommended",
      checked: Boolean(item.checked),
    });
  };

  const handleLoadRegionalEssentials = (): void => {
    if (!activeRoomCode) {
      return;
    }
    const existingIds = new Set(
      checklistItems.map((entry) => entry.id.trim().toLowerCase())
    );
    const toAdd = REGIONAL_ESSENTIAL_ITEMS.filter(
      (entry) => !existingIds.has(entry.id.toLowerCase())
    ).map((entry) => ({
      ...entry,
      checked: Boolean(checklistState[entry.id]),
    }));
    if (toAdd.length === 0) {
      return;
    }

    const nextItems = [...checklistItems, ...toAdd];
    const nextChecklistState: Record<string, boolean> = { ...checklistState };
    for (const item of toAdd) {
      nextChecklistState[item.id] = Boolean(item.checked);
    }

    const nextSnapshot = buildSnapshotFromCurrentState(
      activeRoomCode,
      roomMeta,
      checklistItems,
      { checklist: nextItems, checklist_state: nextChecklistState }
    );
    userMutatedRoomRef.current = true;
    applyRoomSnapshot(nextSnapshot);
    setChecklistItems(nextItems);
    void (async () => {
      await saveCachedRoom(activeRoomCode, nextSnapshot);
      for (const item of toAdd) {
        await enqueueRoomOp({
          roomCode: activeRoomCode,
          opType: "CHECKLIST_ADD",
          payload: {
            item_id: item.id,
            label: item.label,
            category: item.category ?? "Crew Checklist",
            priority: item.priority ?? "Recommended",
            checked: Boolean(item.checked),
          },
        });
      }
      if (useConnectivityStore.getState().isOnline) {
        void flushRoomOps(activeRoomCode);
      }
    })();
  };

  const handleCreateRoom = async (
    event: FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    const cleanName = createName.trim().replace(/\s+/g, " ");
    if (!cleanName) {
      setCreateError("Enter your display name to create a crew room.");
      return;
    }
    setCreateError(null);
    setIsCreating(true);
    void triggerLightTick();

    const destinationLabel = createLabel.trim() || tripDestination;

    try {
      const created = await pothikApi.createRoom({
        origin: tripOrigin,
        destination: destinationLabel,
        days: tripDays,
        age_group: tripProfile,
        members: [{ name: cleanName, origin: tripOrigin }],
      });
      const code = normalizeRoomCode(created.room_code) ?? makeOfflineRoomCode();
      const snapshot: TripRoomSnapshot = {
        ...created,
        room_code: code,
      };
      await saveCachedRoom(code, snapshot);
      hydrateFromRouteParam(code, false);
      setGuestName(cleanName);
      applyRoomSnapshot(snapshot);
      if (Array.isArray(snapshot.checklist)) {
        setChecklistItems(snapshot.checklist.map((item) => ({ ...item })));
      }
      void triggerSuccessPulse();
      navigate(buildCrewRoutePath(code));
    } catch {
      const offlineCode = makeOfflineRoomCode();
      const offlineSnapshot: TripRoomSnapshot = {
        room_code: offlineCode,
        origin: tripOrigin,
        destination: destinationLabel,
        days: tripDays,
        members: [{ name: cleanName, origin: tripOrigin }],
        expenses: [],
        checklist: [],
        checklist_state: {},
        stop_votes: {},
      };
      await saveCachedRoom(offlineCode, offlineSnapshot);
      hydrateFromRouteParam(offlineCode, false);
      setGuestName(cleanName);
      applyRoomSnapshot(offlineSnapshot);
      await enqueueRoomOp({
        roomCode: offlineCode,
        opType: "MEMBER_JOIN",
        payload: {
          member_name: cleanName,
          origin: tripOrigin,
        },
      });
      void triggerSuccessPulse();
      navigate(buildCrewRoutePath(offlineCode));
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoomSubmit = async (
    event: FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    const normalized = normalizeRoomCode(joinCodeInput);
    if (normalized === null) {
      setJoinError("Enter a valid room code such as GTK-5501.");
      return;
    }
    setJoinError(null);
    void triggerLightTick();

    const cleanName = joinName.trim().replace(/\s+/g, " ").slice(0, 60);
    hydrateFromRouteParam(normalized, true);
    if (cleanName.length > 0) {
      setGuestName(cleanName);
      const snapshot = buildSnapshotFromCurrentState(normalized, roomMeta, [], {
        members: [{ name: cleanName, origin: tripOrigin }],
      });
      applyRoomSnapshot(snapshot);
      await saveCachedRoom(normalized, snapshot);
      await enqueueRoomOp({
        roomCode: normalized,
        opType: "MEMBER_JOIN",
        payload: {
          member_name: cleanName,
          origin: tripOrigin,
        },
      });
    }
    navigate(buildCrewRoutePath(normalized, { guest: true }));
  };

  const handleSyncNow = (): void => {
    void triggerLightTick();
    void flushAllPendingOps({ force: true });
  };

  const handlePullRefreshCrew = async (): Promise<void> => {
    if (isRefreshingCrew) {
      return;
    }
    setIsRefreshingCrew(true);
    try {
      await flushAllPendingOps({ force: true });
      if (
        activeRoomCode &&
        useConnectivityStore.getState().isOnline &&
        typeof pothikApi.getRoom === "function"
      ) {
        try {
          const remote = await pothikApi.getRoom(activeRoomCode);
          if (remote) {
            const pending = await getPendingOps({
              roomCode: activeRoomCode,
              status: "pending",
            });
            const merged = mergeRoomSnapshotWithPendingOps(remote, pending);
            await saveCachedRoom(activeRoomCode, merged);
            setChecklistItems((prev) =>
              deriveChecklistItemsFromSnapshot(merged, prev)
            );
            applyRoomSnapshot(merged);
          }
        } catch {
          // Keep cached room intact if refresh fails offline.
        }
      }
      void triggerSuccessPulse();
    } finally {
      setIsRefreshingCrew(false);
    }
  };

  const handleSwitchRoom = (): void => {
    void triggerLightTick();
    setUpiSheetOpen(false);
    setActiveTransfer(null);
    setShareModalOpen(false);
    clearRoom();
    navigate("/crew");
  };

  const candidateStops = useMemo<CandidateStopItem[]>(() => {
    const stops: CandidateStopItem[] = [...DEFAULT_CANDIDATE_STOPS];
    const seen = new Set(stops.map((stop) => stop.id.toLowerCase()));
    for (const entry of Object.values(stopVotes)) {
      const id = entry.stop_id.trim();
      if (!id || seen.has(id.toLowerCase())) {
        continue;
      }
      seen.add(id.toLowerCase());
      stops.push({
        id,
        label: entry.label.trim() || id,
        subtitle: "Crew-suggested stop",
      });
    }
    return stops;
  }, [stopVotes]);

  const checklistCounts = useMemo(() => {
    const allKeys = new Set<string>();
    for (const item of checklistItems) {
      allKeys.add(item.id.trim());
    }
    for (const key of Object.keys(checklistState)) {
      allKeys.add(key.trim());
    }
    let packed = 0;
    for (const key of allKeys) {
      if (checklistState[key]) {
        packed += 1;
      }
    }
    return { packed, total: allKeys.size };
  }, [checklistItems, checklistState]);

  const activeVoterName = guestName.trim() || "Guest";

  const crewShareOrigin = roomMeta.origin.trim() || tripOrigin.trim() || "Siliguri";
  const crewShareDestination =
    roomMeta.destination.trim() || tripDestination.trim() || "Darjeeling";
  const crewShareDays = roomMeta.days > 0 ? roomMeta.days : Math.max(1, tripDays);
  const crewShareUrl = useMemo(() => {
    if (!activeRoomCode) {
      return "";
    }
    const guestPath = buildCrewRoutePath(activeRoomCode, { guest: true });
    if (typeof window !== "undefined" && window.location.origin) {
      return `${window.location.origin}${guestPath}`;
    }
    return `https://pothik-planner.vercel.app${guestPath}`;
  }, [activeRoomCode]);
  const crewShareMetaItems = useMemo(
    () =>
      activeRoomCode
        ? ([
            { label: "Room", value: activeRoomCode },
            { label: "Days", value: String(crewShareDays) },
            { label: "Travelers", value: String(members.length) },
            {
              label: "Checklist",
              value: `${checklistCounts.packed}/${checklistCounts.total}`,
            },
          ] as const)
        : [],
    [
      activeRoomCode,
      checklistCounts.packed,
      checklistCounts.total,
      crewShareDays,
      members.length,
    ]
  );
  const crewShareText = activeRoomCode
    ? [
        `Pothik Crew Room ${activeRoomCode}: ${crewShareOrigin} to ${crewShareDestination}`,
        `${crewShareDays} ${crewShareDays === 1 ? "Day" : "Days"} | ${members.length} ${members.length === 1 ? "Traveler" : "Travelers"} | Guest access (no sign-up required)`,
      ].join("\n")
    : "";

  const tabOrder: readonly CrewHubTab[] = [
    "crew_votes",
    "checklist",
    "expenses",
    "meetup",
  ];

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentTab: CrewHubTab
  ): void => {
    const currentIndex = tabOrder.indexOf(currentTab);
    if (currentIndex === -1) {
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabOrder.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabOrder.length) % tabOrder.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabOrder.length - 1;
    }
    if (nextIndex === null) {
      return;
    }
    const nextTab = tabOrder[nextIndex];
    if (!nextTab) {
      return;
    }
    event.preventDefault();
    void triggerLightTick();
    setActiveTab(nextTab);
    const targetBtn = document.getElementById(`crew-tab-${nextTab}`);
    targetBtn?.focus();
  };

  if (!activeRoomCode) {
    return (
      <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-6">
        <SectionHeader
          as="h1"
          eyebrow="Crew Hub"
          title="Shared Trip Room & Ledger"
          subtitle="Start a room or join with a shared code. Guest access stays ready for mountain dead zones."
        />

        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
          <EditorialCard
            as="section"
            tone="canvas"
            padding="lg"
            aria-label="Create a Crew Room"
            className="min-w-0"
          >
            <div className="flex items-center gap-2 text-[#1B5E3F]">
              <PlusCircle className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-[#132625]">
                Create a Crew Room
              </h2>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#3B5250]">
              Share one link so friends can vote on viewpoints, track permits, and sync packing lists together.
            </p>

            <form
              onSubmit={(event) => {
                void handleCreateRoom(event);
              }}
              className="mt-4 flex flex-col gap-3.5"
            >
              <div>
                <label
                  htmlFor="create-room-name"
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  Your Name
                </label>
                <input
                  id="create-room-name"
                  type="text"
                  value={createName}
                  onChange={(event) => {
                    setCreateName(event.target.value);
                    if (createError) {
                      setCreateError(null);
                    }
                  }}
                  placeholder="e.g., Bratin"
                  maxLength={60}
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="create-room-label"
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  Trip Label
                </label>
                <input
                  id="create-room-label"
                  type="text"
                  value={createLabel}
                  onChange={(event) => setCreateLabel(event.target.value)}
                  placeholder="e.g., Siliguri to Darjeeling"
                  maxLength={80}
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                />
              </div>

              {createError ? (
                <p role="alert" className="text-xs font-medium text-[#B83227]">
                  {createError}
                </p>
              ) : null}

              <ActionButton
                type="submit"
                variant="primary"
                loading={isCreating}
                loadingLabel="Creating room"
                leftIcon={<Users className="h-4 w-4" strokeWidth={1.75} />}
                fullWidth
              >
                Create Crew Room
              </ActionButton>
            </form>
          </EditorialCard>

          <EditorialCard
            as="section"
            tone="canvas"
            padding="lg"
            aria-label="Join with Room Code"
            className="min-w-0"
          >
            <div className="flex items-center gap-2 text-[#1B5E3F]">
              <UserPlus className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-[#132625]">
                Join with Room Code
              </h2>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#3B5250]">
              Enter a shared room code to collaborate directly as a guest with no signup wall.
            </p>

            <form
              onSubmit={(event) => {
                void handleJoinRoomSubmit(event);
              }}
              className="mt-4 flex flex-col gap-3.5"
            >
              <div>
                <label
                  htmlFor="join-room-code"
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  Room Code
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  value={joinCodeInput}
                  onChange={(event) => {
                    setJoinCodeInput(event.target.value);
                    if (joinError) {
                      setJoinError(null);
                    }
                  }}
                  placeholder="e.g., GTK-5501"
                  maxLength={20}
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 font-mono-num text-base uppercase tracking-wider text-[#132625] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="join-room-name"
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  Your Name
                </label>
                <input
                  id="join-room-name"
                  type="text"
                  value={joinName}
                  onChange={(event) => setJoinName(event.target.value)}
                  placeholder="e.g., Meera"
                  maxLength={60}
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                />
              </div>

              {joinError ? (
                <p role="alert" className="text-xs font-medium text-[#B83227]">
                  {joinError}
                </p>
              ) : null}

              <ActionButton
                type="submit"
                variant="secondary"
                leftIcon={<UserPlus className="h-4 w-4" strokeWidth={1.75} />}
                fullWidth
              >
                Join as Guest
              </ActionButton>
            </form>
          </EditorialCard>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-5">
      <SectionHeader
        as="h1"
        eyebrow="Crew Hub"
        title="Shared Trip Room & Ledger"
        subtitle="Coordinate your traveling group, offline packing checklist, and stop votes without mandatory guest logins."
        action={
          isGuestMode ? (
            <StatusBadge tone="advisory" size="md">
              Guest Access
            </StatusBadge>
          ) : null
        }
      />

      <EditorialCard
        tone="canvas"
        padding="md"
        aria-label="Active crew room summary"
        className="min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--pothik-hairline)] pb-4">
          <div className="min-w-0 space-y-0.5">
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

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {!isOnline ? (
              <StatusBadge
                tone="advisory"
                size="sm"
                icon={<WifiOff className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                Offline Mode
              </StatusBadge>
            ) : wsConnected ? (
              <StatusBadge
                tone="verified"
                size="sm"
                icon={<Wifi className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                Live Crew Sync
              </StatusBadge>
            ) : (
              <StatusBadge
                tone="neutral"
                size="sm"
                icon={<Cloud className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                Ready to Sync
              </StatusBadge>
            )}

            {pendingOpsCount > 0 ? (
              <StatusBadge tone="advisory" mono size="sm">
                {`${pendingOpsCount} ${
                  pendingOpsCount === 1 ? "change" : "changes"
                } waiting to sync`}
              </StatusBadge>
            ) : null}

            <ActionButton
              variant="secondary"
              loading={isSyncing}
              loadingLabel="Syncing"
              leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
              onClick={handleSyncNow}
              className="rounded-xl"
            >
              Sync Now
            </ActionButton>

            <button
              type="button"
              data-testid="crew-pull-sync-btn"
              aria-label="Pull or tap to refresh crew room"
              disabled={isRefreshingCrew}
              onClick={() => {
                void handlePullRefreshCrew();
              }}
              onPointerDown={(event) => {
                pullStartYRef.current = event.clientY;
              }}
              onPointerUp={(event) => {
                const startY = pullStartYRef.current;
                pullStartYRef.current = null;
                if (startY !== null && event.clientY - startY >= 48) {
                  void handlePullRefreshCrew();
                }
              }}
              onPointerCancel={() => {
                pullStartYRef.current = null;
              }}
              className={cn(
                "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] disabled:opacity-60",
                pendingOpsCount > 0
                  ? "border-[#C97A1B]/35 bg-[#C97A1B]/12 text-[#9A5B10]"
                  : "border-[#1B5E3F]/30 bg-[var(--pothik-surface)] text-[#1B5E3F] hover:bg-[#1B5E3F]/[0.06]"
              )}
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  isRefreshingCrew && "motion-safe:animate-spin"
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                {isRefreshingCrew
                  ? "Refreshing"
                  : pendingOpsCount > 0
                    ? "Sync Pending"
                    : "Room Synced"}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-crew-share-preview-btn"
              onClick={() => {
                void triggerLightTick();
                setShareModalOpen(true);
              }}
              className="print-hidden inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-3 py-2 text-xs font-semibold text-[#132625] transition-colors duration-150 hover:border-[#1B5E3F] hover:bg-[var(--pothik-paper)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
            >
              <Share2
                className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Share Card</span>
            </button>

            <ActionButton
              variant="ghost"
              leftIcon={<LogOut className="h-4 w-4" strokeWidth={1.75} />}
              onClick={handleSwitchRoom}
              className="rounded-xl"
            >
              Switch Room
            </ActionButton>
          </div>
        </div>

        {lastSyncError ? (
          <p className="mt-2.5 text-xs font-medium text-[#9A5B10]">
            {lastSyncError}
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-1 divide-y divide-[color:var(--pothik-hairline)] rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-0">
          <div className="py-3 sm:px-4">
            <MonoMetric
              label="Members"
              value={members.length}
              hint={guestName ? `Signed in as ${guestName}` : "Guest ready"}
              size="md"
            />
          </div>
          <div className="py-3 sm:px-4">
            <MonoMetric
              label="Checklist"
              value={`${checklistCounts.packed}/${checklistCounts.total}`}
              hint="Permit & gear items"
              size="md"
            />
          </div>
          <div className="py-3 sm:px-4">
            <MonoMetric
              label="Expenses"
              value={expenses.length}
              hint="INR ledger entries"
              size="md"
            />
          </div>
        </div>
      </EditorialCard>

      <div
        role="tablist"
        aria-label="Crew Hub sections"
        className={cn(
          "flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-2xl border p-1.5 [-webkit-overflow-scrolling:touch] [scrollbar-width:thin]",
          highContrast
            ? "border-[#132625] bg-[#FFFFFF]"
            : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
        )}
      >
        {(
          [
            {
              id: "crew_votes",
              label: "Crew & Votes",
              count: null,
              icon: <ThumbsUp className="h-4 w-4 shrink-0" strokeWidth={1.75} />,
            },
            {
              id: "checklist",
              label: "Checklist",
              count: `(${checklistCounts.packed}/${checklistCounts.total})`,
              icon: <CheckSquare className="h-4 w-4 shrink-0" strokeWidth={1.75} />,
            },
            {
              id: "expenses",
              label: "Expenses & UPI",
              count: null,
              icon: <Receipt className="h-4 w-4 shrink-0" strokeWidth={1.75} />,
            },
            {
              id: "meetup",
              label: "Meet-Up",
              count: null,
              icon: <Compass className="h-4 w-4 shrink-0" strokeWidth={1.75} />,
            },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`crew-tab-${tab.id}`}
              type="button"
              role="tab"
              tabIndex={isSelected ? 0 : -1}
              aria-selected={isSelected}
              aria-controls={`crew-panel-${tab.id}`}
              onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
              onClick={() => {
                void triggerLightTick();
                setActiveTab(tab.id);
              }}
              className={cn(
                "relative inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                isSelected
                  ? highContrast
                    ? "text-[#FFFFFF]"
                    : "text-[#1B5E3F]"
                  : "text-[#3B5250] hover:text-[#132625]"
              )}
            >
              {isSelected ? (
                disableTabMotion ? (
                  <span
                    aria-hidden="true"
                    data-static="true"
                    className={cn(
                      "absolute inset-0 rounded-xl border",
                      highContrast
                        ? "border-2 border-[#132625] bg-[#132625]"
                        : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] shadow-[var(--pothik-shadow-editorial)]"
                    )}
                  />
                ) : (
                  <m.span
                    layoutId="pothik-crew-segment-pill"
                    aria-hidden="true"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] shadow-[var(--pothik-shadow-editorial)]"
                  />
                )
              ) : null}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <span aria-hidden="true">{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.count ? (
                  <>
                    {" "}
                    <span className="font-mono-num text-xs opacity-90">
                      {tab.count}
                    </span>
                  </>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "crew_votes" ? (
        <div
          id="crew-panel-crew_votes"
          role="tabpanel"
          aria-labelledby="crew-tab-crew_votes"
          className="flex min-w-0 flex-col gap-5"
        >
          <CrewRosterPanel
            roomCode={activeRoomCode}
            members={members}
            guestName={guestName}
            onJoinAsGuest={handleJoinAsGuest}
          />
          <StopVotingPanel
            roomCode={activeRoomCode}
            voterName={activeVoterName}
            stops={candidateStops}
            stopVotes={stopVotes}
            onCastVote={handleCastVote}
            onProposeStop={handleProposeStop}
          />
        </div>
      ) : null}

      {activeTab === "checklist" ? (
        <div
          id="crew-panel-checklist"
          role="tabpanel"
          aria-labelledby="crew-tab-checklist"
          className="min-w-0"
        >
          <CrewChecklistPanel
            items={checklistItems}
            checklistState={checklistState}
            onToggleItem={handleToggleChecklistItem}
            onAddItem={handleAddChecklistItem}
            onLoadRegionalEssentials={handleLoadRegionalEssentials}
          />
        </div>
      ) : null}

      {activeTab === "expenses" ? (
        <div
          id="crew-panel-expenses"
          role="tabpanel"
          aria-labelledby="crew-tab-expenses"
          className="min-w-0"
        >
          <ExpenseLedgerPanel
            roomCode={activeRoomCode}
            members={members}
            expenses={expenses}
            defaultPayer={guestName || members[0]?.name || "Guest"}
            displayCurrency={displayCurrency}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onOpenUpiSettle={handleOpenUpiSettle}
          />
        </div>
      ) : null}

      {activeTab === "meetup" ? (
        <div
          id="crew-panel-meetup"
          role="tabpanel"
          aria-labelledby="crew-tab-meetup"
          className="min-w-0"
        >
          <FairMeetupPanel
            roomCode={activeRoomCode}
            members={members}
            guestName={guestName}
            isOnline={isOnline}
            onAdoptTripOrigin={(hubName) => {
              useTripStore.getState().setTripParams({ origin: hubName });
            }}
            onProposeMeetupStop={(stopLabel) => {
              handleProposeStop(stopLabel);
            }}
          />
        </div>
      ) : null}

      {upiSheetMounted ? (
        <Suspense fallback={null}>
          <LazyUpiSettleSheet
            open={upiSheetOpen}
            onOpenChange={setUpiSheetOpen}
            roomCode={activeRoomCode}
            transfer={activeTransfer}
            displayCurrency={displayCurrency}
          />
        </Suspense>
      ) : null}

      {shareModalOpen ? (
        <Suspense fallback={null}>
          <LazySharePreviewModal
            open={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            mode="crew"
            title={`${crewShareOrigin} to ${crewShareDestination} · ${crewShareDays} ${crewShareDays === 1 ? "Day" : "Days"}`}
            subtitle={`Crew Room ${activeRoomCode} with guest access. Vote on stops, track checklists, and coordinate shared expenses.`}
            destination={crewShareDestination}
            shareUrl={crewShareUrl}
            shareText={crewShareText}
            roomCode={activeRoomCode}
            badgeLabel="Guest Access"
            metaItems={crewShareMetaItems}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
