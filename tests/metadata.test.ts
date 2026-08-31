import { describe, expect, it } from "vitest";
import type { Profile } from "../src/lib/types/content";
import {
  absoluteRouteUrl,
  buildMetadata,
  isPlaceholderSite,
  normalizeBasePath,
  normalizeSiteUrl,
  resolveSiteUrl
} from "../src/lib/utils/metadata";

const profile: Profile = {
  name: "Dr. Nara Adhikara",
  role: "Digital Business Lecturer",
  description: "Profil akademik",
  socialImage: "og-image.png",
  hero: { title: "Dari kebutuhan", accent: "menjadi sistem", lead: "Lead" },
  contacts: [
    { id: "one", label: "One", icon: "x", url: "https://social.test/nara", external: true, enabled: true },
    { id: "two", label: "Two", icon: "x", url: "https://disabled.test", external: true, enabled: false },
    { id: "email", label: "Email", icon: "mail", url: "mailto:nara@example.test", external: false, enabled: true }
  ],
  expertise: [],
  footerDescription: "Footer"
};

describe("static metadata", () => {
  it("preserves root domains and project-site base paths", () => {
    expect(absoluteRouteUrl("https://nara.test/", "/drive/")).toBe("https://nara.test/drive/");
    expect(absoluteRouteUrl("https://nara.github.io/orbit-akademik/", "/drive/")).toBe("https://nara.github.io/orbit-akademik/drive/");
    expect(normalizeSiteUrl("https://nara.test/orbit").href).toBe("https://nara.test/orbit/");
    expect(normalizeBasePath("/orbit-akademik")).toBe("/orbit-akademik");
    expect(resolveSiteUrl("https://nara.github.io/orbit-akademik/", "/orbit-akademik"))
      .toBe("https://nara.github.io/orbit-akademik/");
  });

  it("rejects invalid or inconsistent deployment URLs", () => {
    expect(() => resolveSiteUrl("not-a-url", "")).toThrow(/SITE_URL tidak valid/);
    expect(() => resolveSiteUrl("ftp://nara.test/", "")).toThrow(/protokol/);
    expect(() => resolveSiteUrl("https://nara.github.io/situs-lain/", "/orbit-akademik"))
      .toThrow(/tidak cocok dengan BASE_PATH/);
    expect(() => resolveSiteUrl(undefined, "/orbit-akademik"))
      .toThrow(/SITE_URL wajib diisi/);
    expect(() => normalizeBasePath("orbit-akademik"))
      .toThrow(/BASE_PATH tidak valid/);
  });

  it("uses noindex only for placeholder hosts", () => {
    expect(isPlaceholderSite("https://example.github.io/orbit-akademik/")).toBe(true);
    expect(isPlaceholderSite("https://nara.github.io/orbit-akademik/")).toBe(false);
  });

  it("builds canonical, social, robots, and filtered Person data", () => {
    const metadata = buildMetadata({
      siteUrl: "https://nara.github.io/orbit-akademik/",
      pathname: "/",
      title: "Alditpra, S.Kom., M.Kom. | Bisnis Digital & Solusi Teknologi",
      description: profile.description,
      type: "profile",
      profile
    });
    expect(metadata.canonical).toBe("https://nara.github.io/orbit-akademik/");
    expect(metadata.socialImage).toBe("https://nara.github.io/orbit-akademik/og-image.png");
    expect(metadata.robots).toBe("index, follow");
    expect(metadata.jsonLd.sameAs).toEqual(["https://social.test/nara"]);
  });
});
