import { useEffect, useState } from "react";
import SeoHead from "../lib/seo";
import Container from "../components/ui/Container";
import PackageCard from "../components/packages/PackageCard";
import InventoryCard from "../components/inventory/InventoryCard";
import { fetchProducts, fetchPackages } from "../lib/catalog";
import { rentalsPage as rentalsPageContent } from "../data/content";
import { trackViewItemList } from "../lib/analytics";
import { useT } from "../lib/i18n";
import { useSettings } from "../lib/settings";
import { settingsCopy } from "../lib/settingsCopy";
import "./RentalsPage.css";

export default function RentalsPage() {
  const [items, setItems] = useState(null); // null = loading
  const [packages, setPackages] = useState(null);
  const [error, setError] = useState(null);
  const t = useT();
  const settings = useSettings();
  const { pitch } = rentalsPageContent;

  useEffect(() => {
    let cancelled = false;
    fetchProducts()
      .then((data) => {
        if (cancelled) return;
        setItems(data);
        trackViewItemList("Rentals", data);
      })
      .catch((e) => !cancelled && setError(e.message));
    fetchPackages()
      .then((data) => !cancelled && setPackages(data))
      .catch(() => !cancelled && setPackages([]));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <SeoHead
        title="Rentals"
        description={rentalsPageContent.seo.description}
        path="/rentals"
      />

      {/* Tents, tables & chairs */}
      <section className="rentals-items" id="tents-tables-chairs">
        <h1 className="rentals-banner">{t(rentalsPageContent.tentsSection.title)}</h1>
        <Container>
          {/* Why book with us, right under the banner */}
          <ul className="rentals-pitch" aria-label={t("Why book with us")}>
            {pitch.points.map((point, i) => {
              const text = settingsCopy(t.copy(point), settings);
              // A settings-dependent point waits for the settings instead of showing "…".
              if (text.includes("…")) return null;
              return <li key={i}>{text}</li>;
            })}
          </ul>
          {error && <p className="rentals-items__status">{t("Couldn’t load rentals. Please refresh.")}</p>}
          {!error && items === null && <p className="rentals-items__status">{t("Loading rentals…")}</p>}
          <div className="rentals-items__list">
            {items?.filter((item) => item.category === "TENTS_TABLES_CHAIRS").map((item) => (
              <InventoryCard key={item.slug} item={item} />
            ))}
          </div>
        </Container>
      </section>

      {/* Inflatables */}
      {(items === null || items.some((item) => item.category === "INFLATABLES")) && (
        <section className="rentals-items" id="inflatables">
          <h1 className="rentals-banner">{t(rentalsPageContent.inflatablesSection.title)}</h1>
          <Container>
            <div className="rentals-items__list">
              {items?.filter((item) => item.category === "INFLATABLES").map((item) => (
                <InventoryCard key={item.slug} item={item} />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Packages */}
      <section className="rentals-packages">
        <h2 className="rentals-banner">{t(rentalsPageContent.packagesSection.title)}</h2>
        <Container>
          {rentalsPageContent.packagesSection.subtitle && (
            <p className="rentals-packages__subtitle">
              {t(rentalsPageContent.packagesSection.subtitle)}
            </p>
          )}
          <div className="rentals-packages__grid">
            {(packages ?? []).map((p) => (
              <PackageCard key={p.slug} pkg={p} featured />
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
