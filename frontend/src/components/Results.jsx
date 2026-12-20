import { useState } from "react";
import * as api from "../api";
import { useLanguage } from "../i18n/useLanguage";
import { useCountUp } from "../motion/useMotion";
import CopyButton from "./CopyButton";
import DocumentView from "./DocumentView";
import {
  AlertIcon,
  BulbIcon,
  ChatIcon,
  DownloadIcon,
  PrintIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
} from "./Icons";

const LEVELS = ["High", "Medium", "Low"];

function summarize(breakdown, t) {
  if (breakdown.High > 0) {
    return t("results.summaryHigh", { count: breakdown.High });
  }
  if (breakdown.Medium > 0) {
    return t("results.summaryMedium", { count: breakdown.Medium });
  }
  return t("results.summaryLow");
}

// Show the clause with the phrase that triggered the finding highlighted.
function Highlighted({ text, phrase }) {
  if (!phrase) return text;
  const index = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (index === -1) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + phrase.length)}</mark>
      {text.slice(index + phrase.length)}
    </>
  );
}

function downloadJson(result) {
  const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const base = result.filename.replace(/\.[^.]+$/, "") || "document";
  link.href = url;
  link.download = `${base}-lexguard-report.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function ClauseCard({ item, aiEnabled }) {
  const { t, language } = useLanguage();
  const [rewrite, setRewrite] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const level = item.risk_level.toLowerCase();

  const askAi = async () => {
    setBusy(true);
    setError("");
    try {
      setRewrite(await api.aiRewrite(item.clause, language));
    } catch (err) {
      setError(err.code || "errors.generic");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={`clause-card ${level}`}>
      <div className="clause-header">
        <span className="category">{t(`category.${item.category}`)}</span>
        <span className={`risk ${level}`}>{t("levelRisk", { level: t(`level.${item.risk_level}`) })}</span>
      </div>

      <p className="clause-text">
        “<Highlighted text={item.clause} phrase={item.trigger} />”
      </p>

      <div className="reason">
        <strong>
          <AlertIcon width={16} height={16} /> {t("results.why")}
        </strong>
        <p>
          {t(`reason.${item.risk_level}`, { phrase: item.trigger })}
        </p>
      </div>
      <div className="recommendation-box">
        <strong>
          <BulbIcon width={16} height={16} /> {t("results.recommendation")}
        </strong>
        <p>{t(`advice.${item.risk_level}`)}</p>
      </div>

      {item.suggestion && (
        <div className="suggestion-box">
          <div className="suggestion-head">
            <strong>{t("results.saferWording")}</strong>
            <CopyButton text={item.suggestion} />
          </div>
          <p>{item.suggestion}</p>
        </div>
      )}

      {aiEnabled && item.risk_score > 0 && !rewrite && (
        <button className="mini-button ai no-print" onClick={askAi} disabled={busy}>
          <SparkIcon width={14} height={14} /> {busy ? t("common.working") : t("results.aiRewrite")}
        </button>
      )}
      {error && (
        <div className="error-message small" role="alert">
          {t(error)}
        </div>
      )}
      {rewrite && (
        <div className="suggestion-box ai">
          <div className="suggestion-head">
            <strong>
              <SparkIcon width={14} height={14} /> {t("results.aiRewriteTitle")}
            </strong>
            <CopyButton text={rewrite.rewrite} />
          </div>
          <p>{rewrite.rewrite}</p>
          {rewrite.explanation && <small>{rewrite.explanation}</small>}
        </div>
      )}
    </article>
  );
}

function AiReview({ result }) {
  const { t, language } = useLanguage();
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      setReview(
        await api.aiReview(result.document_text, language, result.analysis.document_type)
      );
    } catch (err) {
      setError(err.code || "errors.generic");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ai-review">
      <div className="ai-review-head">
        <div>
          <h3>
            <SparkIcon width={18} height={18} /> {t("ai.reviewTitle")}
          </h3>
          <p>{t("ai.reviewIntro")}</p>
        </div>
        {!review && (
          <button className="button primary small no-print" onClick={run} disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" aria-hidden="true" /> {t("ai.reviewing")}
              </>
            ) : (
              t("ai.reviewButton")
            )}
          </button>
        )}
      </div>
      {error && (
        <div className="error-message" role="alert">
          {t(error)}
        </div>
      )}
      {review && (
        <>
          {review.summary && <p className="ai-summary">{review.summary}</p>}
          {review.findings.length === 0 && <div className="empty-state">{t("ai.noFindings")}</div>}
          {review.findings.map((finding, index) => (
            <article className={`ai-finding ${finding.risk_level.toLowerCase()}`} key={index}>
              <div className="clause-header">
                <span className="category">{t(`category.${finding.category}`)}</span>
                <span className={`risk ${finding.risk_level.toLowerCase()}`}>
                  {t("levelRisk", { level: t(`level.${finding.risk_level}`) })}
                </span>
              </div>
              <p className="clause-text">“{finding.clause}”</p>
              {finding.explanation && <p className="ai-explanation">{finding.explanation}</p>}
              {finding.suggestion && (
                <div className="suggestion-box ai">
                  <div className="suggestion-head">
                    <strong>{t("results.saferWording")}</strong>
                    <CopyButton text={finding.suggestion} />
                  </div>
                  <p>{finding.suggestion}</p>
                </div>
              )}
            </article>
          ))}
          <p className="report-disclaimer">{t("ai.disclaimer")}</p>
        </>
      )}
    </section>
  );
}

export default function Results({ result, onReset, config, onAsk }) {
  const { t, locale } = useLanguage();
  const [filter, setFilter] = useState("All");
  const [view, setView] = useState("clauses");
  const { analysis } = result;
  const items = analysis.analysis_results;
  const shownScore = useCountUp(analysis.overall_risk_score);

  const breakdown = items.reduce(
    (counts, item) => {
      counts[item.risk_level] = (counts[item.risk_level] || 0) + 1;
      return counts;
    },
    { High: 0, Medium: 0, Low: 0 }
  );

  const visible = filter === "All" ? items : items.filter((item) => item.risk_level === filter);
  const level = analysis.overall_risk_level.toLowerCase();
  const levelName = (name) => t(`level.${name}`);
  const analyzedAt = result.saved_at ? new Date(result.saved_at * 1000) : new Date();
  const docType = analysis.document_type || "general";
  const meta = [
    result.filename,
    t("results.characters", { count: result.text_length.toLocaleString(locale) }),
    analysis.language && t("results.documentLanguage", { language: t(`languageName.${analysis.language}`) }),
    t("results.analyzedAt", { date: analyzedAt.toLocaleString(locale) }),
  ].filter(Boolean);

  return (
    <section className="results" id="results">
      <div className="results-head">
        <div>
          <h2>{t("results.title")}</h2>
          <p className="results-file">{meta.join(" · ")}</p>
          <p className="doc-type-chip">
            {t("results.documentType", { type: t(`docType.${docType}`) })}
            {result.report_id && <span className="saved-chip">{t("results.saved")}</span>}
          </p>
        </div>
        <div className="results-actions no-print">
          {config.ai_enabled && (
            <button className="button ghost small" onClick={onAsk}>
              <ChatIcon width={16} height={16} /> {t("results.ask")}
            </button>
          )}
          <button className="button ghost small" onClick={() => window.print()}>
            <PrintIcon width={16} height={16} /> {t("results.print")}
          </button>
          <button className="button ghost small" onClick={() => downloadJson(result)}>
            <DownloadIcon width={16} height={16} /> {t("results.download")}
          </button>
          <button className="button primary small" onClick={onReset}>
            <RefreshIcon width={16} height={16} /> {t("results.another")}
          </button>
        </div>
      </div>

      <div className={`document-summary ${level}`}>
        <div className="summary-icon">
          <ShieldIcon width={26} height={26} />
        </div>
        <div>
          <h3>{t("results.summaryTitle")}</h3>
          <p>{summarize(breakdown, t)}</p>
        </div>
      </div>

      <div className="summary-grid">
        <div className="summary-card score-card">
          <div
            className={`score-ring ${level}`}
            style={{ "--score": analysis.overall_risk_score }}
            role="img"
            aria-label={t("results.scoreLabel", { score: analysis.overall_risk_score })}
          >
            <strong aria-hidden="true">{shownScore}</strong>
            <small aria-hidden="true">/100</small>
          </div>
          <span>{t("results.overallScore")}</span>
        </div>

        <div className="summary-card">
          <span>{t("results.riskLevel")}</span>
          <strong className={`level-text ${level}`}>{levelName(analysis.overall_risk_level)}</strong>
        </div>

        <div className="summary-card">
          <span>{t("results.clauses")}</span>
          <strong>{analysis.clauses_analyzed}</strong>
        </div>
      </div>

      <div className="risk-breakdown">
        <h3>{t("results.distribution")}</h3>
        <div className="breakdown-cards">
          {LEVELS.map((name) => (
            <div className={`breakdown-item ${name.toLowerCase()}`} key={name}>
              <span>
                <i className="dot" /> {t("levelRisk", { level: levelName(name) })}
              </span>
              <strong>{breakdown[name]}</strong>
            </div>
          ))}
        </div>
        {items.length > 0 && (
          <div className="distribution-bar" aria-hidden="true">
            {LEVELS.map((name) =>
              breakdown[name] ? (
                <span
                  key={name}
                  className={name.toLowerCase()}
                  style={{ flexGrow: breakdown[name] }}
                />
              ) : null
            )}
          </div>
        )}
      </div>

      {config.ai_enabled && result.document_text && (
        <AiReview key={`${result.filename}-${result.text_length}`} result={result} />
      )}

      <div className="clauses-section">
        <div className="clauses-head">
          <h3>{t("results.detected")}</h3>
          <div className="view-switch no-print" role="tablist" aria-label={t("results.viewLabel")}>
            <button
              role="tab"
              aria-selected={view === "clauses"}
              className={view === "clauses" ? "active" : ""}
              onClick={() => setView("clauses")}
            >
              {t("results.viewClauses")}
            </button>
            <button
              role="tab"
              aria-selected={view === "document"}
              className={view === "document" ? "active" : ""}
              onClick={() => setView("document")}
            >
              {t("results.viewDocument")}
            </button>
          </div>
        </div>

        {view === "document" ? (
          <DocumentView text={result.document_text} items={items} />
        ) : (
          <>
            <div className="filters no-print" role="group" aria-label={t("results.filterLabel")}>
              {["All", ...LEVELS].map((name) => (
                <button
                  key={name}
                  className={filter === name ? "active" : ""}
                  onClick={() => setFilter(name)}
                  aria-pressed={filter === name}
                >
                  {name === "All" ? t("results.all") : levelName(name)}
                  <span>{name === "All" ? items.length : breakdown[name]}</span>
                </button>
              ))}
            </div>

            {items.length === 0 && <div className="empty-state">{t("results.emptyAll")}</div>}
            {items.length > 0 && visible.length === 0 && (
              <div className="empty-state">
                {t("results.emptyFilter", { level: levelName(filter).toLowerCase() })}
              </div>
            )}

            {visible.map((item, index) => (
              <ClauseCard key={`${index}-${item.clause}`} item={item} aiEnabled={config.ai_enabled} />
            ))}
          </>
        )}
      </div>

      <p className="report-disclaimer">{t("results.disclaimer")}</p>
    </section>
  );
}
