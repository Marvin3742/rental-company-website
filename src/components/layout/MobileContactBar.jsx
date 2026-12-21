import { useLocation } from "react-router-dom";
import { business } from "../../data/content";
import { telHref } from "../../lib/format";
import { trackEvent } from "../../lib/analytics";
import "./MobileContactBar.css";

// Phones only: a call / text bar pinned to the bottom of the screen. Taps on the
// call link are tracked (and count as an Ads call conversion) by the delegated
// tel: listener in analytics.js. Hidden on checkout, where it would cover the
// booking button.
export default function MobileContactBar() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/checkout")) return null;
  const digits = business.phone.replace(/\D/g, "");
  return (
    <div className="mobile-contact" role="complementary" aria-label="Contact us">
      <a className="mobile-contact__btn" href={telHref(business.phone)} data-track-location="sticky">
        Call us
      </a>
      <a
        className="mobile-contact__btn mobile-contact__btn--text"
        href={`sms:+1${digits}`}
        onClick={() => trackEvent("sms_click", { link_location: "sticky" })}
      >
        Text us
      </a>
    </div>
  );
}
