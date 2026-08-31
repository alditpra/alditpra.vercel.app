import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, relative, resolve } from "node:path";
import { normalizeBasePath } from "../src/lib/utils/deployment.js";

const outputDirectory = resolve(process.argv[2] || ".vercel/output/static");
const port = Number.parseInt(process.argv[3] || "4173", 10);
const productionBasePath = normalizeBasePath(process.env.BASE_PATH);
const mimeTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".woff2", "font/woff2"],
  [".xml", "application/xml; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"]
]);

function resolveRequestPath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, "http://127.0.0.1").pathname);
  } catch {
    return null;
  }

  if (productionBasePath) {
    if (pathname === productionBasePath) pathname = "/";
    else if (pathname.startsWith(`${productionBasePath}/`)) {
      pathname = pathname.slice(productionBasePath.length);
    } else {
      return null;
    }
  }

  let candidate = resolve(outputDirectory, `.${pathname}`);
  const relativePath = relative(outputDirectory, candidate);
  if (relativePath.startsWith("..") || relativePath.includes("\0")) return null;
  if (pathname.endsWith("/")) candidate = resolve(candidate, "index.html");
  else if (existsSync(candidate) && statSync(candidate).isDirectory()) {
    candidate = resolve(candidate, "index.html");
  }
  return candidate;
}

const server = createServer((request, response) => {
  const filePath = resolveRequestPath(request.url || "/");
  if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
    const fallback = resolve(outputDirectory, "404.html");
    response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    if (request.method === "HEAD") response.end();
    else createReadStream(fallback).pipe(response);
    return;
  }

  response.writeHead(200, {
    "Cache-Control": "no-store",
    "Content-Type": mimeTypes.get(extname(filePath)) || "application/octet-stream"
  });
  if (request.method === "HEAD") response.end();
  else createReadStream(filePath).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Test build available at http://127.0.0.1:${port}${productionBasePath}/`);
});

const closeServer = () => server.close(() => process.exit(0));
process.on("SIGINT", closeServer);
process.on("SIGTERM", closeServer);
