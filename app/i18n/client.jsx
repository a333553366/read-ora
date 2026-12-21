import { createContext, useContext, useMemo } from "react";
import PropTypes from "prop-types";
import { DEFAULT_LOCALE, getMessages, translate } from "./index.js";

const fallbackMessages = getMessages(DEFAULT_LOCALE);

const I18nContext = createContext({
  locale: DEFAULT_LOCALE,
  messages: fallbackMessages,
  t: (key, vars) => translate(fallbackMessages, key, vars),
  href: (path) => path,
});

export function I18nProvider({ locale, messages, children }) {
  const value = useMemo(() => {
    const dict = messages ?? getMessages(locale);
    return {
      locale,
      messages: dict,
      t: (key, vars) => translate(dict, key, vars),
      // Keeps the chosen language in the URL so it survives blocked cookies.
      href: (path) => {
        if (locale === DEFAULT_LOCALE) return path;
        const separator = path.includes("?") ? "&" : "?";
        return `${path}${separator}locale=${encodeURIComponent(locale)}`;
      },
    };
  }, [locale, messages]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

I18nProvider.propTypes = {
  locale: PropTypes.string.isRequired,
  messages: PropTypes.object,
  children: PropTypes.node,
};

export function useI18n() {
  return useContext(I18nContext);
}
