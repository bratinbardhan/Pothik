import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pothikApi } from "@/api/client";
import type { RoomSyncOpsResponse, TripRoomSnapshot } from "@/api/types";
import { PothikMotionProvider } from "@/design-system/motion";
import CrewHubRoute from "@/routes/CrewHubRoute";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  getPendingOps,
  initOfflineStore,
  resetOfflineStoreForTests,
  saveCachedRoom,
} from "@/sync/offlineStore";
import { resetSyncEngineForTests } from "@/sync/syncEngine";
import {
  computeExpenseSettlement,
  type RoomExpenseWithSplit,
  type SettlementTransfer,
} from "../expenseMath";
import {
  buildCanonicalUpiUri,
  generateOfflineUpiQrDataUri,
  validateVpa,
} from "../upiQr";
import UpiSettleSheet from "../UpiSettleSheet";

function readAllStorageValues(storage: Storage): string[] {
  const values: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key !== null) {
      values.push(key);
      values.push(storage.getItem(key) ?? "");
    }
  }
  return values;
}

function makeRoomSnapshot(
  overrides: Partial<TripRoomSnapshot> = {}
): TripRoomSnapshot {
  return {
    room_code: "GTK-5501",
    origin: "Siliguri",
    destination: "Gangtok",
    days: 4,
    members: [
      { name: "Bratin", origin: "Siliguri" },
      { name: "Meera", origin: "NJP" },
      { name: "Rohan", origin: "Bagdogra" },
    ],
    expenses: [],
    checklist: [],
    checklist_state: {},
    stop_votes: {},
    ...overrides,
  };
}

function makeSyncResponse(
  roomCode: string,
  clientId: string,
  overrides: Partial<RoomSyncOpsResponse> = {}
): RoomSyncOpsResponse {
  return {
    room_code: roomCode,
    client_id: clientId,
    applied_op_ids: [],
    duplicate_op_ids: [],
    rejected_ops: [],
    results: [],
    room_state: makeRoomSnapshot({ room_code: roomCode }),
    ...overrides,
  };
}

