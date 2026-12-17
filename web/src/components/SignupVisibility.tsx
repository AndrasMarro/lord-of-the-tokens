import { useState } from "react";
import { translations, type Lang } from "../i18n";
import { readSignupChoice, saveSignupChoice } from "../signupVisibility";
import type { Visibility } from "./LeaderboardPage";

/** Who may see the numbers, chosen before signing in. Applied to a new account only (see signupVisibility.ts). */
export function SignupVisibility({ lang }: { lang: Lang }) {
  const [value, setValue] = useState<Visibility>(readSignupChoice);
  const t = translations[lang];
  const label = { public: t.visibilityPublic, connections: t.visibilityConnections, private: t.visibilityPrivate };
  const help = { public: t.settingsPublicHelp, connections: t.settingsConnectionsHelp, private: t.settingsPrivateHelp };
  return (
    <div className="signup-vis">
      <p className="signup-vis-title" id="signup-vis-title">{t.signupVisibilityTitle}</p>
      <div className="segmented" role="radiogroup" aria-labelledby="signup-vis-title">
        {(["public", "connections", "private"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            className={`seg-btn ${value === v ? "seg-btn-active" : ""}`}
            onClick={() => { setValue(v); saveSignupChoice(v); }}
          >
            {label[v]}
          </button>
        ))}
      </div>
      <p className="muted signup-vis-help">{help[value]}</p>
      <p className="muted signup-vis-note">{t.signupVisibilityHelp}</p>
    </div>
  );
}
