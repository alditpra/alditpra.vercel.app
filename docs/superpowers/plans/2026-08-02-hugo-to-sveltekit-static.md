# Hugo to SvelteKit Static Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (\`- [ ]\`) syntax for tracking.

**Goal:** Replace the Hugo build and DOM renderer with a prerendered, typed SvelteKit static site that preserves Orbit Akademik's appearance and behavior.

**Architecture:** SvelteKit prerenders two routes from typed local JSON. A root application state coordinates local collections, theme, search, toast messages, and URL-backed dialogs. Page components keep catalog query and pagination state local. Svelte actions own DOM effects and clean up listeners during navigation.

**Tech Stack:** Node.js 22.12+, Svelte 5.56.8, SvelteKit 2.70.2, adapter-static 3.0.10, Vite 8.2.0, TypeScript 6.0.3, Vitest 4.1.10, Playwright 1.62.1, Axe Playwright 4.12.1.

## Global Constraints

- Keep routes / and /mata-kuliah/ with trailing slashes.
- Use SSR and prerendering. Do not create an SPA fallback.
- Import all content JSON at build time. Do not fetch catalog JSON in the browser.
- Preserve the current DOM classes, important IDs, text, SVG paths, responsive breakpoints, four dark palettes, deep links, browser storage keys, and no-JavaScript access.
- Use BASE_PATH for project-site deployment and SITE_URL for absolute metadata.
- Add no production dependency beyond Svelte and the SvelteKit runtime.
- Keep Node.js at 22.12 or newer because Vite 8 requires Node.js 22.12+ on the Node 22 line.
- Run content validation before every production build.
- Use apply_patch for hand-written edits. Formatting and package-manager lockfile updates may use their native commands.

---

## Target File Map

| Area | Files | Responsibility |
| --- | --- | --- |
| Toolchain | package.json, package-lock.json, svelte.config.js, vite.config.ts, tsconfig.json | Static build, checks, tests, aliases, pinned dependencies |
| Static shell | src/app.html, src/app.css, static/* | Theme bootstrap, global CSS, fonts, favicon, social image |
| Data | src/lib/data/*.json, src/lib/data/index.ts, src/lib/types/content.ts | Single build-time source and typed exports |
| Domain logic | src/lib/utils/catalog.ts, prompt.ts, routes.ts, storage.ts, urls.ts | Pure search, filtering, prompt, URL, storage, and safe-link functions |
| App state | src/lib/state/app.svelte.ts, context.ts | Collections, theme, toast, search, active entity |
| UI primitives | src/lib/components/ui/Icon.svelte, ProviderIcon.svelte, Portrait.svelte | Trusted inline SVG output |
| Layout | src/lib/components/layout/*.svelte | Shared header, ambient, footer, and mobile navigation |
| Catalog | src/lib/components/catalog/*.svelte | Filters, cards, catalogs, and no-script content |
| Dialogs | src/lib/components/dialogs/*.svelte | Search, details, Prompt Builder, clearing local state |
| Home | src/lib/components/sections/*.svelte | Hero, Model Podium, saved collection |
| DOM effects | src/lib/actions/*.ts | Spotlight, tooltip, scroll-spy, transition cleanup |
| Routes | src/routes/** | Server-only shared data load, page options, home, courses, 404, robots, sitemap |
| Quality | tests/**, tools/**, .github/workflows/pages.yaml, README.md | Validation, unit and browser tests, deployment, documentation |

---

### Task 1: Replace the Hugo Toolchain and Establish the Typed Data Boundary

**Files:**
- Create: svelte.config.js
- Create: vite.config.ts
- Create: tsconfig.json
- Create: src/app.d.ts
- Create: src/routes/+layout.svelte
- Create: src/routes/+layout.ts
- Create: src/routes/+layout.server.ts
- Create: src/lib/types/content.ts
- Create: src/lib/data/index.ts
- Move: data/profile.json to src/lib/data/profile.json
- Move: data/navigation.json to src/lib/data/navigation.json
- Move: data/model-podium.json to src/lib/data/model-podium.json
- Move: static/data/courses.json to src/lib/data/courses.json
- Move: static/data/contexts.json to src/lib/data/contexts.json
- Move: static/data/prompts.json to src/lib/data/prompts.json
- Modify: package.json
- Modify: tools/validate-content.mjs
- Test: tests/project-structure.test.mjs

**Interfaces:**
- Produces: CatalogData, Course, ContextItem, PromptItem, Profile, NavigationItem, ModelPodium, EntityType, EntityRoute.
- Produces: catalogData from src/lib/data/index.ts for server-side route loading.
- Consumes: Existing JSON schemas and semantic validation rules.

- [ ] **Step 1: Write a failing structure test**

Create tests/project-structure.test.mjs:

    import assert from "node:assert/strict";
    import { existsSync, readFileSync } from "node:fs";
    import test from "node:test";

    test("SvelteKit static toolchain replaces Hugo", () => {
      assert.equal(existsSync("svelte.config.js"), true);
      assert.equal(existsSync("src/routes/+layout.svelte"), true);
      const pkg = JSON.parse(readFileSync("package.json", "utf8"));
      assert.match(pkg.scripts.build, /validate.*vite build/);
      assert.equal(pkg.devDependencies["@sveltejs/adapter-static"], "3.0.10");
      assert.equal(existsSync("hugo.toml"), false);
    });

- [ ] **Step 2: Run the test and confirm the migration boundary fails**

Run: node --test tests/project-structure.test.mjs

Expected: FAIL because svelte.config.js and src/routes/+layout.svelte do not exist.

- [ ] **Step 3: Replace package.json with pinned build and test commands**

Use this package contract:

    {
      "name": "orbit-akademik-sveltekit",
      "version": "2.0.0",
      "private": true,
      "type": "module",
      "scripts": {
        "dev": "vite dev",
        "validate": "node tools/validate-content.mjs",
        "check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
        "test": "node --test tests/*.test.mjs && vitest run",
        "build": "npm run validate && vite build",
        "preview": "vite preview",
        "validate:build": "node tools/validate-build.mjs build",
        "test:e2e": "playwright test"
      },
      "engines": {
        "node": ">=22.12"
      },
      "devDependencies": {
        "@axe-core/playwright": "4.12.1",
        "@playwright/test": "1.62.1",
        "@sveltejs/adapter-static": "3.0.10",
        "@sveltejs/kit": "2.70.2",
        "@sveltejs/vite-plugin-svelte": "7.2.0",
        "svelte": "5.56.8",
        "svelte-check": "4.7.4",
        "typescript": "6.0.3",
        "vite": "8.2.0",
        "vitest": "4.1.10"
      }
    }

- [ ] **Step 4: Add static adapter, Vite, and TypeScript configuration**

Create svelte.config.js:

    import adapter from "@sveltejs/adapter-static";

    const base = process.env.BASE_PATH || "";

    /** @type {import("@sveltejs/kit").Config} */
    const config = {
      kit: {
        adapter: adapter({
          pages: "build",
          assets: "build",
          fallback: undefined,
          precompress: true,
          strict: true
        }),
        paths: { base }
      }
    };

    export default config;

