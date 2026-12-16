import { de } from "./i18n/de";
import { en } from "./i18n/en";
import type { Lang } from "./i18n/format";
import type { Translations } from "./i18n/types";

export {
  detectInitialLang,
  formatAgo,
  formatLongDate,
  formatShortDate,
  numberLocale,
  persistLang,
  type Lang,
} from "./i18n/format";
export type { LandingTexts, Translations, TutorialTexts } from "./i18n/types";

export const translations: Record<Lang, Translations> = { de, en };
