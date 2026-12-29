import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const BENGALI_TO_ASCII: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

export function toBengaliNumber(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

function toAsciiDigits(value: string): string {
  return String(value ?? "").replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII[ch] ?? ch);
}

export function normalizeBdPhone(raw: string): string {
  let digits = toAsciiDigits(raw).replace(/\D/g, "");
  if (digits.startsWith("00880") && digits.length === 15) {
    digits = `0${digits.slice(5)}`;
  } else if (digits.startsWith("880") && digits.length === 13) {
    digits = `0${digits.slice(3)}`;
  } else if (digits.length === 10 && digits.startsWith("1")) {
    digits = `0${digits}`;
  }
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  return /^01[3-9]\d{8}$/.test(normalizeBdPhone(raw));
}

export function toWhatsAppBdPhone(raw: string): string | null {
  const normalized = normalizeBdPhone(raw);
  return /^01[3-9]\d{8}$/.test(normalized) ? `88${normalized}` : null;
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(raw ?? "").trim());
}

export function formatBDT(amount: number): string {
  return `৳${toBengaliNumber(Math.round(amount).toLocaleString("en-US"))}`;
}
