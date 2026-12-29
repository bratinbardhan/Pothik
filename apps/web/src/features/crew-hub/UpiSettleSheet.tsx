import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, ExternalLink, ShieldCheck } from "lucide-react";
import type { DisplayCurrency } from "@/api/types";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { triggerLightTick } from "@/design-system/haptics";
import { MonoMetric } from "@/design-system/MonoMetric";
import { TactileBottomSheet } from "@/design-system/TactileBottomSheet";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import { formatDisplayMoney } from "@/utils/money";
import type { SettlementTransfer } from "./expenseMath";
import {
  buildCanonicalUpiUri,
  generateOfflineUpiQrDataUri,
  validateVpa,
} from "./upiQr";

export interface UpiSettleSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomCode: string;
  transfer: SettlementTransfer | null;
  displayCurrency: DisplayCurrency;
}

export default function UpiSettleSheet({
  open,
  onOpenChange,
  roomCode,
  transfer,
  displayCurrency,
}: UpiSettleSheetProps) {
  const highContrast = usePreferencesStore((state) => state.highContrast);
  const [vpaInput, setVpaInput] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const transferId = transfer?.id ?? null;

  useEffect(() => {
    setVpaInput("");
    setCopiedLink(false);
    if (copyTimerRef.current !== null) {
      globalThis.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [open, transferId, roomCode]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        globalThis.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const validation = useMemo(() => validateVpa(vpaInput), [vpaInput]);

  const paymentBundle = useMemo(() => {
    if (!transfer || !validation.valid || transfer.amountInr <= 0) {
      return null;
    }
    try {
      const upiUri = buildCanonicalUpiUri({
        vpa: validation.normalized,
        payeeName: transfer.toMember,
        amountInr: transfer.amountInr,
        note: `Pothik ${roomCode} split`,
      });
      const qrDataUri = generateOfflineUpiQrDataUri(upiUri);
      return { upiUri, qrDataUri };
    } catch {
      return null;
    }
  }, [roomCode, transfer, validation.normalized, validation.valid]);

  const handleCopyLink = async (): Promise<void> => {
    if (!paymentBundle) {
      return;
    }
    void triggerLightTick();
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await navigator.clipboard.writeText(paymentBundle.upiUri);
        setCopiedLink(true);
        if (copyTimerRef.current !== null) {
          globalThis.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = globalThis.setTimeout(() => {
          setCopiedLink(false);
          copyTimerRef.current = null;
        }, 2500);
      }
    } catch {
      setCopiedLink(false);
    }
  };

  const pinnedFooter =
    transfer && paymentBundle ? (
      <div className="flex w-full flex-wrap items-center justify-center gap-2.5">
        <a
          href={paymentBundle.upiUri}
          data-testid="launch-upi-app-link"
          onClick={(event) => {
            void triggerLightTick();
            if (typeof window === "undefined") {
              return;
            }
            const cap = (
              window as Window & {
                Capacitor?: { isNativePlatform?: () => boolean };
              }
            ).Capacitor;
            if (cap?.isNativePlatform?.()) {
              event.preventDefault();
              void import("@/native/nativeBridge")
                .then((mod) => mod.openExternalIntentUrl(paymentBundle.upiUri))
                .catch(() => {});
            }
          }}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-transparent bg-[#1B5E3F] px-4 py-2 text-sm font-medium text-[#FBF9F4] transition-colors duration-150 hover:bg-[#154B32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]"
        >
          <ExternalLink
            className="h-4 w-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Open UPI App</span>
        </a>

        <ActionButton
          variant="secondary"
          leftIcon={
            copiedLink ? (
              <Check
                className="h-4 w-4 text-[#1B5E3F]"
                strokeWidth={1.75}
              />
            ) : (
              <Copy className="h-4 w-4" strokeWidth={1.75} />
            )
          }
          onClick={() => {
            void handleCopyLink();
          }}
          className="flex-1 whitespace-nowrap rounded-xl border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
        >
          {copiedLink ? "UPI link copied" : "Copy UPI Link"}
        </ActionButton>
      </div>
    ) : undefined;

  return (
    <TactileBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Settle Balance via UPI"
      description="Generate a 100% offline UPI payment QR code on your device. Receiver UPI IDs are never saved."
      footer={pinnedFooter}
    >
      {transfer ? (
        <div className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] p-4">
            <MonoMetric
              label={`${transfer.fromMember} pays ${transfer.toMember}`}
              value={`INR ${transfer.amountInr.toFixed(2)}`}
              hint={
                displayCurrency !== "INR"
                  ? `Approx. ${formatDisplayMoney(
                      transfer.amountInr,
                      displayCurrency
                    )} · UPI always settles in canonical INR`
                  : undefined
              }
              size="lg"
            />
          </div>

          <EditorialCard as="div" tone="emerald" padding="sm">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-[#132625]">
                Zero-storage privacy: The receiver UPI ID stays only in temporary screen memory and clears automatically when you close this panel.
              </p>
            </div>
          </EditorialCard>

          <div>
            <label
              htmlFor="transient-receiver-vpa"
              className="mb-1.5 block text-xs font-medium text-[#3B5250]"
            >
              {`Receiver UPI ID for ${transfer.toMember}`}
            </label>
            <input
              id="transient-receiver-vpa"
              data-testid="upi-vpa-input"
              type="text"
              value={vpaInput}
              onChange={(event) => setVpaInput(event.target.value)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              placeholder="e.g., teammate@okaxis"
              className="min-h-[44px] w-full rounded-xl border border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] px-3.5 font-mono text-base text-[#132625] placeholder:font-sans placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm"
            />
            {vpaInput.trim().length > 0 && !validation.valid && validation.error ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#B83227]">
                {validation.error}
              </p>
            ) : null}
          </div>

          {paymentBundle ? (
            <div className="flex flex-col items-center gap-3 pt-1">
              <div
                className={cn(
                  "inline-flex flex-col items-center rounded-2xl border bg-[#FFFFFF] p-4",
                  highContrast
                    ? "border-[#132625]"
                    : "border-[color:var(--pothik-hairline)] shadow-[var(--pothik-shadow-editorial)]"
                )}
              >
                <img
                  data-testid="offline-upi-qr-img"
                  src={paymentBundle.qrDataUri}
                  width={224}
                  height={224}
                  alt={`Offline UPI QR code to pay ${transfer.toMember} INR ${transfer.amountInr.toFixed(2)}`}
                  className="block h-[224px] w-[224px] max-w-full"
                />
                <span className="mt-2.5 font-mono-num text-xs text-[#3B5250]">
                  {`Scan in any UPI app · INR ${transfer.amountInr.toFixed(2)}`}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-center text-xs text-[#3B5250]">
              Enter a valid receiver UPI ID above to generate an offline QR code.
            </p>
          )}
        </div>
      ) : null}
    </TactileBottomSheet>
  );
}
