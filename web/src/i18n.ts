import type { OS } from "./os";
import type { StepId } from "./tour";
import type { LordTitle } from "./lords";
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

export type TutorialTexts = {
  open: string;
  title: string;
  skip: string;
  next: string;
  back: string;
  done: string;
  stepOf: (n: number, total: number) => string;
  play: string;
  pause: string;
  replay: string;
  videoTitle: string;
  videoMeta: string;
  osLabel: string;
  osDetected: string;
  osNames: { windows: string; mac: string; linux: string };
  intro: { title: string; points: ReadonlyArray<string>; scoreTitle: string; scoreText: string };
  upload: {
    title: string;
    intro: string;
    pathsLabel: string;
    pick: string;
    picking: string;
    hidden: { windows: string; mac: string; linux: string };
    repeat: string;
  };
  auto: {
    title: string;
    intro: string;
    create: string;
    creating: string;
    tokenNote: string;
    copy: string;
    copied: string;
    whatTitle: string;
    what: { windows: ReadonlyArray<string>; mac: ReadonlyArray<string>; linux: ReadonlyArray<string> };
    laterTitle: string;
    laterReport: string;
    laterDry: string;
    laterStatus: string;
    laterInit: string;
    removeTitle: string;
    remove: { windows: ReadonlyArray<string>; mac: ReadonlyArray<string>; linux: ReadonlyArray<string> };
  };
  issues: { title: string; items: ReadonlyArray<{ q: string; a: string }> };
};

