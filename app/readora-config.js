// Shared configuration for the Readora reading progress bar.
// Stored as JSON in the app installation metafield `readora.settings`.
// Keep the keys in sync with extensions/announcement-bar/blocks/announcement-bar.liquid

export const DEFAULTS = {
  active: false,
  style: "solid", // solid | gradient | glow | striped
  position: "top", // top | bottom
  height: 5, // 2..20 px
  accent: "#176457",
  accent2: "#3ddc97",
  rounded: true,
  showPercent: false,
  smooth: true,
  hideAtTop: false,
};

export const STYLES = [
  { value: "solid", labelKey: "style.solid" },
  { value: "gradient", labelKey: "style.gradient" },
  { value: "glow", labelKey: "style.glow" },
  { value: "striped", labelKey: "style.striped" },
];

export const POSITIONS = [
  { value: "top", labelKey: "position.top" },
  { value: "bottom", labelKey: "position.bottom" },
];

export const PRESETS = [
  {
    id: "emerald",
    nameKey: "preset.emerald",
    style: "solid",
    accent: "#176457",
    accent2: "#3ddc97",
  },
  {
    id: "aurora",
    nameKey: "preset.aurora",
    style: "gradient",
    accent: "#10b981",
    accent2: "#06b6d4",
  },
  {
    id: "sunset",
    nameKey: "preset.sunset",
    style: "gradient",
    accent: "#f97316",
    accent2: "#ec4899",
  },
  {
    id: "royal",
    nameKey: "preset.royal",
    style: "gradient",
    accent: "#6366f1",
    accent2: "#d946ef",
  },
  {
    id: "neon",
    nameKey: "preset.neon",
    style: "glow",
    accent: "#22c55e",
    accent2: "#a3e635",
  },
  {
    id: "candy",
    nameKey: "preset.candy",
    style: "striped",
    accent: "#f43f5e",
    accent2: "#fbbf24",
  },
  {
    id: "midnight",
    nameKey: "preset.midnight",
    style: "solid",
    accent: "#111827",
    accent2: "#64748b",
  },
  {
    id: "ocean",
    nameKey: "preset.ocean",
    style: "glow",
    accent: "#0ea5e9",
    accent2: "#6366f1",
  },
];

export const SWATCHES = [
  "#176457",
  "#0ea5e9",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#111827",
];

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

/**
 * Coerce any stored/partial value into a complete, safe configuration object.
 */
export function sanitizeConfig(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const cfg = { ...DEFAULTS };

  cfg.active = src.active === true;

  if (STYLES.some((s) => s.value === src.style)) cfg.style = src.style;
  if (POSITIONS.some((p) => p.value === src.position))
    cfg.position = src.position;

  if (Number.isInteger(src.height) && src.height >= 2 && src.height <= 20) {
    cfg.height = src.height;
  }
  if (typeof src.accent === "string" && HEX_COLOR.test(src.accent)) {
    cfg.accent = src.accent.toLowerCase();
  }
  if (typeof src.accent2 === "string" && HEX_COLOR.test(src.accent2)) {
    cfg.accent2 = src.accent2.toLowerCase();
  }

  // Older installs only stored `active`, `height`, `position`, `accent`.
  // Anything missing falls back to the defaults above.
  cfg.rounded = src.rounded !== false;
  cfg.showPercent = src.showPercent === true;
  cfg.smooth = src.smooth !== false;
  cfg.hideAtTop = src.hideAtTop === true;

  return cfg;
}

/**
 * Validate submitted form data. Returns `{ cfg }` or `{ error }` where `error`
 * is a translation key the UI resolves in the merchant's language.
 */
export function parseForm(form) {
  const get = (key) => String(form.get(key) ?? "").trim();
  const cfg = { ...DEFAULTS };

  cfg.active = form.get("active") === "on";

  const style = get("style");
  if (!STYLES.some((s) => s.value === style)) {
    return { error: "errors.style" };
  }
  cfg.style = style;

  const position = get("position");
  if (!POSITIONS.some((p) => p.value === position)) {
    return { error: "errors.position" };
  }
  cfg.position = position;

  const height = Number(get("height"));
  if (!Number.isInteger(height) || height < 2 || height > 20) {
    return { error: "errors.height" };
  }
  cfg.height = height;

  const accent = get("accent");
  if (!HEX_COLOR.test(accent)) {
    return { error: "errors.accent" };
  }
  cfg.accent = accent.toLowerCase();

  const accent2 = get("accent2");
  if (!HEX_COLOR.test(accent2)) {
    return { error: "errors.accent2" };
  }
  cfg.accent2 = accent2.toLowerCase();

  cfg.rounded = form.get("rounded") === "on";
  cfg.showPercent = form.get("showPercent") === "on";
  cfg.smooth = form.get("smooth") === "on";
  cfg.hideAtTop = form.get("hideAtTop") === "on";

  return { cfg };
}

export function sameConfig(a, b) {
  return Object.keys(DEFAULTS).every((key) => a[key] === b[key]);
}

export function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * CSS `background` value for the bar in a given config + style.
 */
export function barBackground(style, accent, accent2) {
  if (style === "solid") return accent;
  if (style === "striped") {
    return `repeating-linear-gradient(135deg, ${accent} 0 10px, ${accent2} 10px 20px)`;
  }
  return `linear-gradient(90deg, ${accent}, ${accent2})`;
}
