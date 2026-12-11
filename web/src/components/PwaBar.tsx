import { translations, type Lang } from "../i18n";
import { usePwa } from "../pwa";
import "../pwa.css";

/** Small notes at the bottom of the screen: a new version is ready, you are offline, the app can be installed. */
export function PwaBar({ lang }: { lang: Lang }) {
  const t = translations[lang].pwa;
  const p = usePwa();
  if (!p.offline && !p.canUpdate && !p.canInstall) return null;
  return (
    <div className="pwa-bar" role="status" aria-live="polite">
      {p.canUpdate && (
        <div className="pwa-note pwa-note-update">
          <span>{t.updateReady}</span>
          <button type="button" className="btn btn-xs" onClick={p.update}>{t.reload}</button>
        </div>
      )}
      {p.offline && <div className="pwa-note">{t.offline}</div>}
      {p.canInstall && (
        <div className="pwa-note">
          <span>{t.installText}</span>
          <button type="button" className="btn btn-xs" onClick={p.install}>{t.install}</button>
          <button type="button" className="pwa-x" onClick={p.dismissInstall} aria-label={t.dismiss}>×</button>
        </div>
      )}
    </div>
  );
}
