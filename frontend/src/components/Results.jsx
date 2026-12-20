import { useState } from "react";
import { AlertIcon, BulbIcon, DownloadIcon, PrintIcon, RefreshIcon, ShieldIcon } from "./Icons";

const LEVELS = ["High", "Medium", "Low"];

function summarize(breakdown) {
  if (breakdown.High > 0) {
    return `This document contains ${breakdown.High} high-risk clause${
      breakdown.High > 1 ? "s" : ""
    } that require immediate attention before proceeding.`;
  }
  if (breakdown.Medium > 0) {
    return `This document is generally low risk, but ${breakdown.Medium} medium-risk clause${
      breakdown.Medium > 1 ? "s require" : " requires"
    } additional review before making a decision.`;
  }
  return "This document appears to contain only low-risk clauses based on the current analysis.";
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

export default function Results({ result, onReset }) {
  const [filter, setFilter] = useState("All");
  const { analysis } = result;
  const items = analysis.analysis_results;

  const breakdown = items.reduce(
    (counts, item) => {
      counts[item.risk_level] = (counts[item.risk_level] || 0) + 1;
      return counts;
    },
    { High: 0, Medium: 0, Low: 0 }
  );

  const visible = filter === "All" ? items : items.filter((item) => item.risk_level === filter);
  const level = analysis.overall_risk_level.toLowerCase();

  return (
    <section className="results" id="results">
      <div className="results-head">
        <div>
          <h2>Analysis Results</h2>
          <p className="results-file">
            {result.filename} · {result.text_length.toLocaleString()} characters · analyzed{" "}
            {new Date().toLocaleString()}
          </p>
        </div>
        <div className="results-actions no-print">
          <button className="button ghost small" onClick={() => window.print()}>
            <PrintIcon width={16} height={16} /> Print / save PDF
          </button>
          <button className="button ghost small" onClick={() => downloadJson(result)}>
            <DownloadIcon width={16} height={16} /> Download JSON
          </button>
          <button className="button primary small" onClick={onReset}>
            <RefreshIcon width={16} height={16} /> Analyze another
          </button>
        </div>
      </div>

      <div className={`document-summary ${level}`}>
        <div className="summary-icon">
          <ShieldIcon width={26} height={26} />
        </div>
        <div>
          <h3>LexGuard AI Document Summary</h3>
          <p>{summarize(breakdown)}</p>
        </div>
      </div>

      <div className="summary-grid">
        <div className="summary-card score-card">
          <div
            className={`score-ring ${level}`}
            style={{ "--score": analysis.overall_risk_score }}
            role="img"
            aria-label={`Overall risk score ${analysis.overall_risk_score} out of 100`}
          >
            <strong>{analysis.overall_risk_score}</strong>
            <small>/100</small>
          </div>
          <span>Overall Risk Score</span>
        </div>

        <div className="summary-card">
          <span>Risk Level</span>
          <strong className={`level-text ${level}`}>{analysis.overall_risk_level}</strong>
        </div>

        <div className="summary-card">
          <span>Clauses Identified</span>
          <strong>{analysis.clauses_analyzed}</strong>
        </div>
      </div>

      <div className="risk-breakdown">
        <h3>Risk Distribution</h3>
        <div className="breakdown-cards">
          {LEVELS.map((name) => (
            <div className={`breakdown-item ${name.toLowerCase()}`} key={name}>
              <span>
                <i className="dot" /> {name} Risk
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

      <div className="clauses-section">
        <div className="clauses-head">
          <h3>Detected Clauses & Risk Insights</h3>
          <div className="filters no-print" role="group" aria-label="Filter by risk">
            {["All", ...LEVELS].map((name) => (
              <button
                key={name}
                className={filter === name ? "active" : ""}
                onClick={() => setFilter(name)}
                aria-pressed={filter === name}
              >
                {name}
                <span>{name === "All" ? items.length : breakdown[name]}</span>
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 && (
          <div className="empty-state">
            LexGuard AI did not find any termination, payment, confidentiality or liability
            clauses, or any known risk phrases, in this document.
          </div>
        )}
        {items.length > 0 && visible.length === 0 && (
          <div className="empty-state">No {filter.toLowerCase()}-risk clauses in this document.</div>
        )}

        {visible.map((item, index) => (
          <article className={`clause-card ${item.risk_level.toLowerCase()}`} key={index}>
            <div className="clause-header">
              <span className="category">{item.category}</span>
              <span className={`risk ${item.risk_level.toLowerCase()}`}>
                {item.risk_level} Risk
              </span>
            </div>

            <p className="clause-text">
              “<Highlighted text={item.clause} phrase={item.trigger} />”
            </p>

            <div className="reason">
              <strong>
                <AlertIcon width={16} height={16} /> Why LexGuard flagged this
              </strong>
              <p>{item.reason}</p>
            </div>
            <div className="recommendation-box">
              <strong>
                <BulbIcon width={16} height={16} /> LexGuard Recommendation
              </strong>
              <p>{item.recommendation}</p>
            </div>
          </article>
        ))}
      </div>

      <p className="report-disclaimer">
        LexGuard AI provides automated, rule-based guidance only. It is not legal advice.
      </p>
    </section>
  );
}
