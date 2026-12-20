import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n/useLanguage";
import { LANGUAGES } from "../i18n/translations";
import { setPageScrollLocked } from "../motion/smoothScroll";
import { useScrolled } from "../motion/useMotion";
import { GlobeIcon, LogoMark, UserIcon } from "./Icons";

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

function LanguagePicker({ id }) {
  const { language, setLanguage, t } = useLanguage();
  return (
    <label className="language-picker" htmlFor={id}>
      <GlobeIcon width={16} height={16} />
      <span className="visually-hidden">{t("nav.language")}</span>
      <select id={id} value={language} onChange={(e) => setLanguage(e.target.value)}>
        {Object.entries(LANGUAGES).map(([code, { nativeName }]) => (
          <option key={code} value={code} lang={code}>
            {nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}

const LINKS = [
  ["#how-it-works", "nav.howItWorks"],
  ["#compare", "nav.compare"],
  ["#faq", "nav.faq"],
];

export default function Navbar({ user, accountsEnabled, onSignIn, onSignOut, onHistory }) {
  const { t } = useLanguage();
  const scrolled = useScrolled(20);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("menu-open", menuOpen);
    setPageScrollLocked(menuOpen);
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const account =
    accountsEnabled &&
    (user ? (
      <AccountMenu user={user} onSignOut={onSignOut} onHistory={onHistory} />
    ) : (
      <button className="account-button" onClick={onSignIn}>
        <UserIcon width={16} height={16} />
        <span className="account-name">{t("account.signIn")}</span>
      </button>
    ));

  return (
    <>
      <header className={`navbar${scrolled ? " scrolled" : ""}`}>
        <div className="wrap nav-inner">
          <nav className="nav-l" aria-label={t("nav.main")}>
            {LINKS.map(([href, key]) => (
              <a key={href} href={href} className="pill">
                {t(key)}
              </a>
            ))}
          </nav>
          <a className="logo" href="#top" aria-label={t("nav.home")}>
            <LogoMark className="logo-mark" />
            <span className="logo-word">LexGuard</span>
          </a>
          <div className="nav-r">
            <LanguagePicker id="language-desktop" />
            {account}
            <a className="btn-dark nav-cta" href="#analyze">
              {t("nav.analyze")}
            </a>
            <button
              className="burger"
              aria-label={t("nav.menu")}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <i />
              <i />
            </button>
          </div>
        </div>
      </header>
      <div className="mmenu" id="mobile-menu" aria-hidden={!menuOpen} inert={!menuOpen}>
        {[...LINKS, ["#what-we-check", "nav.whatWeCheck"], ["#analyze", "nav.analyze"]].map(([href, key]) => (
          <a
            key={href}
            href={href}
            onClick={() => {
              // Resume scrolling right away so the link can glide to its section.
              setPageScrollLocked(false);
              setMenuOpen(false);
            }}
          >
            {t(key)}
          </a>
        ))}
        <LanguagePicker id="language-mobile" />
      </div>
    </>
  );
}
