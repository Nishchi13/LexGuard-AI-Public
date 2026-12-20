import { useEffect, useRef } from "react";
import { useLanguage } from "../i18n/useLanguage";
import { LANGUAGES } from "../i18n/translations";
import SplitText from "../motion/SplitText";
import { prefersReducedMotion, useCountUp } from "../motion/useMotion";
import { useInView } from "../motion/useInView";
import { ArrowIcon, CheckIcon, FileIcon, LogoMark, SearchIcon, ShieldIcon, SparkIcon } from "./Icons";

const STEP_ICONS = [FileIcon, SearchIcon, ShieldIcon];
const CATEGORIES = ["Termination", "Payment", "Confidentiality", "Liability"];
const LEVELS = ["High", "Medium", "Low"];
const DOC_TYPES = ["rent", "employment", "nda", "loan"];
const GAUGE_LENGTH = 251.3;
const SAMPLE_SCORE = 58;

function SectionHead({ label, title, lead, id }) {
  const { language } = useLanguage();
  return (
    <div className="sec-head">
      <span className="eyebrow rv">{label}</span>
      <SplitText key={language} as="h2" className="h2" lines={title} id={id} />
      {lead && (
        <p className="lead rv" style={{ "--d": 3 }}>
          {lead}
        </p>
      )}
    </div>
  );
}

function CountUp({ to }) {
  const value = useCountUp(to, 2000);
  return value;
}

function ScoreCard() {
  const { t } = useLanguage();
  const [ref, inView] = useInView();
  return (
    <article className="card c-pad rv" style={{ "--d": 2 }} ref={ref}>
      <div className="gauge">
        <svg viewBox="0 0 200 110" aria-hidden="true">
          <defs>
            <linearGradient id="gauge-fill" x1="0" x2="1">
              <stop offset="0" stopColor="#7fb07a" />
              <stop offset=".55" stopColor="#e9a26a" />
              <stop offset="1" stopColor="#d4612f" />
            </linearGradient>
          </defs>
          <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgba(42,26,18,.08)" strokeWidth="14" strokeLinecap="round" />
          <path
            className="gauge-arc"
            d="M20 100 A80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#gauge-fill)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={GAUGE_LENGTH}
            strokeDashoffset={inView ? GAUGE_LENGTH * (1 - SAMPLE_SCORE / 100) : GAUGE_LENGTH}
          />
        </svg>
        <span className="val">{inView ? <CountUp to={SAMPLE_SCORE} /> : 0}</span>
        <div className="ends">
          <span>0</span>
          <span>100</span>
        </div>
      </div>
      <div className="txt">
        <h4>{t("bento.scoreTitle")}</h4>
        <p>{t("bento.scoreText")}</p>
      </div>
    </article>
  );
}