Create vite.config.ts:

    import { sveltekit } from "@sveltejs/kit/vite";
    import { defineConfig } from "vitest/config";

    export default defineConfig({
      plugins: [sveltekit()],
      build: {
        cssMinify: "lightningcss"
      }
    });

Create tsconfig.json:

    {
      "extends": "./.svelte-kit/tsconfig.json",
      "compilerOptions": {
        "allowJs": true,
        "checkJs": true,
        "esModuleInterop": true,
        "forceConsistentCasingInFileNames": true,
        "resolveJsonModule": true,
        "skipLibCheck": true,
        "sourceMap": true,
        "strict": true,
        "moduleResolution": "bundler"
      }
    }

Create src/app.d.ts:

    declare global {
      namespace App {}
    }

    export {};

- [ ] **Step 5: Define the content types**

Create src/lib/types/content.ts with these exported shapes:

    export type EntityType = "course" | "context" | "prompt";
    export type Palette = "lime" | "cyan" | "violet" | "coral";

    export interface CourseFile {
      type: string;
      name: string;
      size: string;
      url: string;
    }

    export interface Course {
      id: string;
      code: string;
      semester: string;
      title: string;
      description: string;
      category: string;
      tags: string[];
      accent: "lime" | "violet" | "cyan" | "coral" | "gold";
      updated: string;
      folderUrl: string;
      files: CourseFile[];
    }

    export interface ContextItem {
      id: string;
      featured: boolean;
      type: "Persona" | "Workflow" | "Guardrail" | "Instruction";
      category: string;
      title: string;
      summary: string;
      tags: string[];
      lang: string;
      context: string;
    }

    export interface PromptItem {
      id: string;
      featured: boolean;
      category: string;
      title: string;
      summary: string;
      tags: string[];
      prompt: string;
    }

    export interface NavigationItem {
      id: string;
      target: string;
      desktopLabel: string;
      mobileLabel: string;
      icon: string;
      desktop: boolean;
      mobile: boolean;
      mobileOrder?: number;
      order: number;
    }

    export interface Profile {
      name: string;
      role: string;
      description: string;
      socialImage: string;
      hero: { title: string; accent: string; lead: string };
      contacts: Array<{
        id: string;
        label: string;
        icon: string;
        url: string;
        external: boolean;
        enabled: boolean;
      }>;
      expertise: Array<{
        label: string;
        detail?: string;
        accessibleLabel: string;
        accessibleDetail?: string;
        lang?: string;
      }>;
      footerDescription: string;
    }

    export interface ModelItem {
      id: string;
      name: string;
      provider: string;
      icon: string;
      accent: string;
      placement: "podium" | "field";
      rank: 1 | 2 | 3 | null;
      tags: string[];
      summary: string;
      sourceLabel: string;
      sourceUrl: string;
    }

    export interface ModelPodium {
      title: string;
      kicker: string;
      updated: string;
      intro: string;
      instruction: string;
      models: ModelItem[];
    }

    export interface CatalogData {
      courses: Course[];
      contexts: ContextItem[];
      prompts: PromptItem[];
      navigation: NavigationItem[];
      profile: Profile;
      modelPodium: ModelPodium;
    }

    export interface EntityRoute {
      type: EntityType;
      id: string;
    }

- [ ] **Step 6: Move JSON sources and export one immutable catalog**

Use git mv for the six JSON files. Create src/lib/data/index.ts:

    import contextsJson from "./contexts.json";
    import coursesJson from "./courses.json";
    import modelPodiumJson from "./model-podium.json";
    import navigationJson from "./navigation.json";
    import profileJson from "./profile.json";
    import promptsJson from "./prompts.json";
    import type {
      CatalogData,
      ContextItem,
      Course,
      ModelPodium,
      NavigationItem,
      Profile,
      PromptItem
    } from "$lib/types/content";

    export const catalogData: CatalogData = {
      courses: coursesJson as Course[],
      contexts: contextsJson as ContextItem[],
      prompts: promptsJson as PromptItem[],
      navigation: navigationJson as NavigationItem[],
      profile: profileJson as Profile,
      modelPodium: modelPodiumJson as ModelPodium
    };


- [ ] **Step 7: Point content validation at src/lib/data**

Replace old data path constants in tools/validate-content.mjs with:

    const DATA_ROOT = new URL("../src/lib/data/", import.meta.url);
    const dataFiles = {
      profile: new URL("profile.json", DATA_ROOT),
      navigation: new URL("navigation.json", DATA_ROOT),
      podium: new URL("model-podium.json", DATA_ROOT),
      courses: new URL("courses.json", DATA_ROOT),
      contexts: new URL("contexts.json", DATA_ROOT),
      prompts: new URL("prompts.json", DATA_ROOT)
    };

Keep the current schema and semantic rules. Change only path resolution and error labels.

- [ ] **Step 8: Install dependencies and generate the lockfile**

Run: npm install --cache /tmp/orbit-npm-cache

Expected: package-lock.json records the pinned packages without peer dependency errors.

- [ ] **Step 9: Add a minimal root layout so the structure test can pass**

Create src/routes/+layout.svelte:

    <script lang="ts">
      let { children } = $props();
    </script>

    {@render children()}

Create src/routes/+layout.ts:

    export const prerender = true;
    export const ssr = true;
    export const trailingSlash = "always";

Create src/routes/+layout.server.ts:

    import { env } from "$env/dynamic/private";
    import { catalogData } from "$lib/data";

    export const load = () => ({
      catalogData,
      siteUrl: env.SITE_URL || "https://example.github.io/orbit-akademik/"
    });

- [ ] **Step 10: Remove Hugo configuration and run the first gate**

Remove hugo.toml. Keep Hugo templates and assets until their Svelte replacements land.

Run: node --test tests/project-structure.test.mjs

Expected: PASS.

Run: npm run validate

Expected: content counts remain 6 courses, 13 contexts, 20 prompts, and 6 model families.

- [ ] **Step 11: Commit the toolchain and data boundary**

    git add package.json package-lock.json svelte.config.js vite.config.ts tsconfig.json src tools tests/project-structure.test.mjs hugo.toml
    git commit -m "build: establish SvelteKit static toolchain"

---

### Task 2: Port Pure Domain Logic with Unit Tests

**Files:**
- Create: src/lib/utils/catalog.ts
- Create: src/lib/utils/prompt.ts
- Create: src/lib/utils/routes.ts
- Create: src/lib/utils/storage.ts
- Create: src/lib/utils/urls.ts
- Create: tests/domain.test.ts
- Modify: vite.config.ts

