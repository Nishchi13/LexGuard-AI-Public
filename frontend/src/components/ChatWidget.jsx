import { useEffect, useRef, useState } from "react";
import * as api from "../api";
import { useLanguage } from "../i18n/useLanguage";
import { ChatIcon, CloseIcon, SendIcon } from "./Icons";

export default function ChatWidget({ open, setOpen, aiEnabled, document }) {
  const { t, language } = useLanguage();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [useDocument, setUseDocument] = useState(true);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const documentText = document?.document_text;
  const withDocument = Boolean(documentText && useDocument);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || busy) return;
    const next = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const data = await api.aiChat(next, language, withDocument ? documentText : null);
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError(err.code || "errors.generic");
    } finally {
      setBusy(false);
    }
  };

  const suggestions = withDocument ? t("chat.documentSuggestions") : t("chat.generalSuggestions");

  return (
    <>
      {!open && (
        <button className="chat-launcher no-print" onClick={() => setOpen(true)} aria-label={t("chat.open")}>
          <ChatIcon width={22} height={22} />
          <span>{t("chat.launcher")}</span>
        </button>
      )}
      {open && (
        <div className="chat-panel no-print" role="dialog" aria-label={t("chat.title")}>
          <div className="chat-head">
            <div>
              <strong>{t("chat.title")}</strong>
              <small>{withDocument ? t("chat.aboutDocument", { name: document.filename }) : t("chat.general")}</small>
            </div>
            <button className="icon-button light" onClick={() => setOpen(false)} aria-label={t("common.close")}>
              <CloseIcon width={18} height={18} />
            </button>
          </div>

          {!aiEnabled ? (
            <div className="chat-body">
              <p className="chat-note">{t("chat.notConfigured")}</p>
            </div>
          ) : (
            <>
              {documentText && (
                <label className="chat-toggle">
                  <input
                    type="checkbox"
                    checked={useDocument}
                    onChange={(e) => setUseDocument(e.target.checked)}
                  />
                  {t("chat.useDocument")}
                </label>
              )}
              <div className="chat-body" ref={listRef}>
                {messages.length === 0 && (
                  <div className="chat-welcome">
                    <p>{withDocument ? t("chat.welcomeDocument") : t("chat.welcome")}</p>
                    <div className="chat-suggestions">
                      {suggestions.map((s) => (
                        <button key={s} onClick={() => send(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`chat-message ${m.role}`}>
                    {m.content}
                  </div>
                ))}
                {busy && (
                  <div className="chat-message assistant typing" aria-label={t("common.working")}>
                    <span />
                    <span />
                    <span />
                  </div>
                )}
                {error && (
                  <div className="error-message small" role="alert">
                    {t(error)}
                  </div>
                )}
              </div>
              <form
                className="chat-input"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(input);
                    }
                  }}
                  placeholder={t("chat.placeholder")}
                  maxLength={2000}
                />
                <button type="submit" disabled={busy || !input.trim()} aria-label={t("chat.send")}>
                  <SendIcon width={18} height={18} />
                </button>
              </form>
              <p className="chat-disclaimer">{t("chat.disclaimer")}</p>
            </>
          )}
        </div>
      )}
    </>
  );
}
