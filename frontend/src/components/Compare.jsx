import { useState } from "react";
import * as api from "../api";
import { DOCUMENT_TYPES } from "../config";
import { useLanguage } from "../i18n/useLanguage";
import SplitText from "../motion/SplitText";
import { CompareIcon } from "./Icons";

function VersionInput({ label, value, onChange, accept }) {
  const { t } = useLanguage();
  const [mode, setMode] = useState("text");

  return (
    <div className="version-input">
      <div className="version-head">
        <h3>{label}</h3>
        <div className="mini-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={mode === "text"}
            className={mode === "text" ? "active" : ""}
            onClick={() => {
              setMode("text");
              onChange({ text: "" });
            }}
          >
            {t("analyzer.tabText")}
          </button>
          <button
            role="tab"
            aria-selected={mode === "file"}
            className={mode === "file" ? "active" : ""}
            onClick={() => {
              setMode("file");
              onChange({ file: null });
            }}
          >
            {t("analyzer.tabFile")}
          </button>
        </div>
      </div>
      {mode === "text" ? (
        <textarea
          className="text-input"
          rows={8}
          value={value.text || ""}
          onChange={(e) => onChange({ text: e.target.value })}
          placeholder={t("compare.placeholder")}
        />
      ) : (
        <label className="file-pick">
          <input type="file" accept={accept} onChange={(e) => onChange({ file: e.target.files[0] || null })} />
          <span>{value.file ? value.file.name : t("compare.chooseFile")}</span>
        </label>
      )}
    </div>
  );
}

function RiskList({ title, items, tone }) {
  const { t } = useLanguage();
  if (!items.length) return null;
  return (
    <div className={`risk-list ${tone}`}>
      <h4>{title}</h4>
      <ul>
        {items.map((item, index) => (
          <li key={index}>
            <span className={`risk ${item.risk_level.toLowerCase()}`}>
              {t("levelRisk", { level: t(`level.${item.risk_level}`) })}
            </span>
            <span>{item.clause}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Compare({ config }) {
  const { t, language } = useLanguage();
  const [before, setBefore] = useState({ text: "" });
  const [after, setAfter] = useState({ text: "" });
  const [docType, setDocType] = useState("auto");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const accept = config.ocr_enabled
    ? ".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp,.tif,.tiff,.bmp"
    : ".pdf,.docx,.txt";

  const filled = (version) => Boolean(version.file || (version.text && version.text.trim().length >= 30));

  const run = async () => {
    if (!filled(before) || !filled(after)) {
      setError("errors.missing_version");
      return;
    }
    setBusy(true);
    setError("");
    try {
      setResult(await api.compareVersions(before, after, docType === "auto" ? null : docType));
    } catch (err) {
      setError(err.code || "errors.generic");
    } finally {
      setBusy(false);
    }
  };

  const comparison = result?.comparison;

  return (
    <section className="info-section compare" id="compare">
      <div className="sec-head">
        <span className="eyebrow rv">{t("compare.label")}</span>
        <SplitText key={language} as="h2" className="h2" lines={t("compare.title")} />
        <p className="lead rv" style={{ "--d": 3 }}>
          {t("compare.intro")}
        </p>
      </div>

      <div className="compare-card">
        <div className="compare-inputs">
          <VersionInput label={t("compare.before")} value={before} onChange={setBefore} accept={accept} />
          <VersionInput label={t("compare.after")} value={after} onChange={setAfter} accept={accept} />
        </div>
        <label className="doc-type">
          <span>{t("analyzer.docType")}</span>
          <select value={docType} onChange={(e) => setDocType(e.target.value)}>
            {DOCUMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === "auto" ? t("analyzer.autoDetect") : t(`docType.${type}`)}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <div className="error-message" role="alert">
            {t(error)}
          </div>
        )}
        <button className="analyze-button" onClick={run} disabled={busy}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" /> {t("compare.comparing")}
            </>
          ) : (
            <>
              <CompareIcon width={18} height={18} /> {t("compare.button")}
            </>
          )}
        </button>

        {comparison && (
          <div className="compare-result">
            <div className={`compare-scores ${comparison.direction}`}>
              <div>
                <span>{t("compare.before")}</span>
                <strong className={`level-text ${comparison.level_before.toLowerCase()}`}>
                  {comparison.score_before}
                </strong>
              </div>
              <div className="compare-arrow" aria-hidden="true">
                →
              </div>
              <div>
                <span>{t("compare.after")}</span>
                <strong className={`level-text ${comparison.level_after.toLowerCase()}`}>
                  {comparison.score_after}
                </strong>
              </div>
              <p>{t(`compare.direction.${comparison.direction}`)}</p>
            </div>

            <RiskList title={t("compare.newRisks")} items={comparison.new_risks} tone="worse" />
            <RiskList title={t("compare.resolvedRisks")} items={comparison.resolved_risks} tone="better" />

            <h4 className="changes-title">
              {t("compare.changes", { count: comparison.changes.length })}
            </h4>
            {comparison.changes.length === 0 && <div className="empty-state">{t("compare.identical")}</div>}
            <ul className="change-list">
              {comparison.changes.map((change, index) => (
                <li key={index} className={change.type}>
                  <span className="change-tag">{t(`compare.type.${change.type}`)}</span>
                  {change.before && <del>{change.before}</del>}
                  {change.after && <ins>{change.after}</ins>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
