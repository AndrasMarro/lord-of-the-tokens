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

export function formatLongDate(isoDate: string, lang: Lang): string {
  const parsed = parseIsoCalendarDate(isoDate);
  if (!parsed) return isoDate;
  const month = SHORT_MONTHS[lang][Number(parsed.monthName) - 1];
  return lang === "de"
    ? `${parsed.day}. ${month} ${parsed.year}`
    : `${parsed.day} ${month} ${parsed.year}`;
}

export type Translations = {
  navAriaLabel: string;
  navOverview: string;
  navLeaderboard: string;
  signOut: string;
  langAriaLabel: string;
  themeToDarkLabel: string;
  themeToLightLabel: string;
  missingConfigTitle: string;
  missingConfigPrefix: string;
  missingConfigAnd: string;
  missingConfigSuffix: string;
  loadingSession: string;
  heroTitle: string;
  heroCopy: string;
  signInWithGitHub: string;
  kpi30Days: string;
  kpiToday: string;
  kpiActiveDays: string;
  tokensUnit: string;
  breakdownAriaLabel: string;
  breakdownByTool: string;
  breakdownByType: string;
  breakdownTopModels: string;
  tokenInput: string;
  tokenOutput: string;
  tokenCache: string;
  liveLabel: string;
  autoRefreshLabel: string;
  loadingUsage: string;
  emptyUsageBefore: string;
  emptyUsageStrong: string;
  emptyUsageAfter: string;
  emptyOpenSyncCta: string;
  chartTitle: string;
  chartAriaLabel: string;
  chartHoverHint: string;
  chartPointLabel: (date: string, formattedTokens: string) => string;
  peakLabel: string;
  chartDeltaVsAvg: (pct: number) => string;
  syncTitle: string;
  syncSubtitle: string;
  syncBarActionOpen: string;
  syncBarActionClose: string;
  syncMethodAriaLabel: string;
  syncTabAuto: string;
  syncTabManual: string;
  autoSyncDesc: string;
  createToken: string;
  creatingToken: string;
  tokenOneTimeWarning: string;
  tokenReplacesOld: string;
  copyCommand: string;
  copiedCommand: string;
  folderDescPrefix: string;
  folderDescOr: string;
  folderDescSuffix: string;
  chooseFolder: string;
  readingLogs: string;
  hiddenFoldersPrefix: string;
  noJsonlFound: string;
  readingFilesCount: (count: number) => string;
  readingFileProgress: (done: number, total: number) => string;
  noUsageFoundInLogs: string;
  uploadingProgress: (done: number, total: number) => string;
  uploadDone: (count: number) => string;
  leaderboardTitle: string;
  leaderboardSubtitle: string;
  timeframeAriaLabel: string;
  timeframeToday: string;
  timeframe7d: string;
  timeframe30d: string;
  toolAll: string;
  toolFilterAria: string;
  scopeAria: string;
  scopeEveryone: string;
  scopeContacts: string;
  contactsLoading: string;
  contactsRateLimit: string;
  contactsError: string;
  contactsOnlyYou: string;
  timeframeAll: string;
  visibilityTitle: string;
  visibilityPublic: string;
  visibilityPrivate: string;
  leaderboardEmpty: string;
  participantFallbackAlt: string;
  unknownUser: string;
  youBadge: string;
  footerPrivacyNote: string;
  privacyNavAriaLabel: string;
  gdprLabel: string;
  fadpLabel: string;
};

