import { Link } from "react-router";
import { useI18n } from "../i18n/client.jsx";
import LanguageSwitcher from "../i18n/language-switcher.jsx";

const THEME_EDITOR_URL = "shopify://admin/themes/current/editor?context=apps";

const STEPS = [
  {
    key: "guide.step1",
    action: { key: "action.openDashboard", href: "/app", internal: true },
  },
  {
    key: "guide.step2",
    action: {
      key: "action.openThemeEditor",
      href: THEME_EDITOR_URL,
      internal: false,
    },
  },
  { key: "guide.step3", action: null },
];

const FAQS = [
  "guide.faq1",
  "guide.faq2",
  "guide.faq3",
  "guide.faq4",
  "guide.faq5",
];

export default function GuidePage() {
  const { t, href } = useI18n();

  return (
    <div className="rd-shell">
      <div className="rd-container rd-container--narrow">
        <header className="rd-topbar">
          <div className="rd-brand">
            <span className="rd-mark" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="3.5"
                  y="5"
                  width="17"
                  height="3"
                  rx="1.5"
                  fill="currentColor"
                  opacity=".35"
                />
                <rect
                  x="3.5"
                  y="10.5"
                  width="17"
                  height="3"
                  rx="1.5"
                  fill="currentColor"
                  opacity=".6"
                />
                <rect
                  x="3.5"
                  y="16"
                  width="11"
                  height="3"
                  rx="1.5"
                  fill="currentColor"
                />
              </svg>
            </span>
            <span className="rd-brand-text">
              <span className="rd-brand-name">Readora</span>
              <span className="rd-brand-sub">{t("app.guideTag")}</span>
            </span>
          </div>
          <div className="rd-top-actions">
            <LanguageSwitcher />
            <Link className="rd-btn rd-btn--ghost rd-btn--sm" to={href("/app")}>
              {t("action.back")}
            </Link>
          </div>
        </header>

        <section className="rd-hero rd-hero--compact">
          <div className="rd-hero-glow" aria-hidden="true" />
          <div className="rd-hero-copy">
            <span className="rd-eyebrow">{t("guide.eyebrow")}</span>
            <h1>{t("guide.title")}</h1>
            <p>{t("guide.subtitle")}</p>
          </div>
        </section>

        <ol className="rd-steps">
          {STEPS.map((step, index) => (
            <li key={step.key} className="rd-panel rd-step">
              <span className="rd-step-num" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="rd-step-body">
                <h2>{t(`${step.key}.title`)}</h2>
                <p>{t(`${step.key}.body`)}</p>
                {step.action ? (
                  step.action.internal ? (
                    <Link
                      className="rd-btn rd-btn--primary rd-btn--sm"
                      to={href(step.action.href)}
                    >
                      {t(step.action.key)}
                    </Link>
                  ) : (
                    <a
                      className="rd-btn rd-btn--primary rd-btn--sm"
                      href={step.action.href}
                    >
                      {t(step.action.key)}
                    </a>
                  )
                ) : null}
              </div>
            </li>
          ))}
        </ol>

        <section className="rd-panel rd-faq" aria-labelledby="rd-faq-title">
          <div className="rd-panel-head">
            <div>
              <h2 id="rd-faq-title">{t("guide.faqTitle")}</h2>
              <p>{t("guide.faqSubtitle")}</p>
            </div>
          </div>
          <div className="rd-faq-list">
            {FAQS.map((key) => (
              <details key={key}>
                <summary>{t(`${key}.q`)}</summary>
                <p>{t(`${key}.a`)}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
