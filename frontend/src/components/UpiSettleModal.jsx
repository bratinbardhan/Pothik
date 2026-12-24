import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  ShieldCheck,
  QrCode,
  ExternalLink,
  Copy,
  Check,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import {
  validateUpiVpa,
  buildUpiPayUri,
  buildUpiQrDataUri,
} from "../utils/upiQr";

const QR_SIZE_PX = 224;

function formatCanonicalInr(amount) {
  const safe = Number.isFinite(Number(amount)) ? Math.max(0, Number(amount)) : 0;
  return `₹${safe.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function UpiSettleModal({
  isOpen = false,
  transfer = null,
  roomCode = "",
  formatDisplayAmount = null,
  onClose = null,
}) {
  // Zero-storage invariant: receiver UPI ID lives ONLY in transient React state.
  const [vpaInput, setVpaInput] = useState("");
  const [copiedKind, setCopiedKind] = useState("");

  const copyTimerRef = useRef(null);
  const inputRef = useRef(null);

  const amountInr = Number(transfer?.amount ?? transfer?.amount_inr ?? 0);
  const fromName = String(transfer?.from || "Traveler").trim();
  const toName = String(transfer?.to || "Crew Member").trim();
  const transferKey = transfer
    ? `${fromName}|${toName}|${Number.isFinite(amountInr) ? amountInr.toFixed(2) : "0.00"}`
    : "";

  const clearTransientState = useCallback(() => {
    setVpaInput("");
    setCopiedKind("");
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    clearTransientState();
    onClose?.();
  }, [clearTransientState, onClose]);

  // Wipe VPA immediately when modal closes or switches to a different transfer.
  useEffect(() => {
    clearTransientState();
  }, [isOpen, transferKey, clearTransientState]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, handleClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen, transferKey]);

  const hasTypedVpa = vpaInput.trim().length > 0;
  const vpaResult = useMemo(() => validateUpiVpa(vpaInput), [vpaInput]);

  const cleanRoomCode = String(roomCode || "").trim().toUpperCase();
  const settlementNote =
    cleanRoomCode && cleanRoomCode !== "LOCAL-DRAFT"
      ? `Pothik Trip Split ${cleanRoomCode}`
      : "Pothik Trip Split";

  const upiUri = useMemo(() => {
    if (!isOpen || !transfer || !vpaResult.valid) return null;
    return buildUpiPayUri({
      vpa: vpaResult.normalized,
      payeeName: toName,
      amountInr,
      note: settlementNote,
    });
  }, [isOpen, transfer, vpaResult.valid, vpaResult.normalized, toName, amountInr, settlementNote]);

  const qrDataUri = useMemo(() => {
    if (!upiUri) return null;
    return buildUpiQrDataUri(upiUri, { size: QR_SIZE_PX });
  }, [upiUri]);

  if (!isOpen || !transfer) return null;

  const canonicalInrText = formatCanonicalInr(amountInr);
  const rawDisplayText =
    typeof formatDisplayAmount === "function" ? String(formatDisplayAmount(amountInr) || "").trim() : "";
  const showSecondaryCurrency =
    Boolean(rawDisplayText) && !/^₹|^INR\b/i.test(rawDisplayText);

  async function handleCopyLink() {
    if (!upiUri) return;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(upiUri);
      } else {
        const temp = document.createElement("textarea");
        temp.value = upiUri;
        temp.setAttribute("readonly", "");
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      setCopiedKind("link");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedKind("");
      }, 2500);
    } catch {
      setCopiedKind("failed");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedKind("");
      }, 2500);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[700] flex items-end justify-center overflow-y-auto bg-[#132625]/55 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upi-settle-title"
        className="relative my-auto w-full max-w-md overflow-x-clip rounded-2xl border border-[#132625]/15 bg-[#FBF9F4] text-[#132625] shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#132625]/10 bg-[#F1ECE1]/75 px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A5B10]">
              Direct Crew Settlement
            </p>
            <h2
              id="upi-settle-title"
              className="font-display mt-0.5 text-xl font-bold leading-tight text-[#132625]"
            >
              Pay via UPI
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close UPI settlement dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#132625]/15 bg-[#FBF9F4] text-[#132625] transition-colors hover:border-[#132625]/35 hover:bg-[#F1ECE1] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4 px-5 py-4">
          {/* Transfer Summary */}
          <div className="rounded-xl border border-[#132625]/12 bg-[#F1ECE1]/65 px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#3B5250]">
              <span className="font-semibold text-[#132625]">{fromName}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span className="font-semibold text-[#132625]">{toName}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono-num text-2xl font-bold tracking-tight text-[#1B5E3F]">
                {canonicalInrText}
              </span>
              <span className="font-mono-num text-[11px] font-medium uppercase tracking-wider text-[#3B5250]">
                INR Settlement
              </span>
            </div>
            {showSecondaryCurrency && (
              <p className="font-mono-num mt-1 text-[11px] text-[#3B5250]">
                Reference: {rawDisplayText} (UPI always settles in INR)
              </p>
            )}
          </div>

          {/* Quiet Privacy Notice */}
          <div className="flex items-start gap-2 rounded-lg border border-[#1B5E3F]/25 bg-[#1B5E3F]/8 px-3.5 py-2.5 text-xs text-[#1B5E3F]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-snug font-medium">
              UPI ID stays on this screen only and is never saved.
            </p>
          </div>

          {/* Receiver UPI ID Input */}
          <div>
            <label
              htmlFor="upi-receiver-vpa"
              className="mb-1.5 block text-xs font-semibold text-[#132625]"
            >
              {toName}&rsquo;s UPI ID
            </label>
            <input
              ref={inputRef}
              id="upi-receiver-vpa"
              name="upi_id_transient"
              type="text"
              inputMode="email"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              value={vpaInput}
              onChange={(event) => {
                setVpaInput(event.target.value);
                if (copiedKind) setCopiedKind("");
              }}
              placeholder="e.g. name@okaxis or name@ybl"
              className={`font-mono-num min-h-[44px] w-full rounded-xl border bg-[#FBF9F4] px-3.5 py-2.5 text-base sm:text-sm text-[#132625] placeholder:text-[#3B5250]/60 transition-colors focus:outline-none ${
                hasTypedVpa && !vpaResult.valid
                  ? "border-[#B83227]/60 focus:border-[#B83227]"
                  : "border-[#132625]/18 focus:border-[#1B5E3F]"
              }`}
              aria-invalid={hasTypedVpa && !vpaResult.valid}
              aria-describedby={hasTypedVpa && !vpaResult.valid ? "upi-vpa-error" : undefined}
            />
            {hasTypedVpa && !vpaResult.valid && vpaResult.error && (
              <p
                id="upi-vpa-error"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-[#B83227]"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{vpaResult.error}</span>
              </p>
            )}
          </div>

          {/* Offline QR Code & Deep-Link Actions */}
          {upiUri && qrDataUri ? (
            <div className="space-y-3 border-t border-[#132625]/10 pt-4">
              <div className="mx-auto w-fit rounded-xl border border-[#132625]/12 bg-[#FFFFFF] p-4 shadow-xs">
                <img
                  src={qrDataUri}
                  alt={`UPI payment QR code for ${toName}, ${canonicalInrText}`}
                  width={QR_SIZE_PX}
                  height={QR_SIZE_PX}
                  className="block h-[224px] w-[224px] max-w-full"
                />
              </div>

              <p className="text-center text-xs text-[#3B5250]">
                Scan with any UPI app to pay{" "}
                <strong className="font-semibold text-[#132625]">{toName}</strong>{" "}
                <span className="font-mono-num font-semibold text-[#1B5E3F]">
                  {canonicalInrText}
                </span>
                .
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href={upiUri}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-4 py-2.5 text-xs font-semibold text-[#FBF9F4] transition-colors hover:bg-[#132625]"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Open UPI App</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#132625]/18 bg-[#FBF9F4] px-4 py-2.5 text-xs font-semibold text-[#132625] transition-colors hover:border-[#1B5E3F] hover:bg-[#F1ECE1] cursor-pointer"
                >
                  {copiedKind === "link" ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                      <span className="text-[#1B5E3F]">Link copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 shrink-0 text-[#9A5B10]" aria-hidden="true" />
                      <span>{copiedKind === "failed" ? "Copy unavailable" : "Copy UPI Link"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#132625]/20 bg-[#F1ECE1]/45 px-4 py-4 text-xs text-[#3B5250]">
              <QrCode className="h-5 w-5 shrink-0 text-[#9A5B10]" aria-hidden="true" />
              <span>
                Enter a valid UPI ID above to generate a scannable payment code right on this
                device.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
