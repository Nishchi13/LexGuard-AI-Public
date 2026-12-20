import { useEffect, useState } from "react";
import * as api from "../api";
import { useLanguage } from "../i18n/useLanguage";
import { TrashIcon } from "./Icons";
import Modal from "./Modal";

export default function History({ onClose, onOpen }) {
  const { t, locale } = useLanguage();
  const [reports, setReports] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listReports()
      .then((data) => setReports(data.reports))
      .catch((err) => setError(err.code || "errors.generic"));
  }, []);

  const open = async (id) => {
    try {
      onOpen(await api.getReport(id));
    } catch (err) {
      setError(err.code || "errors.generic");
    }
  };

  const remove = async (id) => {
    try {
      await api.deleteReport(id);
      setReports((list) => list.filter((r) => r.id !== id));
    } catch (err) {
      setError(err.code || "errors.generic");
    }
  };

  return (
    <Modal title={t("history.title")} onClose={onClose} wide>
      <p className="modal-intro">{t("history.intro")}</p>
      {error && (
        <div className="error-message" role="alert">
          {t(error)}
        </div>
      )}
      {reports === null && !error && <p className="muted">{t("common.loading")}</p>}
      {reports?.length === 0 && <div className="empty-state">{t("history.empty")}</div>}
      {reports?.length > 0 && (
        <ul className="history-list">
          {reports.map((report) => (
            <li key={report.id}>
              <button className="history-open" onClick={() => open(report.id)}>
                <span className={`history-score ${report.risk_level.toLowerCase()}`}>{report.risk_score}</span>
                <span className="history-text">
                  <strong>{report.title}</strong>
                  <small>
                    {new Date(report.created_at * 1000).toLocaleString(locale)} ·{" "}
                    {t(`docType.${report.document_type || "general"}`)} ·{" "}
                    {t("levelRisk", { level: t(`level.${report.risk_level}`) })}
                  </small>
                </span>
              </button>
              <button
                className="icon-button"
                onClick={() => remove(report.id)}
                aria-label={t("history.delete")}
                title={t("history.delete")}
              >
                <TrashIcon width={18} height={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
