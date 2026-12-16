export type Lang = "de" | "en";

const STORAGE_KEY = "lott_lang";

export function detectInitialLang(): Lang {
  try {
    const saved =
      typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (saved === "de" || saved === "en") return saved;
  } catch {
    // Ignore storage access errors
  }

  if (typeof navigator !== "undefined" && typeof navigator.language === "string") {
    return navigator.language.toLowerCase().startsWith("de") ? "de" : "en";
  }

  return "de";
}

export function persistLang(lang: Lang): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, lang);
    }
  } catch {
    // Ignore storage access errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
  }
}

export function numberLocale(lang: Lang): string {
  return lang === "de" ? "de-DE" : "en-US";
}

const SHORT_MONTHS: Record<Lang, readonly string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  de: ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"],
};

function parseIsoCalendarDate(
  isoDate: string
): { year: string; day: number; monthName: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return null;
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
  return { year: m[1], day, monthName: m[2] };
}

export function formatShortDate(isoDate: string, lang: Lang): string {
  const parsed = parseIsoCalendarDate(isoDate);
  if (!parsed) return isoDate;
  const month = SHORT_MONTHS[lang][Number(parsed.monthName) - 1];
  return lang === "de" ? `${parsed.day}. ${month}` : `${parsed.day} ${month}`;
}

/** "3 hours ago", "yesterday", "vor 5 Minuten". */
export function formatAgo(from: Date, lang: Lang, now: Date = new Date()): string {
  const rtf = new Intl.RelativeTimeFormat(numberLocale(lang), { numeric: "auto" });
  const min = Math.round((from.getTime() - now.getTime()) / 60000);
  if (Math.abs(min) < 60) return rtf.format(min, "minute");
  const hours = Math.round(min / 60);
  return Math.abs(hours) < 48 ? rtf.format(hours, "hour") : rtf.format(Math.round(hours / 24), "day");
}

export function formatLongDate(isoDate: string, lang: Lang): string {
  const parsed = parseIsoCalendarDate(isoDate);
  if (!parsed) return isoDate;
  const month = SHORT_MONTHS[lang][Number(parsed.monthName) - 1];
  return lang === "de"
    ? `${parsed.day}. ${month} ${parsed.year}`
    : `${parsed.day} ${month} ${parsed.year}`;
}
