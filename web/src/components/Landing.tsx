import type { ReactNode } from "react";
import { translations, type Lang } from "../i18n";
import "../landing.css";
import type { Visibility } from "./LeaderboardPage";
import { SignupVisibility } from "./SignupVisibility";

const img = (name: string) => `${import.meta.env.BASE_URL}img/${name}`;

/** Light and dark variant; the stylesheet shows the one matching the app theme. */
function Shot({ base, alt }: { base: string; alt: string }) {
  return (
    <>
      <img className="shot shot-light" src={img(`${base}-light.jpg`)} alt={alt} width={1280} height={780} loading="lazy" />
      <img className="shot shot-dark" src={img(`${base}-dark.jpg`)} alt="" aria-hidden="true" width={1280} height={780} loading="lazy" />
    </>
  );
}

type Props = {
  lang: Lang;
  onLogin: () => void;
  /** Who may see the numbers of a new account; chosen here, before the sign-in. */
  visibility: Visibility;
  onChangeVisibility: (v: Visibility) => void;
  /** Shown right under the hero: the local mode. */
  local?: ReactNode;
};

/** What signed-out visitors see: pitch, how it works, screenshots, privacy promise. */
export function Landing({ lang, onLogin, visibility, onChangeVisibility, local }: Props) {
  const t = translations[lang];
  const L = t.landing;
  return (
    <>
      <section className="card hero hero-landing">
        <img className="hero-logo" src={img("logo.svg")} alt="" width={168} height={168} />
        <div className="hero-body">
          <p className="hero-brand">Lord of the Tokens</p>
          <div className="hero-pills">
            <span className="hero-pill">Claude Code</span>
            <span className="hero-pill">Antigravity</span>
            <span className="hero-pill">Codex</span>
            <span className="hero-pill">Grok</span>
            <span className="hero-pill">Perplexity (CSV)</span>
          </div>
          <h1>{t.heroTitle}</h1>
          <p className="hero-tagline">{L.tagline}</p>
          <p className="muted hero-copy">{t.heroCopy}</p>
          <SignupVisibility lang={lang} value={visibility} onChange={onChangeVisibility} />
          <div className="hero-actions">
            <button className="btn btn-primary btn-lg" onClick={onLogin}>
              {t.signInWithGitHub}
            </button>
          </div>
          <ul className="hero-badges">
            {L.badges.map((b) => <li key={b}>{b}</li>)}
          </ul>
        </div>
      </section>

      {local}

      <section className="landing-grid" aria-label={t.heroTitle}>
        {L.features.map((f) => (
          <article key={f.title} className="card landing-feature">
            <h2>{f.title}</h2>
            <p className="muted">{f.text}</p>
          </article>
        ))}
      </section>

      <section className="card landing-section">
        <h2>{L.stepsTitle}</h2>
        <ol className="landing-steps">
          {L.steps.map((s) => (
            <li key={s.title}>
              <h3>{s.title}</h3>
              <p className="muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card landing-section">
        <h2>{L.shotsTitle}</h2>
        <div className="landing-shots">
          <figure className="landing-shot landing-shot-wide">
            <Shot base="dashboard" alt={L.shotDashAlt} />
          </figure>
          <figure className="landing-shot landing-shot-wide">
            <Shot base="leaderboard" alt={L.shotBoardAlt} />
          </figure>
          <figure className="landing-shot">
            <img className="shot" src={img("day-detail.jpg")} alt={L.shotDayAlt} width={1280} height={780} loading="lazy" />
          </figure>
          <figure className="landing-shot">
            <img className="shot" src={img("profile.jpg")} alt={L.shotProfileAlt} width={1280} height={780} loading="lazy" />
          </figure>
        </div>
      </section>

      <section className="card landing-section">
        <h2>{L.privacyTitle}</h2>
        <ul className="landing-privacy">
          {L.privacyPoints.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <a href="#/privacy">{L.privacyLink}</a>
      </section>

      <section className="card landing-cta">
        <img src={img("logo.svg")} alt="" width={72} height={72} />
        <h2>{L.ctaTitle}</h2>
        <p className="muted">{L.ctaText}</p>
        <button className="btn btn-primary btn-lg" onClick={onLogin}>
          {t.signInWithGitHub}
        </button>
      </section>
    </>
  );
}
