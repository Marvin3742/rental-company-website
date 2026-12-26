import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Container from "../ui/Container";
import Image from "../ui/Image";
import AddToCartButton from "../cart/AddToCartButton";
import { fetchProducts } from "../../lib/catalog";
import { formatPrice } from "../../lib/format";
import { productEntry } from "../../store/cart";
import { popularRentalsSection as copy } from "../../data/content";
import { useT } from "../../lib/i18n";
import "./PopularRentals.css";

export default function PopularRentals() {
  const [items, setItems] = useState(null); // null = loading
  const t = useT();

  useEffect(() => {
    let cancelled = false;
    fetchProducts()
      .then((all) => {
        if (cancelled) return;
        const bySlug = new Map(all.map((p) => [p.slug, p]));
        setItems(
          copy.items
            .filter(({ slug }) => bySlug.has(slug))
            .map(({ slug, quantity = 1 }) => ({ ...bySlug.get(slug), addQuantity: quantity }))
        );
      })
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
  }, []);

  if (items !== null && items.length === 0) return null;

  return (
    <section className="popular" aria-labelledby="popular-title">
      <Container>
        <h2 id="popular-title" className="popular__title">{t(copy.title)}</h2>

        <div className="popular__grid">
          {items === null
            ? copy.items.map(({ slug }) => <div key={slug} className="popular__card popular__card--loading" aria-hidden="true" />)
            : items.map((item) => (
                <article key={item.slug} className="popular__card">
                  <Link to="/rentals" className="popular__media" tabIndex={-1} aria-hidden="true">
                    {item.images?.[0] && <Image src={item.images[0]} alt="" />}
                  </Link>
                  <div className="popular__body">
                    <h3 className="popular__name">
                      <Link to="/rentals">{t(item.name)}</Link>
                    </h3>
                    <p className="popular__price">
                      <span className="popular__amount">{formatPrice(item.priceCents / 100)}</span>
                      <span className="popular__unit">/ {t(item.unit)}</span>
                    </p>
                    <AddToCartButton
                      entry={productEntry(item)}
                      quantity={item.addQuantity}
                      size="sm"
                      className="popular__cta"
                      ariaLabel={
                        item.addQuantity > 1
                          ? t("Add {n} {name} to cart", { n: item.addQuantity, name: t(item.name) })
                          : t("Add {name} to cart", { name: t(item.name) })
                      }
                    />
                  </div>
                </article>
              ))}
        </div>

        <p className="popular__more">
          <Link to="/rentals">{t(copy.cta)} →</Link>
        </p>
      </Container>
    </section>
  );
}
