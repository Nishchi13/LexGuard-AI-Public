import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n/useLanguage";
import { LANGUAGES } from "../i18n/translations";
import { useScrolled } from "../motion/useMotion";
import { GlobeIcon, ShieldIcon, UserIcon } from "./Icons";

function AccountMenu({ user, onSignOut, onHistory }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="account-menu" ref={ref}>
      <button className="account-button" onClick={() => setOpen(!open)} aria-expanded={open}>
        <UserIcon width={16} height={16} />
        <span className="account-name">{user.name}</span>
      </button>
      {open && (
        <div className="menu">
          <p className="menu-email">{user.email}</p>
          <button
            onClick={() => {
              setOpen(false);
              onHistory();
            }}
          >
            {t("account.history")}
          </button>
          <button
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            {t("account.signOut")}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar({ user, accountsEnabled, onSignIn, onSignOut, onHistory }) {
  const { language, setLanguage, t } = useLanguage();
  const scrolled = useScrolled();

  return (
    <header className={`navbar${scrolled ? " scrolled" : ""}`}>
      <a className="logo" href="#top" aria-label={t("nav.home")}>
        <span className="logo-icon">
          <ShieldIcon width={20} height={20} />
        </span>
        <span>
          LexGuard <strong>AI</strong>
        </span>
      </a>
      <nav className="nav-links" aria-label={t("nav.main")}>
        <a href="#how-it-works">{t("nav.howItWorks")}</a>
        <a href="#compare">{t("nav.compare")}</a>
        <a href="#faq">{t("nav.faq")}</a>
        <label className="language-picker">
          <GlobeIcon width={16} height={16} />
          <span className="visually-hidden">{t("nav.language")}</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            {Object.entries(LANGUAGES).map(([code, { nativeName }]) => (
              <option key={code} value={code} lang={code}>
                {nativeName}
              </option>
            ))}
          </select>
        </label>
        {accountsEnabled &&
          (user ? (
            <AccountMenu user={user} onSignOut={onSignOut} onHistory={onHistory} />
          ) : (
            <button className="account-button" onClick={onSignIn}>
              <UserIcon width={16} height={16} />
              <span className="account-name">{t("account.signIn")}</span>
            </button>
          ))}
        <a className="nav-cta" href="#analyze">
          {t("nav.analyze")}
        </a>
      </nav>
    </header>
  );
}