**Interfaces:**
- Produces: normalize, getCategoryLayout, filterCourses, filterContexts, filterPrompts, searchCatalogs, getEntity, getValidEntityKeys.
- Produces: extractVariables, buildPrompt, countWords, variableLabel, isLongVariable.
- Produces: readEntityRoute, writeEntityRoute.
- Produces: sanitizeEntityKeys, readStoredArray, writeStoredArray.
- Produces: safeExternalUrl.
- Consumes: EntityType, EntityRoute, CatalogData, and item types from Task 1.

- [ ] **Step 1: Write failing domain tests**

Create tests/domain.test.ts with explicit cases:

    import { describe, expect, it } from "vitest";
    import { buildPrompt, extractVariables } from "../src/lib/utils/prompt";
    import { getCategoryLayout } from "../src/lib/utils/catalog";
    import { readEntityRoute, writeEntityRoute } from "../src/lib/utils/routes";
    import { sanitizeEntityKeys } from "../src/lib/utils/storage";

    describe("prompt helpers", () => {
      it("deduplicates variables and replaces only filled values", () => {
        expect(extractVariables("A {{topik}} B {{topik}} C {{data_penelitian}}"))
          .toEqual(["topik", "data_penelitian"]);
        expect(buildPrompt("A {{topik}} B {{data}}", { topik: "AI", data: "" }))
          .toBe("A AI B {{data}}");
      });
    });

    it("promotes the active overflow category", () => {
      const items = [
        { category: "A" }, { category: "A" },
        { category: "B" }, { category: "B" },
        { category: "C" }, { category: "C" },
        { category: "D" }, { category: "D" },
        { category: "E" }
      ];
      const result = getCategoryLayout(items, "E", 4);
      expect(result.visible.map((item) => item.name)).toContain("E");
    });

    it("keeps unrelated URL state while opening and closing entities", () => {
      const source = new URL("https://site.test/?ref=x#prompt-lab");
      const opened = writeEntityRoute(source, "prompt", "prompt-004");
      expect(opened.searchParams.get("ref")).toBe("x");
      expect(opened.searchParams.get("prompt")).toBe("prompt-004");
      expect(opened.hash).toBe("#prompt-lab");
      expect(readEntityRoute(opened)).toEqual({ type: "prompt", id: "prompt-004" });
      expect(writeEntityRoute(opened, null, null).searchParams.get("ref")).toBe("x");
    });

    it("sanitizes storage keys", () => {
      const valid = new Set(["course:course-001", "prompt:prompt-001"]);
      expect(sanitizeEntityKeys(
        ["bad", "course:course-001", "course:course-001", "prompt:missing"],
        valid,
        200
      )).toEqual(["course:course-001"]);
    });

- [ ] **Step 2: Run tests and confirm missing modules**

Run: npx vitest run tests/domain.test.ts

Expected: FAIL with module resolution errors for src/lib/utils.

- [ ] **Step 3: Implement prompt helpers**

Create src/lib/utils/prompt.ts:

    const VARIABLE_PATTERN = /\{\{([a-zA-Z0-9_]+)\}\}/g;
    const LONG_VALUE_WORDS = new Set([
      "data", "teks", "konteks", "dokumen", "artikel", "transkrip",
      "kode", "referensi", "catatan", "deskripsi", "isi"
    ]);

    export function extractVariables(template: string): string[] {
      const seen = new Set<string>();
      return Array.from(template.matchAll(VARIABLE_PATTERN))
        .map((match) => match[1])
        .filter((name) => {
          if (seen.has(name)) return false;
          seen.add(name);
          return true;
        });
    }

    export function buildPrompt(template: string, values: Record<string, string>): string {
      return template.replace(VARIABLE_PATTERN, (token, name: string) => {
        const value = values[name]?.trim();
        return value ? value : token;
      });
    }

    export function countWords(value: string): number {
      return value.trim() ? value.trim().split(/\s+/).length : 0;
    }

    export function variableLabel(name: string): string {
      return name.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    }

    export function isLongVariable(name: string): boolean {
      return name.split("_").some((part) => LONG_VALUE_WORDS.has(part.toLocaleLowerCase("id-ID")));
    }

- [ ] **Step 4: Implement catalog filtering and search**

Create src/lib/utils/catalog.ts. Export:

    import type { CatalogData, ContextItem, Course, PromptItem } from "$lib/types/content";

    export interface CategoryCount { name: string; count: number }

    export function normalize(value: string): string {
      return value
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLocaleLowerCase("id-ID");
    }

    export function getCategoryLayout<T extends { category: string }>(
      items: T[],
      activeCategory: string,
      limit = 4
    ): { visible: CategoryCount[]; overflow: CategoryCount[] } {
      const counts = new Map<string, number>();
      for (const item of items) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
      const ordered = [...counts].map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "id-ID"));
      const visible = ordered.slice(0, limit);
      const overflow = ordered.slice(limit);
      const activeIndex = overflow.findIndex((item) => item.name === activeCategory);
      if (activeIndex >= 0 && visible.length) {
        const promoted = overflow[activeIndex];
        overflow[activeIndex] = visible[visible.length - 1];
        visible[visible.length - 1] = promoted;
        overflow.sort((a, b) => ordered.indexOf(a) - ordered.indexOf(b));
      }
      return { visible, overflow };
    }

    export function filterCourses(items: Course[], filter: string, query: string): Course[] {
      const needle = normalize(query);
      return items.filter((item) => {
        const matchesFilter = filter === "Semua" || item.semester === filter;
        const haystack = normalize([
          item.title, item.code, item.category, item.semester, ...item.tags
        ].join(" "));
        return matchesFilter && (!needle || haystack.includes(needle));
      });
    }

    export function filterContexts(
      items: ContextItem[], filter: string, query: string
    ): ContextItem[] {
      const needle = normalize(query);
      return [...items].sort((a, b) => Number(b.featured) - Number(a.featured))
        .filter((item) => {
          const haystack = normalize([
            item.title, item.summary, item.type, item.category, ...item.tags, item.context
          ].join(" "));
          return (filter === "Semua" || item.category === filter)
            && (!needle || haystack.includes(needle));
        });
    }

    export function filterPrompts(
      items: PromptItem[], filter: string, query: string
    ): PromptItem[] {
      const needle = normalize(query);
      return [...items].sort((a, b) => Number(b.featured) - Number(a.featured))
        .filter((item) => {
          const haystack = normalize([
            item.title, item.summary, item.category, ...item.tags, item.prompt
          ].join(" "));
          return (filter === "Semua" || item.category === filter)
            && (!needle || haystack.includes(needle));
        });
    }

    export function searchCatalogs(data: CatalogData, query: string) {
      const needle = normalize(query.trim());
      const curated = new Set([
        "course-005", "course-001", "context-001", "context-002",
        "prompt-001", "prompt-004", "prompt-006"
      ]);
      const records = [
        ...data.courses.map((item) => ({ type: "course" as const, item })),
        ...data.contexts.map((item) => ({ type: "context" as const, item })),
        ...data.prompts.map((item) => ({ type: "prompt" as const, item }))
      ];
      return records.filter(({ type, item }) => {
        if (!needle) return curated.has(item.id);
        const fields = type === "course"
          ? [item.title, item.code, item.semester, item.category, ...item.tags]
          : type === "context"
            ? [item.title, item.summary, item.type, item.category, ...item.tags, item.context]
            : [item.title, item.summary, item.category, ...item.tags, item.prompt];
        return normalize(fields.join(" ")).includes(needle);
      }).slice(0, 9);
    }

    export function getValidEntityKeys(data: CatalogData): Set<string> {
      return new Set([
        ...data.courses.map((item) => "course:" + item.id),
        ...data.contexts.map((item) => "context:" + item.id),
        ...data.prompts.map((item) => "prompt:" + item.id)
      ]);
    }

    export function getEntity(
      data: CatalogData,
      type: "course" | "context" | "prompt",
      id: string
    ) {
      if (type === "course") return data.courses.find((item) => item.id === id) ?? null;
      if (type === "context") return data.contexts.find((item) => item.id === id) ?? null;
      return data.prompts.find((item) => item.id === id) ?? null;
    }

