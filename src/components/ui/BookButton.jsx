import { business } from "../../data/business";
import { telHref, formatPhone } from "../../lib/format";
import Button from "./Button";
import { useT } from "../../lib/i18n";

// Single seam for all "book" CTAs. When real booking software arrives,
// swap this implementation — every CTA on the site updates at once.
export default function BookButton({
  label,
  variant = "primary",
  size = "md",
  showNumber = true,
  className,
}) {
  const t = useT();
  label = label ?? t("Call to Book");
  const text = showNumber ? `${label} · ${formatPhone(business.phone)}` : label;
  return (
    <Button
      href={telHref(business.phone)}
      variant={variant}
      size={size}
      className={className}
      aria-label={t("Call {phone} to book your party", { phone: formatPhone(business.phone) })}
      data-track-location="cta"
    >
      {text}
    </Button>
  );
}
