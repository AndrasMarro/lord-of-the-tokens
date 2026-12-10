import { translations, type Lang } from "../i18n";
import "./PrivacyPage.css";

const LAWS = [
  { href: "https://eur-lex.europa.eu/eli/reg/2016/679/oj", label: "gdprLabel" as const },
  { href: "https://www.fedlex.admin.ch/eli/cc/2022/491/de", label: "fadpLabel" as const },
];

export function PrivacyPage({ lang }: { lang: Lang }) {
  const t = translations[lang];
  return (
    <section className="card privacy-page">
      <a href="#/" className="privacy-back">
        ← {t.privacyBack}
      </a>
      <h1>{t.privacyTitle}</h1>
      <p className="muted">{t.privacyUpdated}</p>
      {t.privacySections.map((s) => (
        <div key={s.heading} className="privacy-section">
          <h2>{s.heading}</h2>
          {s.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      ))}
      <p className="privacy-laws">
        {LAWS.map((l, i) => (
          <span key={l.href}>
            {i > 0 && " · "}
            <a href={l.href} target="_blank" rel="noreferrer">
              {t[l.label]}
            </a>
          </span>
        ))}
      </p>
    </section>
  );
}