- [ ] **Step 5: Implement entity URL, storage, and safe-link helpers**

Create src/lib/utils/routes.ts:

    import type { EntityRoute, EntityType } from "$lib/types/content";

    const ORDER: EntityType[] = ["course", "context", "prompt"];

    export function readEntityRoute(url: URL): EntityRoute | null {
      for (const type of ORDER) {
        const id = url.searchParams.get(type)?.trim();
        if (id) return { type, id };
      }
      return null;
    }

    export function writeEntityRoute(
      source: URL,
      type: EntityType | null,
      id: string | null
    ): URL {
      const next = new URL(source);
      for (const key of ORDER) next.searchParams.delete(key);
      if (type && id) next.searchParams.set(type, id);
      return next;
    }

Create src/lib/utils/storage.ts:

    const ENTITY_KEY = /^(course|context|prompt):[a-zA-Z0-9-]+$/;

    export function sanitizeEntityKeys(
      value: unknown,
      validKeys: Set<string>,
      limit: number
    ): string[] {
      if (!Array.isArray(value)) return [];
      const output: string[] = [];
      const seen = new Set<string>();
      for (const key of value) {
        if (typeof key !== "string" || !ENTITY_KEY.test(key)) continue;
        if (!validKeys.has(key) || seen.has(key)) continue;
        seen.add(key);
        output.push(key);
        if (output.length === limit) break;
      }
      return output;
    }

    export function readStoredArray(key: string): unknown[] {
      try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : [];
      } catch {
        return [];
      }
    }

    export function readStoredString(key: string): string | null {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    }

    export function writeStoredArray(key: string, value: string[]): void {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    }

Create src/lib/utils/urls.ts:

    export function safeExternalUrl(value: string | null | undefined): string | null {
      try {
        const url = new URL(value ?? "");
        return url.protocol === "https:" ? url.href : null;
      } catch {
        return null;
      }
    }

- [ ] **Step 6: Configure Vitest aliases and run unit tests**

Add this test block to vite.config.ts:

    test: {
      include: ["tests/**/*.test.ts"],
      environment: "node"
    }

Run: npm test

Expected: all new domain tests pass.

- [ ] **Step 7: Commit domain logic**

    git add src/lib/utils tests/domain.test.ts vite.config.ts
    git commit -m "test: port catalog and browser domain logic"

---

### Task 3: Build Shared Application State, Metadata, and the Static Shell

**Files:**
- Create: src/app.html
- Create: src/app.css
- Create: src/lib/state/app.svelte.ts
- Create: src/lib/state/context.ts
- Create: src/lib/components/layout/Ambient.svelte
- Create: src/lib/components/layout/Header.svelte
- Create: src/lib/components/layout/Footer.svelte
- Create: src/lib/components/layout/MobileNav.svelte
- Create: src/lib/components/ui/Icon.svelte
- Create: src/lib/ui/icons.ts
- Modify: src/routes/+layout.svelte
- Modify: src/routes/+layout.ts
- Test: tests/app-state.test.ts

**Interfaces:**
- Produces: AppState class with initialize, toggleFavorite, addRecent, clearLocal, openEntity, closeEntity, syncFromUrl, openSearch, closeSearch, showToast, cyclePalette.
- Produces: setAppState and getAppState context functions.
- Consumes: CatalogData, getValidEntityKeys, read/write storage, read/write entity route.

- [ ] **Step 1: Write state tests for collection order and palette migration**

Create tests/app-state.test.ts around pure exports mergeSavedKeys and migratePalette:

    import { describe, expect, it } from "vitest";
    import { mergeSavedKeys, migratePalette } from "../src/lib/state/app.svelte";

    describe("application state helpers", () => {
      it("merges favorites before recent without duplicates", () => {
        expect(mergeSavedKeys(
          ["prompt:prompt-001", "course:course-001"],
          ["course:course-001", "context:context-001"]
        )).toEqual([
          "prompt:prompt-001", "course:course-001", "context:context-001"
        ]);
      });

      it("migrates legacy palettes", () => {
        expect(migratePalette("dark")).toBe("lime");
        expect(migratePalette("light")).toBe("cyan");
        expect(migratePalette("violet")).toBe("violet");
        expect(migratePalette("unknown")).toBe("lime");
      });
    });

- [ ] **Step 2: Implement AppState with runes and browser guards**

