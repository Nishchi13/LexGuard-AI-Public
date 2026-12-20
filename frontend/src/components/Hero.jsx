import { useLanguage } from "../i18n/useLanguage";

export default function Hero() {
  const { t } = useLanguage();

  return (
    <section className="hero" id="top">
      <div className="badge">{t("hero.badge")}</div>
      <h1>
        {t("hero.title1")}
        <br />
        <span>{t("hero.title2")}</span>
      </h1>
      <p>{t("hero.intro")}</p>
      <div className="hero-actions">
        <a className="button primary" href="#analyze">
          {t("hero.ctaAnalyze")}
        </a>
        <a className="button ghost" href="#how-it-works">
          {t("hero.ctaHow")}
        </a>
      </div>
      <ul className="hero-points">
        {t("hero.points").map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
