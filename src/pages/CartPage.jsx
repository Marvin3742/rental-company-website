import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import SeoHead from "../lib/seo";
import Container from "../components/ui/Container";
import Button from "../components/ui/Button";
import { useCart, selectSubtotalCents } from "../store/cart";
import { formatCents, formatCentsShort } from "../lib/format";
import { useSettings } from "../lib/settings";
import { computeSmallOrderFee } from "../lib/smallOrderFee";
import { trackViewCart } from "../lib/analytics";
import { useT } from "../lib/i18n";
import "./CartPage.css";

export default function CartPage() {
  const items = useCart((s) => s.items);
  const setQuantity = useCart((s) => s.setQuantity);
  const removeItem = useCart((s) => s.removeItem);
  const subtotal = useCart(selectSubtotalCents);
  const settings = useSettings();
  const smallOrderFeeCents = computeSmallOrderFee(subtotal, settings);
  const navigate = useNavigate();
  const t = useT();

  // GA4 funnel: once per visit to the cart with something in it.
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current || items.length === 0) return;
    viewed.current = true;
    trackViewCart(items, subtotal);
  }, [items, subtotal]);

  return (
    <section className="cart-page">
      <Container narrow>
        <SeoHead title="Cart" description="Review your event rental cart." path="/cart" />
        <h1 className="cart-page__title">{t("Your cart")}</h1>

        {items.length === 0 ? (
          <div className="cart-page__empty">
            <p>{t("Your cart is empty.")}</p>
            <Button to="/rentals" variant="primary">
              {t("Browse rentals")}
            </Button>
          </div>
        ) : (
          <>
            <ul className="cart-list">
              {items.map((i) => (
                <li className="cart-row" key={`${i.kind}:${i.slug}`}>
                  <div className="cart-row__media">
                    {i.image && <img src={i.image} alt="" loading="lazy" />}
                  </div>
                  <div className="cart-row__info">
                    <span className="cart-row__name">{t(i.name)}</span>
                    <span className="cart-row__unit">
                      {formatCents(i.unitPriceCents)} / {t(i.unit)}
                    </span>
                  </div>
                  <div className="cart-row__qty">
                    <button
                      type="button"
                      onClick={() => setQuantity(i.kind, i.slug, i.quantity - 1)}
                      aria-label={t("Decrease quantity of {name}", { name: t(i.name) })}
                      disabled={i.quantity <= 1}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={i.quantity}
                      onChange={(e) => setQuantity(i.kind, i.slug, Number(e.target.value))}
                      aria-label={t("Quantity of {name}", { name: t(i.name) })}
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity(i.kind, i.slug, i.quantity + 1)}
                      aria-label={t("Increase quantity of {name}", { name: t(i.name) })}
                    >
                      +
                    </button>
                  </div>
                  <div className="cart-row__total">{formatCents(i.unitPriceCents * i.quantity)}</div>
                  <button
                    type="button"
                    className="cart-row__remove"
                    onClick={() => removeItem(i.kind, i.slug)}
                    aria-label={t("Remove {name} from cart", { name: t(i.name) })}
                  >
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                      <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>

            <div className="cart-summary">
              <div className="cart-summary__row">
                <span>{t("Subtotal")}</span>
                <span className="cart-summary__amount">{formatCents(subtotal)}</span>
              </div>
              {smallOrderFeeCents > 0 && (
                <p className="cart-summary__fee-note">
                  {t("Add {more} more to skip the {fee} small-order fee.", {
                    more: formatCentsShort(settings.smallOrderThresholdCents - subtotal),
                    fee: formatCentsShort(smallOrderFeeCents),
                  })}
                </p>
              )}
              <p className="cart-summary__note">
                {t("Pick your event date and confirm availability at checkout. Taxes and any delivery fee are added there.")}
              </p>
              <Button
                variant="primary"
                size="lg"
                className="cart-summary__checkout"
                onClick={() => navigate("/checkout")}
              >
                {t("Proceed to checkout")}
              </Button>
              <Link to="/rentals" className="cart-summary__continue">
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
                  <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {t("Continue browsing")}
              </Link>
            </div>
          </>
        )}
      </Container>
    </section>
  );
}
