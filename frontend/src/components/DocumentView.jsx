import { useMemo } from "react";
import { useLanguage } from "../i18n/useLanguage";

// Split the full text into plain parts and flagged clauses, in reading order.
function buildParts(text, items) {
  const parts = [];
  let cursor = 0;
  for (const item of items) {
    const index = text.indexOf(item.clause, cursor);
    if (index === -1) continue;
    if (index > cursor) parts.push({ text: text.slice(cursor, index) });
    parts.push({ text: item.clause, item });
    cursor = index + item.clause.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

export default function DocumentView({ text, items }) {
  const { t } = useLanguage();
  const parts = useMemo(() => buildParts(text || "", items), [text, items]);

  if (!text) return <div className="empty-state">{t("results.noDocumentText")}</div>;

  return (
    <div className="document-view">
      <div className="document-legend">
        {["High", "Medium", "Low"].map((level) => (
          <span key={level} className={`legend ${level.toLowerCase()}`}>
            {t("levelRisk", { level: t(`level.${level}`) })}
          </span>
        ))}
      </div>
      <div className="document-text">
        {parts.map((part, index) =>
          part.item ? (
            <mark
              key={index}
              className={`inline-risk ${part.item.risk_level.toLowerCase()}`}
              title={`${t(`category.${part.item.category}`)} · ${t("levelRisk", {
                level: t(`level.${part.item.risk_level}`),
              })}`}
            >
              {part.text}
            </mark>
          ) : (
            <span key={index}>{part.text}</span>
          )
        )}
      </div>
    </div>
  );
}
