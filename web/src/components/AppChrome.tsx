import { useEffect, useRef } from "react";
import { translations, type Lang } from "../i18n";
import { imprintReady } from "../imprint";
import type { Lord } from "../lords";
import { prefersReducedMotion } from "../motion";
import type { Theme } from "../theme";
import { Avatar } from "./Avatar";
import { LordMarks } from "./LordBadge";

export type Route = "overview" | "leaderboard" | "privacy" | "imprint";

export function BgGrid() {
  const glowRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0;
    let x = window.innerWidth * 0.5;
    let y = 180;
    const onMove = (e: globalThis.PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        glowRef.current?.style.setProperty("--mx", `${x}px`);
        glowRef.current?.style.setProperty("--my", `${y}px`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); if (raf) window.cancelAnimationFrame(raf); };
  }, []);
  return (
    <>
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-grid-glow" ref={glowRef} aria-hidden="true" />
    </>
  );
}

/** Custom minimalist concentric ring / forged token emblem */
function RingEmblem() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.35" strokeOpacity="0.35" />
      <path d="M10 2.75A7.25 7.25 0 0 1 17.25 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10 17.25A7.25 7.25 0 0 1 3.72 13.62" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.72" />
      <circle cx="10" cy="10" r="3" stroke="currentColor" strokeWidth="1.35" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 2.25V4M10 16V17.75M2.25 10H4M16 10H17.75M4.52 4.52L5.76 5.76M14.24 14.24L15.48 15.48M15.48 4.52L14.24 5.76M5.76 14.24L4.52 15.48"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M15.8 12.6A6.4 6.4 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type HeaderProps = {
  lang: Lang;
  theme: Theme;
  route: Route;
  isAuthenticated: boolean;
  displayName: string;
  avatarUrl: string;
  myTitles: Lord[];
  onNavigate: (next: Route) => void;
  onToggleTheme: () => void;
  onChangeLang: (lang: Lang) => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
  onOpenEco: () => void;
  onLogout: () => void;
};

export function AppHeader({
  lang,
  theme,
  route,
  isAuthenticated,
  displayName,
  avatarUrl,
  myTitles,
  onNavigate,
  onToggleTheme,
  onChangeLang,
  onOpenTutorial,
  onOpenSettings,
  onOpenEco,
  onLogout,
}: HeaderProps) {
  const t = translations[lang];
  const brandClicks = useRef<number[]>([]);
  const openEcoRef = useRef(onOpenEco);
  openEcoRef.current = onOpenEco;

  // Shortcut next to the visible button and 5 logo clicks: typing "eco" anywhere outside a text field.
  useEffect(() => {
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || el?.closest("input, textarea, select, [contenteditable]")) return;
      typed = (typed + e.key.toLowerCase()).slice(-3);
      if (typed === "eco") openEcoRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="topbar">
      <a
        href="#/"
        className="brand"
        onClick={(e) => {
          e.preventDefault();
          onNavigate("overview");
          // Shortcut next to the visible button: five quick clicks on the logo.
          const now = Date.now();
          brandClicks.current = [...brandClicks.current.filter((x) => now - x < 2500), now];
          if (brandClicks.current.length >= 5) {
            brandClicks.current = [];
            onOpenEco();
          }
        }}
      >
        <span className="brand-mark">
          <RingEmblem />
        </span>
        <span className="brand-name">Lord of the Tokens</span>
      </a>

      {isAuthenticated && (
        <nav className="topnav" aria-label={t.navAriaLabel}>
          <a
            href="#/"
            className={`nav-link ${route === "overview" ? "nav-link-active" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate("overview");
            }}
          >
            {t.navOverview}
          </a>
          <a
            href="#/leaderboard"
            data-tour="nav-leaderboard"
            className={`nav-link ${route === "leaderboard" ? "nav-link-active" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate("leaderboard");
            }}
          >
            {t.navLeaderboard}
          </a>
        </nav>
      )}

      <div className="topbar-right">
        <button
          type="button"
          className="theme-toggle"
          aria-label={theme === "light" ? t.themeToDarkLabel : t.themeToLightLabel}
          title={theme === "light" ? t.themeToDarkLabel : t.themeToLightLabel}
          onClick={onToggleTheme}
        >
          {theme === "light" ? <MoonIcon /> : <SunIcon />}
        </button>

        <div className="segmented lang-toggle" role="group" aria-label={t.langAriaLabel}>
          {(["de", "en"] as const).map((code) => (
            <button
              key={code}
              className={`seg-btn ${lang === code ? "seg-btn-active" : ""}`}
              onClick={() => onChangeLang(code)}
              aria-pressed={lang === code}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>

        {isAuthenticated && (
          <button type="button" className="btn btn-secondary btn-xs" onClick={onOpenTutorial}>
            {t.tutorial.open}
          </button>
        )}

        {isAuthenticated && (
          <div className="user-pill">
            <button
              type="button"
              className="user-pill-btn"
              data-tour="account"
              aria-label={t.settingsOpen}
              title={t.settingsOpen}
              onClick={onOpenSettings}
            >
              <Avatar url={avatarUrl} name={displayName} />
              <span className="username">{displayName}</span>
              <LordMarks lords={myTitles} lang={lang} />
            </button>
            <button className="btn-logout" onClick={onLogout}>
              {t.signOut}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export function AppFooter({ lang }: { lang: Lang }) {
  const t = translations[lang];
  return (
    <footer className="footer">
      <span>{t.footerPrivacyNote}</span>
      <nav className="footer-links" aria-label={t.privacyNavAriaLabel}>
        <a href="#/privacy">{t.privacyLink}</a>
        {imprintReady() && <a href="#/imprint">{t.imprint.link}</a>}
        <a href="https://eur-lex.europa.eu/eli/reg/2016/679/oj" target="_blank" rel="noreferrer">
          {t.gdprLabel}
        </a>
        <a href="https://www.fedlex.admin.ch/eli/cc/2022/491/de" target="_blank" rel="noreferrer">
          {t.fadpLabel}
        </a>
      </nav>
    </footer>
  );
}
