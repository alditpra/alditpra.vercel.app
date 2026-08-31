export const DEFAULT_SITE_URL = "https://example.vercel.app/";

/**
 * @param {string | undefined} value
 * @returns {string}
 */
export function normalizeBasePath(value = "") {
  const basePath = value.trim();
  if (!basePath || basePath === "/") return "";
  if (!basePath.startsWith("/")) {
    throw new Error(`BASE_PATH tidak valid: "${value}" harus diawali "/".`);
  }
  if (basePath.endsWith("/")) {
    throw new Error(`BASE_PATH tidak valid: "${value}" tidak boleh diakhiri "/".`);
  }
  if (basePath.includes("//") || /[?#]/.test(basePath)) {
    throw new Error(`BASE_PATH tidak valid: "${value}" harus berupa satu path tanpa query atau hash.`);
  }

  const parsed = new URL(basePath, "https://base.invalid");
  if (parsed.pathname !== basePath) {
    throw new Error(`BASE_PATH tidak valid: "${value}" harus berupa path URL yang sudah ternormalisasi.`);
  }
  return basePath;
}

/**
 * @param {string} value
 * @returns {URL}
 */
export function normalizeSiteUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`SITE_URL tidak valid: "${value}" bukan URL absolut.`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`SITE_URL tidak valid: protokol "${url.protocol}" tidak didukung.`);
  }
  if (url.username || url.password) {
    throw new Error("SITE_URL tidak valid: kredensial tidak boleh disertakan.");
  }
  if (url.search || url.hash) {
    throw new Error("SITE_URL tidak valid: query dan hash tidak boleh disertakan.");
  }

  url.pathname = `${url.pathname.replace(/\/+$/, "")}/`;
  return url;
}

/**
 * Resolve the single canonical site root used by prerendered metadata and endpoints.
 * An explicit BASE_PATH requires an explicit SITE_URL so production metadata cannot
 * silently point at the placeholder project path.
 *
 * @param {string | undefined} siteUrl
 * @param {string | undefined} basePath
 * @returns {string}
 */
export function resolveSiteUrl(siteUrl, basePath = "") {
  const normalizedBase = normalizeBasePath(basePath);
  if (!siteUrl) {
    if (normalizedBase) {
      throw new Error("SITE_URL wajib diisi ketika BASE_PATH tidak kosong.");
    }
    return DEFAULT_SITE_URL;
  }

  const url = normalizeSiteUrl(siteUrl);
  const sitePath = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
  if (sitePath !== normalizedBase) {
    throw new Error(
      `SITE_URL path "${sitePath || "/"}" tidak cocok dengan BASE_PATH "${normalizedBase || "/"}".`
    );
  }
  return url.href;
}

/**
 * @param {string} siteUrl
 * @param {string} pathname
 * @returns {string}
 */
export function absoluteRouteUrl(siteUrl, pathname) {
  const root = normalizeSiteUrl(siteUrl);
  const route = pathname === "/" ? "" : `${pathname.replace(/^\/+|\/+$/g, "")}/`;
  return new URL(route, root).href;
}

/**
 * @param {string} siteUrl
 * @returns {boolean}
 */
export function isPlaceholderSite(siteUrl) {
  const hostname = normalizeSiteUrl(siteUrl).hostname.toLocaleLowerCase("en-US");
  return hostname === "example.github.io"
    || hostname === "example.com"
    || hostname.endsWith(".example")
    || hostname.startsWith("example.");
}
