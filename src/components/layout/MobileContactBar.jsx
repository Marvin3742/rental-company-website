import { useState } from "react";
import { useLocation } from "react-router-dom";
import { business } from "../../data/content";
import { telHref } from "../../lib/format";
import { trackEvent } from "../../lib/analytics";
import { useT } from "../../lib/i18n";
import "./MobileContactBar.css";

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
  </svg>
);

const ChatIcon = ({ size = 16 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 20l1.1-4.2A8.4 8.4 0 1 1 21 11.5z" />
  </svg>
);

// Phones only, rentals page only: a small round chat button in the bottom-right
// corner that opens "Call us" / "Text us". Taps on the call link are tracked
// (and count as an Ads call conversion) by the delegated tel: listener in
// analytics.js.
export default function MobileContactBar() {
  const { pathname } = useLocation();
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!pathname.startsWith("/rentals")) return null;
  const digits = business.phone.replace(/\D/g, "");
  return (
    <div className="mobile-contact" role="complementary" aria-label={t("Contact us")}>
      {open && (
        <div className="mobile-contact__menu" id="mobile-contact-menu">
          <a className="mobile-contact__btn" href={telHref(business.phone)} data-track-location="sticky">
            <PhoneIcon />
            {t("Call us")}
          </a>
          <a
            className="mobile-contact__btn"
            href={`sms:+1${digits}`}
            onClick={() => trackEvent("sms_click", { link_location: "sticky" })}
          >
            <ChatIcon />
            {t("Text us")}
          </a>
        </div>
      )}
      <button
        type="button"
        className="mobile-contact__toggle"
        aria-expanded={open}
        aria-controls="mobile-contact-menu"
        aria-label={open ? t("Close") : t("Contact us")}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <span aria-hidden="true">×</span> : <ChatIcon size={22} />}
      </button>
    </div>
  );
}
