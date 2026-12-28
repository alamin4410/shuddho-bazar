const BENGALI_TO_ASCII = {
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

export function toAsciiDigits(value) {
  return String(value ?? "").replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII[ch] ?? ch);
}

export function normalizeBdPhone(raw) {
  const ascii = toAsciiDigits(raw);
  let digits = ascii.replace(/\D/g, "");
  if (digits.startsWith("00880") && digits.length === 15) {
    digits = `0${digits.slice(5)}`;
  } else if (digits.startsWith("880") && digits.length === 13) {
    digits = `0${digits.slice(3)}`;
  } else if (digits.length === 10 && digits.startsWith("1")) {
    digits = `0${digits}`;
  }
  return digits;
}

export function isValidBdPhone(raw) {
  return /^01[3-9]\d{8}$/.test(normalizeBdPhone(raw));
}

export function isValidEmail(raw) {
  const trimmed = String(raw ?? "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}