Create src/lib/state/app.svelte.ts. Use this public state:

    import { browser } from "$app/environment";
      import type { CatalogData, EntityRoute, EntityType, Palette } from "$lib/types/content";
      import { getEntity, getValidEntityKeys } from "$lib/utils/catalog";
      import { readEntityRoute, writeEntityRoute } from "$lib/utils/routes";
      import {
        readStoredArray, readStoredString, sanitizeEntityKeys, writeStoredArray
      } from "$lib/utils/storage";

    const PALETTES: Palette[] = ["lime", "cyan", "violet", "coral"];

    export function mergeSavedKeys(favorites: string[], recent: string[]): string[] {
      return [...new Set([...favorites, ...recent])];
    }

    export function migratePalette(value: string | null): Palette {
      const migrated = value === "dark" ? "lime" : value === "light" ? "cyan" : value;
      return PALETTES.includes(migrated as Palette) ? migrated as Palette : "lime";
    }

    export class AppState {
      favorites = $state<string[]>([]);
      recent = $state<string[]>([]);
      palette = $state<Palette>("lime");
      activeEntity = $state<EntityRoute | null>(null);
      searchOpen = $state(false);
      clearDialogOpen = $state(false);
      toast = $state("");
      private toastTimer: ReturnType<typeof setTimeout> | null = null;

      constructor(readonly data: CatalogData) {}

      get savedKeys() {
        return mergeSavedKeys(this.favorites, this.recent);
      }

      initialize() {
        if (!browser) return;
        const validEntityKeys = getValidEntityKeys(this.data);
        this.favorites = sanitizeEntityKeys(
          readStoredArray("orbit-favorites"), validEntityKeys, 200
        );
        this.recent = sanitizeEntityKeys(
          readStoredArray("orbit-recent"), validEntityKeys, 8
        );
        this.palette = migratePalette(
          readStoredString("orbit-palette") || readStoredString("orbit-theme")
        );
        this.applyPalette();
        this.syncFromUrl(new URL(location.href));
      }

      isFavorite(type: EntityType, id: string) {
        return this.favorites.includes(type + ":" + id);
      }

      toggleFavorite(type: EntityType, id: string) {
        const key = type + ":" + id;
        this.favorites = this.favorites.includes(key)
          ? this.favorites.filter((item) => item !== key)
          : [key, ...this.favorites].slice(0, 200);
        writeStoredArray("orbit-favorites", this.favorites);
        this.showToast(this.favorites.includes(key)
          ? "Ditambahkan ke tersimpan"
          : "Dihapus dari tersimpan");
      }

      addRecent(type: EntityType, id: string) {
        const key = type + ":" + id;
        this.recent = [key, ...this.recent.filter((item) => item !== key)].slice(0, 8);
        writeStoredArray("orbit-recent", this.recent);
      }

      clearLocal() {
        this.favorites = [];
        this.recent = [];
        writeStoredArray("orbit-favorites", []);
        writeStoredArray("orbit-recent", []);
        this.clearDialogOpen = false;
        this.showToast("Favorit dan riwayat dibersihkan");
      }

      openEntity(type: EntityType, id: string) {
        if (!getEntity(this.data, type, id) || !browser) return;
        const next = writeEntityRoute(new URL(location.href), type, id);
        history.pushState(null, "", next);
        this.activeEntity = { type, id };
        this.addRecent(type, id);
      }

      closeEntity() {
        if (browser) {
          const next = writeEntityRoute(new URL(location.href), null, null);
          history.replaceState(null, "", next);
        }
        this.activeEntity = null;
      }

      syncFromUrl(url: URL) {
        const route = readEntityRoute(url);
        if (route && !getEntity(this.data, route.type, route.id)) {
          history.replaceState(null, "", writeEntityRoute(url, null, null));
          this.activeEntity = null;
          return;
        }
        this.activeEntity = route;
      }

      cyclePalette() {
        const index = PALETTES.indexOf(this.palette);
        this.palette = PALETTES[(index + 1) % PALETTES.length];
        try { localStorage.setItem("orbit-palette", this.palette); } catch {}
        this.applyPalette();
      }

      applyPalette() {
        if (!browser) return;
        document.documentElement.dataset.theme = this.palette;
        const colors = {
          lime: "#080a11", cyan: "#051014", violet: "#0d0915", coral: "#13090d"
        };
        document.querySelector('meta[name="theme-color"]')
          ?.setAttribute("content", colors[this.palette]);
      }

      showToast(message: string) {
        this.toast = message;
        if (this.toastTimer) clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => { this.toast = ""; }, 2400);
      }
    }

- [ ] **Step 3: Add Svelte context access**

Create src/lib/state/context.ts:

    import { getContext, setContext } from "svelte";
    import type { AppState } from "./app.svelte";

    const APP_STATE = Symbol("orbit-app-state");

    export function setAppState(state: AppState): AppState {
      setContext(APP_STATE, state);
      return state;
    }

    export function getAppState(): AppState {
      return getContext<AppState>(APP_STATE);
    }

- [ ] **Step 4: Port the theme bootstrap and global stylesheet**

Create src/app.html from the SvelteKit template. Set lang to id-ID, data-theme to lime, data-app-state to loading, and include this script before %sveltekit.head%:

    <script>
      try {
        const palettes = new Set(["lime", "cyan", "violet", "coral"]);
        const legacy = { dark: "lime", light: "cyan" };
        const saved = localStorage.getItem("orbit-palette")
          || localStorage.getItem("orbit-theme");
        const value = legacy[saved] || saved;
        document.documentElement.dataset.theme = palettes.has(value) ? value : "lime";
      } catch {}
    </script>

Copy assets/css/main.css to src/app.css and remove its two font-face blocks. Put equivalent font-face declarations in src/app.html before %sveltekit.head%. Use %sveltekit.assets%/fonts/manrope-latin-variable.woff2 and %sveltekit.assets%/fonts/jetbrains-mono-latin-variable.woff2 so project-site deployment keeps valid font URLs. Do not reorder the remaining selectors.

- [ ] **Step 5: Port trusted icon constants and shared layout markup**

Move the existing SVG strings from assets/js/core/icons.js and Hugo icon partials into src/lib/ui/icons.ts. Icon.svelte must accept name and output only a matching constant:

    <script lang="ts">
      import { icons } from "$lib/ui/icons";
      let { name }: { name: keyof typeof icons } = $props();
    </script>

    {@html icons[name]}

Port header, footer, ambient, and mobile navigation markup from the matching Hugo partials. Replace Hugo ranges with Svelte each blocks, use paths.base for internal targets, and keep current class names, IDs, labels, data attributes, and SVG output.

- [ ] **Step 6: Wire the root layout**

The root layout must:

    <script lang="ts">
      import { onMount } from "svelte";
      import "../app.css";
      import Ambient from "$lib/components/layout/Ambient.svelte";
      import Footer from "$lib/components/layout/Footer.svelte";
      import Header from "$lib/components/layout/Header.svelte";
      import MobileNav from "$lib/components/layout/MobileNav.svelte";
      import { AppState } from "$lib/state/app.svelte";
      import { setAppState } from "$lib/state/context";

      let { data, children } = $props();
      const app = setAppState(new AppState(data.catalogData));

      onMount(() => {
        app.initialize();
        const sync = () => app.syncFromUrl(new URL(location.href));
        addEventListener("popstate", sync);
        document.documentElement.dataset.appState = "ready";
        return () => removeEventListener("popstate", sync);
      });
    </script>

    <a class="skip-link" href="#main">Lewati ke konten</a>
    <Ambient />
    <Header />
    <div class="page-transition">
      {@render children()}
    </div>
    <Footer />
    <MobileNav />

Add DialogHost and ToastHost in Task 6.

- [ ] **Step 7: Run state tests and type checks**

Run: npm test

Expected: domain and app-state tests pass.

Run: npm run check

Expected: no Svelte or TypeScript errors.

- [ ] **Step 8: Commit the shared shell**

    git add src/app.html src/app.css src/lib/state src/lib/components/layout src/lib/components/ui src/lib/ui src/routes
    git commit -m "feat: add prerendered Svelte application shell"

