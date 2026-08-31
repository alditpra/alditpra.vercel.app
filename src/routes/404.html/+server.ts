import { base } from "$app/paths";

export const prerender = true;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character] ?? character);
}

export function GET(): Response {
  const home = `${base}/`;
  const asset = (path: string) => `${base}/${path}`;
  const html = `<!doctype html>
<html lang="id-ID" data-theme="lime">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#080a11">
  <meta name="robots" content="noindex, nofollow">
  <title>404 · Halaman tidak ditemukan</title>
  <link rel="icon" href="${escapeHtml(asset("profile-cat.png"))}" type="image/png">
  <style>
    @font-face{font-family:Manrope;src:url('${escapeHtml(asset("fonts/manrope-latin-variable.woff2"))}') format('woff2');font-weight:200 800;font-display:swap}
    :root{color-scheme:dark;font-family:Manrope,system-ui,sans-serif;background:#080a11;color:#f4f0e7}
    *{box-sizing:border-box}body{min-height:100vh;margin:0;background:radial-gradient(circle at 75% 20%,rgba(202,255,90,.12),transparent 34%),#080a11}
    main{display:grid;width:min(1120px,calc(100% - 28px));min-height:100vh;margin:auto;align-content:center;justify-items:start}
    p{max-width:580px;color:#9da2b2;line-height:1.65}.kicker{margin:0 0 12px;color:#caff5a;font-size:.74rem;letter-spacing:.15em;text-transform:uppercase}
    h1{max-width:760px;margin:0;font-size:clamp(2.8rem,10vw,6.8rem);font-weight:800;letter-spacing:-.065em;line-height:.92}
    a{display:inline-flex;min-height:48px;align-items:center;margin-top:18px;padding:11px 18px;border-radius:14px;background:#caff5a;color:#080a11;font-weight:800;text-decoration:none}
    a:focus-visible{outline:3px solid #f4f0e7;outline-offset:4px}
  </style>
</head>
<body>
  <main id="main">
    <p class="kicker">404 / Orbit tersesat</p>
    <h1>Halaman tidak ditemukan.</h1>
    <p>Tautannya mungkin berubah atau halaman yang dicari sudah tidak tersedia.</p>
    <a href="${escapeHtml(home)}">Kembali ke beranda</a>
  </main>
</body>
</html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