export type LandingTexts = {
  tagline: string;
  badges: ReadonlyArray<string>;
  features: ReadonlyArray<{ title: string; text: string }>;
  stepsTitle: string;
  steps: ReadonlyArray<{ title: string; text: string }>;
  shotsTitle: string;
  shotDashAlt: string;
  shotBoardAlt: string;
  shotDayAlt: string;
  shotProfileAlt: string;
  privacyTitle: string;
  privacyPoints: ReadonlyArray<string>;
  privacyLink: string;
  ctaTitle: string;
  ctaText: string;
};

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
  kpiRange: (range: string) => string;
  rangeAria: string;
  todayHoursTitle: string;
  kpiToday: string;
  kpiValue: string;
  kpiFootprint: string;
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
  checkedLabel: string;
  freshLastUpload: (when: string) => string;
  freshNewestDay: (day: string) => string;
  freshHint: string;
  staleLabel: (ago: string) => string;
  leaderboardOffline: string;
  queuedNote: (count: number) => string;
  queuedOffline: (count: number) => string;
  queueSent: (count: number) => string;
  autoRefreshLabel: string;
  loadingUsage: string;
  emptyUsageBefore: string;
  emptyUsageStrong: string;
  emptyUsageAfter: string;
  emptyOpenSyncCta: string;
  chartTitle: string;
  chartAriaLabel: string;
  chartHoverHint: string;
  chartHoverHintPeriod: string;
  granDay: string;
  granWeek: string;
  granMonth: string;
  granAria: string;
  weekOf: (date: string) => string;
  chartPointLabel: (date: string, formattedTokens: string) => string;
  dayHoursTitle: string;
  dayHoursPeak: (hour: number) => string;
  dayHoursNone: string;
  dayHoursLoading: string;
  dayHoursError: string;
  dayHoursListTitle: (count: number) => string;
  dayFilterTool: string;
  dayFilterModel: string;
  dayFilterAll: string;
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
  folderRefresh: (n: number) => string;
  folderRemembered: (names: string) => string;
  folderForget: string;
  folderAccessMissing: (names: string) => string;
  folderRememberHint: string;
  folderNoRemember: string;
  readingLogs: string;
  hiddenFoldersPrefix: string;
  noJsonlFound: string;
  csvImportTitle: string;
  csvImportText: string;
  csvImportChoose: string;
  csvImportInvalid: string;
  csvImportDone: (rows: number, skipped: number) => string;
  readingFilesCount: (count: number) => string;
  readingFileProgress: (done: number, total: number) => string;
  noUsageFoundInLogs: string;
  uploadingProgress: (done: number, total: number) => string;
  uploadDone: (count: number) => string;
  leaderboardTitle: string;
  lbFirstPlace: string;
  lbYourRank: string;
  lbParticipants: string;
  visibilityShort: string;
  leaderboardSubtitle: string;
  leaderboardSubtitleCache: string;
  includeCache: string;
  includeCacheTitle: string;
  lordTitles: Record<LordTitle, string>;
  pwa: { updateReady: string; reload: string; offline: string; installText: string; install: string; dismiss: string };
  year: {
    title: string;
    summary: (active: number) => string;
    bestDay: string;
    statStreak: string;
    statAvg: string;
    statWeekday: string;
    statMonth: string;
    days: (n: number) => string;
    toolsTitle: string;
    toolsHelp: string;
    less: string;
    more: string;
    day: (date: string, tokens: string) => string;
    aria: (active: number) => string;
  };
  streak: {
    title: string;
    days: (n: number) => string;
    best: (n: number) => string;
    todayOn: string;
    atRisk: string;
    none: string;
    stripAria: string;
    noUsage: string;
  };
  profileStreak: string;
  settingsTitlesTitle: string;
  settingsNoTitle: string;
  settingsTitlesHelp: string;
  tour: {
    start: string;
    startHint: string;
    steps: Record<StepId, { title: string; text: string }>;
    dialog: {
      toolLabel: string;
      windowTitle: Record<OS, string>;
      pathLabel: Record<OS, string>;
      button: Record<OS, string>;
      cancel: Record<OS, string>;
      hints: Record<OS, string[]>;
      chromeNote: string;
    };
  };
  cost: {
    title: string;
    lead: string;
    kpiHint: string;
    period: (range: string) => string;
    coverage: (pct: number) => string;
    modelsTitle: string;
    unpricedTitle: string;
    unpricedNote: string;
    empty: string;
    howTitle: string;
    colModel: string;
    colIn: string;
    colOut: string;
    colCache: string;
    unit: string;
    how: (writeShare: number) => string[];
    sources: string;
    disclaimer: string;
    dayCost: (usd: string) => string;
  };
  local: {
    title: string;
    text: string;
    choose: string;
    reading: string;
    noLogs: string;
    resultTitle: string;
    kpiTotal: string;
    kpiDays: string;
    compare: string;
    discard: string;
    note: string;
  };
  limits: {
    title: string;
    source: string;
    asOf: (span: string) => string;
    resetIn: (span: string, clock: string) => string;
    resetWas: (clock: string, pct: number) => string;
    w5h: string;
    wWeek: string;
    w30d: string;
    dayUnit: string;
    sessionsTitle: string;
    hint: string;
  };
  coach: {
    title: string;
    kpiLabel: string;
    kpiValue: string;
    kpiShare: (pct: number) => string;
    kpiHint: string;
    lead: string;
    notEnough: (days: number, usd: string, minDays: number, minUsd: number) => string;
    mixTitle: string;
    mixCall: (pct: number, model: string) => string;
    mixOk: (pct: number) => string;
    whatIfTitle: string;
    whatIf: (model: string, usd: string, energy: string, co2: string) => string;
    whatIfNote: string;
    outlierTitle: string;
    outlier: (date: string, tokens: string, factor: string) => string;
    outlierButton: string;
    nightTitle: string;
    night: (pct: number, tokens: string) => string;
    stepTitle: string;
    stepSkills: string;
    stepAgents: (tools: number) => string;
    stepButton: string;
    subTitle: string;
    subLabel: string;
    subHint: string;
    subMore: (times: string, usd: string) => string;
    subLess: (usd: string) => string;
    tipsTitle: string;
    tried: string;
    triedOn: (date: string) => string;
    untry: string;
    beforeAfter: (before: number, after: number) => string;
    sourceLabel: string;
    checkedOn: (date: string) => string;
    staleNote: string;
    tips: Record<string, { title: string; text: string; steps: string[] }>;
    impactLabel: string;
    impact: { high: string; mid: string; low: string };
    stepsLabel: string;
    numbersTitle: string;
    triedCount: (n: number, total: number) => string;
    tabSave: string;
    tabTools: string;
    tabAdvisor: string;
    advisor: {
      lead: string;
      privacyNote: string;
      taskLabel: string;
      privacyLabel: string;
      privacyOptions: Record<"normal" | "sensitive", string>;
      urgencyLabel: string;
      urgencyOptions: Record<"now" | "batch", string>;
      hardwareLabel: string;
      hardwareOptions: Record<"cloud" | "local-gpu", string>;
      qualityLabel: string;
      qualityOptions: Record<"balanced" | "max", string>;
      resultTitle: string;
      modelClassLabel: string;
      modelClassNames: Record<"small" | "mid" | "large" | "local" | "specialist", string>;
      toolsLabel: string;
      costLabel: string;
      limitsLabel: string;
      flagLabels: Record<"prefer-local" | "use-batch" | "verify-quality" | "check-hardware", string>;
      promptTitle: string;
      promptHint: string;
      catalogSummary: string;
      templatesTitle: string;
      templates: Record<string, string>;
      routersTitle: string;
      routersLead: string;
      routers: Record<"litellm" | "openrouter", { name: string; text: string }>;
      entries: Record<string, { title: string; way: string; cost: string; limits: string }>;
    };
    toolsLead: string;
    toolKind: { skill: string; mcp: string };
    toolInstall: string;
    toolCopy: string;
    toolCopied: string;
    toolSource: string;
    toolTokens: string;
    toolsConnectors: string;
    toolsDisclaimer: string;
    tools: Record<string, { name: string; text: string; tokens?: string; installHint?: string }>;
    disclaimer: string;
  };
  eco: {
    title: string;
    kpiHint: string;
    lead: string;
    empty: string;
    period: (range: string) => string;
    energy: string;
    water: string;
    co2: string;
    equalTitle: string;
    equalPhone: (n: string) => string;
    equalLed: (n: string) => string;
    equalGlass: (n: string) => string;
    equalShower: (n: string) => string;
    equalCar: (n: string) => string;
    modelsTitle: string;
    tier: Record<"small" | "medium" | "large", string>;
    howTitle: string;
    colTier: string;
    colIn: string;
    colOut: string;
    colCache: string;
    unit: string;
    how: (waterMlPerWh: number, co2GPerKwh: number) => string[];
    sources: string;
    disclaimer: string;
  };
  lordRanges: Record<LordTitle, string>;
  awardsTitle: string;
  awardsHelp: string;
  topLordsTitle: string;
  awardsInfoLabel: string;
  awardsOnGitHub: (name: string) => string;
  mostUsed: {
    title: string;
    communityTitle: string;
    communityNote: (range: string) => string;
    worldTitle: string;
    worldNote: (date: string) => string;
    worldCaveat: string;
    source: string;
    tools: string;
    models: string;
    users: (n: number) => string;
    empty: string;
    loading: string;
    error: string;
  };
  awardYou: string;
  awardNobody: string;
  awardEquip: string;
  awardUnequip: string;
  awardEquipped: string;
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
  visibilityConnections: string;
  settingsConnectionsHelp: string;
  connectionsSyncing: string;
  connectionsCount: (n: number) => string;
  connectionsRate: string;
  connectionsFailed: string;
  profileOpenAria: (name: string) => string;
  profileGithub: string;
  profile30Days: string;
  profileScoreLabel: string;
  profileActiveDays: string;
  profileBestDay: string;
  profileAvg: string;
  profileValue: string;
  profileEmpty: string;
  profileLoading: string;
  profileError: string;
  leaderboardEmpty: string;
  participantFallbackAlt: string;
  unknownUser: string;
  youBadge: string;
  footerPrivacyNote: string;
  privacyNavAriaLabel: string;
  gdprLabel: string;
  fadpLabel: string;
  privacyLink: string;
  imprint: {
    link: string;
    title: string;
    back: string;
    contactHeading: string;
    emailLabel: string;
    sections: Array<{ heading: string; paragraphs: string[] }>;
    licenseLink: string;
    privacyLink: string;
  };
  modalClose: string;
  dayScoreLabel: string;
  dayByTool: string;
  dayByModel: string;
  dayEmpty: string;
  dayTimeNote: string;
  settingsTitle: string;
  settingsOpen: string;
  settingsSignedInAs: string;
  settingsVisibilityTitle: string;
  settingsSubscriptionsTitle: string;
  settingsSubscriptionsHelp: string;
  settingsPublicHelp: string;
  settingsPrivateHelp: string;
  exportTitle: string;
  exportHelp: string;
  exportJson: string;
  exportCsv: string;
  exportBusy: string;
  exportFailed: string;
  deleteTitle: string;
  deleteIntro: string;
  deleteStart: string;
  deleteConfirmText: string;
  deleteConfirm: string;
  deleteCancel: string;
  deleteWorking: string;
  deleteDone: string;
  deleteFailed: string;
  privacyTitle: string;
  privacyBack: string;
  privacyUpdated: string;
  landing: LandingTexts;
  tutorial: TutorialTexts;
  cacheExplainTitle: string;
  cacheExplainText: ReadonlyArray<string>;
  privacySections: ReadonlyArray<{ heading: string; paragraphs: ReadonlyArray<string> }>;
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
      "Verfolge deine tägliche Token-Nutzung in Echtzeit und vergleiche dich in der Rangliste – ohne Prompts oder Projektpfade hochzuladen. Dein Profil ist standardmäßig für andere angemeldete Nutzer sichtbar; du kannst es jederzeit auf „nur Kontakte“ oder privat stellen.",
    signInWithGitHub: "Mit GitHub anmelden",
    kpiRange: (range) => `${range} · ohne Cache`,
    rangeAria: "Zeitraum der Übersicht",
    todayHoursTitle: "Heute nach Stunden",
    kpiToday: "Heute",
    kpiValue: "Wert zu API-Preisen",
    kpiFootprint: "Fußabdruck (geschätzt)",
    kpiActiveDays: "Aktive Tage",
    tokensUnit: "Tokens",
    breakdownAriaLabel: "Aufschlüsselung des gewählten Zeitraums",
    breakdownByTool: "Nach Tool",
    breakdownByType: "Nach Token-Art",
    breakdownTopModels: "Top-Modelle",
    tokenInput: "Eingabe",
    tokenOutput: "Ausgabe",
    tokenCache: "Cache (nicht gewertet)",
    liveLabel: "Live",
    checkedLabel: "geprüft",
    freshLastUpload: (when) => `Letzter Upload aus diesem Browser: ${when}.`,
    freshNewestDay: (day) => `Neuester Tag in deinen Daten: ${day}.`,
    freshHint: "Neue Nutzung erscheint erst nach einem Upload.",
    staleLabel: (ago) => `Offline · zuletzt geladen ${ago}`,
    leaderboardOffline: "Die Rangliste braucht eine Verbindung. Zahlen anderer Personen speichert die App nie, denn sie können jederzeit auf privat gestellt werden.",
    queuedNote: (count) => `${count} Tageswerte warten auf eine Verbindung und werden dann hochgeladen.`,
    queuedOffline: (count) => `Keine Verbindung: ${count} Tageswerte sind vorgemerkt und werden hochgeladen, sobald du wieder online bist.`,
    queueSent: (count) => `Verbindung zurück: ${count} vorgemerkte Tageswerte hochgeladen.`,
    autoRefreshLabel: "Auto-Refresh",
    loadingUsage: "Lade Nutzungsdaten…",
    emptyUsageBefore: "Noch keine Daten. Richte unten",
    emptyUsageStrong: "Auto-Sync",
    emptyUsageAfter: "ein oder lade einen Log-Ordner hoch.",
    emptyOpenSyncCta: "Sync einrichten",
    chartTitle: "Verlauf",
    chartAriaLabel: "Tägliche Token-Nutzung im gewählten Zeitraum",
    chartHoverHint: "Balken anklicken für Details",
    chartHoverHintPeriod: "Balken überfahren für die Summe",
    granDay: "Täglich",
    granWeek: "Wöchentlich",
    granMonth: "Monatlich",
    granAria: "Balken gruppieren nach",
    weekOf: (date) => `Woche ab ${date}`,
    chartPointLabel: (date, formattedTokens) => `${date} · ${formattedTokens} Tokens`,
    dayHoursTitle: "Aktivität nach Stunde",
    dayHoursPeak: (hour) => `Meiste Nutzung: ${String(hour).padStart(2, "0")}–${String((hour + 1) % 24).padStart(2, "0")} Uhr`,
    dayHoursNone: "Für diesen Tag liegen keine Stundendaten vor. Lade deine Logs erneut hoch, dann werden sie ergänzt.",
    dayHoursLoading: "Lade Stundendaten …",
    dayHoursError: "Die Stundendaten konnten nicht geladen werden.",
    dayHoursListTitle: (n) => `Stunden im Detail (${n})`,
    dayFilterTool: "Nach Tool filtern",
    dayFilterModel: "Nach Modell filtern",
    dayFilterAll: "Alle",
    peakLabel: "Peak",
    chartDeltaVsAvg: (pct) => `${pct >= 0 ? "+" : ""}${pct}% vs Ø`,
    syncTitle: "Sync",
    syncSubtitle: "claude-code · antigravity · codex · grok",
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
    folderRefresh: (n) => (n === 1 ? "Gemerkten Ordner aktualisieren" : `${n} gemerkte Ordner aktualisieren`),
    folderRemembered: (names) => `Gemerkt: ${names}`,
    folderForget: "Vergessen",
    folderAccessMissing: (names) => `Kein Zugriff auf ${names}. Klicke erneut und erlaube den Zugriff, oder wähle den Ordner neu aus.`,
    folderRememberHint: "Dein Browser merkt sich die Ordner nur auf diesem Gerät. Nach einem Neustart fragt er einmal nach Erlaubnis, dann genügt ein Klick. Von allein hochladen kann eine Webseite nicht, dafür gibt es lott init.",
    folderNoRemember: "Dein Browser kann sich Ordner nicht merken (Firefox, Safari und meist Brave). Wähle den Ordner bei jedem Upload neu aus, oder richte lott init ein, dann lädt jede Claude-Code-Sitzung von selbst hoch.",
    readingLogs: "Lese Logs…",
    hiddenFoldersPrefix: "Versteckte Ordner anzeigen:",
    noJsonlFound:
      "Keine .jsonl-Logs gefunden. Wähle .claude/projects, .gemini/antigravity/brain, .codex/sessions oder .grok/sessions.",
    csvImportTitle: "Kein lokales Log? CSV importieren (z. B. Perplexity)",
    csvImportText: "Perplexity, ChatGPT und andere Apps speichern keine Token-Zähler auf deinem Rechner. Hast du eine Tabelle, etwa den Export der Perplexity-API, kannst du sie als CSV importieren. Sie muss eine Kopfzeile mit date, model, input_tokens und output_tokens haben. Optional sind tool (sonst Perplexity) und cache_tokens. Die Datei wird im Browser gelesen, hochgeladen werden nur Tageszahlen.",
    csvImportChoose: "CSV-Datei wählen",
    csvImportInvalid: "In dieser CSV fehlt die Kopfzeile oder keine Zeile war brauchbar. Nötig sind date, model, input_tokens und output_tokens.",
    csvImportDone: (rows, skipped) => `${rows} Tageszeilen aus der CSV hochgeladen${skipped > 0 ? `, ${skipped} unbrauchbare Zeilen übersprungen` : ""}.`,
    readingFilesCount: (count) => `Lese ${count} Dateien…`,
    readingFileProgress: (done, total) => `Lese Datei ${done} von ${total}…`,
    noUsageFoundInLogs: "Keine Nutzungsdaten in den Logs gefunden.",
    uploadingProgress: (done, total) => `Lade hoch… ${done} / ${total}`,
    uploadDone: (count) => `${count} Tageswerte synchronisiert.`,
    leaderboardTitle: "Rangliste",
    lbFirstPlace: "Platz 1",
    lbYourRank: "Dein Rang",
    lbParticipants: "Teilnehmer",
    visibilityShort: "Sichtbarkeit",
    leaderboardSubtitle: "Alle angemeldeten Teilnehmenden · Wertung: Eingabe + Ausgabe, ohne Cache",
    leaderboardSubtitleCache: "Alle angemeldeten Teilnehmenden · Ansicht: Eingabe + Ausgabe + Cache",
    includeCache: "Inkl. Cache",
    includeCacheTitle: "Cache in die Reihenfolge dieser Ansicht einrechnen. Die Titel zählen weiterhin ohne Cache.",
    tour: {
      start: "Video ansehen",
      startHint: "Lieber ansehen als lesen? Die Tour läuft von allein wie ein kurzes Video: Die Seite wird abgedunkelt, ein Mauszeiger zeigt, wo du klickst, und das Systemfenster wird nachgespielt. Du kannst jederzeit pausieren, zurückspringen oder überspringen.",
      steps: {
        folder: { title: "Hier startest du", text: "Klick auf „Ordner auswählen“. Dann öffnet sich das Fenster deines Systems, in dem du den Log-Ordner deines Tools wählst. Wir haben die Karte für dich aufgeklappt." },
        dialog: { title: "Im Fenster deines Systems", text: "So läuft es ab: den Pfad eintippen, Enter drücken, bestätigen. Wähle dein System und dein Tool, dann siehst du den passenden Pfad." },
        chart: { title: "Danach: dein Verlauf", text: "Nach dem Upload erscheint hier dein Verlauf. Oben stellst du Heute, 7 Tage, 30 Tage oder Gesamt ein. Ein Klick auf einen Balken öffnet die Tagesansicht mit Modellen und der ungefähren Uhrzeit." },
        tools: { title: "Tools getrennt ansehen", text: "Nutzt du mehrere Tools, erscheint über dem Diagramm ein Filter: Alle, Claude Code, Codex, Antigravity, Grok. So siehst du jedes Tool für sich." },
        coach: { title: "Der Coach", text: "Hier steckt der Coach: Er liest deine Zähler der letzten 30 Tage und zeigt Spartipps, ein Rechenbeispiel und eine Auswahl guter Erweiterungen. Alles bleibt in deinem Browser." },
        streak: { title: "Deine tägliche Flamme", text: "Jeder Tag mit Nutzung zündet eine Flamme. Die Zahl links ist deine Serie: wie viele Tage du in Folge etwas vibegecodet hast. Heute noch nichts? Dann geht sie um Mitternacht aus." },
        leaderboard: { title: "Die Rangliste", text: "Ein Klick auf „Rangliste“ bringt dich zum Vergleich mit allen anderen. Du kannst auf deine GitHub-Kontakte filtern und den Cache zuschalten." },
        titles: { title: "Titel und Krone", text: "Wer in einem Zeitraum vorne liegt, trägt den Titel Lord des Tages, der Woche, des Monats oder Lord of the Tokens. Die Titel stehen mit Krone neben dem Namen. Deinen Titel rüstest du hier oben aus." },
        account: { title: "Deine Einstellungen", text: "Ein Klick auf deinen Namen öffnet die Konto-Einstellungen: Sichtbarkeit (öffentlich, nur Kontakte oder privat) und Konto löschen." },
        done: { title: "Das war es schon", text: "Die Tour kannst du jederzeit über „Guide“ wiederholen. Prompts, Antworten und Pfade verlassen deinen Rechner nie, hochgeladen werden nur Zähler." },
      },
      dialog: {
        toolLabel: "Tool",
        windowTitle: { linux: "Ordner auswählen", mac: "Hochladen", windows: "Ordner auswählen" },
        pathLabel: { linux: "Pfad:", mac: "Gehe zu:", windows: "Adresse:" },
        button: { linux: "Öffnen", mac: "Hochladen", windows: "Ordner auswählen" },
        cancel: { linux: "Abbrechen", mac: "Abbrechen", windows: "Abbrechen" },
        hints: {
          linux: ["Drücke Strg+L und tippe den Pfad (oder füge ihn ein).", "Drücke Enter.", "Klicke auf „Öffnen“ oder „Auswählen“."],
          mac: ["Drücke Cmd+Shift+G und tippe den Pfad (oder füge ihn ein).", "Drücke Enter.", "Klicke auf „Hochladen“ oder „Öffnen“."],
          windows: ["Klicke oben in die Adresszeile des Fensters und füge den Pfad ein.", "Drücke Enter.", "Klicke auf „Ordner auswählen“."],
        },
        chromeNote: "Chrome und Edge fragen danach, ob sie Dateien hochladen sollen. Bestätige mit „Hochladen“. Es wird nichts gesendet, die Seite liest die Dateien nur lokal. Die genauen Beschriftungen der Knöpfe können je nach Version abweichen.",
      },
    },
    cost: {
      title: "Geschätzte Kosten",
      lead: "Was deine Tokens zu API-Listenpreisen kosten würden. Das ist der Wert deiner Nutzung, nicht deine Rechnung: mit einem Abo (Claude Max, ChatGPT Plus …) zahlst du pauschal. Credits steht in keinem der Logs, deshalb rechnen wir in Dollar.",
      kpiHint: "Wert zu API-Preisen, Cache eingerechnet",
      period: (range) => range,
      coverage: (pct) => `Für ${pct} % der Tokens ist ein Preis hinterlegt, der Rest fehlt in der Summe.`,
      modelsTitle: "Nach Modell",
      unpricedTitle: "Kein Preis hinterlegt",
      unpricedNote: "Diese Modelle sind nicht in der Summe. Wir raten keine Preise.",
      empty: "Noch keine Daten.",
      howTitle: "Wie wir rechnen",
      colModel: "Modell",
      colIn: "Eingabe",
      colOut: "Ausgabe",
      colCache: "Cache",
      unit: "US-Dollar pro Million Tokens, Stand 10.12.2026. Cache: Lesepreis, bei Anthropic mit Schreibanteil.",
      how: (w) => [
        "Tokens mal Listenpreis pro Million, getrennt nach Eingabe, Ausgabe und Cache. Gespeichert wird dafür nichts Neues: die Rechnung läuft in deinem Browser mit den vorhandenen Zählern.",
        `Anthropic berechnet das Schreiben in den Cache höher als das Lesen. Unsere Zähler fassen beides zusammen, deshalb nehmen wir ${Math.round(w * 100)} % Schreibanteil an.`,
        "Nicht enthalten: Aufschläge für sehr lange Prompts, schnelle Modi, Mengenrabatte, Gebühren pro Anfrage (Perplexity) und Modelle ohne Preis.",
        "Geprüft an den Kosten, die Claude Code und Grok Build selbst in ihre Logs schreiben: bei Grok stimmt es auf den Cent, bei Claude lag die Summe in einer Stichprobe von 15 Sitzungen etwa 1 % daneben, einzelne Modelle bis 14 %.",
      ],
      sources: "Preise von",
      disclaimer: "Schätzung, keine Abrechnung. Preise ändern sich. Fehlt ein Modell oder stimmt ein Preis nicht, steht die Tabelle in web/src/cost.ts.",
      dayCost: (usd) => `≈ ${usd} zu API-Preisen`,
    },
    local: {
      title: "Erst ausprobieren, ohne Konto",
      text: "Wähle deinen Log-Ordner (zum Beispiel .claude/projects). Übersicht, Kosten und Coach werden nur in diesem Tab aus den Logs gerechnet: keine Anmeldung, kein Upload, nichts wird gespeichert.",
      choose: "Ordner wählen",
      reading: "Logs werden gelesen …",
      noLogs: "In diesem Ordner wurden keine Nutzungs-Logs gefunden.",
      resultTitle: "Dein Stand, nur lokal",
      kpiTotal: "30 Tage · ohne Cache",
      kpiDays: "Aktive Tage",
      compare: "Mit Freunden vergleichen: anmelden",
      discard: "Verwerfen",
      note: "Diese Ansicht verlässt deinen Browser nicht und ist beim Schließen des Tabs weg. Die Rangliste braucht ein Konto.",
    },
    limits: {
      title: "Limits",
      source: "Codex",
      asOf: (span) => `Stand vor ${span}`,
      resetIn: (span, clock) => `Reset in ${span} (${clock})`,
      resetWas: (clock, pct) => `Reset war ${clock} (zuletzt ${pct} %)`,
      w5h: "5 h",
      wWeek: "Woche",
      w30d: "30 Tage",
      dayUnit: "T",
      sessionsTitle: "Verbrauch pro Sitzung",
      hint: "Gelesen aus deinem zuletzt gewählten Codex-Ordner, nur in diesem Browser gespeichert und nie hochgeladen. Die Limits von Claude Code stehen nicht in seinen Logs: im Terminal zeigt sie `lott limits`.",
    },
    coach: {
      title: "Coach (Beta)",
      kpiLabel: "Coach · Beta",
      kpiValue: "Sparhinweise",
      kpiShare: (pct) => `${pct} % Spitzenklasse`,
      kpiHint: "Hinweise zum Sparen, gerechnet aus deinen Zählern der letzten 30 Tage",
      lead: "Hinweise aus deinen Zählern der letzten 30 Tage. Alles passiert in deinem Browser: Es werden keine Prompts gelesen und nichts Neues gespeichert.",
      notEnough: (days, usd, minDays, minUsd) =>
        `Noch zu wenig Daten für Hinweise: gebraucht werden mindestens ${minDays} Tage mit Nutzung und etwa ${minUsd} $ Wert zu API-Preisen. Bisher: ${days} ${days === 1 ? "Tag" : "Tage"}, ${usd}.`,
      mixTitle: "Modell-Mix",
      mixCall: (pct, model) => `${pct} % des Werts kommen von Modellen der obersten Preisklasse${model ? `, vor allem ${model}` : ""}.`,
      mixOk: (pct) => `Dein Modell-Mix ist ausgewogen: nur ${pct} % des Werts kommen von Modellen der obersten Preisklasse.`,
      whatIfTitle: "Rechenbeispiel",
      whatIf: (model, usd, energy, co2) =>
        `Wäre ein Drittel der Tokens der obersten Preisklasse mit ${model} gelaufen, hätte das zu Listenpreisen etwa ${usd} weniger gekostet, dazu etwa ${energy} Strom und ${co2} CO₂ gespart.`,
      whatIfNote:
        "Ein Gedankenspiel, kein Versprechen, gerechnet für Claude-Modelle. Ein kleineres Modell kann bei schweren Aufgaben schlechtere Ergebnisse liefern: nimm es für Aufgaben, die es sicher schafft, und prüfe das Ergebnis.",
      outlierTitle: "Ausreißer-Tag",
      outlier: (date, tokens, factor) => `Am ${date} waren es ${tokens} Tokens, rund ${factor}-mal so viel wie an einem typischen Tag (Median). Die Zähler sagen nicht, warum. Ein Blick lohnt sich: lief eine sehr lange Sitzung ohne /clear, ein großer Auftrag oder eine Schleife?`,
      outlierButton: "Tag ansehen",
      nightTitle: "Nachtschicht",
      night: (pct, tokens) =>
        `${pct} % deiner Tokens der letzten 30 Tage (${tokens}) fielen zwischen 22 und 6 Uhr an (Zürcher Zeit). Die Stundenzähler siehst nur du. Geplante Nachtläufe sind prima; bei müden Schleifen spart ein klarer Neustart am Morgen oft mehr Tokens.`,
      stepTitle: "Deine nächste Stufe",
      stepSkills: "In den letzten 30 Tagen hast du nur ein Tool genutzt. Eine nächste Stufe sind Skills und MCP-Server: gleiches Modell, besser vorbereitet. Eine allgemeine Auswahl steht im Tab Erweiterungen. Kein Maßstab, nur ein Vorschlag.",
      stepAgents: (tools) => `Du hast ${tools} verschiedene Tools genutzt. Eine nächste Stufe ist, Arbeit aufzuteilen: ein Unteragent pro Teilaufgabe oder ein Skript, das nachts läuft. Kein Maßstab, nur ein Vorschlag.`,
      stepButton: "Zu den Erweiterungen",
      subTitle: "Lohnt sich mein Abo?",
      subLabel: "Mein Abo kostet pro Monat (USD)",
      subHint: "Wird nur in diesem Browser gespeichert.",
      subMore: (times, usd) => `Der Wert deiner letzten 30 Tage (${usd}) ist ${times}-mal so hoch wie der Abo-Preis.`,
      subLess: (usd) => `Der Wert deiner letzten 30 Tage (${usd}) liegt unter dem Abo-Preis. Modelle ohne bekannten Preis sind nicht eingerechnet.`,
      tipsTitle: "Tipps",
      tried: "Ausprobiert",
      triedOn: (date) => `Ausprobiert am ${date}`,
      untry: "Zurücksetzen",
      beforeAfter: (before, after) =>
        `Anteil der obersten Preisklasse: vorher ${before} %, danach ${after} %. Das zeigt, was passiert ist, nicht dass der Tipp die Ursache war.`,
      sourceLabel: "Quelle lesen",
      checkedOn: (date) => `Stand ${date}`,
      staleNote: "Älter als 90 Tage, bitte prüfen",
      impactLabel: "Wirkung (unsere Einschätzung)",
      impact: { high: "hoch", mid: "mittel", low: "klein" },
      stepsLabel: "So geht's",
      numbersTitle: "Deine Zahlen",
      triedCount: (n, total) => `${n} von ${total} ausprobiert`,
      tips: {
        model: {
          title: "Das kleinste Modell nehmen, das reicht",
          text: "Die Listenpreise der Modelle unterscheiden sich um ein Mehrfaches. Schwere, mehrstufige Aufgaben mit dem großen Modell, klar umrissene mit dem mittleren.",
          steps: [
            "`/model` wechselt das Modell mitten in der Sitzung, `/config` legt den Standard fest.",
            "Laut Claude-Code-Doku: mit Opus für die meiste komplexe Arbeit anfangen und für leichtere, klar umrissene Aufgaben auf Sonnet wechseln.",
            "Für einfache Hilfs-Agenten `model: haiku` angeben.",
          ],
        },
        effort: {
          title: "Denkaufwand an die Aufgabe anpassen",
          text: "Denk-Tokens werden als Ausgabe abgerechnet. Für einfache Änderungen braucht es kein langes Nachdenken.",
          steps: [
            "Die Stufe senkst du mit `/effort` oder in `/model`.",
            "Bei Opus 5.5, Sonnet 5.5, Haiku 5.5 und den Fable-Modellen lässt sich das Denken nicht abschalten, nur die Stufe senken.",
            "`MAX_THINKING_TOKENS` wirkt nur bei Modellen mit festem Budget, die anderen ignorieren es.",
          ],
        },
        clear: {
          title: "Zwischen Aufgaben /clear, bei langen Sitzungen /compact",
          text: "Jeder Zug schickt den bisherigen Verlauf erneut mit. Alter Kontext, der mit der neuen Aufgabe nichts zu tun hat, kostet bei jedem Zug.",
          steps: [
            "`/clear` beim Wechsel zu unzusammenhängender Arbeit. Es kostet nichts.",
            "Vorher `/rename`, mit `/resume` kommst du später zurück.",
            "`/compact Fokus auf Code und API-Nutzung` fasst zusammen. Das Zusammenfassen liest den ganzen Kontext und ist selbst eine große Anfrage.",
          ],
        },
        claudemd: {
          title: "CLAUDE.md und AGENTS.md kurz halten",
          text: "Die Datei wird in jeder Sitzung geladen. Selten Gebrauchtes gehört in Skills, die nur bei Bedarf gelesen werden.",
          steps: [
            "Die Doku empfiehlt, CLAUDE.md unter 200 Zeilen zu halten und nur das Wesentliche aufzunehmen.",
            "Anweisungen für einzelne Abläufe in Skills auslagern: Die laden erst, wenn sie gebraucht werden.",
          ],
        },
        mcp: {
          title: "Ungenutzte MCP-Server und Skills abschalten",
          text: "Was aktiv ist, belegt Platz im Kontext. Aktiv bleibt, was du wirklich nutzt.",
          steps: [
            "`/context` zeigt, was den Kontext füllt.",
            "`/mcp` listet die Server, ungenutzte schaltest du dort ab.",
            "Wo es geht, CLI-Werkzeuge wie `gh` oder `aws` statt eines MCP-Servers nehmen.",
          ],
        },
        plan: {
          title: "Erst planen lassen, dann bauen",
          text: "Einen Plan zu korrigieren ist billiger, als fertigen Code zu verwerfen.",
          steps: [
            "Mit Umschalt+Tab wechselst du in den Plan-Modus, bevor etwas umgesetzt wird.",
            "Den Plan lesen und korrigieren, erst dann umsetzen lassen.",
          ],
        },
        script: {
          title: "Wiederkehrendes als Skript statt als Prompt",
          text: "Umbenennen in vielen Dateien, Format prüfen, Tests laufen lassen: Ein Skript kostet einmal Tokens, nicht bei jedem Aufruf.",
          steps: [
            "Wiederkehrende Schritte als Skript im Projekt ablegen und nur noch dessen Aufruf anfordern.",
            "Lange Ausgaben kürzen, bevor Claude sie liest: Ein Hook kann Testausgaben auf die letzten 100 Zeilen beschränken. Das Beispiel steht in der Doku, `/hooks` prüft die Einrichtung.",
          ],
        },
        batch: {
          title: "Nicht Eiliges über die Batch-Schnittstelle",
          text: "Die Batch-Schnittstelle von Anthropic gibt 50 % Rabatt auf Eingabe und Ausgabe, läuft aber nicht sofort.",
          steps: [
            "Gilt für die API, nicht für Abos.",
            "Sinnvoll für Auswertungen und Massenarbeit, bei denen ein Ergebnis später reicht.",
          ],
        },
        measure: {
          title: "Messen, was es kostet",
          text: "Wer seine Zahlen kennt, sieht, wo sich ein Tipp lohnt.",
          steps: [
            "`/usage` zeigt im Block „Session“ die geschätzten Kosten und die Nutzung je Modell mit Eingabe, Ausgabe, Cache lesen und Cache schreiben.",
            "Dazu die Zeile „Prompt cache“: Anteil der Eingabe aus dem Cache und ob er warm oder kalt ist.",
            "Dieser Coach rechnet dasselbe aus deinen Tageszahlen, auch über mehrere Tools.",
          ],
        },
        local: {
          title: "Lokale Modelle für Massenarbeit und sensible Daten",
          text: "Hunderte kleine Bilder beschreiben, Texte sortieren, Logs zusammenfassen oder Embeddings bauen: Lokal kostet es Strom statt Tokens, und die Daten bleiben auf dem Rechner.",
          steps: [
            "Mit Ollama oder LM Studio ein kleines lokales Modell testen (z. B. zuerst an 20 Beispielen auf Qualität prüfen).",
            "Massenlauf lokal erledigen und nur unklare Ausnahmen an ein großes Cloud-Modell schicken.",
            "Vorher RAM/GPU prüfen: Nicht jeder Rechner trägt große lokale Modelle flüssig.",
          ],
        },
        toolFirst: {
          title: "Spezialwerkzeug steuern statt alles als Text erzeugen",
          text: "Das Sprachmodell plant und steuert, ein Fachwerkzeug über MCP erzeugt das Ergebnis: weniger Umwege über Text und weniger Korrekturschleifen.",
          steps: [
            "Video: Das Modell schreibt Drehbuch und Prompts, Higgsfield MCP erzeugt die Clips.",
            "3D: Blender über einen MCP-Server direkt steuern, statt Geometrie als Text zu beschreiben.",
            "UI: Figma MCP liefert Design-Kontext direkt aus der Datei, statt Bildschirmfotos zu raten.",
          ],
        },
      },
      tabSave: "Sparen",
      tabTools: "Erweiterungen",
      tabAdvisor: "Berater",
      advisor: {
        lead: "5 Fragen zu deiner Aufgabe gegen unser Playbook. Alles läuft lokal in diesem Tab — kein Prompt verlässt deinen Rechner.",
        privacyNote: "Wir speichern weder Antworten noch Prompts. Die Kopiervorlage fügst du bei Bedarf selbst in deine eigene KI ein.",
        taskLabel: "Aufgabentyp",
        privacyLabel: "Datenschutz",
        privacyOptions: { normal: "Normal", sensitive: "Sensible Daten" },
        urgencyLabel: "Zeitdruck",
        urgencyOptions: { now: "Sofort / interaktiv", batch: "Nicht eilig (Batch)" },
        hardwareLabel: "Hardware",
        hardwareOptions: { cloud: "Cloud / Laptop", "local-gpu": "Lokale GPU / viel RAM" },
        qualityLabel: "Qualität",
        qualityOptions: { balanced: "Ausgewogen", max: "Maximal prüfen" },
        resultTitle: "Empfohlener Weg",
        modelClassLabel: "Modellklasse",
        modelClassNames: {
          small: "Kleines Modell",
          mid: "Mittleres Modell",
          large: "Großes Modell",
          local: "Lokales Modell",
          specialist: "Spezialwerkzeug (MCP)",
        },
        toolsLabel: "Werkzeuge",
        costLabel: "Kosten-Einordnung",
        limitsLabel: "Grenzen",
        flagLabels: {
          "prefer-local": "Sensible Daten oder Massenarbeit: möglichst lokal (z. B. Ollama) statt in der Cloud ausführen.",
          "use-batch": "Nicht eilig: über die Batch-Schnittstelle mit ca. 50 % API-Rabatt einplanen.",
          "verify-quality": "Qualität zuerst: erst an 10–20 Beispielen testen und das Ergebnis kritisch prüfen.",
          "check-hardware": "Hinweis: Ohne lokale GPU prüfen, ob der Rechner das lokale Modell flüssig trägt, sonst EU-Datenresidenz nutzen.",
        },
        promptTitle: "Kopiervorlage für deine eigene KI",
        promptHint: "Bleibt in deinem Browser — kopieren und in deiner eigenen KI-Sitzung einfügen.",
        catalogSummary: "Alle 12 Playbook-Einträge ansehen",
        templatesTitle: "Routing & Konfigurationsvorlagen (R0 / R1)",
        templates: {
          routing: "Routing-Block für CLAUDE.md / AGENTS.md",
          subagent: "Unteragent auf kleines Modell begrenzen (YAML-Kopf)",
          context: "Kontext & Denkaufwand in der Sitzung schlank halten",
        },
        routersTitle: "Fertige Router statt eigenem Proxy (R3)",
        routersLead: "Wir bauen ausdrücklich keinen eigenen Proxy (er müsste API-Schlüssel und alle Prompts sehen). Wenn du automatisches Routing brauchst, schau dir bestehende Werkzeuge an — in der Regel für API-Schlüssel, nicht für Pauschal-Abos.",
        routers: {
          litellm: {
            name: "LiteLLM Auto-Router (selbst gehostet)",
            text: "Open Source und lokal/selbst betreibbar; du behältst die Kontrolle, musst aber eigene Regeln und Tests pflegen.",
          },
          openrouter: {
            name: "OpenRouter (verwaltet)",
            text: "Verwalteter Router für viele Anbieter (ca. 5–5,5 % Aufschlag laut Doku). Ein externer Dienst sieht deine Anfragen.",
          },
        },
        entries: {
          "code-feature": {
            title: "Neue Funktion in bestehendem Projekt",
            way: "Erst einen Plan erstellen, dann mit dem mittleren Modell Schritt für Schritt umsetzen und testen.",
            cost: "Mittlere API-Stufe statt Spitzenmodell spart ein Vielfaches bei gleichem Ablauf.",
            limits: "Bei sehr unklaren Architekturentscheidungen vorher kurz mit dem großen Modell planen.",
          },
          bugfix: {
            title: "Schwerer Fehler / Debugging",
            way: "Fehler erst systematisch eingrenzen (Logs, Reproduktion), dann das große Modell mit engem Kontext ansetzen.",
            cost: "Kleiner, sauberer Kontext schlägt langes Raten im teuren Verlauf.",
            limits: "Ohne klare Reproduktion dreht auch das größte Modell Schleifen.",
          },
          "refactor-bulk": {
            title: "Großes Umbenennen oder Umbau im Code",
            way: "Deterministische Teile per Skript, Codemod oder Linter erledigen; kleines Modell nur für Sonderfälle.",
            cost: "Ein Skript kostet einmal Tokens statt bei jeder der 200 Dateien.",
            limits: "Vorher Git-Status prüfen und nach dem Lauf Tests ausführen.",
          },
          research: {
            title: "Recherche mit vielen Quellen",
            way: "Parallele Suchen in Unteragenten mit kleinem Modell starten, nur die Zusammenfassung vom mittleren Modell schreiben lassen.",
            cost: "Suchrauschen bleibt aus dem Hauptkontext.",
            limits: "Agenten-Teams mit vielen Parallelläufen nicht unkontrolliert multiplizieren.",
          },
          "images-bulk": {
            title: "Viele Bilder in niedriger Auflösung",
            way: "Lokales Vision-Modell (Ollama oder LM Studio) für den Massenlauf; nur unklare Fälle an ein großes Modell geben.",
            cost: "Strom statt Cloud-Tokens.",
            limits: "Braucht ausreichend RAM/GPU; Qualität zuerst an 20 Beispielen testen.",
          },
          "text-bulk": {
            title: "Massenhafte Textklassifikation (nicht eilig)",
            way: "Asynchron über die Batch-API laufen lassen oder lokal klassifizieren.",
            cost: "Anthropic Batch-API bietet 50 % Rabatt auf Eingabe und Ausgabe.",
            limits: "Gilt für API-Nutzung (nicht Pauschal-Abos) und liefert Ergebnisse zeitversetzt.",
          },
          video: {
            title: "Längeres Video erzeugen",
            way: "Das Sprachmodell schreibt Drehbuch und Prompts; ein Video-Werkzeug über MCP erzeugt die Clips.",
            cost: "Spezialdienst erledigt das Rendering statt teurer Text-Umwege.",
            limits: "Video-Dienst hat eigene Kosten und Kontolimits.",
          },
          "three-d": {
            title: "3D-Modell oder Szene bauen",
            way: "Blender direkt über MCP steuern, statt Geometrie als rohen Text zu beschreiben.",
            cost: "Weniger Korrekturschleifen und präzisere Szenenänderungen.",
            limits: "Erfordert lokal laufendes Blender mit aktivem MCP-Addon.",
          },
          "ui-design": {
            title: "UI-Entwurf umsetzen",
            way: "Design-Kontext strukturiert aus Figma MCP holen und mit UI-Skills umsetzen.",
            cost: "Weniger Anpassungsrunden gegenüber dem Raten aus Screenshots.",
            limits: "Auf konsistente Design-Tokens im eigenen Projekt achten.",
          },
          database: {
            title: "Datenbank-Änderung / Migration",
            way: "Neue Migration mit Rollback-Test sauber prüfen, statt live herumzuprobieren.",
            cost: "Vermeidet teure Fehlerschleifen an der Live-Datenbank.",
            limits: "Vor Live-Migrationen Backups und Zugriffsrechte explizit prüfen.",
          },
          documents: {
            title: "Dokument, Tabelle oder Folien",
            way: "Fertige Dateien direkt über Dokument-Skills erzeugen statt Inhalte von Hand zu kopieren.",
            cost: "Einmalige Erstellung statt mehrfachem Formatierungs-Pingpong.",
            limits: "Layout und Zahlen nach dem Export immer kurz sichten.",
          },
          sensitive: {
            title: "Sensible Daten verarbeiten",
            way: "Lokales Modell einsetzen oder streng auf EU-Datenresidenz / Null-Aufbewahrung achten.",
            cost: "Lokal fallen nur Stromkosten an; Daten verlassen das Gerät nicht.",
            limits: "Qualität kleiner lokaler Modelle vorab an Beispieldaten verifizieren.",
          },
        },
      },
      toolsLead: "Eine allgemeine Auswahl, keine Rangliste. Mehr ist nicht besser: Jede aktive Erweiterung belegt Platz im Kontext. Bei Skills lädt beim Start nur die Beschreibung, der Rest erst bei Gebrauch. Bei MCP-Servern lädt nach der Claude-Code-Doku zunächst nur der Name der Werkzeuge. Was du nicht nutzt, schaltest du ab.",
      toolKind: { skill: "Skill / Plugin", mcp: "MCP-Server" },
      toolInstall: "Installieren",
      toolCopy: "Kopieren",
      toolCopied: "Kopiert",
      toolSource: "Projektseite",
      toolTokens: "Zu Tokens",
      toolsConnectors: "Connectors: Viele sind fertige MCP-Server der Anbieter, zum Beispiel Supabase und GitHub weiter oben. Genauere Empfehlungen je nach deiner Umgebung folgen später.",
      toolsDisclaimer: "Stand 2026-12-15, geprüft an der Projektseite (README und Installationszeile). Das ist keine Bewertung und keine Garantie. Zahlen zu Tokens stammen vom jeweiligen Projekt, nicht von uns.",
      tools: {
        ponytail: { name: "Ponytail", text: "Lässt den Agenten die kleinste Lösung schreiben, die funktioniert, dazu Befehle für Review und Audit.", tokens: "Die README nennt aus einer eigenen Messung (39 Aufgaben, Opus 5.5) -45 % Tokens und -26 % Kosten. Das ist die Angabe des Projekts, nicht unsere." },
        superpowers: { name: "Superpowers", text: "Ein Satz Skills für den ganzen Ablauf: Brainstorming, Planen, Tests zuerst, Umsetzung mit Hilfs-Agenten und Review." },
        impeccable: { name: "Impeccable", text: "Skills für Oberflächen: Befehle zum Gestalten und Prüfen von UI und ein Detektor für austauschbares KI-Design." },
        anthropicSkills: { name: "Anthropic-Beispiel-Skills", text: "Offizielle Beispiele von Anthropic, darunter Skills für Word, PDF, PowerPoint und Excel." },
        context7: { name: "Context7", text: "Holt aktuelle, zur Version passende Dokumentation von Bibliotheken in den Kontext, damit der Agent nicht mit veraltetem Wissen rät." },
        github: { name: "GitHub MCP", text: "Der offizielle GitHub-Server: Repos, Issues, Pull Requests und Actions. Die Werkzeuge lassen sich in Gruppen abschalten.", tokens: "Das Projekt schreibt, dass Gruppen den Kontext verkleinern können. Eine Zahl nennt es nicht.", installHint: "Zur Installation: siehe die Projektseite (OAuth oder Docker-Zeile)." },
        playwright: { name: "Playwright MCP", text: "Lässt den Agenten einen Browser bedienen, über Struktur-Abzüge der Seite statt Bildschirmfotos.", tokens: "Das Projekt nennt seine Kommandozeilen-Variante sparsamer bei Tokens, ohne Zahl." },
        supabase: { name: "Supabase MCP", text: "Verbindet ein Supabase-Projekt mit dem Agenten: Tabellen, Konfiguration und Daten." },
      },
      disclaimer:
        "Beta. Schätzung zu Listenpreisen, keine Abrechnung. Cache-Lesen und -Schreiben sind in den Zählern vermischt, deshalb gibt es dazu keinen Hinweis.",
    },
    eco: {
      title: "Strom, Wasser und CO₂ deiner Tokens",
      kpiHint: "Strom, Wasser und CO₂ im gewählten Zeitraum, grob geschätzt",
      lead: "Eine grobe Schätzung, was deine Tokens in den Rechenzentren gekostet haben könnten. Ein Gedankenspiel, keine Messung.",
      empty: "Noch keine Nutzung im gewählten Zeitraum. Lade zuerst Logs hoch.",
      period: (range) => `${range}, alle Tools, inklusive Cache.`,
      energy: "Strom",
      water: "Wasser",
      co2: "CO₂",
      equalTitle: "Das entspricht ungefähr",
      equalPhone: (n) => `${n} Handy-Ladungen`,
      equalLed: (n) => `${n} Stunden Licht mit einer 10-Watt-LED-Lampe`,
      equalGlass: (n) => `${n} Gläsern Wasser (je 2,5 dl)`,
      equalShower: (n) => `${n} Duschen (je etwa 60 Liter)`,
      equalCar: (n) => `${n} km mit einem Auto`,
      modelsTitle: "Wer den Strom braucht",
      tier: { small: "kleines Modell", medium: "mittleres Modell", large: "großes Modell" },
      howTitle: "Wie wir rechnen",
      colTier: "Größe",
      colIn: "Eingabe",
      colOut: "Ausgabe",
      colCache: "Cache",
      unit: "Wattstunden pro Million Tokens. Die Größe schließen wir aus dem Modellnamen.",
      how: (w, c) => [
        "Anker sind zwei öffentliche Zahlen: Google nennt 0,24 Wh für eine mittlere Gemini-Anfrage, Epoch AI schätzt rund 0,3 Wh für eine typische ChatGPT-Antwort. Beides sind grob 600 Wh pro Million Ausgabe-Tokens bei einem mittleren Modell.",
        "Lesen ist billiger als Schreiben, und ein schon gemerkter Kontext (Cache) ist am billigsten. Kleine Modelle (Haiku, Flash, Mini) rechnen wir mit einem Viertel, große (Opus, Pro-Reasoning) mit dem Zweieinhalbfachen.",
        `Wasser: ${String(w).replace(".", ",")} ml pro Wattstunde, Googles Verhältnis. Es zählt nur die Kühlung im Rechenzentrum, nicht das Wasser der Kraftwerke. CO₂: ${c} g pro Kilowattstunde, grob der weltweite Strommix. Googles eigener Ökostrom-Wert liegt deutlich darunter.`,
        "Anthropic, xAI und die meisten anderen veröffentlichen keine Zahlen pro Modell. Rechne mit einer Unsicherheit von mindestens Faktor 3 in beide Richtungen.",
      ],
      sources: "Quellen:",
      disclaimer: "Alles wird im Browser aus deinen Tageszahlen gerechnet, es wird nichts gespeichert oder gesendet. Das ist keine Klimabilanz.",
    },
    lordTitles: { day: "Lord des Tages", week: "Lord der Woche", month: "Lord des Monats", tokens: "Lord of the Tokens" },
    pwa: {
      updateReady: "Neue Version bereit.",
      reload: "Neu laden",
      offline: "Offline: Die App läuft aus dem Speicher und zeigt deinen zuletzt geladenen Stand. Neue Zahlen kommen mit der Verbindung.",
      installText: "Als App installieren?",
      install: "Installieren",
      dismiss: "Nicht mehr fragen",
    },
    year: {
      title: "Aktivität im Jahr",
      summary: (active) => `${active} aktive Tage in den letzten 12 Monaten`,
      bestDay: "Stärkster Tag",
      statStreak: "Längste Serie",
      statAvg: "Ø pro aktivem Tag",
      statWeekday: "Stärkster Wochentag",
      statMonth: "Stärkster Monat",
      days: (n) => (n === 1 ? "1 Tag" : `${n} Tage`),
      toolsTitle: "Genutzt mit",
      toolsHelp: "Klick auf ein Tool filtert den Kalender.",
      less: "Weniger",
      more: "Mehr",
      day: (date, tokens) => `${date}: ${tokens} Tokens`,
      aria: (active) => `Kalender der letzten 12 Monate mit ${active} aktiven Tagen`,
    },
    streak: {
      title: "Tägliche Flamme",
      days: (n) => (n === 1 ? "Tag in Folge" : "Tage in Folge"),
      best: (n) => `Rekord in den letzten 30 Tagen: ${n}`,
      todayOn: "Heute brennt die Flamme. Bis morgen!",
      atRisk: "Heute noch nichts. Vibecode noch etwas, sonst geht die Flamme um Mitternacht (Zürcher Zeit) aus.",
      none: "Die Flamme ist aus. Vibecode heute etwas und fang eine neue Serie an.",
      stripAria: "Die letzten 30 Tage, eine Flamme pro Tag mit Nutzung",
      noUsage: "keine Nutzung",
    },
    profileStreak: "Aktuelle Serie",
    settingsTitlesTitle: "Deine Titel",
    settingsNoTitle: "Noch kein Titel. Wer in einem Zeitraum auf Platz 1 der Rangliste steht, trägt ihn.",
    settingsTitlesHelp: "Alle Titel, die du hältst, sehen die anderen neben deinem Namen. Der mit dem Haken ist der, den du trägst. Ausrüsten kannst du ihn oben in der Rangliste.",
    lordRanges: {
      day: "Platz 1 heute",
      week: "Platz 1 der letzten 7 Tage",
      month: "Platz 1 der letzten 30 Tage",
      tokens: "Platz 1 insgesamt",
    },
    awardsTitle: "Auszeichnungen",
    topLordsTitle: "Top Lords",
    awardsInfoLabel: "Wie funktionieren die Titel?",
    awardsOnGitHub: (name) => `${name} auf GitHub öffnen`,
    mostUsed: {
      title: "Meistgenutzt",
      communityTitle: "In der Community",
      communityNote: (range) => `${range} · alle Profile, die du sehen darfst · Eingabe + Ausgabe`,
      worldTitle: "In der Welt",
      worldNote: (date) => `OpenRouter, Tagesstand ${date} · Eingabe + Ausgabe`,
      worldCaveat: "Das ist nur der über OpenRouter vermittelte API-Verkehr eines einzelnen Tages, also weder Chat-Apps wie ChatGPT noch die ganze Welt. Ein Tag schwankt stark.",
      source: "Quelle: OpenRouter-Rangliste",
      tools: "Tools",
      models: "Modelle",
      users: (n) => (n === 1 ? "1 Person" : `${n} Personen`),
      empty: "In diesem Zeitraum gibt es noch keine sichtbare Nutzung.",
      loading: "Lade…",
      error: "Die Community-Zahlen konnten nicht geladen werden.",
    },
    awardsHelp:
      "Wer in der Rangliste auf Platz 1 steht, trägt den Titel. Rüste einen davon aus, dann sehen ihn alle neben deinem Namen. Gewertet werden Eingabe + Ausgabe aller Tools, so wie du sie in der Rangliste siehst.",
    awardYou: "Du",
    awardNobody: "Noch niemand",
    awardEquip: "Ausrüsten",
    awardUnequip: "Ablegen",
    awardEquipped: "Ausgerüstet",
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
    visibilityTitle: "Sichtbarkeit ändern (öffnet die Konto-Einstellungen)",
    visibilityPublic: "Öffentlich",
    visibilityPrivate: "Privat",
    visibilityConnections: "Nur Kontakte",
    settingsConnectionsHelp: "Nur deine GitHub-Kontakte (Follower und Gefolgte), die hier angemeldet sind, sehen dich und deine Summen. Alle anderen sehen dich nicht.",
    connectionsSyncing: "Kontakte werden von GitHub geladen …",
    connectionsCount: (n) => (n === 1 ? "Aktuell sichtbar für 1 angemeldeten Kontakt." : `Aktuell sichtbar für ${n} angemeldete Kontakte.`),
    connectionsRate: "GitHub-Abfragelimit erreicht. Deine Kontakte werden später aktualisiert, bis dahin gilt die letzte Liste.",
    connectionsFailed: "Deine Kontakte konnten nicht aktualisiert werden. Bis dahin gilt die letzte Liste.",
    profileOpenAria: (name) => `Profil von ${name} öffnen`,
    profileGithub: "Auf GitHub ansehen",
    profile30Days: "Letzte 30 Tage",
    profileScoreLabel: "Wertung (Eingabe + Ausgabe)",
    profileActiveDays: "Aktive Tage",
    profileBestDay: "Stärkster Tag",
    profileAvg: "Ø pro aktivem Tag",
    profileValue: "Wert zu API-Preisen",
    profileEmpty: "In den letzten 30 Tagen keine Nutzung.",
    profileLoading: "Lade Profil …",
    profileError: "Das Profil konnte nicht geladen werden.",
    leaderboardEmpty: "Noch keine Einträge in der Rangliste.",
    participantFallbackAlt: "Teilnehmende Person",
    unknownUser: "Unbekannt",
    youBadge: "Du",
    footerPrivacyNote: "Nur aggregierte Zähler pro Tag und Stunde · keine Prompts oder Pfade",
    privacyNavAriaLabel: "Datenschutz",
    gdprLabel: "DSGVO (EU)",
    fadpLabel: "DSG (CH)",
    privacyLink: "Datenschutz",
    imprint: {
      link: "Impressum",
      title: "Impressum",
      back: "Zurück",
      contactHeading: "Anbieter und Kontakt",
      emailLabel: "E-Mail",
      sections: [
        { heading: "Haftung für Inhalte", paragraphs: [
          "Die Inhalte dieser Website werden mit Sorgfalt erstellt. Für Richtigkeit, Vollständigkeit und Aktualität wird keine Gewähr übernommen. Kosten-, Strom-, Wasser- und CO₂-Werte sind Schätzungen, keine Abrechnung.",
        ] },
        { heading: "Haftung für Links", paragraphs: [
          "Diese Website verlinkt auf externe Seiten, zum Beispiel GitHub und OpenRouter. Auf deren Inhalte hat der Betreiber keinen Einfluss und übernimmt dafür keine Verantwortung.",
        ] },
        { heading: "Quellcode", paragraphs: [
          "Lord of the Tokens ist Open Source und steht unter der MIT-Lizenz.",
        ] },
      ],
      licenseLink: "Lizenz (MIT)",
      privacyLink: "Datenschutzerklärung",
    },
    modalClose: "Schließen",
    dayScoreLabel: "Tokens (Eingabe + Ausgabe)",
    dayByTool: "Nach Tool",
    dayByModel: "Nach Modell",
    dayEmpty: "Keine Nutzung an diesem Tag.",
    dayTimeNote: "Zeiten in Schweizer Zeit. Gespeichert werden nur Zähler pro volle Stunde, keine genauen Uhrzeiten. Nur du siehst sie.",
    settingsTitle: "Konto-Einstellungen",
    settingsOpen: "Konto-Einstellungen öffnen",
    settingsSignedInAs: "Angemeldet als",
    settingsVisibilityTitle: "Sichtbarkeit",
    settingsSubscriptionsTitle: "Abos (optional)",
    settingsSubscriptionsHelp: "Freiwillige Angabe, welche Abos du nutzt (max. 6). Sie erscheinen neben deinem Namen in der Rangliste und im Profil – nur für Personen, die dich nach deiner Sichtbarkeit sehen dürfen.",
    settingsPublicHelp: "Alle angemeldeten Nutzer sehen dich in der Rangliste mit deinen Summen.",
    settingsPrivateHelp: "Nur du siehst deine Zahlen. Du erscheinst nicht in der Rangliste anderer.",
    exportTitle: "Meine Daten herunterladen",
    exportHelp: "Alles, was wir zu dir gespeichert haben: dein Profil, die Tageszahlen und die Stundenzähler. Die Datei entsteht in deinem Browser und geht nirgendwohin sonst.",
    exportJson: "Alles als JSON",
    exportCsv: "Tageszahlen als CSV",
    exportBusy: "Wird erstellt …",
    exportFailed: "Der Download ist fehlgeschlagen. Versuche es gleich noch einmal.",
    deleteTitle: "Konto und Daten löschen",
    deleteIntro: "Löscht dein Konto endgültig: Profil, Sync-Token und alle hochgeladenen Zahlen. Das kann nicht rückgängig gemacht werden. Deine lokalen Log-Dateien bleiben unberührt.",
    deleteStart: "Konto und alle Daten löschen",
    deleteConfirmText: "Bist du sicher? Alle deine Daten werden sofort und endgültig gelöscht.",
    deleteConfirm: "Ja, endgültig löschen",
    deleteCancel: "Abbrechen",
    deleteWorking: "Lösche …",
    deleteDone: "Dein Konto und alle Daten wurden gelöscht.",
    deleteFailed: "Das Konto konnte nicht gelöscht werden. Bitte versuche es erneut.",
    privacyTitle: "Datenschutzerklärung",
    privacyBack: "Zurück zur Startseite",
    privacyUpdated: "Stand: Dezember 2026",
    landing: {
      tagline: "Ein Leaderboard, sie alle zu zählen.",
      badges: ["Kostenlos & Open Source", "Nur Zähler, nie Prompts"],
      features: [
        { title: "Live-Dashboard", text: "Heutige Tokens, 30-Tage-Verlauf, Tools, Modelle und die Stunden, in denen du am aktivsten warst. Aktualisiert sich in Echtzeit." },
        { title: "Vergleiche dich mit Freunden", text: "Miss dich mit allen oder nur mit deinen GitHub-Kontakten. Hol dir die Titel Lord des Tages, der Woche und des Monats und werde Lord of the Tokens." },
        { title: "Privat von Grund auf", text: "Deine Logs bleiben auf deinem Rechner. Hochgeladen werden nur Zähler. Du wählst öffentlich, nur Kontakte oder privat und löschst alles mit einem Klick." },
      ],
      stepsTitle: "In drei Schritten startklar",
      steps: [
        { title: "Mit GitHub anmelden", text: "Ein Klick, kein Passwort. Wir speichern nur deinen GitHub-Namen und dein Bild." },
        { title: "Log-Ordner auswählen", text: "Wähle im Browser den Ordner von Claude Code, Codex, Antigravity oder Grok. Lieber automatisch? Ein Terminal-Befehl richtet den Auto-Sync ein." },
        { title: "Zuschauen und aufsteigen", text: "Dein Dashboard füllt sich sofort. Lade Freunde ein und kämpfe um Platz 1." },
      ],
      shotsTitle: "So sieht es aus",
      shotDashAlt: "Dashboard mit 30-Tage-Verlauf der Token-Nutzung, aufgeteilt nach Tool, Tokenart und Modell",
      shotBoardAlt: "Rangliste mit Filtern für Tool und Zeitraum",
      shotDayAlt: "Tagesdetail mit Tokens nach Tool und Modell",
      shotProfileAlt: "Profil eines Teilnehmers mit 30-Tage-Verlauf und Link zu GitHub",
      privacyTitle: "Deine Prompts bleiben deine",
      privacyPoints: [
        "Die Logs werden in deinem Browser oder von einem kleinen Skript auf deinem Rechner gelesen.",
        "Gespeichert werden nur Zähler pro Tag, Tool, Modell und Stunde. Nie Prompts, Antworten, Dateinamen oder Pfade.",
        "Wertung = Eingabe + Ausgabe. Cache wird angezeigt, aber nicht gezählt.",
        "Rechenzentrum in der EU (Irland). Hinweise nach DSGVO und Schweizer DSG inklusive.",
      ],
      privacyLink: "Datenschutzerklärung lesen",
      ctaTitle: "Bereit zu sehen, wer die meisten Tokens verbrennt?",
      ctaText: "Melde dich mit GitHub an und sieh, wo du stehst.",
    },
    tutorial: {
      open: "Anleitung",
      title: "So startest du",
      skip: "Überspringen",
      next: "Weiter",
      back: "Zurück",
      done: "Fertig",
      stepOf: (n, total) => `Schritt ${n} von ${total}`,
      videoTitle: "Erst ansehen, dann loslegen",
      videoMeta: "Läuft von allein · unter einer Minute · jederzeit pausieren oder überspringen",
      play: "Abspielen",
      pause: "Pause",
      replay: "Nochmal ansehen",
      osLabel: "Dein System",
      osDetected: "automatisch erkannt",
      osNames: { windows: "Windows", mac: "macOS", linux: "Linux" },
      intro: {
        title: "So funktioniert’s",
        points: [
          "Dein KI-Tool legt auf deinem Rechner Protokolle ab. Darin stehen Zähler, wie viele Tokens jede Anfrage hatte, dazu Modell und Zeit.",
          "Du wählst den Ordner einmal aus. Dein Browser rechnet alles auf deinem Rechner zusammen. Prompts, Antworten und Dateipfade verlassen ihn nie.",
          "Hochgeladen werden nur Zähler pro Tag, Tool, Modell und Stunde. Danach siehst du dich im Dashboard und im Vergleich mit deinen Freunden.",
        ],
        scoreTitle: "Wie wird gewertet?",
        scoreText: "Wertung = Eingabe + Ausgabe. Cache wird angezeigt, zählt aber nicht. Was das ist, steht weiter unten im Dashboard bei „Was ist Cache?“.",
      },
      upload: {
        title: "Daten hochladen",
        intro: "Der einfachste Weg braucht kein Terminal: Ordner auswählen. Das geht am Computer in Chrome, Edge, Firefox und Safari, auf dem Handy nicht.",
        pathsLabel: "Diese Ordner suchst du aus, je nach Tool:",
        pick: "Ordner auswählen",
        picking: "Lese Logs …",
        hidden: {
          windows: "Tippe den Pfad oben in die Adressleiste des Dialogs, zum Beispiel %USERPROFILE%\\.claude\\projects, und bestätige mit Enter.",
          mac: "Der Ordner ist versteckt. Im Dialog zeigt Cmd + Shift + . versteckte Ordner an. Oder Cmd + Shift + G drücken und den Pfad eintippen.",
          linux: "Der Ordner ist versteckt. Im Dialog zeigt Strg + H versteckte Ordner an. Oder Strg + L drücken und den Pfad eintippen.",
        },
        repeat: "Wiederhole das ab und zu, damit neue Tage dazukommen. Bereits hochgeladene Werte sinken nie.",
      },
      auto: {
        title: "Auto-Sync (optional)",
        intro: "Wer nicht jedes Mal den Ordner wählen will, richtet einmal einen Befehl im Terminal ein. Danach läuft der Upload von selbst.",
        create: "Token erzeugen",
        creating: "Erzeuge …",
        tokenNote: "Das Token wird nur einmal angezeigt. Ein neues macht das alte ungültig. Füge den Befehl im Terminal ein und gib das Token nie weiter.",
        copy: "Befehl kopieren",
        copied: "Kopiert",
        whatTitle: "Was der Befehl macht",
        what: {
          linux: [
            "Lädt ein kleines Skript von dieser Seite herunter und führt es mit Node.js aus.",
            "Legt das Programm unter ~/.config/lott ab und speichert dort deinen Zugang (Adresse, öffentlicher Schlüssel, Token).",
            "Trägt in ~/.claude/settings.json einen Hook ein: Endet eine Claude-Code-Sitzung, wird synchronisiert.",
            "Legt einen Cron-Job an, der jede Minute synchronisiert, damit auch Codex, Antigravity und Grok nachziehen.",
            "Lädt sofort alle bisherigen Zahlen hoch. Es werden nur Zähler gesendet, nie Prompts oder Pfade.",
          ],
          mac: [
            "Lädt ein kleines Skript von dieser Seite herunter und führt es mit Node.js aus.",
            "Legt das Programm unter ~/.config/lott ab und speichert dort deinen Zugang (Adresse, öffentlicher Schlüssel, Token).",
            "Trägt in ~/.claude/settings.json einen Hook ein: Endet eine Claude-Code-Sitzung, wird synchronisiert.",
            "Legt einen LaunchAgent an, der jede Minute synchronisiert, damit auch Codex, Antigravity und Grok nachziehen.",
            "Lädt sofort alle bisherigen Zahlen hoch. Es werden nur Zähler gesendet, nie Prompts oder Pfade.",
          ],
          windows: [
            "Lädt ein kleines Skript mit curl.exe herunter und führt es mit Node.js aus.",
            "Legt das Programm unter %USERPROFILE%\\.config\\lott ab und speichert dort deinen Zugang.",
            "Trägt den Claude-Code-Hook in %USERPROFILE%\\.claude\\settings.json ein und lädt alle bisherigen Zahlen hoch.",
            "Unter Windows richtet der Befehl keinen Zeitplan ein, und der Auto-Sync ist dort nicht getestet. Verlässlicher ist der Ordner-Upload.",
          ],
        },
        laterTitle: "Danach aufrufen (es gibt keinen Befehl „lott“, das Programm liegt in deinem Home-Ordner):",
        laterReport: "Auswertung im Terminal",
        laterDry: "Zeigt vorab, was gesendet würde",
        laterStatus: "Prüft Zugang, Hook und letzten Fehler",
        laterInit: "Trägt nur den Claude-Code-Hook neu ein (der Setup-Befehl macht das schon)",
        removeTitle: "Auto-Sync wieder entfernen",
        remove: {
          linux: [
            "In ~/.claude/settings.json unter hooks → SessionEnd den Eintrag löschen, der auf lott.mjs zeigt. Eine Sicherung liegt in settings.json.bak.",
            "Mit crontab -e die Zeile mit # lott-auto-sync löschen.",
            "Optional den Ordner ~/.config/lott löschen. Deine hochgeladenen Zahlen bleiben, sie löschst du in den Konto-Einstellungen.",
          ],
          mac: [
            "In ~/.claude/settings.json unter hooks → SessionEnd den Eintrag löschen, der auf lott.mjs zeigt. Eine Sicherung liegt in settings.json.bak.",
            "Im Terminal launchctl unload ~/Library/LaunchAgents/com.lordofthetokens.sync.plist ausführen und die Datei danach löschen.",
            "Optional den Ordner ~/.config/lott löschen. Deine hochgeladenen Zahlen bleiben, sie löschst du in den Konto-Einstellungen.",
          ],
          windows: [
            "In %USERPROFILE%\\.claude\\settings.json unter hooks → SessionEnd den Eintrag löschen, der auf lott.mjs zeigt. Eine Sicherung liegt in settings.json.bak.",
            "Einen Zeitplan gibt es unter Windows nicht, es ist nichts weiter zu entfernen.",
            "Optional den Ordner %USERPROFILE%\\.config\\lott löschen. Deine hochgeladenen Zahlen bleiben, sie löschst du in den Konto-Einstellungen.",
          ],
        },
      },
      issues: {
        title: "Häufige Probleme",
        items: [
          { q: "„curl: command not found“ oder „curl wird nicht erkannt“", a: "Linux: curl installieren, zum Beispiel mit sudo apt install curl (Debian, Ubuntu) oder sudo dnf install curl (Fedora). macOS: curl ist vorinstalliert, öffne das Programm „Terminal“. Windows: Nimm PowerShell. Dort ist „curl“ nur ein Alias für etwas anderes, darum steht im Befehl curl.exe. Das gibt es ab Windows 10." },
          { q: "„node: command not found“ oder „node wird nicht erkannt“", a: "Installiere Node.js in Version 18 oder neuer von nodejs.org, öffne danach ein neues Terminal und prüfe mit node -v." },
          { q: "„lott: command not found“", a: "Das ist normal. Es gibt keinen globalen Befehl „lott“. Nutze die Aufrufe oben, zum Beispiel node ~/.config/lott/lott.mjs report." },
          { q: "Ich sehe den Ordner .claude nicht", a: "Ordner mit Punkt sind versteckt (Linux und macOS). Die Tastenkürzel dafür stehen im Schritt „Daten hochladen“. Du kannst auch einfach den Pfad in den Dialog tippen." },
          { q: "Der Button „Ordner auswählen“ tut nichts", a: "Nutze einen Browser am Computer (Chrome, Edge, Firefox, Safari). Auf Handys gibt es keine Ordnerauswahl. Wähle den Ordner selbst aus, nicht eine einzelne Datei darin." },
          { q: "Und Perplexity, ChatGPT oder Grok im Browser?", a: "Diese Web-Apps speichern keine Token-Zähler auf deinem Rechner, deshalb können wir sie nicht auslesen. Unterstützt wird Grok Build, das Terminal-Programm (Ordner .grok/sessions). Für Perplexity gibt es nur den Weg über eine CSV, zum Beispiel aus dem API-Export: Karte „Daten hochladen“, dann „CSV importieren“." },
          { q: "Das Token ist weg oder der Befehl geht nicht mehr", a: "Das Token wird nur einmal angezeigt. Erzeuge ein neues, das alte wird dabei ungültig." },
          { q: "Im Diagramm fehlen Tage oder Tools", a: "Das Diagramm zeigt standardmäßig die letzten 30 Tage. Über „Gesamt“ oben siehst du alles. Lade die Ordner aller Tools hoch, die du nutzt, jeden einzeln." },
        ],
      },
    },
    cacheExplainTitle: "Was ist Cache?",
    cacheExplainText: [
      "Bei jeder Anfrage schickt dein Tool das ganze bisherige Gespräch mit: Anweisungen, Dateien, den alten Chat. Damit der Anbieter das nicht jedes Mal komplett neu verarbeiten muss, merkt er sich diese Teile kurz. Das ist der Cache.",
      "Cache-Tokens zählen also, wie oft derselbe Kontext erneut gelesen wurde, nicht wie viel du gefragt oder bekommen hast. Je länger eine Sitzung, desto mehr. Deshalb sind es meist rund 90 % aller Tokens.",
      "Wir speichern ihn pro Tag, Tool und Modell, sehen aber nicht, bei welcher Anfrage er entstand. Wir werten ihn nicht, weil er vor allem die Länge der Sitzung und die Cache-Strategie des Tools misst, und weil Tools ihn nicht einheitlich zählen. Die Wertung ist darum Eingabe + Ausgabe.",
      "Ein Sonderfall ist Antigravity: Ist der Cache abgelaufen, schickt es den ganzen Kontext als normale Eingabe, Claude Code bucht dasselbe als Cache-Schreiben. Damit Antigravity nicht mehr zählt, nur weil es das anders loggt, werten wir einen Schritt ohne Cache-Lesen und mit mindestens 20.000 Eingabe-Tokens als Cache.",
    ],
    privacySections: [
      { heading: "Verantwortlich und Kontakt", paragraphs: [
        "Verantwortlich für diese Website ist der Betreiber des Projekts „Lord of the Tokens“ (GitHub-Profil: github.com/AndrasMarro). Anfragen zu deinen Daten und Auskunft richtest du über das öffentliche Repository github.com/AndrasMarro/lord-of-the-tokens (Issue) oder über das GitHub-Profil des Betreibers.",
      ] },
      { heading: "Was gespeichert wird", paragraphs: [
        "Bei der Anmeldung mit GitHub speichern wir deine GitHub-ID, deinen GitHub-Benutzernamen und die Adresse deines Profilbilds sowie deine Sichtbarkeits-Einstellung.",
        "Wenn du Nutzungsdaten hochlädst, speichern wir pro Tag, Tool (Claude Code, Codex, Antigravity, Grok, Perplexity) und Modell nur drei Zahlen: Eingabe-, Ausgabe- und Cache-Tokens. Zusätzlich speichern wir pro Stunde (Schweizer Zeit) einen Zähler mit Eingabe plus Ausgabe, damit dir die Tagesansicht zeigt, wann ungefähr du ein Tool genutzt hast. Genaue Uhrzeiten werden nicht gespeichert.",
        "Nicht gespeichert werden Prompts, Antworten, Dateinamen, Projektpfade oder Quellcode.",
        "Deine E-Mail-Adresse übermittelt GitHub bei der Anmeldung an unseren Anmeldedienst (Supabase). Sie wird dort intern geführt. Wir verwenden sie nicht und zeigen sie nirgends an.",
      ] },
      { heading: "Wie die Zahlen entstehen", paragraphs: [
        "Deine Log-Dateien werden ausschließlich auf deinem Gerät gelesen: in deinem Browser, wenn du einen Ordner auswählst, oder durch das optionale Kommandozeilen-Programm. Die Dateien selbst verlassen dein Gerät nie. Übertragen werden nur die zusammengefassten Zähler pro Tag und Stunde.",
      ] },
      { heading: "Wer deine Daten sieht", paragraphs: [
        "Standardmäßig ist dein Profil öffentlich für angemeldete Nutzer: Sie sehen in der Rangliste deinen Benutzernamen, dein Profilbild, deine Token-Zahlen (Eingabe, Ausgabe, Cache) und welche Tools du nutzt. Nicht angemeldete Besucher sehen nichts davon.",
        "Du kannst deine Sichtbarkeit jederzeit in den Konto-Einstellungen ändern: „Öffentlich“ (alle angemeldeten Nutzer), „Nur Kontakte“ (nur deine GitHub-Follower und Gefolgten, die hier angemeldet sind) oder „Privat“ (nur du selbst).",
        "Wer dich sehen darf, sieht in der Rangliste und in deinem Profil deinen Benutzernamen, dein Profilbild, die Tageszahlen der letzten 30 Tage (nach Tool und Modell) und einen Link zu deinem öffentlichen GitHub-Profil.",
        "Die Stundenzähler sehen ausschließlich du selbst, in deiner Tagesansicht. Sie erscheinen nie in der Rangliste und sind für andere Nutzer nicht abrufbar, unabhängig von deiner Sichtbarkeits-Einstellung.",
      ] },
      { heading: "Meine GitHub-Kontakte", paragraphs: [
        "Wählst du in der Rangliste „Meine GitHub-Kontakte“, ruft dein Browser die öffentliche Liste deiner Follower und Gefolgten direkt bei GitHub (api.github.com) ab. Dabei erhält GitHub deine IP-Adresse. Die Liste wird 30 Minuten in deinem Browser zwischengespeichert. Für diese Ansicht wird sie nicht an uns übertragen.",
        "Wählst du in den Konto-Einstellungen die Sichtbarkeit „Nur Kontakte“, schickt dein Browser die GitHub-IDs deiner Kontakte an unsere Datenbank. Gespeichert werden nur die Treffer unter den hier angemeldeten Nutzern, als Verknüpfung zwischen zwei Konten („darf mich sehen“). Alle anderen IDs werden verworfen. Wechselst du zu „Öffentlich“ oder „Privat“, wird diese Verknüpfung gelöscht. Beim Löschen deines Kontos verschwindet sie ebenfalls.",
      ] },
      { heading: "Dienstleister", paragraphs: [
        "GitHub (Anmeldung und Auslieferung dieser Website über GitHub Pages; GitHub kann dabei technische Zugriffsdaten wie die IP-Adresse verarbeiten) und Supabase (Datenbank und Anmeldedienst, Rechenzentrum in der EU, Irland). Beide Anbieter sind Unternehmen mit Sitz in den USA. Eine Übermittlung in Drittländer lässt sich daher nicht ausschließen.",
      ] },
      { heading: "Browser-Speicher", paragraphs: [
        "Wir setzen keine Tracking- oder Werbe-Cookies und laden keine Schriften oder Skripte von Fremdservern. Im lokalen Speicher deines Browsers liegen deine Anmeldesitzung sowie die Einstellungen für Sprache und Design. Ein Service Worker legt die Dateien der App (Seite, Skripte, Styles, Schriften, Symbole) im Browser-Cache ab, damit sie schneller und auch offline startet. Zahlen, Profile und Anmeldedaten gehören nicht dazu: Anfragen an die Datenbank und an GitHub laufen am Service Worker vorbei. Der Coach merkt sich nur in diesem Browser, was du ausprobiert hast und was dein Abo kostet, wenn du es dort einträgst. Nach einem Import von Codex-Logs merkt sich die App außerdem den zuletzt gelesenen Limit-Stand (Prozent, Reset-Zeit, Tarif und Sitzungs-Verbrauch), um ihn auf der Übersicht zu zeigen. Damit die Übersicht auch ohne Verbindung öffnet, legt die App deine zuletzt geladenen Tageszahlen und dein Profil in der IndexedDB deines Browsers ab (nie die Zahlen anderer Personen). Zähler, die ohne Verbindung eingelesen wurden, warten dort auf den Upload. Das alles verlässt dein Gerät nicht, und beides wird, wie der Limit-Stand, beim Abmelden und beim Löschen des Kontos entfernt.",
      ] },
      { heading: "Rechtsgrundlage", paragraphs: [
        "Die Verarbeitung erfolgt zur Bereitstellung des Dienstes (Art. 6 Abs. 1 lit. b DSGVO) und auf Grundlage deiner Einwilligung, wenn du Daten hochlädst und dein Profil sichtbar lässt (Art. 6 Abs. 1 lit. a DSGVO). Für Nutzende in der Schweiz gelten die entsprechenden Grundsätze des DSG.",
      ] },
      { heading: "Deine Rechte", paragraphs: [
        "Du hast nach der DSGVO (EU) und dem DSG (Schweiz) das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch und Datenübertragbarkeit. Du kannst dein Konto jederzeit selbst löschen (Klick auf deinen Namen oben rechts, dann „Konto und Daten löschen“ in den Konto-Einstellungen). Dabei werden Profil, Sync-Token und alle Zahlen (auch die Stundenzähler) sofort und endgültig entfernt. Ebenfalls dort kannst du deine Daten herunterladen („Meine Daten herunterladen“, als JSON oder CSV). Außerdem kannst du dich bei der zuständigen Datenschutz-Aufsichtsbehörde beschweren (in der Schweiz beim EDÖB).",
      ] },
    ],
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
      "Track your daily token usage in real time and compare on the leaderboard — without uploading prompts or project paths. Your profile is visible to other signed-in users by default; you can switch to connections-only or private at any time.",
    signInWithGitHub: "Sign in with GitHub",
    kpiRange: (range) => `${range} · excl. cache`,
    rangeAria: "Time range of the overview",
    todayHoursTitle: "Today by hour",
    kpiToday: "Today",
    kpiValue: "Value at API prices",
    kpiFootprint: "Footprint (estimated)",
    kpiActiveDays: "Active days",
    tokensUnit: "tokens",
    breakdownAriaLabel: "Breakdown of the chosen time range",
    breakdownByTool: "By tool",
    breakdownByType: "By token type",
    breakdownTopModels: "Top models",
    tokenInput: "Input",
    tokenOutput: "Output",
    tokenCache: "Cache (not scored)",
    liveLabel: "Live",
    checkedLabel: "checked",
    freshLastUpload: (when) => `Last upload from this browser: ${when}.`,
    freshNewestDay: (day) => `Newest day in your data: ${day}.`,
    freshHint: "New usage only shows up after an upload.",
    staleLabel: (ago) => `Offline · last loaded ${ago}`,
    leaderboardOffline: "The leaderboard needs a connection. The app never stores other people’s numbers, because they can be set to private at any time.",
    queuedNote: (count) => `${count} daily rows are waiting for a connection and will be uploaded then.`,
    queuedOffline: (count) => `No connection: ${count} daily rows are queued and will be uploaded as soon as you are back online.`,
    queueSent: (count) => `Back online: uploaded ${count} queued daily rows.`,
    autoRefreshLabel: "Auto-Refresh",
    loadingUsage: "Loading usage data…",
    emptyUsageBefore: "No data yet. Configure",
    emptyUsageStrong: "Auto-Sync",
    emptyUsageAfter: "below or upload a log folder.",
    emptyOpenSyncCta: "Configure sync",
    chartTitle: "History",
    chartAriaLabel: "Daily token usage in the chosen time range",
    chartHoverHint: "Click a bar for details",
    chartHoverHintPeriod: "Hover a bar for the total",
    granDay: "Daily",
    granWeek: "Weekly",
    granMonth: "Monthly",
    granAria: "Group bars by",
    weekOf: (date) => `Week of ${date}`,
    chartPointLabel: (date, formattedTokens) => `${date} · ${formattedTokens} tokens`,
    dayHoursTitle: "Activity by hour",
    dayHoursPeak: (hour) => `Busiest: ${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00`,
    dayHoursNone: "There is no hourly data for this day. Upload your logs again to add it.",
    dayHoursLoading: "Loading hourly data …",
    dayHoursError: "The hourly data could not be loaded.",
    dayHoursListTitle: (n) => `Hours in detail (${n})`,
    dayFilterTool: "Filter by tool",
    dayFilterModel: "Filter by model",
    dayFilterAll: "All",
    peakLabel: "Peak",
    chartDeltaVsAvg: (pct) => `${pct >= 0 ? "+" : ""}${pct}% vs Ø`,
    syncTitle: "Sync",
    syncSubtitle: "claude-code · antigravity · codex · grok",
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
    folderRefresh: (n) => (n === 1 ? "Refresh remembered folder" : `Refresh ${n} remembered folders`),
    folderRemembered: (names) => `Remembered: ${names}`,
    folderForget: "Forget",
    folderAccessMissing: (names) => `No access to ${names}. Click again and allow access, or pick the folder anew.`,
    folderRememberHint: "Your browser remembers the folders on this device only. After a restart it asks for permission once, then one click is enough. A web page cannot upload by itself; lott init does that.",
    folderNoRemember: "Your browser cannot remember folders (Firefox, Safari and usually Brave). Pick the folder again for each upload, or set up lott init so every Claude Code session uploads by itself.",
    readingLogs: "Reading logs…",
    hiddenFoldersPrefix: "Show hidden folders:",
    noJsonlFound:
      "No .jsonl logs found. Choose .claude/projects, .gemini/antigravity/brain, .codex/sessions or .grok/sessions.",
    csvImportTitle: "No local log? Import a CSV (e.g. Perplexity)",
    csvImportText: "Perplexity, ChatGPT and other apps do not keep token counters on your computer. If you have a table, for example an export of the Perplexity API, you can import it as CSV. It needs a header row with date, model, input_tokens and output_tokens. tool (default Perplexity) and cache_tokens are optional. The file is read in your browser, only daily counters are uploaded.",
    csvImportChoose: "Choose CSV file",
    csvImportInvalid: "This CSV has no usable header or no usable row. It needs date, model, input_tokens and output_tokens.",
    csvImportDone: (rows, skipped) => `Uploaded ${rows} daily rows from the CSV${skipped > 0 ? `, skipped ${skipped} unusable rows` : ""}.`,
    readingFilesCount: (count) => `Reading ${count} files…`,
    readingFileProgress: (done, total) => `Reading file ${done} of ${total}…`,
    noUsageFoundInLogs: "No usage data found in the selected logs.",
    uploadingProgress: (done, total) => `Uploading… ${done} / ${total}`,
    uploadDone: (count) => `Synced ${count} daily rows.`,
    leaderboardTitle: "Leaderboard",
    lbFirstPlace: "First place",
    lbYourRank: "Your rank",
    lbParticipants: "Participants",
    visibilityShort: "Visibility",
    leaderboardSubtitle: "All signed-up participants · Score: input + output, cache excluded",
    leaderboardSubtitleCache: "All signed-up participants · View: input + output + cache",
    includeCache: "Incl. cache",
    includeCacheTitle: "Count cache in the order of this view. Titles still count without cache.",
    tour: {
      start: "Watch the video",
      startHint: "Would you rather watch than read? The tour plays by itself like a short video: the page dims, a cursor shows where to click and your system window is replayed. You can pause, jump back or skip at any time.",
      steps: {
        folder: { title: "Start here", text: "Click \"Choose folder\". Your system's file window opens, where you pick your tool's log folder. We opened the card for you." },
        dialog: { title: "In your system window", text: "This is how it goes: type the path, press Enter, confirm. Pick your system and your tool to see the matching path." },
        chart: { title: "Afterwards: your history", text: "After the upload your history appears here. Up top you pick Today, 7 days, 30 days or All time. A click on a bar opens the day view with models and roughly when you worked." },
        tools: { title: "See each tool on its own", text: "If you use several tools, a filter appears above the chart: All, Claude Code, Codex, Antigravity, Grok. That shows each tool by itself." },
        coach: { title: "The coach", text: "This is the coach: it reads your counters of the last 30 days and shows saving tips, a worked example and a pick of good extensions. Everything stays in your browser." },
        streak: { title: "Your daily flame", text: "Every day with usage lights a flame. The number on the left is your streak: how many days in a row you vibecoded something. Nothing yet today? Then it goes out at midnight." },
        leaderboard: { title: "The leaderboard", text: "A click on \"Leaderboard\" takes you to the comparison with everyone else. You can filter to your GitHub contacts and switch the cache on." },
        titles: { title: "Titles and crown", text: "Whoever leads a range holds the title Lord of the Day, Week, Month or Lord of the Tokens. Titles show up next to the name with a crown. You equip yours up here." },
        account: { title: "Your settings", text: "A click on your name opens the account settings: visibility (public, contacts only or private) and delete your account." },
        done: { title: "That is all", text: "You can repeat the tour any time via \"Guide\". Prompts, answers and paths never leave your computer, only counters are uploaded." },
      },
      dialog: {
        toolLabel: "Tool",
        windowTitle: { linux: "Select folder", mac: "Upload", windows: "Select Folder" },
        pathLabel: { linux: "Location:", mac: "Go to:", windows: "Address:" },
        button: { linux: "Open", mac: "Upload", windows: "Select Folder" },
        cancel: { linux: "Cancel", mac: "Cancel", windows: "Cancel" },
        hints: {
          linux: ["Press Ctrl+L and type the path (or paste it).", "Press Enter.", "Click \"Open\" or \"Select\"."],
          mac: ["Press Cmd+Shift+G and type the path (or paste it).", "Press Enter.", "Click \"Upload\" or \"Open\"."],
          windows: ["Click the address bar at the top of the window and paste the path.", "Press Enter.", "Click \"Select Folder\"."],
        },
        chromeNote: "Chrome and Edge then ask whether to upload files. Confirm with \"Upload\". Nothing is sent, the page only reads the files locally. Button labels can differ slightly between versions.",
      },
    },
    cost: {
      title: "Estimated cost",
      lead: "What your tokens would cost at API list prices. That is the value of your usage, not your bill: with a subscription (Claude Max, ChatGPT Plus …) you pay a flat fee. No tool writes credits into its logs, so we count in dollars.",
      kpiHint: "value at API prices, cache included",
      period: (range) => range,
      coverage: (pct) => `A price is known for ${pct} % of the tokens, the rest is missing from the total.`,
      modelsTitle: "By model",
      unpricedTitle: "No price on file",
      unpricedNote: "These models are not in the total. We do not guess prices.",
      empty: "No data yet.",
      howTitle: "How we calculate",
      colModel: "Model",
      colIn: "Input",
      colOut: "Output",
      colCache: "Cache",
      unit: "US dollars per million tokens, as of 10 Dec 2026. Cache: read price, with a write share for Anthropic.",
      how: (w) => [
        "Tokens times list price per million, separately for input, output and cache. Nothing new is stored for this: the calculation runs in your browser on the counters we already have.",
        `Anthropic charges more for writing to the cache than for reading it. Our counters merge both, so we assume a ${Math.round(w * 100)} % write share.`,
        "Not included: surcharges for very long prompts, fast modes, volume discounts, per-request fees (Perplexity) and models without a price.",
        "Checked against the cost Claude Code and Grok Build write into their own logs: Grok matches to the cent, for Claude the total was off by about 1 % on a sample of 15 sessions, single models by up to 14 %.",
      ],
      sources: "Prices from",
      disclaimer: "An estimate, not a bill. Prices change. If a model is missing or a price is wrong, the table is in web/src/cost.ts.",
      dayCost: (usd) => `≈ ${usd} at API prices`,
    },
    local: {
      title: "Try it first, without an account",
      text: "Pick your log folder (for example .claude/projects). Overview, costs and coach are computed in this tab only, from the logs: no sign-in, no upload, nothing is stored.",
      choose: "Choose folder",
      reading: "Reading logs …",
      noLogs: "No usage logs were found in this folder.",
      resultTitle: "Your numbers, local only",
      kpiTotal: "30 days · excl. cache",
      kpiDays: "Active days",
      compare: "Compare with friends: sign in",
      discard: "Discard",
      note: "This view never leaves your browser and is gone when you close the tab. The leaderboard needs an account.",
    },
    limits: {
      title: "Limits",
      source: "Codex",
      asOf: (span) => `as of ${span} ago`,
      resetIn: (span, clock) => `Reset in ${span} (${clock})`,
      resetWas: (clock, pct) => `Reset was ${clock} (last ${pct} %)`,
      w5h: "5 h",
      wWeek: "Week",
      w30d: "30 days",
      dayUnit: "d",
      sessionsTitle: "Used per coding session",
      hint: "Read from the Codex folder you chose last, stored only in this browser and never uploaded. Claude Code's limits are not in its logs: in the terminal `lott limits` shows them.",
    },
    coach: {
      title: "Coach (beta)",
      kpiLabel: "Coach · Beta",
      kpiValue: "Saving hints",
      kpiShare: (pct) => `${pct}% top tier`,
      kpiHint: "Hints on saving, calculated from your counters of the last 30 days",
      lead: "Hints from your counters of the last 30 days. Everything happens in your browser: no prompts are read and nothing new is stored.",
      notEnough: (days, usd, minDays, minUsd) =>
        `Not enough data for hints yet: at least ${minDays} days of usage and about $${minUsd} of value at API prices are needed. So far: ${days} ${days === 1 ? "day" : "days"}, ${usd}.`,
      mixTitle: "Model mix",
      mixCall: (pct, model) => `${pct}% of the value comes from top-price models${model ? `, mostly ${model}` : ""}.`,
      mixOk: (pct) => `Your model mix is balanced: only ${pct}% of the value comes from top-price models.`,
      whatIfTitle: "Worked example",
      whatIf: (model, usd, energy, co2) =>
        `Had a third of the top-price tokens run on ${model}, it would have cost about ${usd} less at list prices, and saved about ${energy} of power and ${co2} of CO₂.`,
      whatIfNote:
        "A thought experiment, not a promise, calculated for Claude models. A smaller model can do worse on hard tasks: use it for tasks it handles safely, and check the result.",
      outlierTitle: "Outlier day",
      outlier: (date, tokens, factor) => `On ${date} it was ${tokens} tokens, about ${factor} times a typical day (the median). The counters do not say why. Worth a look: a very long session without /clear, one big job or a loop?`,
      outlierButton: "Open that day",
      nightTitle: "Night shift",
      night: (pct, tokens) =>
        `${pct}% of your tokens in the last 30 days (${tokens}) fell between 22:00 and 06:00 (Zurich time). Only you can see your hourly counters. Scheduled overnight runs are great; during tired loops, a fresh start in the morning often saves more tokens.`,
      stepTitle: "Your next step",
      stepSkills: "You used only one tool in the last 30 days. A next step is skills and MCP servers: same model, better prepared. A general pick is in the Extensions tab. Not a yardstick, just a suggestion.",
      stepAgents: (tools) => `You used ${tools} different tools. A next step is to split the work up: one sub-agent per sub-task, or a script that runs overnight. Not a yardstick, just a suggestion.`,
      stepButton: "To the extensions",
      subTitle: "Is my subscription worth it?",
      subLabel: "My subscription costs per month (USD)",
      subHint: "Stored only in this browser.",
      subMore: (times, usd) => `The value of your last 30 days (${usd}) is ${times} times the subscription price.`,
      subLess: (usd) => `The value of your last 30 days (${usd}) is below the subscription price. Models without a known price are not included.`,
      tipsTitle: "Tips",
      tried: "I tried it",
      triedOn: (date) => `Tried on ${date}`,
      untry: "Reset",
      beforeAfter: (before, after) =>
        `Share of top-price models: ${before}% before, ${after}% after. This shows what happened, not that the tip was the cause.`,
      sourceLabel: "Read the source",
      checkedOn: (date) => `Checked ${date}`,
      staleNote: "Older than 90 days, please verify",
      impactLabel: "Impact (our estimate)",
      impact: { high: "high", mid: "medium", low: "small" },
      stepsLabel: "How to",
      numbersTitle: "Your numbers",
      triedCount: (n, total) => `${n} of ${total} tried`,
      tips: {
        model: {
          title: "Use the smallest model that is enough",
          text: "List prices of the models differ by a multiple. Hard, multi-step work with the big model, well-scoped tasks with the mid one.",
          steps: [
            "`/model` switches the model mid-session, `/config` sets the default.",
            "Per the Claude Code docs: start with Opus for most complex work and switch to Sonnet for lighter, well-scoped tasks.",
            "For simple helper agents, specify `model: haiku`.",
          ],
        },
        effort: {
          title: "Match the thinking effort to the task",
          text: "Thinking tokens are billed as output. Simple edits do not need long thinking.",
          steps: [
            "Lower the level with `/effort` or in `/model`.",
            "On Opus 5.5, Sonnet 5.5, Haiku 5.5 and the Fable models thinking cannot be turned off, only lowered.",
            "`MAX_THINKING_TOKENS` only applies to models with a fixed budget, the others ignore it.",
          ],
        },
        clear: {
          title: "/clear between tasks, /compact in long sessions",
          text: "Every turn sends the history so far again. Old context that has nothing to do with the new task costs on every turn.",
          steps: [
            "`/clear` when you switch to unrelated work. It costs nothing.",
            "Use `/rename` first, and `/resume` brings you back later.",
            "`/compact Focus on code and API usage` summarises. Summarising reads the whole context and is itself a large request.",
          ],
        },
        claudemd: {
          title: "Keep CLAUDE.md and AGENTS.md short",
          text: "The file is loaded in every session. What is rarely needed belongs in skills that are only read when needed.",
          steps: [
            "The docs recommend keeping CLAUDE.md under 200 lines and including only the essentials.",
            "Move instructions for single workflows into skills: they only load when needed.",
          ],
        },
        mcp: {
          title: "Switch off unused MCP servers and skills",
          text: "Whatever is active takes room in the context. Keep active what you really use.",
          steps: [
            "`/context` shows what fills the context.",
            "`/mcp` lists the servers, switch off unused ones there.",
            "Where possible, use CLI tools such as `gh` or `aws` instead of an MCP server.",
          ],
        },
        plan: {
          title: "Plan first, then build",
          text: "Correcting a plan is cheaper than throwing away finished code.",
          steps: [
            "Press Shift+Tab to switch to plan mode before anything is built.",
            "Read and correct the plan, then let it build.",
          ],
        },
        script: {
          title: "Recurring work as a script, not as a prompt",
          text: "Renaming across many files, checking the format, running tests: a script costs tokens once, not on every run.",
          steps: [
            "Keep recurring steps as a script in the project and only ask for its call.",
            "Trim long output before Claude reads it: a hook can limit test output to the last 100 lines. The example is in the docs, `/hooks` checks the setup.",
          ],
        },
        batch: {
          title: "Use the batch interface for what is not urgent",
          text: "Anthropic's batch interface gives 50% off input and output, but does not run immediately.",
          steps: [
            "Applies to the API, not to subscriptions.",
            "Fits evaluations and bulk work where a later result is fine.",
          ],
        },
        measure: {
          title: "Measure what it costs",
          text: "Knowing your numbers shows where a tip pays off.",
          steps: [
            "`/usage` shows the estimated cost in its Session block and the usage per model with input, output, cache read and cache write.",
            "Plus the Prompt cache line: share of input from the cache and whether it is warm or cold.",
            "This coach calculates the same from your daily counters, across several tools.",
          ],
        },
        local: {
          title: "Local models for bulk work and sensitive data",
          text: "Describing hundreds of small images, sorting texts, summarising logs or building embeddings: running locally costs power instead of tokens, and the data stays on your machine.",
          steps: [
            "Test a small local model with Ollama or LM Studio on 20 sample items first to verify quality.",
            "Run the bulk pass locally and send only ambiguous cases to a large cloud model.",
            "Check RAM/GPU first: not every machine runs larger local models smoothly.",
          ],
        },
        toolFirst: {
          title: "Steer a specialist tool instead of generating raw text",
          text: "Let the language model plan and steer while a specialist tool over MCP builds the output: fewer text round-trips and fewer rework loops.",
          steps: [
            "Video: let the model write script and prompts while Higgsfield MCP renders the clips.",
            "3D: drive Blender directly through an MCP server instead of describing geometry as text.",
            "UI: use Figma MCP to pull structured design context straight from the file instead of guessing from screenshots.",
          ],
        },
      },
      tabSave: "Saving",
      tabTools: "Extensions",
      tabAdvisor: "Advisor",
      advisor: {
        lead: "5 quick questions matched against our Playbook. Everything runs locally in this tab — no prompt ever leaves your machine.",
        privacyNote: "We store neither your answers nor any prompts. Paste the generated prompt into your own AI if you want deeper analysis.",
        taskLabel: "Task type",
        privacyLabel: "Privacy",
        privacyOptions: { normal: "Normal", sensitive: "Sensitive data" },
        urgencyLabel: "Urgency",
        urgencyOptions: { now: "Interactive / now", batch: "Not urgent (batch)" },
        hardwareLabel: "Hardware",
        hardwareOptions: { cloud: "Cloud / laptop", "local-gpu": "Local GPU / ample RAM" },
        qualityLabel: "Quality bar",
        qualityOptions: { balanced: "Balanced", max: "Max / verify" },
        resultTitle: "Recommended path",
        modelClassLabel: "Model class",
        modelClassNames: {
          small: "Small model",
          mid: "Mid-tier model",
          large: "Large model",
          local: "Local model",
          specialist: "Specialist tool (MCP)",
        },
        toolsLabel: "Tools",
        costLabel: "Cost framing",
        limitsLabel: "Limits",
        flagLabels: {
          "prefer-local": "Sensitive data or bulk work: prefer running locally (e.g. Ollama) instead of sending to cloud APIs.",
          "use-batch": "Not urgent: schedule via a Batch API for roughly 50% off input and output prices.",
          "verify-quality": "Quality first: test on 10–20 samples first and review the output carefully.",
          "check-hardware": "Note: without a local GPU, verify your machine handles the local model smoothly, or stick to EU data residency.",
        },
        promptTitle: "Copyable prompt for your own AI",
        promptHint: "Stays in your browser — copy and paste into your own AI session.",
        catalogSummary: "Browse all 12 Playbook entries",
        templatesTitle: "Routing & config templates (R0 / R1)",
        templates: {
          routing: "Routing block for CLAUDE.md / AGENTS.md",
          subagent: "Pin helper sub-agents to a small model (YAML frontmatter)",
          context: "Keep session context and thinking effort lean",
        },
        routersTitle: "Existing routers instead of a custom proxy (R3)",
        routersLead: "We intentionally do not build a proxy (it would see API keys and every prompt). If you want automatic routing, evaluate existing tools — note they generally require API keys, not flat-rate subscriptions.",
        routers: {
          litellm: {
            name: "LiteLLM Auto-Router (self-hosted)",
            text: "Open-source and self-hostable so prompts stay in your own setup, though you maintain the rules and evals yourself.",
          },
          openrouter: {
            name: "OpenRouter (managed)",
            text: "Managed multi-provider router (~5–5.5% markup per docs). An external service sees your requests.",
          },
        },
        entries: {
          "code-feature": {
            title: "New feature in an existing project",
            way: "Write and review a plan first, then implement step by step on a mid-tier model with tests.",
            cost: "Mid-tier pricing is a fraction of top-tier models for well-scoped steps.",
            limits: "Use a large model briefly upfront if the architecture is still ambiguous.",
          },
          bugfix: {
            title: "Hard bug / debugging",
            way: "Isolate the failure systematically first (logs, repro), then run a large model with a narrow context.",
            cost: "A small, clean context beats expensive guessing loops.",
            limits: "Without a reliable repro, even the largest model will spin.",
          },
          "refactor-bulk": {
            title: "Large rename or bulk code refactor",
            way: "Handle deterministic edits via script, codemod, or linter; reserve a small model for edge cases.",
            cost: "A script costs tokens once instead of across 200 separate files.",
            limits: "Check git status beforehand and run the full test suite afterwards.",
          },
          research: {
            title: "Multi-source research",
            way: "Fan out searches in small-model sub-agents and synthesise only the findings in a mid-tier model.",
            cost: "Keeps noisy search transcripts out of the main context window.",
            limits: "Avoid spawning large parallel agent teams unless the subtasks are truly independent.",
          },
          "images-bulk": {
            title: "Many low-resolution images",
            way: "Run a local vision model (Ollama or LM Studio) for the bulk pass and escalate only unclear items.",
            cost: "Costs electricity instead of cloud tokens.",
            limits: "Requires sufficient RAM/GPU; test quality on 20 samples first.",
          },
          "text-bulk": {
            title: "Bulk text classification (not urgent)",
            way: "Submit asynchronously via a Batch API or classify locally.",
            cost: "Anthropic's Batch API gives 50% off input and output tokens.",
            limits: "Applies to API billing (not flat subscriptions) with deferred turnaround.",
          },
          video: {
            title: "Longer video generation",
            way: "Let the language model write script and prompts while a dedicated video service via MCP renders clips.",
            cost: "Specialist tooling generates media without bloated text round-trips.",
            limits: "External video services carry their own pricing and quotas.",
          },
          "three-d": {
            title: "3D model or scene building",
            way: "Drive Blender directly through an MCP server instead of describing geometry in plain text.",
            cost: "Fewer rework loops and exact scene manipulation.",
            limits: "Requires Blender running locally with the MCP bridge enabled.",
          },
          "ui-design": {
            title: "UI design to code",
            way: "Pull structured design context via Figma MCP and build with UI skills rather than guessing from screenshots.",
            cost: "Cuts down visual tweak loops.",
            limits: "Align generated styles with your project's own tokens.",
          },
          database: {
            title: "Database change / migration",
            way: "Author a versioned migration and verify with a rollback test instead of trial-and-error.",
            cost: "Prevents costly repair cycles on live schemas.",
            limits: "Always confirm permissions and backups before applying to production.",
          },
          documents: {
            title: "Document, spreadsheet, or slides",
            way: "Generate finished files directly with document skills instead of copying text back and forth.",
            cost: "One clean pass instead of repeated formatting prompts.",
            limits: "Always spot-check formulas and layout after export.",
          },
          sensitive: {
            title: "Sensitive data processing",
            way: "Use a local model or a provider configuration with strict EU residency / zero retention.",
            cost: "Local inference uses only power and never leaves your machine.",
            limits: "Validate output quality of smaller local models on sample records first.",
          },
        },
      },
      toolsLead: "A general pick, not a ranking. More is not better: every active extension takes room in the context. For skills only the description loads at start, the rest when used. For MCP servers, per the Claude Code docs, only the tool names load first. Switch off what you do not use.",
      toolKind: { skill: "Skill / plugin", mcp: "MCP server" },
      toolInstall: "Install",
      toolCopy: "Copy",
      toolCopied: "Copied",
      toolSource: "Project page",
      toolTokens: "On tokens",
      toolsConnectors: "Connectors: many are ready-made MCP servers from the vendors, for example Supabase and GitHub above. More specific advice for your environment follows later.",
      toolsDisclaimer: "As of 2026-12-15, checked against the project page (README and install line). This is not a rating and no guarantee. Numbers on tokens come from the project itself, not from us.",
      tools: {
        ponytail: { name: "Ponytail", text: "Makes the agent write the smallest solution that works, plus review and audit commands.", tokens: "The README cites its own benchmark (39 tasks, Opus 5.5): -45% tokens and -26% cost. That is the project's claim, not ours." },
        superpowers: { name: "Superpowers", text: "A set of skills for the whole flow: brainstorming, planning, tests first, building with helper agents and review." },
        impeccable: { name: "Impeccable", text: "Skills for interfaces: commands to design and review UI and a detector for generic AI design." },
        anthropicSkills: { name: "Anthropic example skills", text: "Official examples from Anthropic, including skills for Word, PDF, PowerPoint and Excel." },
        context7: { name: "Context7", text: "Pulls current, version-specific library docs into the context, so the agent does not guess from stale knowledge." },
        github: { name: "GitHub MCP", text: "The official GitHub server: repos, issues, pull requests and Actions. Its tools can be switched off in groups.", tokens: "The project says groups can reduce the context size. It gives no number.", installHint: "For installation, see the project page (OAuth or Docker line)." },
        playwright: { name: "Playwright MCP", text: "Lets the agent drive a browser, through structured snapshots of the page instead of screenshots.", tokens: "The project calls its command-line variant more token-efficient, without a number." },
        supabase: { name: "Supabase MCP", text: "Connects a Supabase project to the agent: tables, configuration and data." },
      },
      disclaimer:
        "Beta. An estimate at list prices, not a bill. Cache reads and writes are mixed in the counters, so there is no hint about them.",
    },
    eco: {
      title: "Power, water and CO₂ of your tokens",
      kpiHint: "power, water and CO₂ in the chosen time range, roughly estimated",
      lead: "A rough guess of what your tokens may have cost in the data centres. A thought experiment, not a measurement.",
      empty: "No usage in the chosen time range yet. Upload your logs first.",
      period: (range) => `${range}, all tools, cache included.`,
      energy: "Power",
      water: "Water",
      co2: "CO₂",
      equalTitle: "That is roughly",
      equalPhone: (n) => `${n} phone charges`,
      equalLed: (n) => `${n} hours of light from a 10 W LED lamp`,
      equalGlass: (n) => `${n} glasses of water (250 ml each)`,
      equalShower: (n) => `${n} showers (about 60 litres each)`,
      equalCar: (n) => `${n} km in a car`,
      modelsTitle: "Who uses the power",
      tier: { small: "small model", medium: "mid-size model", large: "large model" },
      howTitle: "How we calculate",
      colTier: "Size",
      colIn: "Input",
      colOut: "Output",
      colCache: "Cache",
      unit: "Watt-hours per million tokens. We infer the size from the model name.",
      how: (w, c) => [
        "Two public figures anchor it: Google states 0.24 Wh for a median Gemini prompt, Epoch AI estimates about 0.3 Wh for a typical ChatGPT answer. Both come to roughly 600 Wh per million output tokens for a mid-size model.",
        "Reading is cheaper than writing, and context that is already remembered (cache) is cheapest. Small models (Haiku, Flash, Mini) count a quarter, large ones (Opus, pro reasoning) two and a half times.",
        `Water: ${w} ml per watt-hour, Google's ratio. It covers cooling in the data centre only, not the water used by power plants. CO₂: ${c} g per kilowatt-hour, roughly the world power mix. Google's own clean-energy figure is far lower.`,
        "Anthropic, xAI and most others publish no per-model numbers. Expect an error of at least a factor of 3 in either direction.",
      ],
      sources: "Sources:",
      disclaimer: "Everything is computed in your browser from your daily counters, nothing is stored or sent. This is not a carbon footprint.",
    },
    lordTitles: { day: "Lord of the Day", week: "Lord of the Week", month: "Lord of the Month", tokens: "Lord of the Tokens" },
    pwa: {
      updateReady: "New version ready.",
      reload: "Reload",
      offline: "Offline: the app runs from storage and shows what you last loaded. New numbers arrive with the connection.",
      installText: "Install as an app?",
      install: "Install",
      dismiss: "Do not ask again",
    },
    year: {
      title: "Activity over the year",
      summary: (active) => `${active} active days in the last 12 months`,
      bestDay: "Biggest day",
      statStreak: "Longest streak",
      statAvg: "Avg per active day",
      statWeekday: "Busiest weekday",
      statMonth: "Busiest month",
      days: (n) => (n === 1 ? "1 day" : `${n} days`),
      toolsTitle: "Used with",
      toolsHelp: "Click a tool to filter the calendar.",
      less: "Less",
      more: "More",
      day: (date, tokens) => `${date}: ${tokens} tokens`,
      aria: (active) => `Calendar of the last 12 months with ${active} active days`,
    },
    streak: {
      title: "Daily flame",
      days: (n) => (n === 1 ? "day in a row" : "days in a row"),
      best: (n) => `Best in the last 30 days: ${n}`,
      todayOn: "The flame is lit today. See you tomorrow!",
      atRisk: "Nothing yet today. Vibecode something, or the flame goes out at midnight (Zurich time).",
      none: "The flame is out. Vibecode something today and start a new streak.",
      stripAria: "The last 30 days, one flame per day with usage",
      noUsage: "no usage",
    },
    profileStreak: "Current streak",
    settingsTitlesTitle: "Your titles",
    settingsNoTitle: "No title yet. Whoever is first on the leaderboard in a range holds it.",
    settingsTitlesHelp: "Everyone sees every title you hold next to your name. The one with a check mark is the one you wear. You equip it at the top of the leaderboard.",
    lordRanges: {
      day: "First place today",
      week: "First place over the last 7 days",
      month: "First place over the last 30 days",
      tokens: "First place of all time",
    },
    awardsTitle: "Awards",
    topLordsTitle: "Top Lords",
    awardsInfoLabel: "How do the titles work?",
    awardsOnGitHub: (name) => `Open ${name} on GitHub`,
    mostUsed: {
      title: "Most used",
      communityTitle: "In the community",
      communityNote: (range) => `${range} · all profiles you may see · input + output`,
      worldTitle: "In the world",
      worldNote: (date) => `OpenRouter, as of ${date} · input + output`,
      worldCaveat: "This is only the API traffic routed through OpenRouter on a single day, so neither chat apps like ChatGPT nor the whole world. One day varies a lot.",
      source: "Source: OpenRouter rankings",
      tools: "Tools",
      models: "Models",
      users: (n) => (n === 1 ? "1 person" : `${n} people`),
      empty: "No visible usage in this range yet.",
      loading: "Loading…",
      error: "Could not load the community numbers.",
    },
    awardsHelp:
      "Whoever is first on the leaderboard holds the title. Equip one and everyone sees it next to your name. Scored by input + output across all tools, as you see it on the leaderboard.",
    awardYou: "You",
    awardNobody: "Nobody yet",
    awardEquip: "Equip",
    awardUnequip: "Unequip",
    awardEquipped: "Equipped",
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
    visibilityTitle: "Change visibility (opens account settings)",
    visibilityPublic: "Public",
    visibilityPrivate: "Private",
    visibilityConnections: "Connections only",
    settingsConnectionsHelp: "Only your GitHub connections (followers and accounts you follow) who have signed up here can see you and your totals. Everyone else cannot.",
    connectionsSyncing: "Loading your contacts from GitHub …",
    connectionsCount: (n) => (n === 1 ? "Currently visible to 1 signed-up connection." : `Currently visible to ${n} signed-up connections.`),
    connectionsRate: "GitHub rate limit reached. Your contacts will be refreshed later; the last list stays in effect until then.",
    connectionsFailed: "Your contacts could not be refreshed. The last list stays in effect until then.",
    profileOpenAria: (name) => `Open profile of ${name}`,
    profileGithub: "View on GitHub",
    profile30Days: "Last 30 days",
    profileScoreLabel: "Score (input + output)",
    profileActiveDays: "Active days",
    profileBestDay: "Strongest day",
    profileAvg: "Avg per active day",
    profileValue: "Value at API prices",
    profileEmpty: "No usage in the last 30 days.",
    profileLoading: "Loading profile …",
    profileError: "The profile could not be loaded.",
    leaderboardEmpty: "No entries on the leaderboard yet.",
    participantFallbackAlt: "Participant",
    unknownUser: "Unknown",
    youBadge: "You",
    footerPrivacyNote: "Aggregated counts per day and hour only · no prompts or paths",
    privacyNavAriaLabel: "Privacy",
    gdprLabel: "GDPR (EU)",
    fadpLabel: "FADP (CH)",
    privacyLink: "Privacy",
    imprint: {
      link: "Imprint",
      title: "Imprint",
      back: "Back",
      contactHeading: "Operator and contact",
      emailLabel: "Email",
      sections: [
        { heading: "Liability for content", paragraphs: [
          "The content of this website is written with care. No guarantee is given for accuracy, completeness or timeliness. Cost, power, water and CO₂ figures are estimates, not a bill.",
        ] },
        { heading: "Liability for links", paragraphs: [
          "This website links to external sites, for example GitHub and OpenRouter. The operator has no influence on their content and takes no responsibility for it.",
        ] },
        { heading: "Source code", paragraphs: [
          "Lord of the Tokens is open source under the MIT license.",
        ] },
      ],
      licenseLink: "License (MIT)",
      privacyLink: "Privacy notice",
    },
    modalClose: "Close",
    dayScoreLabel: "tokens (input + output)",
    dayByTool: "By tool",
    dayByModel: "By model",
    dayEmpty: "No usage on this day.",
    dayTimeNote: "Times are Swiss time. Only counters per full hour are stored, never exact times. Only you can see them.",
    settingsTitle: "Account settings",
    settingsOpen: "Open account settings",
    settingsSignedInAs: "Signed in as",
    settingsVisibilityTitle: "Visibility",
    settingsSubscriptionsTitle: "Subscriptions (optional)",
    settingsSubscriptionsHelp: "Voluntary tags showing which plans you use (max 6). Displayed next to your name on the leaderboard and profile — only to people allowed by your visibility setting.",
    settingsPublicHelp: "All signed-in users see you on the leaderboard with your totals.",
    settingsPrivateHelp: "Only you see your numbers. You do not appear on other people's leaderboard.",
    exportTitle: "Download my data",
    exportHelp: "Everything we store about you: your profile, the daily counts and the hourly counters. The file is built in your browser and goes nowhere else.",
    exportJson: "Everything as JSON",
    exportCsv: "Daily counts as CSV",
    exportBusy: "Building …",
    exportFailed: "The download failed. Please try again in a moment.",
    deleteTitle: "Delete account and data",
    deleteIntro: "Permanently deletes your account: profile, sync token and all uploaded counts. This cannot be undone. Your local log files are not touched.",
    deleteStart: "Delete account and all data",
    deleteConfirmText: "Are you sure? All your data will be deleted immediately and permanently.",
    deleteConfirm: "Yes, delete permanently",
    deleteCancel: "Cancel",
    deleteWorking: "Deleting …",
    deleteDone: "Your account and all data have been deleted.",
    deleteFailed: "The account could not be deleted. Please try again.",
    privacyTitle: "Privacy policy",
    privacyBack: "Back to start",
    privacyUpdated: "As of December 2026",
    landing: {
      tagline: "One leaderboard to count them all.",
      badges: ["Free & open source", "Only counters, never prompts"],
      features: [
        { title: "Live dashboard", text: "Today’s tokens, a 30-day history, tools, models and the hours you were busiest. Updates in real time." },
        { title: "Compare with friends", text: "Rank against everyone or only your GitHub connections. Win the titles Lord of the Day, Week and Month and become Lord of the Tokens." },
        { title: "Private by design", text: "Your logs stay on your computer. Only counters are uploaded. Choose public, connections only or private, and delete everything with one click." },
      ],
      stepsTitle: "Ready in three steps",
      steps: [
        { title: "Sign in with GitHub", text: "One click, no password. We store only your GitHub name and picture." },
        { title: "Pick your log folder", text: "Choose the folder of Claude Code, Codex, Antigravity or Grok in your browser. Prefer automation? One terminal command sets up auto-sync." },
        { title: "Watch and climb", text: "Your dashboard fills instantly. Invite friends and fight for first place." },
      ],
      shotsTitle: "See it in action",
      shotDashAlt: "Dashboard with a 30-day history of token usage, split by tool, token type and model",
      shotBoardAlt: "Leaderboard with filters for tool and time range",
      shotDayAlt: "Day detail with tokens by tool and model",
      shotProfileAlt: "A participant’s profile with a 30-day chart and a link to GitHub",
      privacyTitle: "Your prompts stay yours",
      privacyPoints: [
        "Logs are read in your browser or by a tiny script on your computer.",
        "Only counters per day, tool, model and hour are stored. Never prompts, answers, file names or paths.",
        "Score = input + output. Cache is shown but not counted.",
        "Data centre in the EU (Ireland). GDPR and Swiss FADP information included.",
      ],
      privacyLink: "Read the privacy notice",
      ctaTitle: "Ready to see who burns the most tokens?",
      ctaText: "Sign in with GitHub and see where you stand.",
    },
    tutorial: {
      open: "Guide",
      title: "Getting started",
      skip: "Skip",
      next: "Next",
      back: "Back",
      done: "Done",
      stepOf: (n, total) => `Step ${n} of ${total}`,
      videoTitle: "Watch first, then start",
      videoMeta: "Plays by itself · under a minute · pause or skip any time",
      play: "Play",
      pause: "Pause",
      replay: "Watch again",
      osLabel: "Your system",
      osDetected: "detected automatically",
      osNames: { windows: "Windows", mac: "macOS", linux: "Linux" },
      intro: {
        title: "How it works",
        points: [
          "Your AI tool writes logs on your computer. They contain counters: how many tokens each request had, plus model and time.",
          "You pick the folder once. Your browser adds everything up on your own computer. Prompts, answers and file paths never leave it.",
          "Only counters per day, tool, model and hour are uploaded. After that you see yourself on the dashboard and compare with your friends.",
        ],
        scoreTitle: "How is it scored?",
        scoreText: "Score = input + output. Cache is shown but does not count. See “What is cache?” further down on the dashboard.",
      },
      upload: {
        title: "Upload your data",
        intro: "The easiest way needs no terminal: choose a folder. It works in Chrome, Edge, Firefox and Safari on a computer, not on a phone.",
        pathsLabel: "You pick these folders, depending on the tool:",
        pick: "Choose folder",
        picking: "Reading logs …",
        hidden: {
          windows: "Type the path into the address bar at the top of the dialog, for example %USERPROFILE%\\.claude\\projects, and press Enter.",
          mac: "The folder is hidden. In the dialog, Cmd + Shift + . shows hidden folders. Or press Cmd + Shift + G and type the path.",
          linux: "The folder is hidden. In the dialog, Ctrl + H shows hidden folders. Or press Ctrl + L and type the path.",
        },
        repeat: "Repeat this now and then so new days are added. Values that are already uploaded never go down.",
      },
      auto: {
        title: "Auto-sync (optional)",
        intro: "If you do not want to pick the folder every time, set up one command in the terminal once. After that the upload runs by itself.",
        create: "Create token",
        creating: "Creating …",
        tokenNote: "The token is shown only once. A new one invalidates the old one. Paste the command into your terminal and never share the token.",
        copy: "Copy command",
        copied: "Copied",
        whatTitle: "What the command does",
        what: {
          linux: [
            "Downloads a small script from this site and runs it with Node.js.",
            "Puts the program in ~/.config/lott and stores your access there (address, public key, token).",
            "Adds a hook to ~/.claude/settings.json: when a Claude Code session ends, it syncs.",
            "Adds a cron job that syncs every minute, so Codex, Antigravity and Grok are picked up too.",
            "Uploads all your numbers so far right away. Only counters are sent, never prompts or paths.",
          ],
          mac: [
            "Downloads a small script from this site and runs it with Node.js.",
            "Puts the program in ~/.config/lott and stores your access there (address, public key, token).",
            "Adds a hook to ~/.claude/settings.json: when a Claude Code session ends, it syncs.",
            "Adds a LaunchAgent that syncs every minute, so Codex, Antigravity and Grok are picked up too.",
            "Uploads all your numbers so far right away. Only counters are sent, never prompts or paths.",
          ],
          windows: [
            "Downloads a small script with curl.exe and runs it with Node.js.",
            "Puts the program in %USERPROFILE%\\.config\\lott and stores your access there.",
            "Adds the Claude Code hook to %USERPROFILE%\\.claude\\settings.json and uploads all your numbers so far.",
            "On Windows the command sets up no schedule, and auto-sync is untested there. The folder upload is more reliable.",
          ],
        },
        laterTitle: "Run later (there is no global “lott” command, the program lives in your home folder):",
        laterReport: "Report in the terminal",
        laterDry: "Shows what would be sent beforehand",
        laterStatus: "Checks access, hook and last error",
        laterInit: "Only re-adds the Claude Code hook (the setup command already does this)",
        removeTitle: "Remove auto-sync again",
        remove: {
          linux: [
            "In ~/.claude/settings.json delete the entry under hooks → SessionEnd that points to lott.mjs. A backup is saved as settings.json.bak.",
            "Run crontab -e and delete the line containing # lott-auto-sync.",
            "Optionally delete the folder ~/.config/lott. Your uploaded numbers stay, you delete them in the account settings.",
          ],
          mac: [
            "In ~/.claude/settings.json delete the entry under hooks → SessionEnd that points to lott.mjs. A backup is saved as settings.json.bak.",
            "In the terminal run launchctl unload ~/Library/LaunchAgents/com.lordofthetokens.sync.plist, then delete that file.",
            "Optionally delete the folder ~/.config/lott. Your uploaded numbers stay, you delete them in the account settings.",
          ],
          windows: [
            "In %USERPROFILE%\\.claude\\settings.json delete the entry under hooks → SessionEnd that points to lott.mjs. A backup is saved as settings.json.bak.",
            "There is no schedule on Windows, so nothing else to remove.",
            "Optionally delete the folder %USERPROFILE%\\.config\\lott. Your uploaded numbers stay, you delete them in the account settings.",
          ],
        },
      },
      issues: {
        title: "Common problems",
        items: [
          { q: "“curl: command not found” or “curl is not recognized”", a: "Linux: install curl, for example with sudo apt install curl (Debian, Ubuntu) or sudo dnf install curl (Fedora). macOS: curl is preinstalled, open the “Terminal” app. Windows: use PowerShell. There “curl” is only an alias for something else, which is why the command uses curl.exe. It ships with Windows 10 and later." },
          { q: "“node: command not found” or “node is not recognized”", a: "Install Node.js version 18 or newer from nodejs.org, open a new terminal afterwards and check with node -v." },
          { q: "“lott: command not found”", a: "That is expected. There is no global “lott” command. Use the calls above, for example node ~/.config/lott/lott.mjs report." },
          { q: "I cannot see the .claude folder", a: "Folders starting with a dot are hidden (Linux and macOS). The shortcuts are in the “Upload your data” step. You can also just type the path into the dialog." },
          { q: "The “Choose folder” button does nothing", a: "Use a browser on a computer (Chrome, Edge, Firefox, Safari). Phones have no folder picker. Pick the folder itself, not a single file inside it." },
          { q: "What about Perplexity, ChatGPT or Grok in the browser?", a: "These web apps keep no token counters on your computer, so we cannot read them. Grok Build, the terminal program, is supported (folder .grok/sessions). For Perplexity the only route is a CSV, for example from the API export: the upload card, then \"Import CSV\"." },
          { q: "The token is gone or the command no longer works", a: "The token is shown only once. Create a new one, which invalidates the old one." },
          { q: "Days or tools are missing in the chart", a: "By default the chart shows the last 30 days. “All time” up top shows everything. Upload the folder of every tool you use, one at a time." },
        ],
      },
    },
    cacheExplainTitle: "What is cache?",
    cacheExplainText: [
      "With every request your tool sends the whole conversation so far: instructions, files, the earlier chat. So the provider does not have to process all of it from scratch each time, it remembers those parts for a short while. That is the cache.",
      "Cache tokens therefore count how often the same context was read again, not how much you asked or received. The longer a session, the more of it there is. That is why it is usually around 90% of all tokens.",
      "We store it per day, tool and model, but we cannot see which request produced it. We do not score it because it mostly measures the length of a session and the tool’s caching strategy, and because tools do not count it the same way. The score is therefore input + output.",
      "Antigravity is a special case: when its cache has expired it sends the whole context as normal input, where Claude Code books the same thing as cache writes. So that Antigravity does not count for more just because it logs this differently, a step without a cache read and with at least 20,000 input tokens counts as cache.",
    ],
    privacySections: [
      { heading: "Controller and contact", paragraphs: [
        "The controller of this website is the operator of the project “Lord of the Tokens” (GitHub profile: github.com/AndrasMarro). Send requests about your data and access through the public repository github.com/AndrasMarro/lord-of-the-tokens (issue) or the operator’s GitHub profile.",
      ] },
      { heading: "What is stored", paragraphs: [
        "When you sign in with GitHub we store your GitHub ID, your GitHub username, the address of your profile picture and your visibility setting.",
        "When you upload usage data we store, per day, tool (Claude Code, Codex, Antigravity, Grok, Perplexity) and model, only three numbers: input, output and cache tokens. In addition we store, per hour (Swiss time), one counter with input plus output, so the day view can show roughly when you used a tool. Exact times are not stored.",
        "We do not store prompts, replies, file names, project paths or source code.",
        "GitHub passes your email address to our sign-in service (Supabase) when you sign in. It is held there internally. We do not use it and never display it.",
      ] },
      { heading: "How the numbers are created", paragraphs: [
        "Your log files are read only on your own device: in your browser when you pick a folder, or by the optional command-line program. The files themselves never leave your device. Only the summarized counters per day and hour are transmitted.",
      ] },
      { heading: "Who sees your data", paragraphs: [
        "By default your profile is public to signed-in users: on the leaderboard they see your username, profile picture, token counts (input, output, cache) and which tools you use. Visitors who are not signed in see none of it.",
        "You can change your visibility in the account settings at any time: “Public” (all signed-in users), “Connections only” (only your GitHub followers and followed accounts who have signed up here) or “Private” (only you).",
        "Whoever may see you sees your username, profile picture, the daily numbers of the last 30 days (by tool and model) and a link to your public GitHub profile on the leaderboard and in your profile.",
        "Only you can see the hourly counters, in your day view. They never appear on the leaderboard and other users cannot retrieve them, whatever your visibility setting.",
      ] },
      { heading: "My GitHub contacts", paragraphs: [
        "If you choose “My GitHub contacts” on the leaderboard, your browser fetches the public list of your followers and followed accounts directly from GitHub (api.github.com). GitHub receives your IP address in the process. The list is cached in your browser for 30 minutes. It is not sent to us for this view.",
        "If you choose the visibility “Connections only” in the account settings, your browser sends the GitHub ids of your contacts to our database. We store only the matches among users signed up here, as a link between two accounts (“may see me”). All other ids are discarded. If you switch to “Public” or “Private”, this link is deleted. It also disappears when you delete your account.",
      ] },
      { heading: "Service providers", paragraphs: [
        "GitHub (sign-in and delivery of this website through GitHub Pages; GitHub may process technical access data such as your IP address) and Supabase (database and sign-in service, data centre in the EU, Ireland). Both providers are US-based companies, so a transfer to third countries cannot be ruled out.",
      ] },
      { heading: "Browser storage", paragraphs: [
        "We use no tracking or advertising cookies and load no fonts or scripts from third-party servers. Your browser’s local storage holds your sign-in session and your language and theme settings. A service worker keeps the app’s files (page, scripts, styles, fonts, icons) in the browser cache so it starts faster and offline. Numbers, profiles and sign-in data are not part of it: requests to the database and to GitHub bypass the service worker. The coach remembers, in this browser only, which tips you tried and what your subscription costs if you enter it there. After an import of Codex logs the app also remembers the limit reading it last saw (percent, reset time, plan type and per-session deltas) to show it on the overview. To open the overview without a connection, the app keeps your last loaded daily numbers and your profile in your browser’s IndexedDB (never other people’s numbers). Counters read while offline wait there for the upload. None of this leaves your device, and all of it, like the limit reading, is removed when you sign out or delete your account.",
      ] },
      { heading: "Legal basis", paragraphs: [
        "Processing is based on providing the service (Art. 6(1)(b) GDPR) and on your consent when you upload data and keep your profile visible (Art. 6(1)(a) GDPR). For users in Switzerland the corresponding principles of the FADP apply.",
      ] },
      { heading: "Your rights", paragraphs: [
        "Under the GDPR (EU) and the FADP (Switzerland) you have the right to access, rectification, erasure, restriction, objection and data portability. You can delete your account yourself at any time (click your name at the top right, then “Delete account and data” in the account settings). This removes your profile, sync token and all counts (including the hourly counters) immediately and permanently. You can also download your data there (“Download my data”, as JSON or CSV). You may also lodge a complaint with your competent data protection authority (in Switzerland, the FDPIC).",
      ] },
    ],
  },
};
