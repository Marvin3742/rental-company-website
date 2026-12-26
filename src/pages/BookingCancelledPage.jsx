import { Link } from "react-router-dom";
import SeoHead from "../lib/seo";
import Container from "../components/ui/Container";
import Button from "../components/ui/Button";
import { useT } from "../lib/i18n";
import "./BookingResult.css";

export default function BookingCancelledPage() {
  const t = useT();
  return (
    <section className="booking-result">
      <Container narrow>
        <SeoHead title="Checkout cancelled" path="/booking/cancelled" />
        <h1 className="booking-result__title">{t("Checkout cancelled")}</h1>
        <p>
          {t("No payment was taken. Your items are still in your cart, so you can pick up right where you left off.")}
        </p>
        <div className="booking-result__actions">
          <Button to="/checkout" variant="primary">{t("Return to checkout")}</Button>
          <Link to="/cart" className="booking-result__link">{t("View cart")}</Link>
        </div>
      </Container>
    </section>
  );
}
