import type { DisplayCurrency } from "@/api/types";

export interface CurrencyMeta {
  readonly rate: number;
  readonly symbol: string;
  readonly decimals: number;
}

/**
 * Visual display conversion factors relative to canonical INR.
 * All backend math, storage, and settlements stay strictly in INR.
 */
export const CURRENCY_RATES_FROM_INR: Readonly<
  Record<DisplayCurrency, CurrencyMeta>
> = {
  INR: { rate: 1, symbol: "INR", decimals: 0 },
  USD: { rate: 0.012, symbol: "USD", decimals: 2 },
  EUR: { rate: 0.011, symbol: "EUR", decimals: 2 },
  GBP: { rate: 0.0094, symbol: "GBP", decimals: 2 },
  NPR: { rate: 1.6, symbol: "NPR", decimals: 0 },
  BTN: { rate: 1, symbol: "BTN", decimals: 0 },
};

export const SUPPORTED_DISPLAY_CURRENCIES: readonly DisplayCurrency[] = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "NPR",
  "BTN",
] as const;

export function isDisplayCurrency(value: unknown): value is DisplayCurrency {
  return (
    typeof value === "string" &&
    SUPPORTED_DISPLAY_CURRENCIES.includes(value as DisplayCurrency)
  );
}

export function convertInrForDisplay(
  amountInr: number,
  currency: DisplayCurrency = "INR"
): number {
  if (!Number.isFinite(amountInr)) {
    return 0;
  }
  const meta = CURRENCY_RATES_FROM_INR[currency];
  const factor = 10 ** meta.decimals;
  const rounded = Math.round(amountInr * meta.rate * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatDisplayMoney(
  amountInr: number,
  currency: DisplayCurrency = "INR"
): string {
  const meta = CURRENCY_RATES_FROM_INR[currency];
  const converted = convertInrForDisplay(amountInr, currency);
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(Math.abs(converted));
  return converted < 0
    ? `-${meta.symbol} ${formatted}`
    : `${meta.symbol} ${formatted}`;
}
