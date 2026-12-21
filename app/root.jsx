import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLoaderData,
} from "react-router";
import { resolveLocale } from "./i18n/index.js";

export const loader = ({ request }) => {
  // The app layout refines this with the Shopify session locale and sets the
  // cookie; here we only need a sensible document language for every route.
  return { locale: resolveLocale(request).locale };
};

export default function App() {
  const { locale } = useLoaderData();

  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* App Bridge CDN 与 密钥配置 */}
        <meta
          name="shopify-api-key"
          content="eaf2036094d32b77c5717710ece7f321"
        />
        <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
        <Meta />
        <Links />
      </head>
      <body>
        <Outlet />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
