import clsx from "clsx";
import Image from "../ui/Image";
import AddToCartButton from "../cart/AddToCartButton";
import { formatPrice } from "../../lib/format";
import { packageEntry } from "../../store/cart";
import { useT } from "../../lib/i18n";
import "./PackageCard.css";

export default function PackageCard({ pkg, featured = false }) {
  const t = useT();
  const name = t(pkg.name);
  // The items' regular total, struck through, when the package costs less.
  const savingsCents = (pkg.regularCents ?? 0) - pkg.priceCents;
  return (
    <article className={clsx("package-card", featured && "package-card--featured")}>
      <div className="package-card__media">
        {pkg.image && <Image src={pkg.image} alt={t("{name} setup", { name })} />}
        {pkg.badge && (
          <span className="package-card__badge">{t(pkg.badge)}</span>
        )}
      </div>

      <div className="package-card__body">
        <header className="package-card__head">
          <h3 className="package-card__name">{name}</h3>
          <p className="package-card__price">
            <span className="package-card__amount">{formatPrice(pkg.priceCents / 100)}</span>
            <span className="package-card__price-suffix">/ {t("day")}</span>
          </p>
        </header>

        {savingsCents > 0 && (
          <p className="package-card__savings">
            <span className="package-card__regular">{formatPrice(pkg.regularCents / 100)}</span>
          </p>
        )}

        {pkg.tagline && <p className="package-card__tagline">{t(pkg.tagline)}</p>}

        <ul className="package-card__includes">
          {pkg.includes.map((item) => (
            <li key={item}>
              <svg className="package-card__check" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <path
                  d="M4.5 10.5l3.5 3.5L15.5 6.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t(item)}
            </li>
          ))}
        </ul>

        <AddToCartButton
          entry={packageEntry(pkg)}
          variant="primary"
          size="lg"
          className="package-card__cta"
          ariaLabel={t("Add {name} to cart", { name })}
        />
      </div>
    </article>
  );
}