function renderCrewAt(initialEntry: string) {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/crew" element={<CrewHubRoute />} />
          <Route path="/crew/:roomCode" element={<CrewHubRoute />} />
        </Routes>
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

beforeEach(async () => {
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
  useConnectivityStore.getState().setOnline(false);
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetSyncEngineForTests();
  await resetOfflineStoreForTests();
  useTripStore.getState().reset();
  useRoomStore.getState().reset();
  useConnectivityStore.getState().reset();
  usePreferencesStore.getState().reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("Shared Expense Ledger & Zero-Storage Settlement (Sub-Phase 5C)", () => {
  it("computes exact net balances and greedy minimal transfers for a 3-person Gangtok trip", () => {
    const expenses = [
      { paid_by: "Bratin", category: "Transport", amount: 3000, note: "NH10 SUV" },
      { paid_by: "Meera", category: "Stay", amount: 1500, note: "Homestay" },
    ];
    const summary = computeExpenseSettlement(expenses, [
      "Bratin",
      "Meera",
      "Rohan",
    ]);

    expect(summary.totalSpentInr).toBe(4500);
    expect(summary.perPersonAverageInr).toBe(1500);
    expect(summary.expenseCount).toBe(2);

    const byName = new Map(
      summary.memberBalances.map((row) => [row.memberName, row.netBalanceInr])
    );
    expect(byName.get("Bratin")).toBe(1500);
    expect(byName.get("Meera")).toBe(0);
    expect(byName.get("Rohan")).toBe(-1500);

    expect(summary.transfers).toHaveLength(1);
    expect(summary.transfers[0]).toMatchObject({
      fromMember: "Rohan",
      toMember: "Bratin",
      amountInr: 1500,
    });
  });

  it("handles custom split_between subsets, odd paise splits, and empty expenses with zero drift", () => {
    const empty = computeExpenseSettlement([], ["Bratin", "Meera"]);
    expect(empty.totalSpentInr).toBe(0);
    expect(empty.transfers).toEqual([]);

    const oddExpenses: RoomExpenseWithSplit[] = [
      {
        paid_by: "Rohan",
        category: "Food",
        amount: 1000,
        note: "Momos & tea",
      },
      {
        paid_by: "Meera",
        category: "Permits",
        amount: 400,
        note: "Permit fee",
        split_between: ["Meera", "Bratin"],
      },
    ];
    const summary = computeExpenseSettlement(oddExpenses, [
      "Bratin",
      "Meera",
      "Rohan",
    ]);

    const netSum = summary.memberBalances.reduce(
      (acc, row) => acc + Math.round(row.netBalanceInr * 100),
      0
    );
    expect(netSum).toBe(0);

    const transferTotal = summary.transfers.reduce(
      (acc, row) => acc + Math.round(row.amountInr * 100),
      0
    );
    const creditorTotal = summary.memberBalances
      .filter((row) => row.netBalanceInr > 0)
      .reduce((acc, row) => acc + Math.round(row.netBalanceInr * 100), 0);
    expect(transferTotal).toBe(creditorTotal);
  });

  it("validates realistic NPCI handles and rejects spaces, repeated dots, missing @, or empty input", () => {
    expect(validateVpa("bratin@okaxis").valid).toBe(true);
    expect(validateVpa("9876543210@ybl").valid).toBe(true);
    expect(validateVpa("crew.lead-1@icici").valid).toBe(true);
    expect(validateVpa("  BRATIN@OKAXIS  ").normalized).toBe("bratin@okaxis");

    expect(validateVpa("").valid).toBe(false);
    expect(validateVpa("bratin okaxis").valid).toBe(false);
    expect(validateVpa("a..b@upi").valid).toBe(false);
    expect(validateVpa("no-at-symbol").valid).toBe(false);
    expect(validateVpa("two@@okaxis").valid).toBe(false);
  });

  it("builds canonical INR payment URIs and strips @-containing tokens from transaction notes", () => {
    const uri = buildCanonicalUpiUri({
      vpa: "bratin@okaxis",
      payeeName: "Bratin   Bardhan",
      amountInr: 1250.5,
      note: "Refund for secret@ybl and cab@okicici split",
    });

    expect(uri.startsWith("upi://pay?")).toBe(true);
    const parsed = new URL(uri);
    expect(parsed.searchParams.get("pa")).toBe("bratin@okaxis");
    expect(parsed.searchParams.get("pn")).toBe("Bratin Bardhan");
    expect(parsed.searchParams.get("am")).toBe("1250.50");
    expect(parsed.searchParams.get("cu")).toBe("INR");
    expect(parsed.searchParams.get("tn")).not.toContain("@");
    expect(parsed.searchParams.get("tn")).not.toContain("secret");
    expect(parsed.searchParams.get("tn")?.length).toBeLessThanOrEqual(60);
    expect(parsed.searchParams.get("pn")?.length).toBeLessThanOrEqual(50);

    expect(() =>
      buildCanonicalUpiUri({
        vpa: "bratin@okaxis",
        payeeName: "Bratin",
        amountInr: 0,
      })
    ).toThrow();
  });

  it("generates an offline SVG QR data URI on a #FFFFFF background with zero remote URLs", () => {
    const uri = buildCanonicalUpiUri({
      vpa: "teammate@okaxis",
      payeeName: "Teammate",
      amountInr: 850,
      note: "Pothik GTK-5501 split",
    });

    const dataUri = generateOfflineUpiQrDataUri(uri);
    expect(dataUri.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    const decodedSvg = decodeURIComponent(
      dataUri.slice("data:image/svg+xml;charset=utf-8,".length)
    );
    expect(decodedSvg).toContain("<svg");
    expect(decodedSvg.toLowerCase()).toContain("#ffffff");
    const svgWithoutXmlns = decodedSvg.replace(
      /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/gi,
      ""
    );
    expect(svgWithoutXmlns).not.toMatch(/https?:\/\//i);
    expect(dataUri).not.toMatch(/qrserver|googleapis|quickchart/i);
    expect(decodedSvg).not.toMatch(/<script/i);
  });

  it("renders offline QR image with autoComplete off and canonical INR link inside UpiSettleSheet", async () => {
    const transfer: SettlementTransfer = {
      id: "meera__to__bratin__125000",
      fromMember: "Meera",
      toMember: "Bratin",
      amountInr: 1250,
    };

    render(
      <PothikMotionProvider reducedMotion="always">
        <UpiSettleSheet
          open={true}
          onOpenChange={() => {}}
          roomCode="GTK-5501"
          transfer={transfer}
          displayCurrency="INR"
        />
      </PothikMotionProvider>
    );

    const input = await screen.findByTestId("upi-vpa-input");
    expect(input).toHaveAttribute("autocomplete", "off");
    expect(input).toHaveAttribute("autocorrect", "off");
    expect(input).toHaveAttribute("autocapitalize", "none");
    expect(input).toHaveAttribute("spellcheck", "false");

    fireEvent.change(input, { target: { value: "bratin@okaxis" } });

    const qrImg = await screen.findByTestId("offline-upi-qr-img");
    expect(qrImg).toHaveAttribute("width", "224");
    expect(qrImg).toHaveAttribute("height", "224");
    expect(qrImg.getAttribute("src") ?? "").toMatch(
      /^data:image\/svg\+xml;charset=utf-8,/
    );

    const link = screen.getByTestId("launch-upi-app-link");
    const href = link.getAttribute("href") ?? "";
    expect(href).toContain("upi://pay?");
    expect(href).toContain("am=1250.00");
    expect(href).toContain("cu=INR");
  });

  it("wipes transient receiver VPA on close, transfer change, and roomCode change with zero storage leaks", async () => {
    const transferA: SettlementTransfer = {
      id: "rohan__to__bratin__50000",
      fromMember: "Rohan",
      toMember: "Bratin",
      amountInr: 500,
    };
    const transferB: SettlementTransfer = {
      id: "meera__to__bratin__70000",
      fromMember: "Meera",
      toMember: "Bratin",
      amountInr: 700,
    };
    const sampleHandle = ["priv", "holder"].join("") + "@okaxis";

    const { rerender } = render(
      <PothikMotionProvider reducedMotion="always">
        <UpiSettleSheet
          open={true}
          onOpenChange={() => {}}
          roomCode="GTK-5501"
          transfer={transferA}
          displayCurrency="INR"
        />
      </PothikMotionProvider>
    );

    const input = await screen.findByTestId("upi-vpa-input");
    fireEvent.change(input, { target: { value: sampleHandle } });
    expect(input).toHaveValue(sampleHandle);

    const storedLocal = readAllStorageValues(window.localStorage).join(" ");
    const storedSession = readAllStorageValues(window.sessionStorage).join(" ");
    expect(storedLocal).not.toContain(sampleHandle);
    expect(storedSession).not.toContain(sampleHandle);

    // Switch transfer -> immediate wipe.
    rerender(
      <PothikMotionProvider reducedMotion="always">
        <UpiSettleSheet
          open={true}
          onOpenChange={() => {}}
          roomCode="GTK-5501"
          transfer={transferB}
          displayCurrency="INR"
        />
      </PothikMotionProvider>
    );
    await waitFor(() => {
      expect(screen.getByTestId("upi-vpa-input")).toHaveValue("");
    });

    // Switch roomCode -> immediate wipe.
    fireEvent.change(screen.getByTestId("upi-vpa-input"), {
      target: { value: sampleHandle },
    });
    rerender(
      <PothikMotionProvider reducedMotion="always">
        <UpiSettleSheet
          open={true}
          onOpenChange={() => {}}
          roomCode="DAR-9999"
          transfer={transferB}
          displayCurrency="INR"
        />
      </PothikMotionProvider>
    );
    await waitFor(() => {
      expect(screen.getByTestId("upi-vpa-input")).toHaveValue("");
    });

    // Close and reopen -> immediate wipe.
    fireEvent.change(screen.getByTestId("upi-vpa-input"), {
      target: { value: sampleHandle },
    });
    rerender(
      <PothikMotionProvider reducedMotion="always">
        <UpiSettleSheet
          open={false}
          onOpenChange={() => {}}
          roomCode="DAR-9999"
          transfer={transferB}
          displayCurrency="INR"
        />
      </PothikMotionProvider>
    );
    rerender(
      <PothikMotionProvider reducedMotion="always">
        <UpiSettleSheet
          open={true}
          onOpenChange={() => {}}
          roomCode="DAR-9999"
          transfer={transferB}
          displayCurrency="INR"
        />
      </PothikMotionProvider>
    );
    await waitFor(() => {
      expect(screen.getByTestId("upi-vpa-input")).toHaveValue("");
    });
  });

  it("adds shared expense in Crew Hub, computes transfers, and queues EXPENSE_ADD offline", async () => {
    await saveCachedRoom("GTK-5501", makeRoomSnapshot());

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("tab", { name: /Expenses & UPI/i }));

    fireEvent.change(screen.getByLabelText("Expense Description"), {
      target: { value: "Rangpo SUV leg" },
    });
    fireEvent.change(screen.getByLabelText("Amount (INR)"), {
      target: { value: "3000" },
    });
    fireEvent.change(screen.getByLabelText("Paid By"), {
      target: { value: "Bratin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Expense" }));

    expect(await screen.findByText("Rangpo SUV leg")).toBeInTheDocument();
    const transfersPanel = screen.getByTestId("settlement-transfers-panel");
    expect(within(transfersPanel).getAllByRole("button", { name: /Settle via UPI QR/i })).toHaveLength(2);

    await waitFor(async () => {
      const ops = await getPendingOps({ roomCode: "GTK-5501" });
      expect(ops).toHaveLength(1);
      expect(ops[0]?.op_type).toBe("EXPENSE_ADD");
      expect(ops[0]?.payload.amount).toBe(3000);
      expect(ops[0]?.payload.note).toBe("Rangpo SUV leg");
      expect(ops[0]?.payload.paid_by).toBe("Bratin");
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(1);
    });
  });

  it("cancels offline EXPENSE_ADD and EXPENSE_DELETE locally by client_uuid", async () => {
    await saveCachedRoom("GTK-5501", makeRoomSnapshot());

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("tab", { name: /Expenses & UPI/i }));

    fireEvent.change(screen.getByLabelText("Expense Description"), {
      target: { value: "Teesta tea halt" },
    });
    fireEvent.change(screen.getByLabelText("Amount (INR)"), {
      target: { value: "600" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Expense" }));

    await waitFor(() => {
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(1);
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Delete expense Teesta tea halt" })
    );

    await waitFor(async () => {
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
      expect(await getPendingOps({ roomCode: "GTK-5501" })).toEqual([]);
    });
    expect(screen.queryByText("Teesta tea halt")).not.toBeInTheDocument();
  });

  it("lazy-mounts UpiSettleSheet from Settle via UPI QR and renders offline QR", async () => {
    await saveCachedRoom(
      "GTK-5501",
      makeRoomSnapshot({
        expenses: [
          {
            client_uuid: "exp-lazy-1",
            paid_by: "Bratin",
            category: "Transport",
            amount: 3000,
            note: "SUV transfer",
          },
        ],
      })
    );

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("tab", { name: /Expenses & UPI/i }));
    const settleBtn = await screen.findByTestId("settle-upi-btn-0");
    fireEvent.click(settleBtn);

    const vpaInput = await screen.findByTestId("upi-vpa-input");
    fireEvent.change(vpaInput, { target: { value: "bratin@okaxis" } });
    expect(await screen.findByTestId("offline-upi-qr-img")).toBeInTheDocument();
  });

  it("shows visual USD approximation while keeping payment URI strictly cu=INR", async () => {
    const transfer: SettlementTransfer = {
      id: "rohan__to__bratin__100000",
      fromMember: "Rohan",
      toMember: "Bratin",
      amountInr: 1000,
    };

    render(
      <PothikMotionProvider reducedMotion="always">
        <UpiSettleSheet
          open={true}
          onOpenChange={() => {}}
          roomCode="GTK-5501"
          transfer={transfer}
          displayCurrency="USD"
        />
      </PothikMotionProvider>
    );

    expect(
      await screen.findByText(/UPI always settles in canonical INR/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/USD 12\.00/i)).toBeInTheDocument();

    fireEvent.change(screen.getByTestId("upi-vpa-input"), {
      target: { value: "bratin@okaxis" },
    });
    const href = screen.getByTestId("launch-upi-app-link").getAttribute("href") ?? "";
    expect(href).toContain("am=1000.00");
    expect(href).toContain("cu=INR");
  });

  it("flushes EXPENSE_ADD via Sync Now with strictly zero payment-handle keys", async () => {
    await saveCachedRoom("GTK-5501", makeRoomSnapshot());

    const syncSpy = vi
      .spyOn(pothikApi, "syncRoomOps")
      .mockImplementation(async (roomCode, payload) =>
        makeSyncResponse(roomCode, payload.client_id, {
          applied_op_ids: payload.ops.map((op) => op.op_id),
          room_state: makeRoomSnapshot({ room_code: roomCode }),
        })
      );

    renderCrewAt("/crew/GTK-5501?guest=1");
    await screen.findByTestId("active-room-code");

    fireEvent.click(screen.getByRole("tab", { name: /Expenses & UPI/i }));
    fireEvent.change(screen.getByLabelText("Expense Description"), {
      target: { value: "Gangtok homestay" },
    });
    fireEvent.change(screen.getByLabelText("Amount (INR)"), {
      target: { value: "2400" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Expense" }));

    await waitFor(() => {
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Sync Now" }));

    await waitFor(() => {
      expect(syncSpy).toHaveBeenCalledTimes(1);
      expect(useConnectivityStore.getState().pendingOpsCount).toBe(0);
    });

    const sentPayload = syncSpy.mock.calls[0]?.[1].ops[0]?.payload ?? {};
    const forbiddenKeys = [
      "vpa",
      ["upi", "vpa"].join("_"),
      ["upi", "id"].join("_"),
      ["payee", "vpa"].join("_"),
      ["upi", "uri"].join("_"),
      ["receiver", "vpa"].join("_"),
    ];
    for (const badKey of forbiddenKeys) {
      expect(badKey in sentPayload).toBe(false);
    }
  });
});
