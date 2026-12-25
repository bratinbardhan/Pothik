import type { RoomExpense } from "@/api/types";

export const EXPENSE_CATEGORIES = [
  "Transport",
  "Stay",
  "Food",
  "Permits",
  "Misc",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type RoomExpenseWithSplit = RoomExpense & {
  split_between?: readonly string[];
};

export interface MemberBalance {
  memberName: string;
  paidInr: number;
  owedShareInr: number;
  netBalanceInr: number;
}

export interface SettlementTransfer {
  id: string;
  fromMember: string;
  toMember: string;
  amountInr: number;
}

export interface ExpenseLedgerSummary {
  totalSpentInr: number;
  perPersonAverageInr: number;
  expenseCount: number;
  memberBalances: MemberBalance[];
  transfers: SettlementTransfer[];
}

function toSafePaise(amountInr: number): number {
  if (!Number.isFinite(amountInr)) {
    return 0;
  }
  return Math.round(amountInr * 100);
}

function paiseToInr(paise: number): number {
  const value = Math.round(paise) / 100;
  return Object.is(value, -0) ? 0 : value;
}

function registerMemberName(
  canonicalNames: Map<string, string>,
  rawName: string | undefined
): string | null {
  if (typeof rawName !== "string") {
    return null;
  }
  const trimmed = rawName.trim().replace(/\s+/g, " ");
  if (trimmed.length === 0) {
    return null;
  }
  const key = trimmed.toLowerCase();
  const existing = canonicalNames.get(key);
  if (existing !== undefined) {
    return existing;
  }
  canonicalNames.set(key, trimmed);
  return trimmed;
}

/**
 * Computes exact integer-paise INR member balances and greedy minimal-transfer settlements.
 */
export function computeExpenseSettlement(
  expenses: readonly RoomExpense[],
  rosterNames: readonly string[]
): ExpenseLedgerSummary {
  const canonicalNames = new Map<string, string>();
  for (const name of rosterNames) {
    registerMemberName(canonicalNames, name);
  }

  const validExpenses: Array<{
    payerKey: string;
    amountPaise: number;
    splitKeys: string[] | null;
  }> = [];

  for (const rawExpense of expenses) {
    const expense = rawExpense as RoomExpenseWithSplit;
    const amountPaise = toSafePaise(Number(expense.amount));
    if (amountPaise <= 0) {
      continue;
    }
    const payerName = registerMemberName(canonicalNames, expense.paid_by);
    if (payerName === null) {
      continue;
    }
    const payerKey = payerName.toLowerCase();

    let splitKeys: string[] | null = null;
    if (Array.isArray(expense.split_between) && expense.split_between.length > 0) {
      const subsetSet = new Set<string>();
      for (const participant of expense.split_between) {
        const canonical = registerMemberName(canonicalNames, participant);
        if (canonical !== null) {
          subsetSet.add(canonical.toLowerCase());
        }
      }
      if (subsetSet.size > 0) {
        splitKeys = Array.from(subsetSet).sort((a, b) => a.localeCompare(b));
      }
    }

    validExpenses.push({
      payerKey,
      amountPaise,
      splitKeys,
    });
  }

  const allKeysSorted = Array.from(canonicalNames.keys()).sort((a, b) =>
    a.localeCompare(b)
  );
  const paidByKey = new Map<string, number>();
  const owedByKey = new Map<string, number>();

  for (const key of allKeysSorted) {
    paidByKey.set(key, 0);
    owedByKey.set(key, 0);
  }

  let totalSpentPaise = 0;

  for (const expense of validExpenses) {
    totalSpentPaise += expense.amountPaise;
    paidByKey.set(
      expense.payerKey,
      (paidByKey.get(expense.payerKey) ?? 0) + expense.amountPaise
    );

    const participants =
      expense.splitKeys && expense.splitKeys.length > 0
        ? expense.splitKeys
        : allKeysSorted;
    if (participants.length === 0) {
      continue;
    }

    const baseShare = Math.floor(expense.amountPaise / participants.length);
    const remainder = expense.amountPaise - baseShare * participants.length;

    for (let i = 0; i < participants.length; i += 1) {
      const participantKey = participants[i];
      if (!participantKey) {
        continue;
      }
      const share = baseShare + (i < remainder ? 1 : 0);
      owedByKey.set(
        participantKey,
        (owedByKey.get(participantKey) ?? 0) + share
      );
    }
  }

  const memberBalances: MemberBalance[] = allKeysSorted.map((key) => {
    const paidPaise = paidByKey.get(key) ?? 0;
    const owedPaise = owedByKey.get(key) ?? 0;
    return {
      memberName: canonicalNames.get(key) ?? key,
      paidInr: paiseToInr(paidPaise),
      owedShareInr: paiseToInr(owedPaise),
      netBalanceInr: paiseToInr(paidPaise - owedPaise),
    };
  });

  const debtors: Array<{ key: string; name: string; remainingPaise: number }> = [];
  const creditors: Array<{ key: string; name: string; remainingPaise: number }> = [];

  for (const key of allKeysSorted) {
    const netPaise = (paidByKey.get(key) ?? 0) - (owedByKey.get(key) ?? 0);
    const name = canonicalNames.get(key) ?? key;
    if (netPaise < -1) {
      debtors.push({ key, name, remainingPaise: Math.abs(netPaise) });
    } else if (netPaise > 1) {
      creditors.push({ key, name, remainingPaise: netPaise });
    }
  }

  debtors.sort(
    (a, b) => b.remainingPaise - a.remainingPaise || a.key.localeCompare(b.key)
  );
  creditors.sort(
    (a, b) => b.remainingPaise - a.remainingPaise || a.key.localeCompare(b.key)
  );

  const transfers: SettlementTransfer[] = [];
  let debtorIdx = 0;
  let creditorIdx = 0;

  while (debtorIdx < debtors.length && creditorIdx < creditors.length) {
    const debtor = debtors[debtorIdx];
    const creditor = creditors[creditorIdx];
    if (!debtor || !creditor) {
      break;
    }

    const transferPaise = Math.min(debtor.remainingPaise, creditor.remainingPaise);
    if (transferPaise > 1) {
      transfers.push({
        id: `${debtor.key}__to__${creditor.key}__${transferPaise}`,
        fromMember: debtor.name,
        toMember: creditor.name,
        amountInr: paiseToInr(transferPaise),
      });
    }

    debtor.remainingPaise -= transferPaise;
    creditor.remainingPaise -= transferPaise;

    if (debtor.remainingPaise <= 1) {
      debtorIdx += 1;
    }
    if (creditor.remainingPaise <= 1) {
      creditorIdx += 1;
    }
  }

  const perPersonAveragePaise =
    allKeysSorted.length > 0 ? totalSpentPaise / allKeysSorted.length : 0;

  return {
    totalSpentInr: paiseToInr(totalSpentPaise),
    perPersonAverageInr: paiseToInr(perPersonAveragePaise),
    expenseCount: validExpenses.length,
    memberBalances,
    transfers,
  };
}
