import { useEffect, useState } from "react";
import { adminMe, adminLogout } from "../../lib/admin";
import { markInternalBrowser } from "../../lib/analytics";
import { AdminContext, translate, saveLocale, savedLocale } from "./adminContext";
import AdminLogin from "./AdminLogin";
import BookingsPanel from "./BookingsPanel";
import LeadsPanel from "./LeadsPanel";
import FinancesPanel from "./FinancesPanel";
import InventoryPanel from "./InventoryPanel";
import PackagesPanel from "./PackagesPanel";
import BlackoutsPanel from "./BlackoutsPanel";
import DiscountsPanel from "./DiscountsPanel";
import SettingsPanel from "./SettingsPanel";
import UsersPanel from "./UsersPanel";
import "./Admin.css";

// viewer: shown to read-only accounts too. The server enforces the same split.
const TABS = [
  { id: "bookings", label: "Bookings", Panel: BookingsPanel, viewer: true },
  { id: "leads", label: "Leads", Panel: LeadsPanel, viewer: true },
  { id: "finances", label: "Finances", Panel: FinancesPanel, viewer: true },
  { id: "inventory", label: "Inventory", Panel: InventoryPanel, viewer: true },
  { id: "packages", label: "Packages", Panel: PackagesPanel },
  { id: "blackouts", label: "Blackout dates", Panel: BlackoutsPanel },
  { id: "discounts", label: "Discounts", Panel: DiscountsPanel },
  { id: "settings", label: "Settings", Panel: SettingsPanel },
  { id: "users", label: "Users", Panel: UsersPanel },
];

export default function AdminApp() {
  const [auth, setAuth] = useState("checking"); // checking | authed | anon
  const [me, setMe] = useState(null); // { email, name, role, locale }
  const [locale, setLocale] = useState(savedLocale);
  const [tab, setTab] = useState("bookings");

  // Keep the owner's own devices out of Analytics and Ads.
  useEffect(() => markInternalBrowser(), []);

  const signedIn = (user) => {
    setMe(user);
    setLocale(user.locale === "es" ? "es" : "en");
    saveLocale(user.locale === "es" ? "es" : "en");
    setTab("bookings");
    setAuth("authed");
  };

  useEffect(() => {
    adminMe()
      .then(signedIn)
      .catch(() => setAuth("anon"));
  }, []);

  const t = (text) => translate(locale, text);
  const switchLocale = () => {
    const next = locale === "es" ? "en" : "es";
    setLocale(next);
    saveLocale(next);
  };

  if (auth === "checking") {
    return <div className="admin-loading">{t("Loading…")}</div>;
  }

  if (auth === "anon") {
    return <AdminLogin locale={locale} onLoggedIn={signedIn} />;
  }

  const isMaster = me.role === "MASTER";
  const tabs = TABS.filter((x) => isMaster || x.viewer);
  const ActivePanel = (tabs.find((x) => x.id === tab) ?? tabs[0]).Panel;

  return (
    <AdminContext.Provider value={{ role: me.role, locale, me }}>
      <div className="admin">
        <aside className="admin__sidebar">
          <div className="admin__brand">
            <img src="/images/Solimar.webp" alt="Solimar" className="admin__logo" />
          </div>

          <nav className="admin__nav">
            {tabs.map((x) => (
              <button
                key={x.id}
                type="button"
                className={`admin__nav-item ${tab === x.id ? "is-active" : ""}`}
                onClick={() => setTab(x.id)}
              >
                {t(x.label)}
              </button>
            ))}
          </nav>

          <div className="admin__account">
            {me.name && <span className="admin__name">{me.name}</span>}
            <span className="admin__email">{me.email}</span>
            {!isMaster && <span className="admin__role">{t("Read-only access")}</span>}
            <button type="button" className="admin__logout" onClick={switchLocale}>
              {locale === "es" ? "English" : "Español"}
            </button>
            <button
              type="button"
              className="admin__logout"
              onClick={() =>
                adminLogout()
                  .catch(() => {})
                  .finally(() => {
                    setMe(null);
                    setAuth("anon");
                  })
              }
            >
              {t("Log out")}
            </button>
          </div>
        </aside>

        <main className="admin__main">
          {!isMaster && (
            <p className="admin-note admin-readonly-banner">
              {t("You have read-only access: you can look at everything here, but you can't change anything.")}
            </p>
          )}
          <ActivePanel key={tab} />
        </main>
      </div>
    </AdminContext.Provider>
  );
}
