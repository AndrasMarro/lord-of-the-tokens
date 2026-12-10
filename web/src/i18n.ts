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
  dayHoursTitle: string;
  dayHoursPeak: (hour: number) => string;
  dayHoursNone: string;
  dayHoursLoading: string;
  dayHoursError: string;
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
  settingsPublicHelp: string;
  settingsPrivateHelp: string;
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
    chartHoverHint: "Balken anklicken für Details",
    chartPointLabel: (date, formattedTokens) => `${date} · ${formattedTokens} Tokens`,
    dayHoursTitle: "Aktivität nach Stunde",
    dayHoursPeak: (hour) => `Meiste Nutzung: ${String(hour).padStart(2, "0")}–${String((hour + 1) % 24).padStart(2, "0")} Uhr`,
    dayHoursNone: "Für diesen Tag liegen keine Stundendaten vor. Lade deine Logs erneut hoch, dann werden sie ergänzt.",
    dayHoursLoading: "Lade Stundendaten …",
    dayHoursError: "Die Stundendaten konnten nicht geladen werden.",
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
    settingsPublicHelp: "Alle angemeldeten Nutzer sehen dich in der Rangliste mit deinen Summen.",
    settingsPrivateHelp: "Nur du siehst deine Zahlen. Du erscheinst nicht in der Rangliste anderer.",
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
    privacySections: [
      { heading: "Verantwortlich und Kontakt", paragraphs: [
        "Verantwortlich für diese Website ist der Betreiber des Projekts „Lord of the Tokens“ (GitHub-Profil: github.com/AndrasMarro). Anfragen zu deinen Daten und Auskunft richtest du über das öffentliche Repository github.com/AndrasMarro/lord-of-the-tokens (Issue) oder über das GitHub-Profil des Betreibers.",
      ] },
      { heading: "Was gespeichert wird", paragraphs: [
        "Bei der Anmeldung mit GitHub speichern wir deine GitHub-ID, deinen GitHub-Benutzernamen und die Adresse deines Profilbilds sowie deine Sichtbarkeits-Einstellung.",
        "Wenn du Nutzungsdaten hochlädst, speichern wir pro Tag, Tool (Claude Code, Codex, Antigravity) und Modell nur drei Zahlen: Eingabe-, Ausgabe- und Cache-Tokens. Zusätzlich speichern wir pro Stunde (Schweizer Zeit) einen Zähler mit Eingabe plus Ausgabe, damit dir die Tagesansicht zeigt, wann ungefähr du ein Tool genutzt hast. Genaue Uhrzeiten werden nicht gespeichert.",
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
        "Wir setzen keine Tracking- oder Werbe-Cookies und laden keine Schriften oder Skripte von Fremdservern. Im lokalen Speicher deines Browsers liegen deine Anmeldesitzung sowie die Einstellungen für Sprache und Design.",
      ] },
      { heading: "Rechtsgrundlage", paragraphs: [
        "Die Verarbeitung erfolgt zur Bereitstellung des Dienstes (Art. 6 Abs. 1 lit. b DSGVO) und auf Grundlage deiner Einwilligung, wenn du Daten hochlädst und dein Profil sichtbar lässt (Art. 6 Abs. 1 lit. a DSGVO). Für Nutzende in der Schweiz gelten die entsprechenden Grundsätze des DSG.",
      ] },
      { heading: "Deine Rechte", paragraphs: [
        "Du hast nach der DSGVO (EU) und dem DSG (Schweiz) das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch und Datenübertragbarkeit. Du kannst dein Konto jederzeit selbst löschen (Klick auf deinen Namen oben rechts, dann „Konto und Daten löschen“ in den Konto-Einstellungen). Dabei werden Profil, Sync-Token und alle Zahlen (auch die Stundenzähler) sofort und endgültig entfernt. Außerdem kannst du dich bei der zuständigen Datenschutz-Aufsichtsbehörde beschweren (in der Schweiz beim EDÖB).",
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
    chartHoverHint: "Click a bar for details",
    chartPointLabel: (date, formattedTokens) => `${date} · ${formattedTokens} tokens`,
    dayHoursTitle: "Activity by hour",
    dayHoursPeak: (hour) => `Busiest: ${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00`,
    dayHoursNone: "There is no hourly data for this day. Upload your logs again to add it.",
    dayHoursLoading: "Loading hourly data …",
    dayHoursError: "The hourly data could not be loaded.",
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
    settingsPublicHelp: "All signed-in users see you on the leaderboard with your totals.",
    settingsPrivateHelp: "Only you see your numbers. You do not appear on other people's leaderboard.",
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
    privacySections: [
      { heading: "Controller and contact", paragraphs: [
        "The controller of this website is the operator of the project “Lord of the Tokens” (GitHub profile: github.com/AndrasMarro). Send requests about your data and access through the public repository github.com/AndrasMarro/lord-of-the-tokens (issue) or the operator’s GitHub profile.",
      ] },
      { heading: "What is stored", paragraphs: [
        "When you sign in with GitHub we store your GitHub ID, your GitHub username, the address of your profile picture and your visibility setting.",
        "When you upload usage data we store, per day, tool (Claude Code, Codex, Antigravity) and model, only three numbers: input, output and cache tokens. In addition we store, per hour (Swiss time), one counter with input plus output, so the day view can show roughly when you used a tool. Exact times are not stored.",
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
        "We use no tracking or advertising cookies and load no fonts or scripts from third-party servers. Your browser’s local storage holds your sign-in session and your language and theme settings.",
      ] },
      { heading: "Legal basis", paragraphs: [
        "Processing is based on providing the service (Art. 6(1)(b) GDPR) and on your consent when you upload data and keep your profile visible (Art. 6(1)(a) GDPR). For users in Switzerland the corresponding principles of the FADP apply.",
      ] },
      { heading: "Your rights", paragraphs: [
        "Under the GDPR (EU) and the FADP (Switzerland) you have the right to access, rectification, erasure, restriction, objection and data portability. You can delete your account yourself at any time (click your name at the top right, then “Delete account and data” in the account settings). This removes your profile, sync token and all counts (including the hourly counters) immediately and permanently. You may also lodge a complaint with your competent data protection authority (in Switzerland, the FDPIC).",
      ] },
    ],
  },
};
