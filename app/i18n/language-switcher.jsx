import { useLocation, useNavigate } from "react-router";
import { LOCALES } from "./index.js";
import { useI18n } from "./client.jsx";

function GlobeIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="15"
      height="15"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M3 10h14M10 3c2.2 2 3.3 4.4 3.3 7S12.2 15 10 17c-2.2-2-3.3-4.4-3.3-7S7.8 5 10 3z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function LanguageSwitcher() {
  const { locale, t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const onChange = (event) => {
    const params = new URLSearchParams(location.search);
    params.set("locale", event.target.value);
    navigate(
      { pathname: location.pathname, search: `?${params.toString()}` },
      { replace: true, preventScrollReset: true },
    );
  };

  return (
    <label className="rd-lang">
      <GlobeIcon />
      <span className="rd-sr">{t("common.language")}</span>
      <select
        value={locale}
        onChange={onChange}
        aria-label={t("common.language")}
      >
        {LOCALES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
