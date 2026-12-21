import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import PropTypes from "prop-types";
import { authenticate } from "../shopify.server";
import {
  POSITIONS,
  PRESETS,
  STYLES,
  SWATCHES,
  barBackground,
  hexToRgba,
  parseForm,
  sameConfig,
  sanitizeConfig,
} from "../readora-config";
import { useI18n } from "../i18n/client.jsx";
import LanguageSwitcher from "../i18n/language-switcher.jsx";

/* -------------------------------------------------------------------------- */
/*  Server                                                                    */
/* -------------------------------------------------------------------------- */

async function installation(admin) {
  const response = await admin.graphql(`#graphql
    query ReadoraSettings {
      currentAppInstallation {
        id
        metafield(namespace: "readora", key: "settings") { value }
      }
    }`);
  const result = await response.json();
  if (result.errors?.length || !result.data?.currentAppInstallation?.id) {
    throw new Response("Unable to load Readora settings.", { status: 502 });
  }
  return result.data.currentAppInstallation;
}

export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);
  const app = await installation(admin);
  let stored = {};
  try {
    stored = JSON.parse(app.metafield?.value ?? "{}");
  } catch {
    stored = {};
  }
  return sanitizeConfig(stored);
}

export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const parsed = parseForm(form);
  if (parsed.error) return { error: parsed.error };

  try {
    const app = await installation(admin);
    const input = {
      ownerId: app.id,
      namespace: "readora",
      key: "settings",
      type: "json",
      value: JSON.stringify(parsed.cfg),
    };
    const response = await admin.graphql(
      `#graphql
      mutation SaveReadora($input: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $input) {
          metafields { id }
          userErrors { message }
        }
      }`,
      { variables: { input: [input] } },
    );
    const result = await response.json();
    const saved = result.data?.metafieldsSet;
    if (saved?.userErrors?.length) {
      return { error: "errors.shopify", detail: saved.userErrors[0].message };
    }
    if (result.errors?.length || !saved?.metafields?.[0]?.id) {
      return { error: "errors.saveFailed" };
    }
    return { ok: true };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { error: "errors.shopify" };
  }
}

/* -------------------------------------------------------------------------- */
/*  Icons                                                                     */
/* -------------------------------------------------------------------------- */

function IconCheck() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="14"
      height="14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.5 10.4l3.4 3.4 7.6-7.7"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconArrowUpRight() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="14"
      height="14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 14L14 6M7.5 6H14v6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconUndo() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="14"
      height="14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.5 8.5h7a4 4 0 010 8H8M4.5 8.5L8 5M4.5 8.5L8 12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LogoGlyph() {
  return (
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
      <rect x="3.5" y="16" width="11" height="3" rx="1.5" fill="currentColor" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Small controls                                                            */
/* -------------------------------------------------------------------------- */

function Switch({ name, checked, onChange, label, size }) {
  return (
    <label className={`rd-switch${size === "sm" ? " rd-switch--sm" : ""}`}>
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={label}
      />
      <span className="rd-switch-track" aria-hidden="true">
        <span className="rd-switch-thumb" />
      </span>
    </label>
  );
}

Switch.propTypes = {
  name: PropTypes.string.isRequired,
  checked: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  size: PropTypes.string,
};

function Segmented({ name, value, options, onChange, label }) {
  const { t } = useI18n();
  return (
    <div className="rd-seg" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label key={option.value} className="rd-seg-item">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{t(option.labelKey)}</span>
        </label>
      ))}
    </div>
  );
}

Segmented.propTypes = {
  name: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({ value: PropTypes.string, labelKey: PropTypes.string }),
  ).isRequired,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string,
};

/* -------------------------------------------------------------------------- */
/*  Live storefront preview                                                   */
/* -------------------------------------------------------------------------- */