export const translations: Record<Lang, Translations> = {
  de: {
    navAriaLabel: "Seiten",
    navOverview: "Übersicht",
    navLeaderboard: "Rangliste",
    signOut: "Abmelden",
    langAriaLabel: "Sprache wählen",
    themeToDarkLabel: "Dunkelmodus aktivieren",
    themeToLightLabel: "Hellmodus aktivieren",
    missingConfigTitle: "Supabase-Konfiguration fehlt",
    missingConfigPrefix: "Lege",
    missingConfigAnd: "mit",
    missingConfigSuffix: " an.",
    loadingSession: "Sitzung wird geladen…",
    heroTitle: "Deine KI-Tokens auf einen Blick.",
    heroCopy:
      "Verfolge deine tägliche Token-Nutzung in Echtzeit und vergleiche dich in der Rangliste – ohne Prompts oder Projektpfade hochzuladen.",
    signInWithGitHub: "Mit GitHub anmelden",
    kpi30Days: "30 Tage · ohne Cache",
    kpiToday: "Heute",
    kpiActiveDays: "Aktive Tage",
    tokensUnit: "Tokens",
    breakdownAriaLabel: "Aufschlüsselung der letzten 30 Tage",
    breakdownByTool: "Nach Tool",
    breakdownByType: "Nach Token-Art",
    breakdownTopModels: "Top-Modelle",
    tokenInput: "Eingabe",
    tokenOutput: "Ausgabe",
    tokenCache: "Cache (nicht gewertet)",
    liveLabel: "Live",
    autoRefreshLabel: "Auto-Refresh",
    loadingUsage: "Lade Nutzungsdaten…",
    emptyUsageBefore: "Noch keine Daten. Richte unten",
    emptyUsageStrong: "Auto-Sync",
    emptyUsageAfter: "ein oder lade einen Log-Ordner hoch.",
    emptyOpenSyncCta: "Sync einrichten",
    chartTitle: "Verlauf (30 Tage)",
    chartAriaLabel: "Tägliche Token-Nutzung der letzten 30 Tage",
    chartHoverHint: "Balken für Details berühren",
    chartPointLabel: (date, formattedTokens) => `${date} · ${formattedTokens} Tokens`,
    peakLabel: "Peak",
    chartDeltaVsAvg: (pct) => `${pct >= 0 ? "+" : ""}${pct}% vs Ø`,
    syncTitle: "Sync",
    syncSubtitle: "claude-code · antigravity · codex",
    syncBarActionOpen: "Einrichten",
    syncBarActionClose: "Schließen",
    syncMethodAriaLabel: "Sync-Methode",
    syncTabAuto: "Auto-Sync",
    syncTabManual: "Ordner-Upload",
    autoSyncDesc:
      "Ein Befehl im Terminal richtet Echtzeit-Hooks (Claude Code) und 60s-Hintergrund-Sync für alle drei Tools ein.",
    createToken: "Sync-Token erzeugen",
    creatingToken: "Erzeuge…",
    tokenOneTimeWarning: "Einmalig angezeigt – im Terminal einfügen:",
    tokenReplacesOld:
      "Ein neuer Token ersetzt den alten: Auf anderen Rechnern danach den Befehl erneut ausführen.",
    copyCommand: "Befehl kopieren",
    copiedCommand: "Kopiert ✓",
    folderDescPrefix: "Wähle",
    folderDescOr: "oder",
    folderDescSuffix: "direkt im Browser.",
    chooseFolder: "Ordner auswählen",
    readingLogs: "Lese Logs…",
    hiddenFoldersPrefix: "Versteckte Ordner anzeigen:",
    noJsonlFound:
      "Keine .jsonl-Logs gefunden. Wähle .claude/projects, .gemini/antigravity/brain oder .codex/sessions.",
    readingFilesCount: (count) => `Lese ${count} Dateien…`,
    readingFileProgress: (done, total) => `Lese Datei ${done} von ${total}…`,
    noUsageFoundInLogs: "Keine Nutzungsdaten in den Logs gefunden.",
    uploadingProgress: (done, total) => `Lade hoch… ${done} / ${total}`,
    uploadDone: (count) => `${count} Tageswerte synchronisiert.`,
    leaderboardTitle: "Rangliste",
    leaderboardSubtitle: "Alle angemeldeten Teilnehmenden · Wertung: Eingabe + Ausgabe, ohne Cache",
    timeframeAriaLabel: "Zeitraum",
    timeframeToday: "Heute",
    timeframe7d: "7 Tage",
    timeframe30d: "30 Tage",
    toolAll: "Alle Tools",
    toolFilterAria: "Nach Tool filtern",
    scopeAria: "Wer wird angezeigt",
    scopeEveryone: "Alle",
    scopeContacts: "Meine GitHub-Kontakte",
    contactsLoading: "Lade deine GitHub-Kontakte …",
    contactsRateLimit: "GitHub-Limit erreicht. Bitte versuche es in einigen Minuten erneut.",
    contactsError: "GitHub-Kontakte konnten nicht geladen werden.",
    contactsOnlyYou: "Noch ist keiner deiner GitHub-Follower oder Gefolgten hier angemeldet. Lade sie ein!",
    timeframeAll: "Gesamt",
    visibilityTitle: "Eigene Sichtbarkeit in der Rangliste umschalten",
    visibilityPublic: "Öffentlich",
    visibilityPrivate: "Privat",
    leaderboardEmpty: "Noch keine Einträge in der Rangliste.",
    participantFallbackAlt: "Teilnehmende Person",
    unknownUser: "Unbekannt",
    youBadge: "Du",
    footerPrivacyNote: "Nur aggregierte Tageszahlen · keine Prompts oder Pfade",
    privacyNavAriaLabel: "Datenschutz",
    gdprLabel: "DSGVO (EU)",
    fadpLabel: "DSG (CH)",
  },
  en: {
    navAriaLabel: "Pages",
    navOverview: "Overview",
    navLeaderboard: "Leaderboard",
    signOut: "Sign out",
    langAriaLabel: "Select language",
    themeToDarkLabel: "Switch to dark mode",
    themeToLightLabel: "Switch to light mode",
    missingConfigTitle: "Supabase configuration missing",
    missingConfigPrefix: "Create",
    missingConfigAnd: "with",
    missingConfigSuffix: ".",
    loadingSession: "Loading session…",
    heroTitle: "Your AI tokens at a glance.",
    heroCopy:
      "Track your daily token usage in real time and compare on the leaderboard — without uploading prompts or project paths.",
    signInWithGitHub: "Sign in with GitHub",
    kpi30Days: "30 days · excl. cache",
    kpiToday: "Today",
    kpiActiveDays: "Active days",
    tokensUnit: "tokens",
    breakdownAriaLabel: "30-day breakdown",
    breakdownByTool: "By tool",
    breakdownByType: "By token type",
    breakdownTopModels: "Top models",
    tokenInput: "Input",
    tokenOutput: "Output",
    tokenCache: "Cache (not scored)",
    liveLabel: "Live",
    autoRefreshLabel: "Auto-Refresh",
    loadingUsage: "Loading usage data…",
    emptyUsageBefore: "No data yet. Configure",
    emptyUsageStrong: "Auto-Sync",
    emptyUsageAfter: "below or upload a log folder.",
    emptyOpenSyncCta: "Configure sync",
    chartTitle: "History (30 days)",
    chartAriaLabel: "Daily token usage over the last 30 days",
    chartHoverHint: "Hover over bars for details",
    chartPointLabel: (date, formattedTokens) => `${date} · ${formattedTokens} tokens`,
    peakLabel: "Peak",
    chartDeltaVsAvg: (pct) => `${pct >= 0 ? "+" : ""}${pct}% vs Ø`,
    syncTitle: "Sync",
    syncSubtitle: "claude-code · antigravity · codex",
    syncBarActionOpen: "Configure",
    syncBarActionClose: "Close",
    syncMethodAriaLabel: "Sync method",
    syncTabAuto: "Auto-Sync",
    syncTabManual: "Folder upload",
    autoSyncDesc:
      "One terminal command sets up real-time hooks (Claude Code) and 60s background sync for all three tools.",
    createToken: "Generate sync token",
    creatingToken: "Generating…",
    tokenOneTimeWarning: "Shown once — paste into your terminal:",
    tokenReplacesOld:
      "A new token replaces the old one: re-run the command on your other machines afterwards.",
    copyCommand: "Copy command",
    copiedCommand: "Copied ✓",
    folderDescPrefix: "Select",
    folderDescOr: "or",
    folderDescSuffix: "directly in your browser.",
    chooseFolder: "Choose folder",
    readingLogs: "Reading logs…",
    hiddenFoldersPrefix: "Show hidden folders:",
    noJsonlFound:
      "No .jsonl logs found. Choose .claude/projects, .gemini/antigravity/brain, or .codex/sessions.",
    readingFilesCount: (count) => `Reading ${count} files…`,
    readingFileProgress: (done, total) => `Reading file ${done} of ${total}…`,
    noUsageFoundInLogs: "No usage data found in the selected logs.",
    uploadingProgress: (done, total) => `Uploading… ${done} / ${total}`,
    uploadDone: (count) => `Synced ${count} daily rows.`,
    leaderboardTitle: "Leaderboard",
    leaderboardSubtitle: "All signed-up participants · Score: input + output, cache excluded",
    timeframeAriaLabel: "Timeframe",
    timeframeToday: "Today",
    timeframe7d: "7d",
    timeframe30d: "30d",
    toolAll: "All tools",
    toolFilterAria: "Filter by tool",
    scopeAria: "Who is shown",
    scopeEveryone: "Everyone",
    scopeContacts: "My GitHub contacts",
    contactsLoading: "Loading your GitHub contacts …",
    contactsRateLimit: "GitHub rate limit reached. Please try again in a few minutes.",
    contactsError: "Could not load your GitHub contacts.",
    contactsOnlyYou: "None of your GitHub followers or followed accounts has signed up here yet. Invite them!",
    timeframeAll: "All time",
    visibilityTitle: "Toggle your visibility on the leaderboard",
    visibilityPublic: "Public",
    visibilityPrivate: "Private",
    leaderboardEmpty: "No entries on the leaderboard yet.",
    participantFallbackAlt: "Participant",
    unknownUser: "Unknown",
    youBadge: "You",
    footerPrivacyNote: "Aggregated daily counts only · no prompts or paths",
    privacyNavAriaLabel: "Privacy",
    gdprLabel: "GDPR (EU)",
    fadpLabel: "FADP (CH)",
  },
};
