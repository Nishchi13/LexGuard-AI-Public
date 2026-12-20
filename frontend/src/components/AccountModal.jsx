import { useState } from "react";
import * as api from "../api";
import { useLanguage } from "../i18n/useLanguage";
import Modal from "./Modal";

export default function AccountModal({ onClose, onSignedIn }) {
  const { t } = useLanguage();
  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data =
        mode === "signin" ? await api.login(email, password) : await api.register(name, email, password);
      onSignedIn(data);
    } catch (err) {
      setError(err.code || "errors.generic");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={mode === "signin" ? t("account.signInTitle") : t("account.createTitle")} onClose={onClose}>
      <p className="modal-intro">{t("account.intro")}</p>
      <div className="tabs" role="tablist">
        <button
          role="tab"
          aria-selected={mode === "signin"}
          className={mode === "signin" ? "active" : ""}
          onClick={() => setMode("signin")}
        >
          {t("account.signIn")}
        </button>
        <button
          role="tab"
          aria-selected={mode === "register"}
          className={mode === "register" ? "active" : ""}
          onClick={() => setMode("register")}
        >
          {t("account.create")}
        </button>
      </div>
      <form className="form" onSubmit={submit}>
        {mode === "register" && (
          <label>
            {t("account.name")}
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
        )}
        <label>
          {t("account.email")}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <label>
          {t("account.password")}
          <input
            type="password"
            required
            minLength={mode === "register" ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
          />
          {mode === "register" && <small>{t("account.passwordHint")}</small>}
        </label>
        {error && (
          <div className="error-message" role="alert">
            {t(error)}
          </div>
        )}
        <button className="analyze-button" disabled={busy}>
          {mode === "signin" ? t("account.signIn") : t("account.create")}
        </button>
      </form>
    </Modal>
  );
}
