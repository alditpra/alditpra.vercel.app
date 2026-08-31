import { env } from "$env/dynamic/private";
import { catalogData } from "$lib/data";
import { resolveSiteUrl } from "$lib/utils/metadata";

export const load = () => ({
  catalogData,
  siteUrl: resolveSiteUrl(env.SITE_URL, env.BASE_PATH)
});
