import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Plus,
  QrCode,
  Receipt,
  Trash2,
} from "lucide-react";
import type { DisplayCurrency, RoomExpense, RoomMember } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { EmptyState } from "@/design-system/EmptyState";
import { triggerLightTick, triggerSuccessPulse } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { AnimatedNumber } from "@/design-system/motion";
import { StatusBadge } from "@/design-system/StatusBadge";
import { formatDisplayMoney } from "@/utils/money";
import { cn } from "@/utils/cn";
import {
  computeExpenseSettlement,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type SettlementTransfer,
} from "./expenseMath";

export interface AddExpenseFormInput {
  title: string;
  amountInr: number;
  paidBy: string;
  category: ExpenseCategory;
  splitBetween: string[];
}

export interface ExpenseLedgerPanelProps {
  roomCode: string;
  members: readonly RoomMember[];
  expenses: readonly RoomExpense[];
  defaultPayer: string;
  displayCurrency: DisplayCurrency;
  onAddExpense: (input: AddExpenseFormInput) => void;
  onDeleteExpense: (expense: RoomExpense) => void;
  onOpenUpiSettle: (transfer: SettlementTransfer) => void;
}

function buildPayerOptions(
  members: readonly RoomMember[],
  defaultPayer: string
): string[] {
  const seen = new Set<string>();
  const options: string[] = [];

  const pushUnique = (raw: string | undefined): void => {
    if (!raw) {
      return;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      return;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    options.push(trimmed);
  };

  pushUnique(defaultPayer);
  for (const member of members) {
    pushUnique(member.name);
  }

  return options.length > 0 ? options : ["Guest"];
}

export function ExpenseLedgerPanel({
  roomCode,
  members,
  expenses,
  defaultPayer,
  displayCurrency,
  onAddExpense,
  onDeleteExpense,
  onOpenUpiSettle,
}: ExpenseLedgerPanelProps) {
  const payerOptions = useMemo(
    () => buildPayerOptions(members, defaultPayer),
    [defaultPayer, members]
  );

  const [titleInput, setTitleInput] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [selectedPayer, setSelectedPayer] = useState(
    () => payerOptions[0] ?? "Guest"
  );
  const [category, setCategory] = useState<ExpenseCategory>("Transport");
  const [formError, setFormError] = useState<string | null>(null);

  const effectivePayer = payerOptions.some(
    (opt) => opt.toLowerCase() === selectedPayer.toLowerCase()
  )
    ? selectedPayer
    : (payerOptions[0] ?? "Guest");

  const ledgerSummary = useMemo(
    () => computeExpenseSettlement(expenses, payerOptions),
    [expenses, payerOptions]
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const cleanTitle = titleInput.trim().replace(/\s+/g, " ");
    if (cleanTitle.length === 0) {
      setFormError("Enter a short description for this shared expense.");
      return;
    }
    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError("Enter a valid INR amount greater than 0.");
      return;
    }

    setFormError(null);
    onAddExpense({
      title: cleanTitle.slice(0, 100),
      amountInr: Math.round(parsedAmount * 100) / 100,
      paidBy: effectivePayer,
      category,
      splitBetween: [...payerOptions],
    });
    void triggerSuccessPulse();
    setTitleInput("");
    setAmountInput("");
  };

  return (
    <div
      className="flex min-w-0 max-w-full flex-col gap-5"
      aria-label={`Expense ledger for room ${roomCode}`}
    >
      <div className="grid grid-cols-1 divide-y divide-[color:var(--pothik-hairline)] rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-0">
        <div className="py-4 sm:px-5">
          <p className="text-xs font-medium text-[#3B5250]">
            Total Group Spend
          </p>
          <p className="mt-1 font-mono-num text-2xl font-semibold tracking-tight text-[#132625]">
            <AnimatedNumber
              value={ledgerSummary.totalSpentInr}
              format={(val) => formatDisplayMoney(val, displayCurrency)}
            />
          </p>
          {displayCurrency !== "INR" ? (
            <p className="mt-0.5 font-mono-num text-xs text-[#3B5250]">
              {`INR ${ledgerSummary.totalSpentInr.toFixed(0)}`}
            </p>
          ) : null}
        </div>

        <div className="py-4 sm:px-5">
          <MonoMetric
            label="Per-Person Average"
            value={formatDisplayMoney(
              ledgerSummary.perPersonAverageInr,
              displayCurrency
            )}
            hint={`Across ${payerOptions.length} ${
              payerOptions.length === 1 ? "traveler" : "travelers"
            }`}
            size="md"
          />
        </div>

        <div className="py-4 sm:px-5">
          <MonoMetric
            label="Recorded Expenses"
            value={ledgerSummary.expenseCount}
            hint="Saved offline in INR"
            size="md"
          />
        </div>
      </div>

      <EditorialCard as="section" tone="canvas" padding="md" className="min-w-0">
        <div className="flex items-center gap-2 border-b border-[color:var(--pothik-hairline)] pb-3.5">
          <Receipt
            className="h-4 w-4 shrink-0 text-[#1B5E3F]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <h2 className="font-display text-lg font-semibold text-[#132625]">
            Add Shared Expense
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 sm:col-span-2">
              <label
                htmlFor="expense-title-input"
                className="mb-1.5 block text-xs font-medium text-[#3B5250]"
              >
                Expense Description
              </label>
              <input
                id="expense-title-input"
                type="text"
                value={titleInput}
                onChange={(event) => {
                  setTitleInput(event.target.value);
                  if (formError) {
                    setFormError(null);
                  }
                }}
                placeholder="e.g., Rangpo shared SUV leg"
                maxLength={100}
                className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 text-base text-[#132625] placeholder:text-[#3B5250]/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="expense-amount-input"
                className="mb-1.5 block text-xs font-medium text-[#3B5250]"
              >
                Amount (INR)
              </label>
              <input
                id="expense-amount-input"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={amountInput}
                onChange={(event) => {
                  setAmountInput(event.target.value);
                  if (formError) {
                    setFormError(null);
                  }
                }}
                placeholder="e.g., 4000"
                className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-3.5 font-mono-num text-base text-[#132625] placeholder:font-sans placeholder:text-[#3B5250]/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
              />
            </div>

            <div className="grid min-w-0 grid-cols-2 gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="expense-payer-select"
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  Paid By
                </label>
                <select
                  id="expense-payer-select"
                  value={effectivePayer}
                  onChange={(event) => setSelectedPayer(event.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-2.5 text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                >
                  {payerOptions.map((option) => (
                    <option key={option.toLowerCase()} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="expense-category-select"
                  className="mb-1.5 block text-xs font-medium text-[#3B5250]"
                >
                  Category
                </label>
                <select
                  id="expense-category-select"
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as ExpenseCategory)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] px-2.5 text-base text-[#132625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {formError ? (
            <p role="alert" className="text-xs font-medium text-[#B83227]">
              {formError}
            </p>
          ) : null}

          <div className="flex justify-end">
            <ActionButton
              type="submit"
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              className="w-full rounded-xl sm:w-auto"
            >
              Add Expense
            </ActionButton>
          </div>
        </form>
      </EditorialCard>

      <EditorialCard
        as="section"
        tone="parchment"
        padding="md"
        data-testid="settlement-transfers-panel"
        className="min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--pothik-hairline)] pb-3.5">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#132625]">
              Minimal Settlement Transfers
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#3B5250]">
              Settle balances with zero-storage device-only UPI QRs in canonical INR.
            </p>
          </div>
          {ledgerSummary.transfers.length === 0 && expenses.length > 0 ? (
            <StatusBadge
              tone="verified"
              size="sm"
              icon={<CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              All balances are settled
            </StatusBadge>
          ) : null}
        </div>

        {ledgerSummary.transfers.length > 0 ? (
          <ul className="mt-3.5 flex flex-col gap-2.5">
            {ledgerSummary.transfers.map((transfer, idx) => (
              <li
                key={transfer.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] p-3.5 shadow-[var(--pothik-shadow-editorial)]"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-[#132625]">
                    <span>{transfer.fromMember}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{transfer.toMember}</span>
                  </div>
                  <p className="font-mono-num text-sm font-semibold text-[#1B5E3F]">
                    {formatDisplayMoney(transfer.amountInr, displayCurrency)}
                  </p>
                </div>

                <ActionButton
                  variant="secondary"
                  data-testid={`settle-upi-btn-${idx}`}
                  leftIcon={<QrCode className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() => {
                    void triggerLightTick();
                    onOpenUpiSettle(transfer);
                  }}
                  className="rounded-xl border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
                >
                  Settle via UPI QR
                </ActionButton>
              </li>
            ))}
          </ul>
        ) : expenses.length === 0 ? (
          <p className="mt-3 text-xs text-[#3B5250]">
            Add shared expenses above to calculate exact balances and minimum transfers.
          </p>
        ) : null}

        {ledgerSummary.memberBalances.length > 0 && expenses.length > 0 ? (
          <div className="mt-4 border-t border-[color:var(--pothik-hairline)] pt-3.5">
            <p className="mb-2 text-xs font-medium text-[#3B5250]">
              Net Member Balances
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ledgerSummary.memberBalances.map((balance) => {
                const isCredit = balance.netBalanceInr > 0.01;
                const isOwed = balance.netBalanceInr < -0.01;
                return (
                  <div
                    key={balance.memberName.toLowerCase()}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-3 py-2"
                  >
                    <span className="truncate text-sm font-medium text-[#132625]">
                      {balance.memberName}
                    </span>
                    <span
                      className={
                        isCredit
                          ? "font-mono-num text-xs font-semibold text-[#1B5E3F]"
                          : isOwed
                            ? "font-mono-num text-xs font-semibold text-[#B83227]"
                            : "font-mono-num text-xs font-medium text-[#3B5250]"
                      }
                    >
                      {`${isCredit ? "+" : ""}${formatDisplayMoney(
                        balance.netBalanceInr,
                        displayCurrency
                      )}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </EditorialCard>

      <EditorialCard as="section" tone="canvas" padding="md" className="min-w-0">
        <div className="flex items-center justify-between gap-2 border-b border-[color:var(--pothik-hairline)] pb-3.5">
          <h2 className="font-display text-lg font-semibold text-[#132625]">
            Expense History
          </h2>
          <StatusBadge tone="neutral" mono size="sm">
            {expenses.length}
          </StatusBadge>
        </div>

        {expenses.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No shared expenses yet"
              description="Log cab fares, homestays, permits, and tea halts offline. Balances update immediately for your entire crew."
              icon={<Receipt className="h-5 w-5" strokeWidth={1.75} />}
            />
          </div>
        ) : (
          <ul className="mt-3.5 flex flex-col gap-2.5">
            {expenses.map((expense, idx) => {
              const title = (expense.note ?? "").trim() || expense.category || "Shared Expense";
              const isSyncedServer = expense.id !== undefined;
              const key =
                expense.client_uuid ??
                (expense.id !== undefined ? `id-${expense.id}` : `idx-${idx}`);
              return (
                <li
                  key={key}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-l-2 border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-3.5 py-3",
                    isSyncedServer ? "border-l-[#1B5E3F]" : "border-l-[#C97A1B]"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-[#132625]">
                        {title}
                      </span>
                      <StatusBadge tone="neutral" size="sm">
                        {expense.category || "Misc"}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-[#3B5250]">
                      {`Paid by ${expense.paid_by}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className="font-mono-num text-sm font-semibold text-[#132625]">
                        {formatDisplayMoney(expense.amount, displayCurrency)}
                      </p>
                      {displayCurrency !== "INR" ? (
                        <p className="font-mono-num text-[11px] text-[#3B5250]">
                          {`INR ${expense.amount.toFixed(0)}`}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      aria-label={`Delete expense ${title}`}
                      onClick={() => {
                        void triggerLightTick();
                        onDeleteExpense(expense);
                      }}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-transparent text-[#3B5250] transition-colors hover:border-[#B83227]/30 hover:bg-[#B83227]/[0.08] hover:text-[#B83227] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B83227]"
                    >
                      <Trash2
                        className="h-4 w-4"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </EditorialCard>
    </div>
  );
}
