// Locale resolution + dictionary lookup. Safe to import on both server and client.
import en from "./locales/en.js";
import zhCN from "./locales/zh-CN.js";
import zhTW from "./locales/zh-TW.js";
import ja from "./locales/ja.js";
import de from "./locales/de.js";
import fr from "./locales/fr.js";
import es from "./locales/es.js";

export const DEFAULT_LOCALE = "en";

export const LOCALES = [
  { code: "en", label: "English" },
  { code: "zh-CN", label: "简体中文" },
  { code: "zh-TW", label: "繁體中文" },
  { code: "ja", label: "日本語" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
];

const DICTS = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
  de,
  fr,
  es,
};

export const LOCALE_COOKIE = "readora_locale";

// Lowercased language tags (and common regional variants) → supported locale.
const ALIASES = {
  en: "en",
  "en-us": "en",
  "en-gb": "en",
  "en-ca": "en",
  "en-au": "en",
  "en-nz": "en",
  "en-sg": "en",
  "en-in": "en",
  zh: "zh-CN",
  "zh-cn": "zh-CN",
  "zh-sg": "zh-CN",
  "zh-hans": "zh-CN",
  "zh-hans-cn": "zh-CN",
  "zh-tw": "zh-TW",
  "zh-hk": "zh-TW",
  "zh-mo": "zh-TW",
  "zh-hant": "zh-TW",
  "zh-hant-tw": "zh-TW",
  ja: "ja",
  "ja-jp": "ja",
  de: "de",
  "de-de": "de",
  "de-at": "de",
  "de-ch": "de",
  fr: "fr",
  "fr-fr": "fr",
  "fr-ca": "fr",
  "fr-be": "fr",
  "fr-ch": "fr",
  es: "es",
  "es-es": "es",
  "es-mx": "es",
  "es-ar": "es",
  "es-co": "es",
  "es-us": "es",
};

/**
 * Maps any language tag ("zh", "zh-Hant-TW", "de-AT", "ja-JP"…) to a supported
 * locale code, or `null` when we have no dictionary for it.
 */
export function normalizeLocale(input) {
  if (!input) return null;
  const tag = String(input).trim().toLowerCase().replace(/_/g, "-");
  if (!tag) return null;
  if (ALIASES[tag]) return ALIASES[tag];
  const base = tag.split("-")[0];
  return ALIASES[base] ?? null;
}

export function isSupportedLocale(input) {
  return normalizeLocale(input) !== null;
}

function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return part.slice(index + 1).trim();
    }
  }
  return null;
}

function fromAcceptLanguage(header) {
  if (!header) return null;
  for (const part of header.split(",")) {
    const tag = part.split(";")[0];
    const hit = normalizeLocale(tag);
    if (hit) return hit;
  }
  return null;
}

/**
 * Picks the UI language for a request.
 * Order: explicit `?locale=` → saved cookie → Shopify session locale →
 * browser `Accept-Language` → English.
 *
 * @returns {{ locale: string, source: "query" | "cookie" | "session" | "header" | "default" }}
 */
export function resolveLocale(request, session) {
  const url = new URL(request.url);
  const query = normalizeLocale(url.searchParams.get("locale"));
  if (query) return { locale: query, source: "query" };

  const cookie = normalizeLocale(
    readCookie(request.headers.get("Cookie"), LOCALE_COOKIE),
  );
  if (cookie) return { locale: cookie, source: "cookie" };

  const sessionLocale = normalizeLocale(session?.locale);
  if (sessionLocale) return { locale: sessionLocale, source: "session" };

  const header = fromAcceptLanguage(request.headers.get("Accept-Language"));
  if (header) return { locale: header, source: "header" };

  return { locale: DEFAULT_LOCALE, source: "default" };
}

export function getMessages(locale) {
  const code = normalizeLocale(locale) ?? DEFAULT_LOCALE;
  return DICTS[code] ?? DICTS[DEFAULT_LOCALE];
}

/**
 * Looks up `key` in `messages`, falling back to English and then to the key
 * itself. `{name}` placeholders are replaced from `vars`.
 */
export function translate(messages, key, vars) {
  let text =
    messages && typeof messages[key] === "string" ? messages[key] : undefined;
  if (text === undefined) text = typeof en[key] === "string" ? en[key] : key;
  if (vars) {
    for (const name of Object.keys(vars)) {
      text = text.split(`{${name}}`).join(String(vars[name]));
    }
  }
  return text;
}
