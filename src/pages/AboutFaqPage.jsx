import SeoHead from "../lib/seo";
import Container from "../components/ui/Container";
import SectionHeading from "../components/ui/SectionHeading";
import Image from "../components/ui/Image";
import FaqAccordion from "../components/faq/FaqAccordion";
import { about, faqSection as faqSectionContent, business } from "../data/content";
import { telHref, formatPhone } from "../lib/format";
import { useT } from "../lib/i18n";
import "./AboutFaqPage.css";

export default function AboutFaqPage() {
  const t = useT();
  return (
    <>
      <SeoHead
        title="About & FAQ"
        description={about.seo.description}
        path="/about"
      />

      <section className="about">
        <Container>
          <div className="about__grid">
            <div className="about__copy">
              <span className="about__eyebrow">{t(about.eyebrow)}</span>
              <h1 className="about__headline">{t(about.headline)}</h1>
              {about.paragraphs.map((p, i) => (
                <p key={i}>{t(p)}</p>
              ))}
              <p className="about__mission">{t(about.mission)}</p>
              <p className="about__closer">{t(about.closer)}</p>
            </div>

            <div className="about__media">
              <Image src="/images/about/naples-pier.jpg" alt={t("Solimar Party Rentals setup")} eager />
            </div>

          </div>
        </Container>
      </section>

      <section className="faq-section">
        <Container narrow>
          <SectionHeading
            eyebrow={t(faqSectionContent.eyebrow)}
            title={t(faqSectionContent.title)}
            subtitle={t(faqSectionContent.subtitle)}
          />
          <FaqAccordion />

          <div className="faq-section__close">
            <p>{t(faqSectionContent.followUpLine1)}</p>
            <p>
              {t("Call us at")}{" "}
              <a href={telHref(business.phone)} data-track-location="about">
                {formatPhone(business.phone)}
              </a>{" "}
              {t(faqSectionContent.followUpLine2)}
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}
