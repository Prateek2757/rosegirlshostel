import { site } from "@/lib/data/site";
import { faqs } from "@/lib/data/faqs";

/** Homepage identity and preferred image for search engines. */
export function WebsiteJsonLd() {
  const imageId = `${site.url}#primaryimage`;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site.url}#website`,
        url: site.url,
        name: site.name,
        publisher: { "@id": `${site.url}#hostel` },
      },
      {
        "@type": "WebPage",
        "@id": `${site.url}#webpage`,
        url: site.url,
        name: site.title,
        description: site.description,
        isPartOf: { "@id": `${site.url}#website` },
        about: { "@id": `${site.url}#hostel` },
        primaryImageOfPage: { "@id": imageId },
      },
      {
        "@type": "ImageObject",
        "@id": imageId,
        url: new URL(site.image.url, site.url).href,
        contentUrl: new URL(site.image.url, site.url).href,
        width: site.image.width,
        height: site.image.height,
        caption: site.image.alt,
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

/**
 * Structured data for local SEO. Rendered once in the root layout so every
 * page carries the LocalBusiness/Hostel entity.
 */
export function HostelJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "Hostel",
    "@id": `${site.url}#hostel`,
    name: site.name,
    description: site.description,
    url: site.url,
    logo: new URL(site.logo, site.url).href,
    image: new URL(site.image.url, site.url).href,
    telephone: site.phone,
    hasMap: site.mapUrl,
    geo: {
      "@type": "GeoCoordinates",
      latitude: site.address.lat,
      longitude: site.address.lng,
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: `${site.address.street}, Mid Baneshwor`,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      postalCode: site.address.postalCode,
      addressCountry: "NP",
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

/** FAQPage schema — rendered on pages that show the FAQ accordion. */
export function FaqJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

/** BreadcrumbList schema for inner pages. */
export function BreadcrumbJsonLd({ items }: { items: { name: string; href: string }[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", href: "/" }, ...items].map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: new URL(item.href, site.url).href,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