function StorefrontPreview({ cfg }) {
  const { t } = useI18n();
  const scrollerRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const targetRef = useRef(0);
  const currentRef = useRef(0);
  const rafRef = useRef(0);
  const smoothRef = useRef(cfg.smooth);
  smoothRef.current = cfg.smooth;

  const tick = useCallback(() => {
    rafRef.current = 0;
    const target = targetRef.current;
    const ease = smoothRef.current ? 0.16 : 1;
    let next = currentRef.current + (target - currentRef.current) * ease;
    if (Math.abs(target - next) < 0.0006) next = target;
    currentRef.current = next;
    setProgress(next);
    if (next !== target) rafRef.current = requestAnimationFrame(tick);
  }, []);

  const measure = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    targetRef.current =
      max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0;
    if (!rafRef.current) rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    measure();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [measure]);

  const pct = Math.round(progress * 100);
  const hidden = cfg.hideAtTop && progress <= 0.001;

  const fillStyle = {
    background: barBackground(cfg.style, cfg.accent, cfg.accent2),
    width: `${progress * 100}%`,
    boxShadow:
      cfg.style === "glow"
        ? `0 0 10px ${cfg.accent}, 0 0 24px ${hexToRgba(cfg.accent, 0.55)}`
        : "none",
    borderRadius: cfg.rounded ? 999 : 0,
  };
  if (cfg.style === "striped") {
    fillStyle.backgroundSize = "28px 100%";
    fillStyle.animation = "rd-stripes 0.8s linear infinite";
  }

  const edge = cfg.position === "top" ? "top" : "bottom";

  return (
    <>
      <div className="rd-pv-frame">
        <div className="rd-pv-chrome" aria-hidden="true">
          <span className="rd-pv-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="rd-pv-url">
            your-store.myshopify.com/blogs/journal
          </span>
        </div>

        <div className="rd-pv-stage">
          <div
            className="rd-pv-scroll"
            ref={scrollerRef}
            onScroll={measure}
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable region must stay keyboard reachable
            tabIndex={0}
            role="region"
            aria-label={t("preview.region")}
          >
            <article className="rd-pv-article">
              <header className="rd-pv-site">
                <span className="rd-pv-logo">{t("preview.article.brand")}</span>
                <span className="rd-pv-links">
                  <i>{t("preview.article.nav1")}</i>
                  <i>{t("preview.article.nav2")}</i>
                  <i>{t("preview.article.nav3")}</i>
                </span>
              </header>

              <div className="rd-pv-hero">
                <span className="rd-pv-kicker">
                  {t("preview.article.kicker")}
                </span>
                <h3>{t("preview.article.title")}</h3>
                <p className="rd-pv-byline">{t("preview.article.byline")}</p>
              </div>

              <p>{t("preview.article.p1")}</p>
              <p>{t("preview.article.p2")}</p>

              <blockquote>{t("preview.article.quote")}</blockquote>

              <h4>{t("preview.article.h4")}</h4>
              <p>{t("preview.article.p3")}</p>

              <ul>
                <li>{t("preview.article.list1")}</li>
                <li>{t("preview.article.list2")}</li>
                <li>{t("preview.article.list3")}</li>
              </ul>

              <div className="rd-pv-figure" aria-hidden="true">
                <span>{t("preview.article.figure")}</span>
              </div>

              <p>{t("preview.article.p4")}</p>
              <p>{t("preview.article.p5")}</p>
              <p className="rd-pv-end">{t("preview.article.end")}</p>
            </article>
          </div>

          <div
            className="rd-pv-bar"
            style={{ [edge]: 0, height: cfg.height, opacity: hidden ? 0 : 1 }}
            aria-hidden="true"
          >
            <div className="rd-pv-bar-fill" style={fillStyle} />
            {cfg.showPercent && progress > 0.001 ? (
              <span
                className="rd-pv-badge"
                style={{
                  left: `${Math.min(95, Math.max(5, progress * 100))}%`,
                  [edge]: cfg.height + 9,
                }}
              >
                {pct}%
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <p className="rd-pv-caption">{t("preview.caption")}</p>
    </>
  );
}

StorefrontPreview.propTypes = {
  cfg: PropTypes.object.isRequired,
};

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function SettingsPage() {
  const { t, href } = useI18n();
  const initial = useLoaderData();
  const fetcher = useFetcher();
  const submitRef = useRef(null);
  const pendingRef = useRef(null);

  const [cfg, setCfg] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [toast, setToast] = useState(false);

  const busy = fetcher.state !== "idle";
  const dirty = useMemo(() => !sameConfig(cfg, baseline), [cfg, baseline]);
  const error =
    fetcher.state === "idle" && fetcher.data?.error ? fetcher.data.error : null;
  const errorDetail = fetcher.data?.detail ?? null;

  const set = useCallback((key, value) => {
    setCfg((current) => ({ ...current, [key]: value }));
  }, []);

  const applyPreset = (preset) => {
    setCfg((current) => ({
      ...current,
      style: preset.style,
      accent: preset.accent,
      accent2: preset.accent2,
    }));
  };

  // Confirm a successful save and show the toast.
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok && pendingRef.current) {
      setBaseline(pendingRef.current);
      pendingRef.current = null;
      setToast(true);
    }
  }, [fetcher.state, fetcher.data]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(false), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Cmd/Ctrl + S saves.
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (dirty && !busy) submitRef.current?.click();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dirty, busy]);

  const handleSubmit = (event) => {
    if (busy) {
      event.preventDefault();
      return;
    }
    pendingRef.current = cfg;
  };

  const discard = () => {
    setCfg(baseline);
    pendingRef.current = null;
  };

  const styleLabel = t(
    STYLES.find((s) => s.value === cfg.style)?.labelKey ?? "style.solid",
  );
  const positionLabel = t(
    cfg.position === "top" ? "hero.positionTop" : "hero.positionBottom",
  );
  const secondaryMuted = cfg.style === "solid";
  const fillPct = ((cfg.height - 2) / 18) * 100;

  return (
    <div className="rd-shell">
      <div className="rd-container">
        <header className="rd-topbar">
          <div className="rd-brand">
            <span className="rd-mark" aria-hidden="true">
              <LogoGlyph />
            </span>
            <span className="rd-brand-text">
              <span className="rd-brand-name">Readora</span>
              <span className="rd-brand-sub">{t("app.tagline")}</span>
            </span>
          </div>
          <div className="rd-top-actions">
            <span className={`rd-pill ${cfg.active ? "is-live" : "is-paused"}`}>
              <span className="rd-pill-dot" aria-hidden="true" />
              {cfg.active ? t("status.live") : t("status.paused")}
            </span>
            <LanguageSwitcher />
            <a
              className="rd-btn rd-btn--ghost rd-btn--sm"
              href="shopify://admin/themes/current/editor?context=apps"
            >
              {t("action.themeEditor")} <IconArrowUpRight />
            </a>
          </div>
        </header>

        <section className="rd-hero">
          <div className="rd-hero-glow" aria-hidden="true" />
          <div className="rd-hero-copy">
            <span className="rd-eyebrow">{t("hero.eyebrow")}</span>
            <h1>{t("hero.title")}</h1>
            <p>{t("hero.subtitle")}</p>
          </div>
          <div className="rd-hero-chips">
            <div className="rd-chip">
              <span>{t("hero.style")}</span>
              <strong>{styleLabel}</strong>
            </div>
            <div className="rd-chip">
              <span>{t("hero.thickness")}</span>
              <strong>{t("hero.px", { n: cfg.height })}</strong>
            </div>
            <div className="rd-chip">
              <span>{t("hero.position")}</span>
              <strong>{positionLabel}</strong>
            </div>
          </div>
        </section>

        <div className="rd-grid">
          {/* ------------------------------ Settings ----------------------- */}
          <section className="rd-panel" aria-labelledby="rd-settings-title">
            <div className="rd-panel-head">
              <div>
                <h2 id="rd-settings-title">{t("settings.title")}</h2>
                <p>{t("settings.subtitle")}</p>
              </div>
            </div>

            {error ? (
              <div className="rd-alert" role="alert">
                <strong>{t("alert.title")}</strong> {t(error)}
                {errorDetail ? <span> ({errorDetail})</span> : null}
              </div>
            ) : null}

            <fetcher.Form method="post" onSubmit={handleSubmit} noValidate>
              <button
                ref={submitRef}
                type="submit"
                className="rd-hidden-submit"
                tabIndex={-1}
                aria-hidden="true"
              />

              <div className="rd-enable">
                <div className="rd-enable-copy">
                  <div className="rd-enable-title">
                    {t("settings.enableTitle")}
                  </div>
                  <p className="rd-hint">{t("settings.enableHint")}</p>
                </div>
                <Switch
                  name="active"
                  checked={cfg.active}
                  onChange={(value) => set("active", value)}
                  label={t("settings.enableAria")}
                />
              </div>

              <div className="rd-section">
                <div className="rd-label-row">
                  <span className="rd-label">{t("settings.presets")}</span>
                  <span className="rd-hint">{t("settings.presetsHint")}</span>
                </div>
                <div
                  className="rd-presets"
                  role="group"
                  aria-label={t("settings.presets")}
                >
                  {PRESETS.map((preset) => {
                    const active =
                      cfg.style === preset.style &&
                      cfg.accent === preset.accent &&
                      (preset.style === "solid" ||
                        cfg.accent2 === preset.accent2);
                    const fill = {
                      background: barBackground(
                        preset.style,
                        preset.accent,
                        preset.accent2,
                      ),
                      boxShadow:
                        preset.style === "glow"
                          ? `0 0 8px ${hexToRgba(preset.accent, 0.7)}`
                          : "none",
                    };
                    if (preset.style === "striped")
                      fill.backgroundSize = "16px 100%";
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`rd-preset${active ? " is-active" : ""}`}
                        onClick={() => applyPreset(preset)}
                        aria-pressed={active}
                      >
                        <span className="rd-preset-track" aria-hidden="true">
                          <span className="rd-preset-fill" style={fill} />
                        </span>
                        <span className="rd-preset-name">
                          {t(preset.nameKey)}
                        </span>
                        {active ? (
                          <span className="rd-preset-check" aria-hidden="true">
                            <IconCheck />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rd-section">
                <div className="rd-label-row">
                  <span className="rd-label">{t("settings.barStyle")}</span>
                </div>
                <Segmented
                  name="style"
                  label={t("settings.barStyle")}
                  value={cfg.style}
                  options={STYLES}
                  onChange={(value) => set("style", value)}
                />

                <div className="rd-colors">
                  <div className="rd-color-field">
                    <label className="rd-label" htmlFor="rd-accent">
                      {t("settings.accent")}
                    </label>
                    <div className="rd-color-control">
                      <input
                        id="rd-accent"
                        className="rd-color-input"
                        type="color"
                        name="accent"
                        value={cfg.accent}
                        onChange={(event) => set("accent", event.target.value)}
                      />
                      <span className="rd-hex">{cfg.accent.toUpperCase()}</span>
                    </div>
                  </div>
                  <div
                    className={`rd-color-field${secondaryMuted ? " is-muted" : ""}`}
                  >
                    <label className="rd-label" htmlFor="rd-accent2">
                      {t("settings.accent2")}
                    </label>
                    <div className="rd-color-control">
                      <input
                        id="rd-accent2"
                        className="rd-color-input"
                        type="color"
                        name="accent2"
                        value={cfg.accent2}
                        onChange={(event) => set("accent2", event.target.value)}
                        tabIndex={secondaryMuted ? -1 : undefined}
                        aria-disabled={secondaryMuted}
                      />
                      <span className="rd-hex">
                        {cfg.accent2.toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className="rd-swatches"
                  role="group"
                  aria-label={t("settings.swatches")}
                >
                  {SWATCHES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`rd-swatch${cfg.accent === color ? " is-active" : ""}`}
                      style={{ background: color }}
                      onClick={() => set("accent", color)}
                      aria-label={t("settings.swatchAria", { color })}
                      aria-pressed={cfg.accent === color}
                    />
                  ))}
                </div>
              </div>

              <div className="rd-section">
                <div className="rd-range-row">
                  <label className="rd-label" htmlFor="rd-height">
                    {t("settings.thickness")}
                  </label>
                  <div className="rd-range-wrap">
                    <input
                      id="rd-height"
                      className="rd-range"
                      type="range"
                      name="height"
                      min="2"
                      max="20"
                      step="1"
                      value={cfg.height}
                      onChange={(event) =>
                        set("height", Number(event.target.value))
                      }
                      style={{
                        "--rd-pct": `${fillPct}%`,
                        "--rd-accent": cfg.accent,
                      }}
                    />
                    <output className="rd-range-val" htmlFor="rd-height">
                      {t("hero.px", { n: cfg.height })}
                    </output>
                  </div>
                </div>

                <div className="rd-field">
                  <span className="rd-label">{t("settings.position")}</span>
                  <Segmented
                    name="position"
                    label={t("settings.positionAria")}
                    value={cfg.position}
                    options={POSITIONS}
                    onChange={(value) => set("position", value)}
                  />
                </div>
              </div>

              <div className="rd-section rd-toggles">
                <div className="rd-toggle-item">
                  <div className="rd-toggle-text">
                    <span className="rd-toggle-title">
                      {t("toggle.rounded.title")}
                    </span>
                    <span className="rd-hint">{t("toggle.rounded.hint")}</span>
                  </div>
                  <Switch
                    name="rounded"
                    size="sm"
                    checked={cfg.rounded}
                    onChange={(value) => set("rounded", value)}
                    label={t("toggle.rounded.title")}
                  />
                </div>
                <div className="rd-toggle-item">
                  <div className="rd-toggle-text">
                    <span className="rd-toggle-title">
                      {t("toggle.percent.title")}
                    </span>
                    <span className="rd-hint">{t("toggle.percent.hint")}</span>
                  </div>
                  <Switch
                    name="showPercent"
                    size="sm"
                    checked={cfg.showPercent}
                    onChange={(value) => set("showPercent", value)}
                    label={t("toggle.percent.title")}
                  />
                </div>
                <div className="rd-toggle-item">
                  <div className="rd-toggle-text">
                    <span className="rd-toggle-title">
                      {t("toggle.smooth.title")}
                    </span>
                    <span className="rd-hint">{t("toggle.smooth.hint")}</span>
                  </div>
                  <Switch
                    name="smooth"
                    size="sm"
                    checked={cfg.smooth}
                    onChange={(value) => set("smooth", value)}
                    label={t("toggle.smooth.title")}
                  />
                </div>
                <div className="rd-toggle-item">
                  <div className="rd-toggle-text">
                    <span className="rd-toggle-title">
                      {t("toggle.hide.title")}
                    </span>
                    <span className="rd-hint">{t("toggle.hide.hint")}</span>
                  </div>
                  <Switch
                    name="hideAtTop"
                    size="sm"
                    checked={cfg.hideAtTop}
                    onChange={(value) => set("hideAtTop", value)}
                    label={t("toggle.hide.title")}
                  />
                </div>
              </div>

              <div className={`rd-savebar${dirty ? " is-dirty" : ""}`}>
                <div
                  className="rd-save-status"
                  role="status"
                  aria-live="polite"
                >
                  <span
                    className={`rd-status-dot${dirty ? " is-dirty" : ""}${busy ? " is-busy" : ""}`}
                    aria-hidden="true"
                  />
                  {busy
                    ? t("status.saving")
                    : dirty
                      ? t("status.unsaved")
                      : t("status.saved")}
                </div>
                <div className="rd-save-actions">
                  <button
                    type="button"
                    className="rd-btn rd-btn--ghost"
                    onClick={discard}
                    disabled={!dirty || busy}
                  >
                    <IconUndo /> {t("action.discard")}
                  </button>
                  <button
                    type="submit"
                    className="rd-btn rd-btn--primary"
                    disabled={!dirty || busy}
                  >
                    {busy ? (
                      <>
                        <span className="rd-spinner" aria-hidden="true" />{" "}
                        {t("action.saving")}
                      </>
                    ) : (
                      t("action.save")
                    )}
                  </button>
                </div>
              </div>
            </fetcher.Form>
          </section>

          {/* ------------------------------ Preview ------------------------ */}
          <aside
            className="rd-panel rd-panel--preview"
            aria-labelledby="rd-preview-title"
          >
            <div className="rd-panel-head">
              <div>
                <h2 id="rd-preview-title">{t("preview.title")}</h2>
                <p>{t("preview.subtitle")}</p>
              </div>
              <span className="rd-kbd-hint">
                <kbd>Ctrl</kbd>
                <span>+</span>
                <kbd>S</kbd>
              </span>
            </div>
            <StorefrontPreview cfg={cfg} />
            <div className="rd-preview-foot">
              <a className="rd-link" href={href("/app/guide")}>
                {t("preview.link")} <IconArrowUpRight />
              </a>
            </div>
          </aside>
        </div>
      </div>

      <div
        className={`rd-toast${toast ? " is-show" : ""}`}
        role="status"
        aria-live="polite"
      >
        <span className="rd-toast-icon" aria-hidden="true">
          <IconCheck />
        </span>
        {toast ? t("toast.saved") : ""}
      </div>
    </div>
  );
}
