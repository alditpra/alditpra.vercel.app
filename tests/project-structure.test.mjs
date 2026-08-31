import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("SvelteKit Vercel toolchain replaces Hugo and GitHub Pages", () => {
  assert.equal(existsSync("svelte.config.js"), true);
  assert.equal(existsSync("src/routes/+layout.svelte"), true);

  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  assert.match(pkg.scripts.build, /validate.*vite build/);
  assert.equal(pkg.devDependencies["@sveltejs/adapter-vercel"], "6.3.4");
  assert.equal(pkg.devDependencies["@sveltejs/adapter-static"], undefined);
  assert.equal(existsSync("src/routes/api/drive/+server.ts"), true);
  assert.equal(existsSync(".github/workflows/pages.yaml"), false);
  assert.equal(existsSync("hugo.toml"), false);
  assert.equal(existsSync("layouts/_default/baseof.html"), false);
  assert.equal(existsSync("content/_index.md"), false);
  assert.equal(existsSync("assets/js/app.js"), false);
});
