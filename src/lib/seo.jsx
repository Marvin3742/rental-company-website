import { Helmet } from "react-helmet-async";
import { business } from "../data/business";
import { useLang, translate } from "./i18n";

// The www host is the real one (the bare domain redirects to it), so canonical
// URLs point straight at it.
const SITE_URL = "https://www.solimareventrentals.com";

// title and description are given in English and shown in the visitor's language.
export default function SeoHead({ title: enTitle, description: enDescription, path = "/", image }) {
  const lang = useLang((s) => s.lang);
  const title = translate(lang, enTitle);
  const description = translate(lang, enDescription);
  const url = `${SITE_URL}${path}`;
  const fullTitle = title ? `${business.name} | ${title}` : business.name;
  return (
    <Helmet htmlAttributes={{ lang }}>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      <link rel="canonical" href={url} />

      {/* OpenGraph */}
      <meta property="og:type" content="website" />
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={url} />
      <meta property="og:site_name" content={business.name} />
      {image && <meta property="og:image" content={`${SITE_URL}${image}`} />}

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      {description && <meta name="twitter:description" content={description} />}
    </Helmet>
  );
}