---

### Task 4: Port Hero, Model Podium, and DOM Effects

**Files:**
- Create: src/lib/components/ui/ProviderIcon.svelte
- Create: src/lib/components/ui/Portrait.svelte
- Create: src/lib/components/sections/Hero.svelte
- Create: src/lib/components/sections/ModelPodium.svelte
- Create: src/lib/actions/model-tooltip.ts
- Create: src/lib/actions/spotlight.ts
- Create: src/lib/actions/page-transition.ts
- Create: src/routes/+page.svelte
- Test: tests/effects.test.ts

**Interfaces:**
- Hero consumes Profile.
- ModelPodium consumes ModelPodium data and modelTooltip action.
- spotlight accepts HTMLElement and returns destroy.
- modelTooltip accepts HTMLElement and returns destroy.
- initializePageTransitions returns a cleanup function.

- [ ] **Step 1: Add unit tests for tooltip geometry and spotlight clamping**

Port the current tooltip and spotlight calculations into tests/effects.test.ts. Keep cases for moving below an overflowing trigger, horizontal viewport clamping, and surface-local coordinates.

Run: npx vitest run tests/effects.test.ts

Expected: FAIL because action helper modules do not exist.

- [ ] **Step 2: Port portrait and provider SVGs without path changes**

Convert layouts/partials/portrait.html into Portrait.svelte and layouts/partials/provider-icon.html into ProviderIcon.svelte. ProviderIcon must use explicit icon branches or trusted SVG constants and must keep the existing brand fill values.

- [ ] **Step 3: Port Hero markup**

Hero.svelte receives profile. It must preserve the section id beranda, the heading structure, enabled email and secondary contacts, six orbit skill positions, accessibility summary, buttons, and profile-orbit DOM order.

- [ ] **Step 4: Port Model Podium markup and tooltip behavior**

ModelPodium.svelte must sort podium models by rank, keep 24 echo elements, retain native popovertarget attributes, and attach the modelTooltip action to the section. The action must reproduce pin, outside click, Escape, viewport positioning, visibility pause, and reduced-motion behavior from assets/js/features/model-podium.js.

- [ ] **Step 5: Implement a single delegated spotlight action**

Port pointer-spotlight.js into spotlight.ts. Read the active element rectangle before CSS writes, schedule one requestAnimationFrame, cache bounds, and invalidate bounds on pointer entry, scroll, and resize. Return cleanup for every event listener and pending frame.

- [ ] **Step 6: Implement SvelteKit page transitions**

Use onNavigate in page-transition.ts. Wrap navigation completion with document.startViewTransition when available and reduced motion is false. Apply and clear the current fallback class for other browsers. Return the onNavigate unsubscribe function.

- [ ] **Step 7: Compose the first home route**

Create src/routes/+page.svelte with Hero and ModelPodium in their final order. Tasks 5 and 6 will insert ContextCatalog, PromptCatalog, and SavedCollection between them.

- [ ] **Step 8: Verify effects and commit**

Run: npm test

Run: npm run check

Expected: both pass.

    git add src/lib/components/ui src/lib/components/sections src/lib/actions src/routes/+page.svelte tests/effects.test.ts
    git commit -m "feat: port hero and model podium"

---

### Task 5: Build Typed Catalog Components

**Files:**
- Create: src/lib/components/catalog/CategoryFilters.svelte
- Create: src/lib/components/catalog/CourseCard.svelte
- Create: src/lib/components/catalog/ContextCard.svelte
- Create: src/lib/components/catalog/PromptCard.svelte
- Create: src/lib/components/catalog/CourseCatalog.svelte
- Create: src/lib/components/catalog/ContextCatalog.svelte
- Create: src/lib/components/catalog/PromptCatalog.svelte
- Create: src/lib/components/catalog/NoscriptCatalog.svelte
- Modify: src/routes/+page.svelte
- Create: src/routes/mata-kuliah/+page.svelte
- Create: src/routes/mata-kuliah/+page.ts
- Test: tests/e2e/catalogs.spec.ts

**Interfaces:**
- Card props contain a typed item and index where required.
- Cards call AppState methods through getAppState.
- CategoryFilters accepts items, active value, gridId, and onSelect.
- Catalog query, filter, and visible count stay inside each catalog component.

- [ ] **Step 1: Write failing browser tests for catalog contracts**

Add tests for:

- Home prerenders four featured contexts and four featured prompts.
- Load-more adds four.
- Search and category filters combine.
- Active overflow categories enter the visible chip row.
- Course route renders six courses and filters by semester.
- JavaScript-disabled pages expose the full noscript catalogs.

Run: npm run test:e2e -- tests/e2e/catalogs.spec.ts

Expected: FAIL because catalog components do not exist.

- [ ] **Step 2: Implement CategoryFilters**

Use getCategoryLayout. Render Semua, four visible category buttons, and a details element for overflow. Each button must set aria-pressed, target the grid through aria-controls, and call onSelect with its category.

- [ ] **Step 3: Port the three card templates**

Translate the exact output from renderCourses, renderContexts, and renderPrompts into Svelte markup. Preserve class names, aria labels, course card order, trusted icon output, snippet length limits, favorite buttons, copy buttons, and open actions. Use interpolation for all content strings.

- [ ] **Step 4: Implement catalog-local state**

CourseCatalog uses filterCourses and renders all results. ContextCatalog and PromptCatalog use their filter helpers, start visibleCount at 4, reset it to 4 when the query or category changes, and add four on load-more. Keep the current result text and empty states.

- [ ] **Step 5: Add no-JavaScript content**

NoscriptCatalog must output the current details-based readable lists. Embed the correct variant inside each catalog section. The interactive grids must still prerender meaningful cards before hydration.

- [ ] **Step 6: Insert catalog routes**

Home order:

    <Hero />
    <ContextCatalog items={data.catalogData.contexts} />
    <PromptCatalog items={data.catalogData.prompts} />
    <ModelPodium />
    <SavedCollection />

SavedCollection arrives in Task 6.

Course route renders main#main.page-main.page-main--courses and CourseCatalog. Add page metadata in Task 8.

- [ ] **Step 7: Run checks and commit**

Run: npm run check

Run: npm test

Run: npm run test:e2e -- tests/e2e/catalogs.spec.ts

Expected: all pass.

    git add src/lib/components/catalog src/routes tests/e2e/catalogs.spec.ts
    git commit -m "feat: migrate build-time catalogs"

---

### Task 6: Add URL-Backed Dialogs, Search, Prompt Builder, and Saved State

