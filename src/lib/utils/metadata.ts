import type { Profile } from "$lib/types/content";
import {
  absoluteRouteUrl,
  DEFAULT_SITE_URL,
  isPlaceholderSite,
  normalizeBasePath,
  normalizeSiteUrl,
  resolveSiteUrl
} from "$lib/utils/deployment.js";

export {
  absoluteRouteUrl,
  DEFAULT_SITE_URL,
  isPlaceholderSite,
  normalizeBasePath,
  normalizeSiteUrl,
  resolveSiteUrl
};

export interface PageMetadata {
  title: string;
  description: string;
  canonical: string;
  socialImage: string;
  robots: "index, follow" | "noindex, nofollow";
  type: "profile" | "website";
  siteName: string;
  imageAlt: string;
  jsonLd: Record<string, unknown>;
}

export interface MetadataInput {
  siteUrl: string;
  pathname: string;
  title: string;
  description: string;
  type: "profile" | "website";
  profile: Profile;
}

export function buildMetadata(input: MetadataInput): PageMetadata {
  const root = normalizeSiteUrl(input.siteUrl);
  const canonical = absoluteRouteUrl(root.href, input.pathname);
  const socialImage = new URL(input.profile.socialImage || "og-image.png", root).href;
  const sameAs = input.profile.contacts
    .filter((contact) => contact.enabled && contact.external && contact.url.startsWith("https://"))
    .map((contact) => contact.url);

  return {
    title: input.title,
    description: input.description,
    canonical,
    socialImage,
    robots: isPlaceholderSite(root.href) ? "noindex, nofollow" : "index, follow",
    type: input.type,
    siteName: input.profile.name,
    imageAlt: `${input.profile.name} — ${input.profile.role}`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: input.profile.name,
      jobTitle: input.profile.role,
      description: input.profile.description,
      url: root.href,
      image: socialImage,
      sameAs
    }
  };
}
