import Container from "../ui/Container";
import Button from "../ui/Button";
import BookButton from "../ui/BookButton";
import { business, hero } from "../../data/content";
import { useT } from "../../lib/i18n";
import "./Hero.css";

export default function Hero() {
  const t = useT();
  return (
    <section className="hero">
      <div className="hero__bg" aria-hidden="true">
        {/* If you change this image, change the preload in index.html too. */}
        <img
          src="/images/hero/hero-tent-night.webp"
          alt=""
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />
      </div>

      <Container className="hero__inner">
        <div className="hero__content">
          <span className="hero__eyebrow">
            {business.serviceAreas.join(" · ")}
          </span>
          <h1 className="hero__title">
            {hero.titleLine1}
            <br />
            <span className="hero__accent">{hero.titleAccent}</span>
          </h1>
          <p className="hero__subtitle">{t(hero.subtitle)}</p>
          <div className="hero__actions">
            <BookButton size="lg" label={t(hero.primaryCta)} showNumber={false} />
            <Button to="/rentals" variant="ghost" size="lg">
              {t(hero.secondaryCta)}
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
