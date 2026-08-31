import { describe, expect, it } from "vitest";
import {
  filterContexts,
  filterPrompts,
  getCategoryLayout,
  getEntity,
  getValidEntityKeys,
  normalize,
  searchCatalogs
} from "../src/lib/utils/catalog";
import { catalogData } from "../src/lib/data";
import { buildPrompt, countWords, extractVariables, isLongVariable, variableLabel } from "../src/lib/utils/prompt";
import { readEntityRoute, writeEntityRoute } from "../src/lib/utils/routes";
import { sanitizeEntityKeys } from "../src/lib/utils/storage";
import { safeExternalUrl } from "../src/lib/utils/urls";

describe("prompt helpers", () => {
  it("deduplicates variables and replaces only filled values", () => {
    expect(extractVariables("A {{ topik }} B {{topik}} C {{data_penelitian}}"))
      .toEqual(["topik", "data_penelitian"]);
    expect(buildPrompt("A {{topik}} B {{data}}", { topik: "AI", data: "" }))
      .toBe("A AI B {{data}}");
  });

  it("formats labels, counts words, and detects long fields", () => {
    expect(variableLabel("data_penelitian")).toBe("Data Penelitian");
    expect(countWords(" satu  dua\ntiga ")).toBe(3);
    expect(isLongVariable("data_penelitian")).toBe(true);
    expect(isLongVariable("jumlah_kata")).toBe(false);
  });
});

describe("catalog helpers", () => {
  it("normalizes case and diacritics", () => {
    expect(normalize("  Résumé AKADEMIK ")).toBe("  resume akademik ");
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
    expect(result.overflow.map((item) => item.name)).not.toContain("E");
  });

  it("combines filters with search and keeps featured items first", () => {
    expect(filterContexts(catalogData.contexts, "Semua", "")[0].featured).toBe(true);
    expect(filterPrompts(catalogData.prompts, "Semua", "")[0].featured).toBe(true);
  });

  it("returns curated search defaults and caps searched results", () => {
    expect(searchCatalogs(catalogData, "").map(({ item }) => item.id)).toEqual([
      "context-001",
      "context-002",
      "prompt-001",
      "prompt-004",
      "prompt-006"
    ]);
    expect(searchCatalogs(catalogData, "a").length).toBeLessThanOrEqual(9);
  });

  it("resolves entities and valid storage keys from supplied data", () => {
    const valid = getValidEntityKeys(catalogData);
    expect(valid.has("context:context-001")).toBe(true);
    expect(getEntity(catalogData, "prompt", "prompt-004")?.title).toBeTruthy();
    expect(getEntity(catalogData, "context", "missing")).toBeNull();
  });
});

describe("URL and storage helpers", () => {
  it("keeps unrelated URL state while opening and closing entities", () => {
    const source = new URL("https://site.test/?ref=x#prompt-lab");
    const opened = writeEntityRoute(source, "prompt", "prompt-004");
    expect(opened.searchParams.get("ref")).toBe("x");
    expect(opened.searchParams.get("prompt")).toBe("prompt-004");
    expect(opened.hash).toBe("#prompt-lab");
    expect(readEntityRoute(opened)).toEqual({ type: "prompt", id: "prompt-004" });
    expect(writeEntityRoute(opened, null, null).searchParams.get("ref")).toBe("x");
  });

  it("uses context before prompt when both parameters exist", () => {
    const url = new URL("https://site.test/?prompt=p&context=c");
    expect(readEntityRoute(url)).toEqual({ type: "context", id: "c" });
  });

  it("sanitizes storage keys", () => {
    const valid = new Set(["context:context-001", "prompt:prompt-001"]);
    expect(sanitizeEntityKeys(
      ["bad", "context:context-001", "context:context-001", "prompt:missing"],
      valid,
      200
    )).toEqual(["context:context-001"]);
  });

  it("accepts only HTTPS external URLs", () => {
    expect(safeExternalUrl("https://example.com/file")).toBe("https://example.com/file");
    expect(safeExternalUrl("http://example.com/file")).toBeNull();
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
  });
});