export function WhatWeCheck() {
  const { t } = useLanguage();

  return (
    <section className="s-bento" id="what-we-check">
      <div className="wrap">
        <div className="bento-shell">
          <img className="media kb" src="/media/sky.jpg" alt="" />
          <SectionHead
            label={t("check.label")}
            title={[t("bento.title1"), { text: t("bento.title2"), className: "lt" }]}
            lead={t("bento.lead")}
          />

          <div className="bento">
            <article className="card c-big rv" style={{ "--d": 1 }}>
              <img src="/media/card.jpg" alt="" />
              <div>
                <h3>
                  {t("bento.bigTitle1")}
                  <br />
                  <span>{t("bento.bigTitle2")}</span>
                </h3>
                <p className="desc">{t("bento.bigText")}</p>
              </div>
              <div>
                <ul className="lang-chips">
                  {Object.entries(LANGUAGES).map(([code, { nativeName }]) => (
                    <li key={code} lang={code}>
                      {nativeName}
                    </li>
                  ))}
                </ul>
                <a className="btn-white" href="#analyze">
                  {t("nav.analyze")}
                </a>
              </div>
            </article>

            <ScoreCard />

            <article className="card c-pad rv" style={{ "--d": 3 }}>
              <ul className="rows">
                {CATEGORIES.map((name, i) => (
                  <li className="row" key={name} style={{ "--i": i }}>
                    <span className="row-ic">{t(`category.${name}`).slice(0, 1)}</span>
                    <span className="row-t">
                      <b>{t(`category.${name}`)}</b>
                      <em>{t(`check.categories.${name}`)}</em>
                    </span>
                    <span className="ok">
                      <CheckIcon width={10} height={10} />
                    </span>
                  </li>
                ))}
              </ul>
              <div className="txt">
                <h4>{t("bento.categoriesTitle")}</h4>
                <p>{t("bento.categoriesText")}</p>
              </div>
            </article>

            <article className="card c-pad rv" style={{ "--d": 4 }}>
              <div className="insight">
                <img src="/media/dusk.jpg" alt="" />
                <ul className="type-chips">
                  {DOC_TYPES.map((type, i) => (
                    <li key={type} style={{ "--i": i }} title={t(`check.types.${type}`)}>
                      <FileIcon width={13} height={13} />
                      {t(`docType.${type}`)}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="txt">
                <h4>{t("check.typesTitle")}</h4>
                <p>{t("bento.typesText")}</p>
              </div>
            </article>

            <article className="card c-pad rv" style={{ "--d": 5 }}>
              <div className="insight ai-vis">
                <div className="mini-bubble user">{t("chat.documentSuggestions.0")}</div>
                <div className="mini-bubble">
                  <SparkIcon width={12} height={12} />
                  <span />
                  <span />
                  <span className="short" />
                </div>
                <div className="chip">
                  <i />
                  {t("bento.aiChip")}
                </div>
              </div>
              <div className="txt">
                <h4>{t("bento.aiTitle")}</h4>
                <p>{t("bento.aiText")}</p>
              </div>
            </article>
          </div>

          <div className="levels">
            {LEVELS.map((name, i) => (
              <div className={`level card rv ${name.toLowerCase()}`} key={name} style={{ "--d": i }}>
                <span className={`risk ${name.toLowerCase()}`}>{t(`levelRisk`, { level: t(`level.${name}`) })}</span>
                <p>{t(`check.levels.${name}`)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// Slowly moves the document picture against the scroll for a sense of depth.
function useParallax(stageRef, imageRef, strength = 12) {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const stage = stageRef.current;
      const image = imageRef.current;
      if (!stage || !image) return;
      const rect = stage.getBoundingClientRect();
      const progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
      image.style.transform = `translate3d(0, ${(-progress * strength).toFixed(2)}%, 0)`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [stageRef, imageRef, strength]);
}

function StepCard({ index, step }) {
  const { t } = useLanguage();
  const Icon = STEP_ICONS[index];
  return (
    <div className="g-card step rv" style={{ "--d": index + 1 }}>
      <div className="step-top">
        <span className="lbl">{t("how.step", { n: index + 1 })}</span>
        <span className="dot-btn">
          <Icon width={12} height={12} />
        </span>
      </div>
      <h5>{step.title}</h5>
      <p>{step.text}</p>
    </div>
  );
}

export function HowItWorks() {
  const { t } = useLanguage();
  const steps = t("how.steps");
  const stageRef = useRef(null);
  const paperRef = useRef(null);
  const [reportRef, reportIn] = useInView();
  const [sheetRef, sheetIn] = useInView(0.3);
  useParallax(stageRef, paperRef);

  return (
    <section className="s-prod" id="how-it-works">
      <div className="wrap">
        <div className="prod-shell">
          <SectionHead label={t("how.label")} title={t("how.title")} lead={t("how.lead")} />
          <div className="stage" ref={stageRef}>
            <div className="col">
              <StepCard index={0} step={steps[0]} />
              <StepCard index={1} step={steps[1]} />
            </div>
            <div className="hand" aria-hidden="true" ref={sheetRef}>
              <div className={`paper-sheet${sheetIn ? " lit" : ""}`} ref={paperRef}>
                <div className="sheet-head">
                  <LogoMark />
                  <span />
                </div>
                {Array.from({ length: 22 }, (_, i) => (
                  <i
                    key={i}
                    className={i === 5 || i === 6 ? "hl high" : i === 12 ? "hl medium" : i === 17 ? "hl low" : ""}
                  />
                ))}
              </div>
            </div>
            <div className="col">
              <StepCard index={2} step={steps[2]} />
              <div className={`g-card report rv${reportIn ? " in" : ""}`} style={{ "--d": 4 }} ref={reportRef}>
                <span className="lbl">{t("results.distribution")}</span>
                <ul>
                  {LEVELS.map((name, i) => (
                    <li key={name}>
                      <span>
                        <span className={`flag-dot ${name.toLowerCase()}`} />
                        {t(`level.${name}`)}
                      </span>
                      <span>{[1, 2, 5][i]}</span>
                    </li>
                  ))}
                </ul>
                <div className="bar">
                  <span>{t("hero.demo.scoreLabel")}</span>
                  <div className="t">
                    <b />
                  </div>
                  <span>{SAMPLE_SCORE}</span>
                </div>
                <a className="view" href="#analyze">
                  {t("nav.analyze")}
                  <ArrowIcon width={14} height={14} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const { t } = useLanguage();

  return (
    <section className="s-faq" id="faq">
      <div className="wrap narrow">
        <SectionHead label={t("faq.label")} title={t("faq.title")} />
        <div className="faq">
          {t("faq.items").map(([question, answer], index) => (
            <details key={index} className="rv" style={{ "--d": index }}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cta() {
  const { t, language } = useLanguage();

  return (
    <section className="s-foot">
      <div className="wrap">
        <div className="cta">
          <img className="media kb" src="/media/dusk.jpg" alt="" />
          <SplitText key={language} as="h2" lines={t("cta.title")} />
          <p className="rv" style={{ "--d": 2 }}>
            {t("cta.text")}
          </p>
          <div className="cta-actions rv" style={{ "--d": 3 }}>
            <a className="btn-dark lg" href="#analyze">
              {t("cta.button")}
              <ArrowIcon width={16} height={16} />
            </a>
            <a className="pill lg glass" href="#compare">
              {t("cta.secondary")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div className="about">
            <a className="logo" href="#top" aria-label={t("nav.home")}>
              <LogoMark className="logo-mark" />
              <span className="logo-word">LexGuard</span>
            </a>
            <p>{t("footer.tagline")}</p>
          </div>
          <div>
            <h6>{t("footer.product")}</h6>
            <ul>
              <li>
                <a href="#analyze">{t("nav.analyze")}</a>
              </li>
              <li>
                <a href="#compare">{t("nav.compare")}</a>
              </li>
              <li>
                <a href="#what-we-check">{t("nav.whatWeCheck")}</a>
              </li>
            </ul>
          </div>
          <div>
            <h6>{t("footer.languages")}</h6>
            <ul>
              {Object.entries(LANGUAGES).map(([code, { nativeName }]) => (
                <li key={code} lang={code}>
                  {nativeName}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h6>{t("footer.help")}</h6>
            <ul>
              <li>
                <a href="#how-it-works">{t("nav.howItWorks")}</a>
              </li>
              <li>
                <a href="#faq">{t("nav.faq")}</a>
              </li>
            </ul>
          </div>
        </div>
        <div className="legal">
          <span>
            © {new Date().getFullYear()} LexGuard AI · {t("footer.rights")}
          </span>
          <span>{t("footer.disclaimer")}</span>
        </div>
      </div>
    </footer>
  );
}
