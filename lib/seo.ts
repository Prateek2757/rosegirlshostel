import type { Metadata } from "next";
import { site } from "@/lib/data/site";

/** Keep each page's canonical URL and share preview aligned. */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = new URL(path, site.url).href;
  const fullTitle = `${title} | ${site.name}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: site.name,
      url,
      title: fullTitle,
      description,
      images: [{ ...site.image, url: new URL(site.image.url, site.url).href }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [{ url: new URL(site.image.url, site.url).href, alt: site.image.alt }],
    },
  };
}
