import { translations, type Lang } from "../i18n";
import { IMPRINT } from "../imprint";
import "./PrivacyPage.css";

/** Name, address and e-mail of the operator, only the filled-in lines. */
export function ContactBlock({ lang }: { lang: Lang }) {
  const t = translations[lang].imprint;
  const address = [IMPRINT.street, IMPRINT.city, IMPRINT.country].map((s) => s.trim()).filter(Boolean);
  return (
    <p className="imprint-contact">
      <strong>{IMPRINT.name}</strong>
      {address.map((line) => (
        <span key={line}>
          <br />
          {line}
        </span>
      ))}
      <br />
      {t.emailLabel}: <a href={`mailto:${IMPRINT.email}`}>{IMPRINT.email}</a>
    </p>
  );
}

export function ImprintPage({ lang }: { lang: Lang }) {
  const t = translations[lang].imprint;
  return (
    <section className="card privacy-page">
      <a href="#/" className="privacy-back">
        ← {t.back}
      </a>
      <h1>{t.title}</h1>
      <div className="privacy-section">
        <h2>{t.contactHeading}</h2>
        <ContactBlock lang={lang} />
      </div>
      {t.sections.map((s) => (
        <div key={s.heading} className="privacy-section">
          <h2>{s.heading}</h2>
          {s.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      ))}
      <p className="privacy-laws">
        <a href="https://github.com/AndrasMarro/lord-of-the-tokens/blob/main/LICENSE" target="_blank" rel="noreferrer">
          {t.licenseLink}
        </a>
        {" · "}
        <a href="#/privacy">{t.privacyLink}</a>
      </p>
    </section>
  );
}
