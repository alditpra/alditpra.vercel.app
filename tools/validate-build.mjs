import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, resolve } from "node:path";
import {
  absoluteRouteUrl,
  isPlaceholderSite,
  normalizeBasePath,
  resolveSiteUrl
} from "../src/lib/utils/deployment.js";

const configuredBase = normalizeBasePath(process.env.BASE_PATH);
const buildOutput = resolve(process.argv[2] || ".vercel/output");
const outputDirectory = resolve(buildOutput, `static${configuredBase}`);
const functionsDirectory = resolve(buildOutput, "functions");
const projectDirectory = resolve(import.meta.dirname, "..");
const siteUrl = resolveSiteUrl(process.env.SITE_URL, configuredBase);
const expectedRobots = isPlaceholderSite(siteUrl) ? "noindex, nofollow" : "index, follow";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function read(relativePath) {
  const path = resolve(outputDirectory, relativePath);
  assert(existsSync(path), `Artefak tidak ditemukan: ${relativePath}`);
  return readFileSync(path, "utf8");
}

function filesIn(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = resolve(directory, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertTagAttribute(html, marker, attribute, expected, label) {
  const tag = html.match(new RegExp(`<[^>]+${escapeRegExp(marker)}[^>]*>`))?.[0];
  assert(tag, `${label} kehilangan tag ${marker}.`);
  assert(
    new RegExp(`\\b${attribute}="${escapeRegExp(expected)}"`).test(tag),
    `${label} memiliki ${attribute} yang salah; diharapkan ${expected}.`
  );
}

function assertPageMetadata(html, label, expectedCanonical) {
  const markers = [
    'name="description"',
    'name="robots"',
    'rel="canonical"',
    'property="og:title"',
    'property="og:description"',
    'property="og:image"',
    'name="twitter:card"',
    'name="twitter:title"',
    'type="application/ld+json"',
    'rel="icon"',
    "manrope-latin-variable.woff2",
    "jetbrains-mono-latin-variable.woff2"
  ];
  markers.forEach((marker) => {
    assert(html.includes(marker), `${label} kehilangan metadata/aset: ${marker}`);
  });
  assert(!html.includes("{structuredData}"), `${label} memuat structured data yang tidak terkompilasi.`);
  assertTagAttribute(html, 'rel="canonical"', "href", expectedCanonical, `${label} canonical`);
  assertTagAttribute(html, 'property="og:url"', "content", expectedCanonical, `${label} Open Graph URL`);
  assertTagAttribute(html, 'name="robots"', "content", expectedRobots, `${label} robots`);
}

function hasBrokenRootPath(html) {
  const paths = [...html.matchAll(/\b(?:src|href)="(\/(?!\/)[^"]*)"/g)]
    .map((match) => match[1]);
  return paths.some((path) => !configuredBase || (
    path !== configuredBase && !path.startsWith(`${configuredBase}/`)
  ));
}

assert(existsSync(outputDirectory), `Direktori statis Vercel tidak ditemukan: ${outputDirectory}`);
assert(existsSync(functionsDirectory), "Direktori Vercel Functions tidak ditemukan.");

const home = read("index.html");
const drive = read("drive/index.html");
const notFound = read("404.html");
const robots = read("robots.txt");
const sitemap = read("sitemap.xml");
const outputFiles = filesIn(outputDirectory);
const functionFiles = filesIn(functionsDirectory);
const JavaScript = outputFiles
  .filter((path) => extname(path) === ".js")
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
const functionJavaScript = functionFiles
  .filter((path) => extname(path) === ".js" || extname(path) === ".mjs")
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
const css = outputFiles
  .filter((path) => extname(path) === ".css")
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
const expectedHomeUrl = absoluteRouteUrl(siteUrl, "/");
const expectedDriveUrl = absoluteRouteUrl(siteUrl, "/drive/");
const expectedSitemapUrl = absoluteRouteUrl(siteUrl, "/sitemap.xml").replace(/\/$/, "");

assertPageMetadata(home, "Beranda", expectedHomeUrl);
assertPageMetadata(drive, "Halaman Drive", expectedDriveUrl);

["beranda", "ai-context", "prompt-lab", "model-podium", "favorit", "contextGrid", "promptGrid"]
  .forEach((id) => assert(home.includes(`id=\"${id}\"`), `Bagian beranda hilang: ${id}`));
["drive", "driveGrid"]
  .forEach((id) => assert(drive.includes(`id=\"${id}\"`), `Bagian Drive hilang: ${id}`));
assert((drive.match(/data-drive-skeleton/g) || []).length === 6, "Skeleton Drive awal tidak lengkap.");

assert((home.match(/class="noscript-list"/g) || []).length === 2, "Fallback tanpa JavaScript beranda tidak lengkap.");
assert(drive.includes("Aktifkan JavaScript"), "Fallback tanpa JavaScript halaman Drive tidak lengkap.");
assert(home.includes('lang="id-ID"'), "Locale dokumen bukan id-ID.");
assert(home.includes('data-theme="lime"'), "Palet awal Lime tidak dirender.");
assert(home.includes('name="color-scheme" content="dark"'), "Color scheme dark tidak dikunci.");

for (const html of [home, drive]) {
  assert(!/hugo/i.test(html), "Artefak HTML masih menyebut Hugo.");
  assert(!/\/data\/(contexts|prompts)\.json/i.test(html), "Artefak masih memuat katalog JSON saat runtime.");
  assert(!hasBrokenRootPath(html), "Artefak memuat path aset root yang tidak base-safe.");
}

assert(notFound.includes("Halaman tidak ditemukan"), "404 statis tidak memiliki pesan yang benar.");
assert(notFound.includes('name="robots" content="noindex, nofollow"'), "404 statis harus noindex.");
assert(!notFound.includes('type="module"'), "404 statis tidak boleh menjadi SPA fallback.");
assert(
  notFound.includes(`href="${configuredBase}/profile-cat.png"`),
  "404 statis memuat favicon yang tidak sesuai BASE_PATH."
);
assert(
  notFound.includes(`href="${configuredBase}/"`),
  "404 statis memuat tautan beranda yang tidak sesuai BASE_PATH."
);
assert(robots.includes("User-agent: *"), "robots.txt tidak valid.");
assert(
  robots.includes(isPlaceholderSite(siteUrl) ? "Disallow: /" : "Allow: /"),
  "robots.txt memiliki directive yang tidak sesuai SITE_URL."
);
assert(robots.includes(`Sitemap: ${expectedSitemapUrl}`), "robots.txt tidak menunjuk sitemap SITE_URL.");
assert((sitemap.match(/<url>/g) || []).length === 2, "Sitemap harus memuat tepat dua URL.");
const sitemapLocations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert(
  JSON.stringify(sitemapLocations) === JSON.stringify([expectedHomeUrl, expectedDriveUrl]),
  `Sitemap tidak sesuai SITE_URL; diharapkan ${expectedHomeUrl} dan ${expectedDriveUrl}.`
);

assert(css.includes(".profile-orbit"), "CSS hero tidak masuk ke artefak.");
assert(css.includes(".prompt-workspace"), "CSS Prompt Builder tidak masuk ke artefak.");
assert(css.includes(".context-card"), "CSS AI Context tidak masuk ke artefak.");
assert(css.includes(".drive-browser"), "CSS halaman Drive tidak masuk ke artefak.");
assert(css.includes(".drive-skeleton"), "CSS skeleton Drive tidak masuk ke artefak.");
assert(css.includes("html[data-theme=cyan]"), "Palet Cyan tidak masuk ke CSS.");
assert(css.includes("html[data-theme=violet]"), "Palet Violet tidak masuk ke CSS.");
assert(css.includes("html[data-theme=coral]"), "Palet Coral tidak masuk ke CSS.");
assert(JavaScript.includes("orbit-favorites"), "Penyimpanan favorit tidak masuk ke bundle.");
assert(!JavaScript.includes("orbit-recent"), "Riwayat lokal masih masuk ke bundle.");
assert(JavaScript.includes("pushState"), "Deep link entitas tidak masuk ke bundle.");
assert(JavaScript.includes("showModal"), "Dialog native tidak masuk ke bundle.");
assert(JavaScript.includes("startViewTransition"), "Transisi navigasi tidak masuk ke bundle.");
assert(JavaScript.includes("/api/drive"), "Klien Drive tidak memanggil endpoint server-side.");
assert(!/fetch\([^)]*\/data\//.test(JavaScript), "Bundle masih mengambil katalog JSON saat runtime.");
assert(
  !JavaScript.includes("GOOGLE_SERVICE_ACCOUNT_JSON"),
  "Nama konfigurasi rahasia Google masuk ke bundle browser."
);
assert(
  functionJavaScript.includes("https://oauth2.googleapis.com/token")
    && functionJavaScript.includes("https://www.googleapis.com/drive/v3/files"),
  "Vercel Function Google Drive tidak masuk ke artefak."
);

for (const asset of [
  "profile-cat.png",
  "og-image.png",
  "fonts/manrope-latin-variable.woff2",
  "fonts/jetbrains-mono-latin-variable.woff2"
]) {
  assert(existsSync(resolve(outputDirectory, asset)), `Aset produksi hilang: ${asset}`);
}

assert(home.includes("profile-cat.png"), "Avatar profil tidak masuk ke halaman beranda.");
assert(home.includes('class="brand__initial">A'), "Logo awal huruf A tidak masuk ke halaman beranda.");
assert(css.includes(".brand__avatar"), "CSS avatar logo header tidak masuk ke artefak.");
assert(css.includes(".brand__mark--avatar"), "CSS transisi logo header tidak masuk ke artefak.");
assert(css.includes(".profile-orbit__portrait img"), "CSS avatar gambar tidak masuk ke artefak.");

assert(
  !outputFiles.some((path) => path.endsWith(".map")),
  "Source map produksi ditemukan; aktifkan hanya bila memang diperlukan."
);

const data = {
  contexts: JSON.parse(readFileSync(resolve(projectDirectory, "src/lib/data/contexts.json"), "utf8")),
  prompts: JSON.parse(readFileSync(resolve(projectDirectory, "src/lib/data/prompts.json"), "utf8")),
  drive: JSON.parse(readFileSync(resolve(projectDirectory, "src/lib/data/drive.json"), "utf8"))
};
data.contexts.forEach((item) => assert(home.includes(item.title), `Konteks hilang: ${item.title}`));
data.prompts.forEach((item) => assert(home.includes(item.title), `Prompt hilang: ${item.title}`));
assert(data.drive.items.length === 0, "drive.json produksi harus kosong karena data dimuat dari endpoint Vercel.");

console.log(
  `Artefak Vercel valid: 2 halaman prerender, 404 mandiri, endpoint Drive, ${data.contexts.length} konteks, dan ${data.prompts.length} prompt.`
);
