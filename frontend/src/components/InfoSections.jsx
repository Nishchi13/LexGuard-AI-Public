import { useLanguage } from "../i18n/useLanguage";
import { FileIcon, SearchIcon, ShieldIcon } from "./Icons";

const STEP_ICONS = [FileIcon, SearchIcon, ShieldIcon];
const CATEGORIES = ["Termination", "Payment", "Confidentiality", "Liability"];
const LEVELS = ["High", "Medium", "Low"];
const DOC_TYPES = ["rent", "employment", "nda", "loan"];

export function HowItWorks() {
  const { t } = useLanguage();

  return (
    <section className="info-section" id="how-it-works">
      <div className="section-label">{t("how.label")}</div>
      <h2>{t("how.title")}</h2>
      <div className="steps">
        {t("how.steps").map(({ title, text }, index) => {
          const Icon = STEP_ICONS[index];
          return (
            <div className="step" key={index}>
              <div className="step-icon">
                <Icon />
              </div>
              <span className="step-number">{t("how.step", { n: index + 1 })}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function WhatWeCheck() {
  const { t } = useLanguage();

  return (
    <section className="info-section" id="what-we-check">
      <div className="section-label">{t("check.label")}</div>
      <h2>{t("check.title")}</h2>
      <div className="check-grid">
        {CATEGORIES.map((name) => (
          <div className="check-card" key={name}>
            <h3>{t(`category.${name}`)}</h3>
            <p>{t(`check.categories.${name}`)}</p>
          </div>
        ))}
      </div>
      <h3 className="types-title">{t("check.typesTitle")}</h3>
      <div className="check-grid types">
        {DOC_TYPES.map((type) => (
          <div className="check-card" key={type}>
            <h3>{t(`docType.${type}`)}</h3>
            <p>{t(`check.types.${type}`)}</p>
          </div>
        ))}
      </div>
      <div className="levels">
        {LEVELS.map((name) => (
          <div className={`level ${name.toLowerCase()}`} key={name}>
            <span className={`risk ${name.toLowerCase()}`}>{t(`level.${name}`)}</span>
            <p>{t(`check.levels.${name}`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Faq() {
  const { t } = useLanguage();

  return (
    <section className="info-section" id="faq">
      <div className="section-label">{t("faq.label")}</div>
      <h2>{t("faq.title")}</h2>
      <div className="faq">
        {t("faq.items").map(([question, answer], index) => (
          <details key={index}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="footer">
      <div>
        <strong>LexGuard AI</strong> · {t("footer.tagline")}
      </div>
      <p>{t("footer.disclaimer")}</p>
      <p>© {new Date().getFullYear()} LexGuard AI</p>
    </footer>
  );
}