**Files:**
- Create: src/lib/components/dialogs/EntityDialog.svelte
- Create: src/lib/components/dialogs/CourseDetail.svelte
- Create: src/lib/components/dialogs/ContextDetail.svelte
- Create: src/lib/components/dialogs/PromptBuilder.svelte
- Create: src/lib/components/dialogs/GlobalSearchDialog.svelte
- Create: src/lib/components/dialogs/ClearLocalDialog.svelte
- Create: src/lib/components/dialogs/DialogHost.svelte
- Create: src/lib/components/layout/ToastHost.svelte
- Create: src/lib/components/sections/SavedCollection.svelte
- Modify: src/routes/+layout.svelte
- Modify: src/routes/+page.svelte
- Test: tests/e2e/dialogs.spec.ts

**Interfaces:**
- DialogHost consumes AppState.activeEntity and getEntity(app.data, type, id).
- EntityDialog exposes native open/close synchronization without duplicating entity identity.
- PromptBuilder receives PromptItem and reads AppState only for collection actions.
- GlobalSearchDialog consumes CatalogData and calls AppState.openEntity.

- [ ] **Step 1: Write failing browser tests**

Cover deep links, invalid IDs, parameter priority, back button closure, preserved query/hash, Ctrl/Cmd+K, slash shortcut, Enter-first-result, empty-query curated results, input reset, copy fallback, Prompt Builder live preview, favorite updates without losing fields, recent order, and clear confirmation.

- [ ] **Step 2: Implement the native EntityDialog shell**

Bind a dialog element, react to active entity changes, call showModal once, and call close when the route clears. Backdrop clicks and close buttons call app.closeEntity. The close event must unlock body scrolling. Escape uses the native cancel event and app.closeEntity.

- [ ] **Step 3: Port three detail views**

CourseDetail keeps file links, folder action, metadata, safe URL checks, and favorite action. ContextDetail keeps full context, copy, word count, and favorite action. PromptBuilder keeps unique variables, long-field selection, live count and preview, reset, final copy, and favorite action.

PromptBuilder must use keyed state by prompt ID. Toggling a favorite must not replace its fields or dialog subtree.

- [ ] **Step 4: Implement global search**

Render up to nine results from searchCatalogs. Opening search sets query to an empty string and clears the input DOM value. Enter opens the first result. Global key handling must ignore shortcuts while the user is typing in an input, textarea, select, or editable element.

- [ ] **Step 5: Implement saved collection and clearing**

SavedCollection maps app.savedKeys through findEntity, labels favorites before recent-only items, disables clear when empty, and opens the clear confirmation dialog. ClearLocalDialog calls app.clearLocal only after confirmation.

- [ ] **Step 6: Mount shared overlays**

Add DialogHost, GlobalSearchDialog, ClearLocalDialog, and ToastHost after MobileNav in +layout.svelte. Insert SavedCollection after ModelPodium on the home route.

- [ ] **Step 7: Run interaction tests and commit**

Run: npm run check

Run: npm test

Run: npm run test:e2e -- tests/e2e/dialogs.spec.ts

Expected: all pass.

    git add src/lib/components/dialogs src/lib/components/layout/ToastHost.svelte src/lib/components/sections/SavedCollection.svelte src/routes tests/e2e/dialogs.spec.ts
    git commit -m "feat: migrate dialogs search and local collection"

---

### Task 7: Complete Mobile Navigation, Theme Ripple, and Accessibility Effects

**Files:**
- Create: src/lib/actions/scroll-spy.ts
- Create: src/lib/actions/theme-ripple.ts
- Modify: src/lib/components/layout/Header.svelte
- Modify: src/lib/components/layout/MobileNav.svelte
- Modify: src/routes/+layout.svelte
- Modify: src/app.css
- Test: tests/navigation.test.ts
- Test: tests/e2e/navigation.spec.ts

**Interfaces:**
- scrollSpy accepts section IDs and onActive callback, then returns destroy.
- restoreHashPosition accepts a hash and performs bounded retries until fonts/layout settle.
- themeRipple accepts button coordinates and target palette.

- [ ] **Step 1: Port failing scroll-spy unit cases**

Keep the existing 40-percent marker, document-bottom selection, no-active-before-first-section, and valid initial hash tests.

- [ ] **Step 2: Implement scroll-spy with cleanup**

Port navigation.js calculations into pure exported helpers and one action. Use passive scroll/resize listeners scheduled through requestAnimationFrame. Cancel listeners and frames in destroy.

- [ ] **Step 3: Wire mobile navigation**

Keep current mobile order and labels. Home hash links use smooth scrolling unless reduced motion is active. Course links remain base-safe. aria-current changes with scroll-spy output.

- [ ] **Step 4: Port theme ripple and labels**

Cycle Lime, Cyan, Violet, Coral. Update theme color, aria-label, title, and localStorage. Trigger the current ripple from the theme button position. Skip ripple motion for reduced-motion users.

- [ ] **Step 5: Fix keyboard focus and touch hover**

Add a visible focus-within ring for .search-box. Wrap hover-only lifts and rotations in media (hover: hover). Do not change desktop hover values.

- [ ] **Step 6: Run navigation and Axe tests**

Run: npm test

Run: npm run test:e2e -- tests/e2e/navigation.spec.ts

Expected: scroll, hash, palette, focus, and reduced-motion cases pass.

- [ ] **Step 7: Commit navigation effects**

    git add src/lib/actions src/lib/components/layout src/routes/+layout.svelte src/app.css tests
    git commit -m "feat: preserve navigation and palette effects"

---

### Task 8: Complete Metadata, Robots, Sitemap, 404, and Build Validation

**Files:**
- Create: src/lib/components/layout/PageHead.svelte
- Create: src/lib/utils/metadata.ts
- Create: src/routes/+error.svelte
- Create: src/routes/robots.txt/+server.ts
- Create: src/routes/sitemap.xml/+server.ts
- Modify: src/routes/+page.svelte
- Modify: src/routes/mata-kuliah/+page.svelte
- Modify: tools/validate-build.mjs
- Test: tests/metadata.test.ts

**Interfaces:**
- buildMetadata(pathname, title, description, type) returns canonical, social image URL, robots, and JSON-LD.
- PageHead consumes the returned metadata.
- robots and sitemap endpoints use SITE_URL and prerender true.

- [ ] **Step 1: Write metadata URL tests**

Test root-domain and /orbit-akademik bases, trailing slash output, example-domain noindex behavior, production index behavior, enabled external sameAs filtering, and the two route titles.

- [ ] **Step 2: Implement metadata helpers and PageHead**

Create one absolute site root from SITE_URL, defaulting to https://example.github.io/orbit-akademik/. Build canonical URLs with new URL and preserve the configured base path. Build Person JSON-LD from profile. PageHead emits title, description, robots, canonical, Open Graph, Twitter, theme color, and JSON-LD.

- [ ] **Step 3: Add route-specific heads**

Home title: Dr. Nara Adhikara | Bisnis Digital & Solusi Teknologi.

Course title: Mata Kuliah · Dr. Nara Adhikara.

Use og:type profile on home and website on courses.

