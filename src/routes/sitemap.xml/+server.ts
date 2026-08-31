import { env } from "$env/dynamic/private";
import { absoluteRouteUrl, resolveSiteUrl } from "$lib/utils/metadata";

export const prerender = true;

function escapeXml(value: string): string {
  return value.replace(/[<>&'\"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[character] ?? character);
}

export function GET(): Response {
  const siteUrl = resolveSiteUrl(env.SITE_URL, env.BASE_PATH);
  const locations = ["/", "/drive/"]
    .map((pathname) => `  <url><loc>${escapeXml(absoluteRouteUrl(siteUrl, pathname))}</loc></url>`)
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations}\n</urlset>\n`;
  return new Response(xml, {
    headers: { "content-type": "application/xml; charset=utf-8" }
  });
}
