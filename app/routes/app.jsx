import { useEffect } from "react";
import { data, Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";
import readoraStyles from "../styles/readora.css?url";
import { I18nProvider, useI18n } from "../i18n/client.jsx";
import { getMessages, LOCALE_COOKIE, resolveLocale } from "../i18n/index.js";

export const links = () => [{ rel: "stylesheet", href: readoraStyles }];

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const { locale, source } = resolveLocale(request, session);

  const headers = {};
  if (source === "query") {
    // Remember an explicit pick for later requests (1 year).
    headers["Set-Cookie"] =
      `${LOCALE_COOKIE}=${encodeURIComponent(locale)}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }

  return data(
    {
      apiKey: process.env.SHOPIFY_API_KEY || "",
      locale,
      messages: getMessages(locale),
    },
    { headers },
  );
};

export const action = async ({ request }) => {
  await authenticate.admin(request);
  return null;
};

function NavMenu() {
  const { t } = useI18n();
  return (
    <ui-nav-menu>
      <a href="/app" rel="home">
        {t("nav.dashboard")}
      </a>
      <a href="/app/guide">{t("nav.guide")}</a>
    </ui-nav-menu>
  );
}

export default function App() {
  const { apiKey, locale, messages } = useLoaderData();

  // Keep <html lang> in sync when the merchant switches language in-app.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <AppProvider isEmbeddedApp apiKey={apiKey}>
      <I18nProvider locale={locale} messages={messages}>
        <NavMenu />
        <Outlet />
      </I18nProvider>
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