- [ ] **Step 4: Add prerendered robots and sitemap endpoints**

robots returns allow or disallow based on the example-domain rule and includes the absolute sitemap location. Sitemap lists exactly the two canonical routes.

- [ ] **Step 5: Add a styled 404**

Reuse shell button, heading, and text classes. Link back to the base-safe home route. Ensure adapter-static creates 404.html.

- [ ] **Step 6: Rewrite build validation for build/**

validate-build.mjs must assert:

- index.html, mata-kuliah/index.html, 404.html, robots.txt, sitemap.xml exist.
- No emitted HTML references hugo, /data/*.json fetch config, or root-broken assets.
- Both route documents contain canonical, description, Open Graph, Twitter, JSON-LD, favicon, and local font CSS.
- Home contains required sections and course contains the course heading.
- Output has no source map unless requested.

- [ ] **Step 7: Run metadata and build checks**

Run: npm test

Run: npm run build

Run: npm run validate:build

Expected: all pass and build/ contains both routes.

- [ ] **Step 8: Commit metadata and validation**

    git add src/lib/components/layout/PageHead.svelte src/lib/utils/metadata.ts src/routes tools/validate-build.mjs tests/metadata.test.ts
    git commit -m "feat: add static metadata and build validation"

---

### Task 9: Remove Hugo Runtime Code and Apply Safe CSS and Asset Cleanup

**Files:**
- Remove: assets/js/**
- Remove: layouts/**
- Remove: content/**
- Remove: assets/css/main.css
- Remove: tests/core.test.mjs
- Move: static/fonts/LICENSE-*.txt to licenses/fonts/
- Remove: static/og-image.svg from deployed assets or move it to assets/source/
- Modify: src/app.css
- Modify: .gitignore
- Test: tests/project-structure.test.mjs

**Interfaces:**
- Consumes: Completed Svelte components and tests.
- Produces: A repository with no Hugo build dependency or legacy browser bootstrap.

- [ ] **Step 1: Extend the structure test**

Assert that hugo.toml, layouts, content, and assets/js do not exist. Assert that licenses/fonts contains both license files and static/fonts contains only WOFF2 deployables.

- [ ] **Step 2: Remove migrated Hugo sources**

Use git rm only after the corresponding Svelte files and tests pass. Keep schemas and content JSON in their new locations.

- [ ] **Step 3: Remove dead CSS without reordering live rules**

Delete .brand__suffix rules and unused custom properties --surface-high, --radius-sm, --radius-lg, and --radius-xl. Change unsupported Manrope weights 840 and 850 to 800. Keep every active breakpoint and visible effect.

- [ ] **Step 4: Move source-only assets**

Move font license files outside static. Move og-image.svg to assets/source while retaining static/og-image.png and favicon.svg.

- [ ] **Step 5: Run all non-browser gates**

Run: npm run validate

Run: npm run check

Run: npm test

Run: npm run build

Run: npm run validate:build

Expected: all pass.

- [ ] **Step 6: Commit cleanup**

    git add -A
    git commit -m "refactor: remove Hugo runtime and dead assets"

---

### Task 10: Migrate End-to-End Coverage, Deployment, and Documentation

**Files:**
- Modify: playwright.config.mjs
- Replace: tests/e2e/site.spec.mjs with focused *.spec.ts files
- Modify: tools/serve-test-build.mjs
- Remove: .github/workflows/hugo.yaml
- Create: .github/workflows/pages.yaml
- Modify: README.md
- Create: docs/migration-report.md

**Interfaces:**
- Playwright webServer serves build/ at 127.0.0.1:4173.
- GitHub workflow computes BASE_PATH and SITE_URL from Pages output.
- Migration report records checks and output size comparison.

- [ ] **Step 1: Point Playwright at the Svelte build**

Update the web server command to serve build/. Keep Chromium, desktop, mobile, JavaScript-disabled, and reduced-motion projects where the existing tests need them.

- [ ] **Step 2: Finish behavioral and accessibility coverage**

Split the old site.spec.mjs into catalog, dialog, navigation, responsive, and accessibility specs. Preserve all assertions that protect current behavior. Add checks for the global search reset and search focus ring fixes.

- [ ] **Step 3: Create the GitHub Pages workflow**

The workflow must:

1. Check out main.
2. Set up Node 22 with npm cache.
3. Run npm ci, validate, check, and test.
4. Configure Pages.
5. Derive BASE_PATH from the Pages base URL pathname.
6. Set SITE_URL to the Pages base URL with a trailing slash.
7. Run build and validate:build.
8. Install Chromium and run test:e2e.
9. Upload build/ and deploy.

Use current actions versions already present in the Hugo workflow where applicable. Remove Hugo setup.

- [ ] **Step 4: Rewrite README**

Document:

- npm ci and npm run dev.
- JSON locations and schemas.
- validate, check, unit tests, build validation, and Playwright.
- build/ as the deployable artifact.
- SITE_URL and BASE_PATH examples for root domains and project sites.
- GitHub Pages deployment.
- Local-only favorites, recent history, palette, and Prompt Builder input.

- [ ] **Step 5: Run the full production gate**

Run:

    npm ci --cache /tmp/orbit-npm-cache
    npm run validate
    npm run check
    npm test
    npm run build
    npm run validate:build
    npm run test:e2e

Expected: every command exits 0.

- [ ] **Step 6: Capture visual and size evidence**

Capture home, course, context dialog, prompt dialog, and mobile navigation screenshots at 320, 375, 600, 1024, 1180, and 1440 widths where relevant. Inspect them for overflow, card spans, text clipping, dialog bounds, and breakpoint changes.

Record raw and gzip sizes for route HTML, CSS, JavaScript, WOFF2, PNG, and the full build in docs/migration-report.md. Compare the new runtime payload with the audited Hugo source baseline:

- CSS: 57,775 bytes raw and 10,906 bytes gzip.
- JavaScript modules: 67,345 bytes raw and 15,612 bytes gzip.
- Fonts: 65,240 bytes WOFF2.
- Catalog JSON: 33,369 bytes raw and 10,604 bytes gzip.

- [ ] **Step 7: Review the final diff**

Check git diff from the baseline for:

- Accidental copy changes.
- Missing data records or SVG paths.
- Root-relative links that ignore BASE_PATH.
- Runtime fetch calls.
- Uncleaned event listeners.
- New production dependencies.

- [ ] **Step 8: Commit deployment and documentation**

    git add .github README.md docs tools tests playwright.config.mjs
    git commit -m "ci: deploy and verify SvelteKit static site"

- [ ] **Step 9: Package the deliverable**

Create orbit-akademik-sveltekit-static.zip from the repository without .git, node_modules, .svelte-kit, build, Playwright reports, test results, or local screenshots. Re-extract the archive into a temporary directory, run npm ci and npm run build there, and verify the archive produces the same build.
