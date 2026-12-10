import { useMemo } from "react";
import { ecoEquivalents, ecoOf, CO2_G_PER_KWH, WATER_ML_PER_WH, WH_PER_MTOK, type EcoTier } from "../eco";
import { translations, type Lang } from "../i18n";
import type { DailyRow } from "../series";
import { Modal } from "./Modal";
import { TOOL_LABELS } from "./UsageChart";
import "../eco.css";

type Props = { lang: Lang; open: boolean; rows: DailyRow[]; onClose: () => void };

const TIERS: EcoTier[] = ["small", "medium", "large"];

export function EcoModal({ lang, open, rows, onClose }: Props) {
  const t = translations[lang];
  const e = useMemo(() => ecoOf(rows), [rows]);
  const eq = useMemo(() => ecoEquivalents(e), [e]);
  const num = (n: number, digits = 1) => n.toLocaleString(lang === "de" ? "de-CH" : "en-GB", { maximumFractionDigits: digits });
  const energy = e.wh >= 1000 ? `${num(e.wh / 1000)} kWh` : `${num(e.wh, 0)} Wh`;
  const water = e.waterMl >= 1000 ? `${num(e.waterMl / 1000)} L` : `${num(e.waterMl, 0)} mL`;
  const co2 = e.co2g >= 1000 ? `${num(e.co2g / 1000)} kg` : `${num(e.co2g, 0)} g`;
  const max = e.lines[0]?.wh || 1;

  return (
    <Modal open={open} onClose={onClose} title={t.eco.title} closeLabel={t.modalClose}>
      <p className="muted">{t.eco.lead}</p>
      {e.lines.length === 0 ? (
        <p className="muted">{t.eco.empty}</p>
      ) : (
        <>
          <dl className="day-kpis eco-kpis" aria-label={t.eco.period}>
            <div><dt>{t.eco.energy}</dt><dd>{energy}</dd></div>
            <div><dt>{t.eco.water}</dt><dd>{water}</dd></div>
            <div><dt>{t.eco.co2}</dt><dd>{co2}</dd></div>
          </dl>
          <p className="muted eco-period">{t.eco.period}</p>

          <h3 className="day-h">{t.eco.equalTitle}</h3>
          <ul className="day-list eco-equal">
            <li><span>{t.eco.equalPhone(num(eq.phoneCharges, eq.phoneCharges < 10 ? 1 : 0))}</span></li>
            <li><span>{t.eco.equalLed(num(eq.ledHours, 0))}</span></li>
            <li><span>{t.eco.equalGlass(num(eq.glasses, 0))}</span></li>
            {eq.showers >= 0.5 && <li><span>{t.eco.equalShower(num(eq.showers, eq.showers < 10 ? 1 : 0))}</span></li>}
            <li><span>{t.eco.equalCar(num(eq.carKm, eq.carKm < 10 ? 1 : 0))}</span></li>
          </ul>

          <h3 className="day-h">{t.eco.modelsTitle}</h3>
          <ul className="day-models">
            {e.lines.slice(0, 8).map((l) => (
              <li key={`${l.tool}|${l.model}`}>
                <div className="day-model-top">
                  <span className="day-model-name">{l.model}</span>
                  <span className="day-num">{l.wh >= 1000 ? `${num(l.wh / 1000)} kWh` : `${num(l.wh, 0)} Wh`}</span>
                </div>
                <div className="day-bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(2, (l.wh / max) * 100)}%` }} />
                </div>
                <div className="day-model-sub">
                  {TOOL_LABELS[l.tool] ?? l.tool} · {t.eco.tier[l.tier]}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <details className="eco-how">
        <summary>{t.eco.howTitle}</summary>
        <table className="eco-table">
          <thead>
            <tr><th>{t.eco.colTier}</th><th>{t.eco.colIn}</th><th>{t.eco.colOut}</th><th>{t.eco.colCache}</th></tr>
          </thead>
          <tbody>
            {TIERS.map((k) => (
              <tr key={k}>
                <td>{t.eco.tier[k]}</td>
                <td>{num(WH_PER_MTOK[k].input, 0)}</td>
                <td>{num(WH_PER_MTOK[k].output, 0)}</td>
                <td>{num(WH_PER_MTOK[k].cache, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted eco-unit">{t.eco.unit}</p>
        <ul className="eco-how-list">
          {t.eco.how(WATER_ML_PER_WH, CO2_G_PER_KWH).map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p>
          {t.eco.sources}{" "}
          <a href="https://cloud.google.com/blog/products/infrastructure/measuring-the-environmental-impact-of-ai-inference" target="_blank" rel="noreferrer">Google</a>
          {" · "}
          <a href="https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use" target="_blank" rel="noreferrer">Epoch AI</a>
        </p>
      </details>
      <p className="muted day-note">{t.eco.disclaimer}</p>
    </Modal>
  );
}
