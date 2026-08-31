import { env } from "$env/dynamic/private";
import { absoluteRouteUrl, isPlaceholderSite, resolveSiteUrl } from "$lib/utils/metadata";

export const prerender = true;

export function GET(): Response {
  const siteUrl = resolveSiteUrl(env.SITE_URL, env.BASE_PATH);
  const directive = isPlaceholderSite(siteUrl) ? "Disallow: /" : "Allow: /";
  const sitemap = absoluteRouteUrl(siteUrl, "/sitemap.xml").replace(/\/$/, "");
  return new Response(`User-agent: *\n${directive}\nSitemap: ${sitemap}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" }
  });
}
