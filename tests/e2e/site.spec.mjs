import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  absoluteRouteUrl,
  normalizeBasePath,
  resolveSiteUrl
} from "../../src/lib/utils/deployment.js";

const basePath = normalizeBasePath(process.env.BASE_PATH);
const configuredSiteUrl = resolveSiteUrl(process.env.SITE_URL, basePath);
const testOrigin = "http://127.0.0.1:4173";

function appPath(pathname = "/") {
  const route = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${basePath}${route}` || "/";
}

function appUrl(pathname = "/") {
  return `${testOrigin}${appPath(pathname)}`;
}

const driveFixture = JSON.parse(
  readFileSync(new URL("../fixtures/drive.json", import.meta.url), "utf8")
);

const catalogCounts = {
  contexts: JSON.parse(readFileSync(new URL("../../src/lib/data/contexts.json", import.meta.url), "utf8")).length,
  prompts: JSON.parse(readFileSync(new URL("../../src/lib/data/prompts.json", import.meta.url), "utf8")).length
};

async function expectReady(page, path = "/") {
  await page.goto(appPath(path));
  await expect(page.locator("html")).toHaveAttribute("data-app-state", "ready");
}

async function expectNoAccessibilityViolations(page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

test("beranda siap, aksesibel, dan tidak meluber pada mobile kecil", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await expectReady(page);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const mobileNavigation = page.locator(
    ".mobile-nav > [data-mobile-primary], .mobile-nav > .mobile-nav__more > [data-mobile-more]"
  );
  await expect(mobileNavigation).toHaveCount(4);
  await expect(mobileNavigation.locator("svg")).toHaveCount(4);
  await expect(mobileNavigation).toHaveText(["Konteks", "Prompt", "Model", "Lainnya"]);
  await expect(mobileNavigation.filter({ hasText: "Konteks" })).not.toHaveAttribute("aria-current");

  const moreMenu = page.locator(".mobile-nav__more-menu");
  await expect(moreMenu).toBeHidden();
  await page.locator("[data-mobile-more]").click();
  await expect(moreMenu).toBeVisible();
  await expect(moreMenu.locator(".mobile-nav__more-link")).toHaveText(["Favorit", "Drive"]);
  await page.keyboard.press("Escape");
  await expect(moreMenu).toBeHidden();
  await expect(page.locator("[data-mobile-more]")).toBeFocused();
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(1);

  const brandMark = page.locator(".topbar .brand__mark");
  const brandImage = brandMark.locator(".brand__avatar");
  const avatarImage = page.locator(".profile-orbit__portrait img");
  await expect(brandMark).toHaveAttribute("data-mark-state", "initial");
  await expect(brandMark.locator(".brand__initial")).toHaveText("A");
  await expect(brandImage).toHaveAttribute("src", /profile-cat\.png$/);
  await expect(avatarImage).toHaveAttribute("src", /profile-cat\.png$/);
  const mobileHeroAlignment = await page.locator(".hero__copy").evaluate(element => ({
    textAlign: getComputedStyle(element).textAlign,
    actions: getComputedStyle(element.querySelector(".hero__actions")).justifyContent
  }));
  expect(mobileHeroAlignment).toEqual({ textAlign: "center", actions: "center" });
  const avatarShape = await page.locator(".profile-orbit__portrait").evaluate(element => ({
    borderRadius: getComputedStyle(element).borderRadius,
    overflow: getComputedStyle(element).overflow
  }));
  expect(avatarShape).toEqual({ borderRadius: "50%", overflow: "hidden" });

  await page.locator(".profile-orbit__portrait").scrollIntoViewIfNeeded();
  await expect(brandMark).toHaveAttribute("data-mark-state", "initial");
  await page.locator("#ai-context").scrollIntoViewIfNeeded();
  await expect(brandMark).toHaveAttribute("data-mark-state", "avatar");

  await expectNoAccessibilityViolations(page);
});

test("grid katalog tetap seimbang pada lebar laptop", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await expectReady(page);
  const columnCount = await page.locator("#contextGrid").evaluate(grid => (
    getComputedStyle(grid).gridTemplateColumns.split(" ").length
  ));
  expect(columnCount).toBe(2);
});

test("kartu Context dan Prompt memakai dua kolom compact pada mobile normal", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await expectReady(page);

  for (const gridId of ["#contextGrid", "#promptGrid"]) {
    const grid = page.locator(gridId);
    const columnCount = await grid.evaluate(element => (
      getComputedStyle(element).gridTemplateColumns.split(" ").length
    ));
    expect(columnCount).toBe(2);

    const firstCard = grid.locator("article").first();
    await expect(firstCard.locator("pre")).toBeHidden();
    await expect(firstCard.locator("button")).toHaveCount(3);
    const actionHeights = await firstCard.locator("button").evaluateAll(buttons => (
      buttons.map(button => Math.round(button.getBoundingClientRect().height))
    ));
    expect(Math.min(...actionHeights)).toBeGreaterThanOrEqual(42);
  }

  const overflow = await page.evaluate(() => (
    document.documentElement.scrollWidth - document.documentElement.clientWidth
  ));
  expect(overflow).toBeLessThanOrEqual(0);

  const audienceEchoes = page.locator("#model-podium .model-audience-echoes");
  const normalMobileEchoState = await audienceEchoes.evaluate(element => {
    const circles = [...element.children];
    return {
      columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
      visibleCount: circles.filter(circle => getComputedStyle(circle).display !== "none").length,
      firstRowLastTransform: getComputedStyle(circles[7]).transform,
      secondRowFirstTransform: getComputedStyle(circles[8]).transform
    };
  });
  expect(normalMobileEchoState.columns).toBe(8);
  expect(normalMobileEchoState.visibleCount).toBe(16);
  expect(normalMobileEchoState.firstRowLastTransform).toBe("none");
  expect(normalMobileEchoState.secondRowFirstTransform).not.toBe("none");
});

test("kartu katalog kembali satu kolom pada mobile sangat sempit", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await expectReady(page);
  for (const gridId of ["#contextGrid", "#promptGrid"]) {
    const columnCount = await page.locator(gridId).evaluate(element => (
      getComputedStyle(element).gridTemplateColumns.split(" ").length
    ));
    expect(columnCount).toBe(1);
  }

  const narrowEchoState = await page.locator("#model-podium .model-audience-echoes").evaluate(element => {
    const circles = [...element.children];
    return {
      columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
      visibleCount: circles.filter(circle => getComputedStyle(circle).display !== "none").length,
      firstRowLastTransform: getComputedStyle(circles[6]).transform,
      secondRowFirstTransform: getComputedStyle(circles[7]).transform
    };
  });
  expect(narrowEchoState.columns).toBe(7);
  expect(narrowEchoState.visibleCount).toBe(14);
  expect(narrowEchoState.firstRowLastTransform).toBe("none");
  expect(narrowEchoState.secondRowFirstTransform).not.toBe("none");
});

test("Model Podium memisahkan top 3, merespons hover dan klik, lalu dapat ditutup", async ({ page }) => {
  await expectReady(page);
  const podium = page.locator("#model-podium");
  await expect(podium.locator("[data-podium-rank]")).toHaveCount(3);
  const audienceCount = await podium.locator("[data-audience-model]").count();
  expect(audienceCount).toBeGreaterThanOrEqual(3);
  await expect(podium.locator('[data-podium-rank="3"]')).toContainText("Grok");
  await expect(podium.locator('[data-audience-model] [data-model-id="gemini"]')).toBeVisible();
  const modelCount = await podium.locator("[data-model-tooltip-trigger]").count();
  await expect(podium.locator("[data-provider-icon]")).toHaveCount(modelCount);
  const expectedIcons = {
    gpt: "openai",
    claude: "claude",
    gemini: "gemini",
    grok: "grok",
    deepseek: "deepseek",
    kimi: "kimi"
  };
  const expectedMonochromeFills = {
    gpt: "rgb(255, 255, 255)",
    claude: "rgb(217, 119, 87)",
    gemini: "rgb(142, 117, 178)",
    grok: "rgb(255, 255, 255)",
    deepseek: "rgb(87, 134, 254)"
  };
  for (const [modelId, iconId] of Object.entries(expectedIcons)) {
    const icon = podium.locator(`[data-model-id="${modelId}"] .provider-brand-icon--${iconId}`);
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute("data-provider-icon", iconId);
    if (expectedMonochromeFills[modelId]) {
      const fill = await icon.locator("path").first().evaluate(path => getComputedStyle(path).fill);
      expect(fill).toBe(expectedMonochromeFills[modelId]);
    }
  }
  await expect(podium.locator(".model-podium-arena")).toHaveCount(0);
  await expect(podium).not.toContainText("Live ranking");
  const podiumLeadGap = await podium.evaluate(section => {
    const overviewBottom = section.querySelector(".model-podium-overview").getBoundingClientRect().bottom;
    const firstWinnerTop = section.querySelector(".model-awards-winner--1").getBoundingClientRect().top;
    return Math.round(firstWinnerTop - overviewBottom);
  });
  expect(podiumLeadGap).toBeLessThanOrEqual(120);

  const kimi = podium.locator('[data-model-id="kimi"]');
  await expect(kimi).toBeVisible();
  await expect(kimi.locator(".provider-brand-icon--kimi path")).toHaveCount(2);
  const kimiColor = await kimi.locator(".model-awards-icon").evaluate(icon => getComputedStyle(icon).color);
  expect(kimiColor).toBe("rgb(92, 231, 242)");
  const kimiPathColors = await kimi.locator(".provider-brand-icon--kimi path").evaluateAll(paths => (
    paths.map(path => getComputedStyle(path).fill)
  ));
  expect(kimiPathColors).toEqual(["rgb(23, 131, 255)", "rgb(255, 255, 255)"]);

  const grok = podium.locator('[aria-controls="model-tooltip-grok"]');
  await grok.hover();
  await expect(page.locator("#model-tooltip-grok")).toBeVisible();

  const first = podium.locator('[aria-controls="model-tooltip-gpt"]');
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#model-tooltip-gpt")).toBeVisible();
  await expectNoAccessibilityViolations(page);

  await page.mouse.click(2, 2);
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await first.click();

  await first.press("Escape");
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#model-tooltip-gpt")).not.toBeVisible();
});

test("dialog pencarian mengikuti petunjuk Escape untuk menutup", async ({ page }) => {
  await expectReady(page);
  await page.locator("[data-open-search]").first().click();
  await expect(page.locator("#searchDialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#searchDialog")).not.toBeVisible();
});

test("favorit pada Prompt Builder mempertahankan isian dan fokus kontrol", async ({ page }) => {
  await expectReady(page);
  await page.locator('[data-open-prompt="prompt-001"]').click();
  const dialog = page.locator("#promptDialog");
  const field = dialog.locator("[data-prompt-variable]").first();
  const favorite = dialog.locator('[data-favorite-type="prompt"]');

  await field.fill("TEST-PERSIST");
  await favorite.click();

  await expect(field).toHaveValue("TEST-PERSIST");
  await expect(favorite).toBeFocused();
  await expect(page).toHaveURL(/\?prompt=prompt-001/);
  await expectNoAccessibilityViolations(page);
});

test("dialog bertumpuk menjaga lock, reset builder, dan toast", async ({ page }) => {
  await expectReady(page);
  await page.locator('[data-open-prompt="prompt-001"]').click();
  await page.locator("#promptDialog [data-prompt-variable]").first().fill("JANGAN-TERBAWA");

  await page.keyboard.press("Control+K");
  await expect(page.locator("#searchDialog")).toBeVisible();
  await expect(page.locator("body")).toHaveClass(/dialog-open/);
  await page.locator("#globalSearchInput").fill("Tutor Konsep Bertingkat");
  await page.locator('[data-search-open="prompt:prompt-004"]').click();

  const replacement = page.locator('#promptDialog[data-prompt-id="prompt-004"]');
  await expect(replacement).toBeVisible();
  await expect(replacement.locator("[data-prompt-variable]").first()).toHaveValue("");
  await replacement.locator('[data-favorite-type="prompt"]').click();
  await expect(page.locator("#toast")).toBeVisible();
  expect(await page.locator("#toast").evaluate(element => element.matches(":popover-open"))).toBe(true);
  await expect(page.locator("body")).toHaveClass(/dialog-open/);

  await replacement.locator("[data-close-dialog]").click();
  const previous = page.locator('#promptDialog[data-prompt-id="prompt-001"]');
  await expect(previous).toBeVisible();
  await expect(previous.locator("[data-prompt-variable]").first()).toHaveValue("");
  await previous.locator("[data-close-dialog]").click();
  await expect(page).not.toHaveURL(/\?prompt=/);
  await expect(page.locator("body")).not.toHaveClass(/dialog-open/);
});

test("toolbar Context dan Prompt hanya memuat filter kategori", async ({ page }) => {
  await expectReady(page);
  await expect(page.locator("[data-catalog-favorites]")).toHaveCount(0);
  await expect(page.locator("#contextFilters [data-context-filter]").first()).toContainText("Semua");
  await expect(page.locator("#promptFilters [data-prompt-filter]").first()).toContainText("Semua");
  await expect(page.locator('[data-favorite-type="context"]').first()).toBeVisible();
  await expect(page.locator('[data-favorite-type="prompt"]').first()).toBeVisible();
});

test("katalog memfilter lokal dan membuka item berikutnya tanpa request data", async ({ page }) => {
  const dataRequests = [];
  page.on("request", request => {
    if (/\/data\/(contexts|prompts)\.json/.test(request.url())) dataRequests.push(request.url());
  });
  await expectReady(page);
  await expect(page.locator("#contextGrid .context-card")).toHaveCount(4);
  await page.locator("#contextLoadMore").click();
  await expect(page.locator("#contextGrid .context-card")).toHaveCount(8);
  await page.locator("#promptSearch").fill("Review Draft Tugas");
  await expect(page.locator("#promptGrid .prompt-card")).toHaveCount(1);
  expect(dataRequests).toEqual([]);
});

test("palet berputar dan tersimpan secara lokal", async ({ page }) => {
  await expectReady(page);
  const toggle = page.locator("#themeToggle");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "cyan");
  expect(await page.evaluate(() => localStorage.getItem("orbit-palette"))).toBe("cyan");
  await expect(toggle).toHaveAttribute("aria-label", /Palet Cyan/);
});

test("deep link membuka detail dan tombol kembali menutupnya", async ({ page }) => {
  await expectReady(page);
  await page.locator('[data-open-context="context-001"]').click();
  await expect(page).toHaveURL(/\?context=context-001/);
  await expect(page.locator("#contextDialog")).toBeVisible();

  await page.goBack();
  await expect(page).not.toHaveURL(/\?context=/);
  await expect(page.locator("#contextDialog")).not.toBeVisible();

  await page.goto(appPath("/?prompt=prompt-004#prompt-lab"));
  await expect(page.locator("#promptDialog")).toBeVisible();
  await expect(page.locator("#promptDialogTitle")).toContainText("Tutor Konsep Bertingkat");
});

test("deep link section dipulihkan setelah katalog selesai dirender", async ({ page }) => {
  await expectReady(page, "/#model-podium");
  await expect.poll(() => page.locator("#model-podium").evaluate(section => (
    Math.round(section.getBoundingClientRect().top)
  ))).toBeLessThanOrEqual(110);
  const sectionTop = await page.locator("#model-podium").evaluate(section => (
    Math.round(section.getBoundingClientRect().top)
  ));
  expect(sectionTop).toBeGreaterThanOrEqual(80);

  await page.evaluate(() => {
    history.replaceState(null, "", "#favorit");
    document.getElementById("favorit")?.scrollIntoView();
  });
  await page.evaluate(() => {
    window.location.hash = "#model-podium";
  });
  await expect.poll(() => page.locator("#model-podium").evaluate(section => (
    Math.round(section.getBoundingClientRect().top)
  ))).toBeLessThanOrEqual(110);
});

test("storage berbentuk salah tidak menjatuhkan aplikasi", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("orbit-favorites", JSON.stringify({ broken: true }));
  });
  await expectReady(page);
  await expect(page.locator("#savedPreview .empty-state")).toContainText("Belum ada");
});

test("semua favorit dirender dan penghapusan memerlukan konfirmasi", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("orbit-favorites", JSON.stringify([
      "prompt:prompt-001",
      "prompt:prompt-002",
      "prompt:prompt-003",
      "context:context-001",
      "context:context-002"
    ]));
  });
  await expectReady(page);
  await expect(page.locator("#savedPreview .saved-item")).toHaveCount(5);
  await page.locator("#clearLocal").click();
  await expect(page.locator("#clearLocalDialog")).toBeVisible();
  await page.locator("[data-confirm-clear]").click();
  await expect(page.locator("#savedPreview .empty-state")).toContainText("Belum ada");
});

test("halaman Drive menelusuri folder, mencari file, dan dapat berganti tampilan", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseDriveResponse = () => {};
  const driveResponseGate = new Promise((resolve) => {
    releaseDriveResponse = resolve;
  });
  await page.route("**/api/drive", async (route) => {
    await driveResponseGate;
    const requestUrl = new URL(route.request().url());
    const folderId = requestUrl.searchParams.get("folderId") ?? driveFixture.rootId;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...driveFixture,
        folderId,
        items: driveFixture.items.filter((item) => item.parentId === folderId)
      })
    });
  });

  await expectReady(page, "/drive/");
  await expect(page.locator("main h1")).toHaveText("Repository Publik");
  await expect(page.locator("[data-mobile-more]")).toHaveAttribute("aria-current", "location");
  await page.locator("[data-mobile-more]").click();
  await expect(page.locator('.mobile-nav [data-nav-id="drive"]')).toBeVisible();
  await expect(page.locator('.mobile-nav [data-nav-id="drive"]')).toHaveAttribute("aria-current", "location");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-drive-skeleton]")).toHaveCount(6);
  await expect(page.locator(".drive-browser")).toHaveAttribute("aria-busy", "true");

  releaseDriveResponse();
  await expect(page.locator("[data-drive-skeleton]")).toHaveCount(0);
  await expect(page.locator(".drive-browser")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("#driveGrid .drive-item")).toHaveCount(4);

  await page.locator('[data-drive-folder="folder-bahan-ajar"]').click();
  await expect(page.locator(".drive-breadcrumbs")).toContainText("Bahan Ajar");
  await expect(page.locator("#driveGrid .drive-item")).toHaveCount(2);

  await page.locator('[data-drive-folder="folder-modul"]').click();
  await page.locator(".drive-search input").fill("literasi");
  await expect(page.locator("#driveGrid .drive-item")).toHaveCount(1);
  await expect(page.locator("#driveGrid")).toContainText("Literasi Digital.pdf");

  await expect(page.locator(".drive-view-toggle")).toBeHidden();
  await expect(page.locator(".drive-root-link")).toBeVisible();
  await page.setViewportSize({ width: 700, height: 844 });
  await expect(page.locator(".drive-view-toggle")).toBeVisible();
  await page.getByRole("button", { name: "Tampilan daftar" }).click();
  await expect(page.locator("#driveGrid")).toHaveClass(/drive-browser__items--list/);
  await expectNoAccessibilityViolations(page);
});

test("konten inti tetap tersedia tanpa JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(appUrl("/"));
  await expect(page.locator("#ai-context .noscript-list details")).toHaveCount(catalogCounts.contexts);
  await expect(page.locator("#prompt-lab .noscript-list details")).toHaveCount(catalogCounts.prompts);

  const gpt = page.locator('[data-model-id="gpt"]');
  await gpt.click();
  await expect(page.locator("#model-tooltip-gpt")).toBeVisible();

  await page.goto(appUrl("/drive/"));
  await expect(page.locator(".drive-noscript")).toContainText("Aktifkan JavaScript");
  await expect(page.locator(".drive-noscript li")).toHaveCount(0);
  await context.close();
});

test("metadata dan 404 statis tersedia", async ({ page, request }) => {
  await page.goto(appPath("/"));
  expect(new URL(page.url()).pathname).toBe(appPath("/"));
  await expect(page).toHaveTitle("Alditpra, S.Kom., M.Kom. | Bisnis Digital & Solusi Teknologi");
  await expect(page.locator('link[rel="canonical"]'))
    .toHaveAttribute("href", absoluteRouteUrl(configuredSiteUrl, "/"));
  const structuredData = await page.locator('script[type="application/ld+json"]').textContent();
  expect(structuredData).toContain('"@type":"Person"');

  await page.goto(appPath("/drive/"));
  await expect(page).toHaveTitle("Google Drive · Alditpra, S.Kom., M.Kom.");
  await expect(page.locator('link[rel="canonical"]'))
    .toHaveAttribute("href", absoluteRouteUrl(configuredSiteUrl, "/drive/"));

  const response = await request.get(appPath("/tidak-ada"));
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain("Halaman tidak ditemukan");
});
