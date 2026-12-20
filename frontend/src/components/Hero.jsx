import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n/useLanguage";
import SplitText from "../motion/SplitText";
import { prefersReducedMotion } from "../motion/useMotion";
import { ArrowIcon, LogoMark } from "./Icons";

const DEMO_SCORE = 58;
const DEMO_LEVELS = ["High", "Medium", "Medium", "Low"];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Text that types itself out over an invisible full-length copy, so the card
// keeps its height while the words appear.
function TypedText({ text, active, onDone }) {
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState("");
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!active || reduced) return undefined;
    let cancelled = false;
    (async () => {
      await wait(650);
      for (let k = 2; k <= text.length + 1 && !cancelled; k += 2) {
        setShown(text.slice(0, k));
        await wait(14);
      }
      if (!cancelled) done.current?.();
    })();
    return () => {
      cancelled = true;
    };
  }, [text, active, reduced]);

  const visible = reduced ? text : shown;

  return (
    <div className="ai-t">
      <span className="ghost" aria-hidden="true">
        {text}
      </span>
      <span className="live">
        {visible === "" ? (
          <span className="typing" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        ) : (
          visible
        )}
      </span>
    </div>
  );
}

// A one-time demo of a review: the question, the typed answers and the
// clauses it flagged, shown over the hero picture.
function ReviewDemo() {
  const { t } = useLanguage();
  const reduced = prefersReducedMotion();
  const [step, setStep] = useState(reduced ? 99 : 0);

  useEffect(() => {
    if (reduced) return undefined;
    const timer = setTimeout(() => setStep(1), 1500);
    return () => clearTimeout(timer);
  }, [reduced]);

  // Plain messages appear one after another; typed answers advance when done.
  useEffect(() => {
    if (step === 0 || step >= 6 || step === 3 || step === 5) return undefined;
    const timer = setTimeout(() => setStep((s) => s + 1), 380);
    return () => clearTimeout(timer);
  }, [step]);

  const show = (n) => (step >= n ? " show" : "");
  const next = () => setStep((s) => s + 1);
  const clauses = t("hero.demo.clauses");

  return (
    <div className="studio" aria-hidden="true">
      <div className="chat">
        <div className={`chat-top msg${show(1)}`}>{t("hero.demo.file")}</div>
        <div className={`bubble msg${show(2)}`}>{t("hero.demo.ask")}</div>
        <div className={`ai msg${show(3)}`}>
          <div className="ai-ic">
            <LogoMark />
          </div>
          <TypedText text={t("hero.demo.reply")} active={step >= 3} onDone={step === 3 ? next : undefined} />
        </div>
        <div className={`bubble msg${show(4)}`}>{t("hero.demo.ask2")}</div>
        <div className={`ai msg${show(5)}`}>
          <div className="ai-ic">
            <LogoMark />
          </div>
          <TypedText text={t("hero.demo.reply2")} active={step >= 5} onDone={step === 5 ? next : undefined} />
        </div>
        <div className={`cd msg${show(6)}`}>
          <div>
            <small>{t("hero.demo.scoreLabel")}</small>
            <strong>
              {DEMO_SCORE}
              <span>/100</span>
            </strong>
          </div>
          <div className="slider">
            <small>{t("levelRisk", { level: t("level.Medium") })}</small>
            <div className="track">
              <b style={{ width: step >= 6 ? `${DEMO_SCORE}%` : 0 }} />
            </div>
          </div>
        </div>
      </div>
      <div className="prod">
        <span className={`msg${show(1)}`}>{t("hero.demo.flagged")}</span>
        <div className={`paper msg${show(2)}`}>
          {Array.from({ length: 11 }, (_, i) => (
            <i key={i} className={i === 3 ? "hl high" : i === 6 || i === 7 ? "hl medium" : ""} />
          ))}
        </div>
        <ul className="flags">
          {clauses.map((name, i) => (
            <li key={name} className={`msg${show(2 + i)}`}>
              <span className={`flag-dot ${DEMO_LEVELS[i].toLowerCase()}`} />
              <b>{name}</b>
              <em className={`risk ${DEMO_LEVELS[i].toLowerCase()}`}>{t(`level.${DEMO_LEVELS[i]}`)}</em>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Hero() {
  const { t, language } = useLanguage();

  return (
    <section className="hero" id="top">
      <div className="wrap">
        <div className="hero-head">
          <span className="eyebrow rv" style={{ "--base": "60ms" }}>
            {t("hero.badge")}
          </span>
          <SplitText
            key={language}
            as="h1"
            className="h-display"
            delay={150}
            lines={[
              { text: t("hero.title1"), className: "soft" },
              { text: t("hero.title2"), className: "soft accent" },
            ]}
          />
          <p className="hero-sub rv" style={{ "--base": "700ms" }}>
            {t("hero.intro")}
          </p>
          <div className="hero-actions rv" style={{ "--base": "800ms" }}>
            <a className="btn-dark lg" href="#analyze">
              {t("hero.ctaAnalyze")}
              <ArrowIcon width={16} height={16} />
            </a>
            <a className="pill lg" href="#how-it-works">
              {t("hero.ctaHow")}
            </a>
          </div>
        </div>

        <div className="hero-card rv rv-scale" style={{ "--base": "850ms" }}>
          <img className="media kb" src="/media/hero.jpg" alt="" />
          <div className="shade" />
          <ReviewDemo key={language} />
        </div>
        <ul className="hero-points rv" style={{ "--base": "950ms" }}>
          {t("hero.points").map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
