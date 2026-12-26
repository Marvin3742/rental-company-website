import { Link } from "react-router-dom";
import Container from "../ui/Container";
import { business, footer as footerContent } from "../../data/content";
import { telHref, formatPhone, mailtoHref } from "../../lib/format";
import { useT } from "../../lib/i18n";
import "./Footer.css";

export default function Footer() {
  const year = new Date().getFullYear();
  const t = useT();
  return (
    <footer className="site-footer">
      <Container>
        <div className="site-footer__grid">
          <div>
            <p className="site-footer__brand">
              <img src="/images/Solimar.webp" alt={business.name} className="site-footer__logo" />
            </p>
          </div>

          <div>
            <h3 className="site-footer__heading">{footerContent.contactHeading}</h3>
            <ul className="site-footer__list">
              <li>
                <a href={telHref(business.phone)} data-track-location="footer">
                  <span aria-hidden="true"></span> {formatPhone(business.phone)}
                </a>
              </li>
              <li>
                <a href={mailtoHref(business.email)}>
                  <span aria-hidden="true"></span> {business.email}
                </a>
              </li>
              <li>
                <a href={business.Facebook} target="_blank" rel="noreferrer">
                  <span aria-hidden="true"></span> {t("Follow us on Facebook")}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="site-footer__heading">{footerContent.servingHeading}</h3>
            <ul className="site-footer__list">
              {business.serviceAreas.map((area) => (
                <li key={area}>{area}{footerContent.serviceAreaSuffix}</li>
              ))}
            </ul>
            <p className="site-footer__hours">{t(business.hours)}</p>
          </div>
        </div>

        <div className="site-footer__bottom">
          <p>
            © {year} {business.name}. {t("Family-owned in {city}.", { city: business.city })}{" "}
            <Link to="/privacy">{t("Privacy Policy")}</Link>
          </p>
          <p>
            {t(footerContent.bottomCta)} —{" "}
            <a href={telHref(business.phone)} data-track-location="footer">
              {formatPhone(business.phone)}
            </a>
          </p>
        </div>
      </Container>
    </footer>
  );
}
